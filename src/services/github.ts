import type {
  ConflictItem,
  FileRecord,
  GitHubBranch,
  GitHubRepoSummary,
  GitHubUser,
  RepoRecord,
} from '../types/ide';
import { makeFileId } from './db';

const GITHUB_API = 'https://api.github.com';

const MAX_FILE_SIZE_BYTES = 512 * 1024; // 512KB per text file to stay fast on mobile

const BINARY_EXTENSIONS = new Set([
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'ico', 'bmp', 'tiff', 'avif',
  'mp3', 'mp4', 'wav', 'ogg', 'webm', 'mov', 'avi',
  'woff', 'woff2', 'ttf', 'otf', 'eot',
  'pdf', 'zip', 'tar', 'gz', '7z', 'rar', 'wasm', 'bin', 'exe', 'dll', 'so',
]);

function isBinaryPath(path: string): boolean {
  const ext = path.includes('.') ? path.split('.').pop()?.toLowerCase() || '' : '';
  return BINARY_EXTENSIONS.has(ext);
}

function headers(token: string): HeadersInit {
  const h: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (token.trim()) {
    h.Authorization = `Bearer ${token.trim()}`;
  }
  return h;
}

async function ghFetch<T>(url: string, token: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      ...headers(token),
      ...(init?.headers || {}),
    },
  });
  if (!res.ok) {
    let msg = `GitHub API error (${res.status})`;
    try {
      const body = (await res.json()) as { message?: string };
      if (body?.message) msg = body.message;
    } catch {
      // ignore json parse error
    }
    throw new Error(msg);
  }
  return (await res.json()) as T;
}

function decodeBase64Utf8(b64: string): string {
  const cleaned = b64.replace(/\s+/g, '');
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

function encodeBase64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export async function verifyGitHubToken(token: string): Promise<GitHubUser> {
  return ghFetch<GitHubUser>(`${GITHUB_API}/user`, token);
}

export async function listUserRepos(token: string): Promise<GitHubRepoSummary[]> {
  return ghFetch<GitHubRepoSummary[]>(
    `${GITHUB_API}/user/repos?per_page=100&sort=updated&affiliation=owner,collaborator,organization_member`,
    token
  );
}

export async function listBranches(
  token: string,
  owner: string,
  repo: string
): Promise<GitHubBranch[]> {
  return ghFetch<GitHubBranch[]>(
    `${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/branches?per_page=100`,
    token
  );
}

export async function createBranch(
  token: string,
  owner: string,
  repo: string,
  newBranchName: string,
  fromCommitSha: string
): Promise<void> {
  await ghFetch(`${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/refs`, token, {
    method: 'POST',
    body: JSON.stringify({
      ref: `refs/heads/${newBranchName}`,
      sha: fromCommitSha,
    }),
  });
}

interface TreeItem {
  path: string;
  mode: string;
  type: 'blob' | 'tree' | 'commit';
  sha: string;
  size?: number;
}

interface TreeResponse {
  sha: string;
  tree: TreeItem[];
  truncated: boolean;
}

interface RefResponse {
  ref: string;
  object: { sha: string; type: string };
}

interface CommitResponse {
  sha: string;
  tree: { sha: string };
}

interface BlobResponse {
  content: string;
  encoding: string;
  sha: string;
}

async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, idx: number) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let nextIdx = 0;
  async function run() {
    while (nextIdx < items.length) {
      const idx = nextIdx++;
      results[idx] = await worker(items[idx], idx);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return results;
}

export async function fetchRepositoryFiles(
  token: string,
  owner: string,
  repoName: string,
  branch: string,
  onProgress?: (loaded: number, total: number) => void
): Promise<{ repo: RepoRecord; files: FileRecord[]; truncated: boolean }> {
  const repoId = `gh:${owner}/${repoName}`;
  const ref = await ghFetch<RefResponse>(
    `${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/git/ref/heads/${encodeURIComponent(branch)}`,
    token
  );
  const headCommitSha = ref.object.sha;

  const commit = await ghFetch<CommitResponse>(
    `${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/git/commits/${headCommitSha}`,
    token
  );

  const treeRes = await ghFetch<TreeResponse>(
    `${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/git/trees/${commit.tree.sha}?recursive=1`,
    token
  );

  const blobItems = treeRes.tree.filter(
    (item) =>
      item.type === 'blob' &&
      !isBinaryPath(item.path) &&
      (item.size === undefined || item.size <= MAX_FILE_SIZE_BYTES) &&
      !item.path.startsWith('node_modules/') &&
      !item.path.includes('/node_modules/')
  );

  let loaded = 0;
  const total = blobItems.length;
  onProgress?.(0, total);

  const now = Date.now();
  const files = await runWithConcurrency(blobItems, 6, async (item): Promise<FileRecord> => {
    const blob = await ghFetch<BlobResponse>(
      `${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/git/blobs/${item.sha}`,
      token
    );
    loaded += 1;
    onProgress?.(loaded, total);
    const content = blob.encoding === 'base64' ? decodeBase64Utf8(blob.content) : blob.content;
    return {
      id: makeFileId(repoId, item.path),
      repoId,
      path: item.path,
      content,
      originalContent: content,
      sha: item.sha,
      status: 'clean',
      updatedAt: now,
    };
  });

  const repo: RepoRecord = {
    id: repoId,
    owner,
    name: repoName,
    branch,
    lastSynced: now,
    isLocal: false,
    headCommitSha,
  };

  return { repo, files, truncated: treeRes.truncated };
}

export async function pullWithConflictDetection(
  token: string,
  repo: RepoRecord,
  localFiles: FileRecord[],
  onProgress?: (loaded: number, total: number) => void
): Promise<{
  updatedFiles: FileRecord[];
  conflicts: ConflictItem[];
  newHeadSha: string;
  changedCount: number;
}> {
  const ref = await ghFetch<RefResponse>(
    `${GITHUB_API}/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.name)}/git/ref/heads/${encodeURIComponent(repo.branch)}`,
    token
  );
  const newHeadSha = ref.object.sha;

  const commit = await ghFetch<CommitResponse>(
    `${GITHUB_API}/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.name)}/git/commits/${newHeadSha}`,
    token
  );

  const treeRes = await ghFetch<TreeResponse>(
    `${GITHUB_API}/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.name)}/git/trees/${commit.tree.sha}?recursive=1`,
    token
  );

  const remoteBlobs = treeRes.tree.filter(
    (item) =>
      item.type === 'blob' &&
      !isBinaryPath(item.path) &&
      (item.size === undefined || item.size <= MAX_FILE_SIZE_BYTES) &&
      !item.path.startsWith('node_modules/') &&
      !item.path.includes('/node_modules/')
  );

  const localByPath = new Map(localFiles.map((f) => [f.path, f]));
  const remotePaths = new Set(remoteBlobs.map((b) => b.path));

  const toFetch = remoteBlobs.filter((b) => {
    const local = localByPath.get(b.path);
    return !local || local.sha !== b.sha;
  });

  let loaded = 0;
  onProgress?.(0, toFetch.length);

  const fetchedContent = new Map<string, { content: string; sha: string }>();
  await runWithConcurrency(toFetch, 6, async (item) => {
    const blob = await ghFetch<BlobResponse>(
      `${GITHUB_API}/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.name)}/git/blobs/${item.sha}`,
      token
    );
    loaded += 1;
    onProgress?.(loaded, toFetch.length);
    fetchedContent.set(item.path, {
      content: blob.encoding === 'base64' ? decodeBase64Utf8(blob.content) : blob.content,
      sha: item.sha,
    });
  });

  const conflicts: ConflictItem[] = [];
  const nextFilesMap = new Map<string, FileRecord>(localFiles.map((f) => [f.path, { ...f }]));
  let changedCount = 0;
  const now = Date.now();

  // Merge remote updates into local
  for (const blob of remoteBlobs) {
    const fetched = fetchedContent.get(blob.path);
    if (!fetched) continue;
    const local = localByPath.get(blob.path);

    if (!local) {
      nextFilesMap.set(blob.path, {
        id: makeFileId(repo.id, blob.path),
        repoId: repo.id,
        path: blob.path,
        content: fetched.content,
        originalContent: fetched.content,
        sha: fetched.sha,
        status: 'clean',
        updatedAt: now,
      });
      changedCount += 1;
    } else if (local.status === 'clean') {
      nextFilesMap.set(blob.path, {
        ...local,
        content: fetched.content,
        originalContent: fetched.content,
        sha: fetched.sha,
        status: 'clean',
        updatedAt: now,
      });
      changedCount += 1;
    } else if (local.content === fetched.content) {
      nextFilesMap.set(blob.path, {
        ...local,
        originalContent: fetched.content,
        sha: fetched.sha,
        status: 'clean',
        updatedAt: now,
      });
    } else {
      conflicts.push({
        path: blob.path,
        localContent: local.content,
        remoteContent: fetched.content,
        remoteSha: fetched.sha,
      });
    }
  }

  // Handle files deleted on remote that are clean locally
  for (const [path, local] of localByPath.entries()) {
    if (!remotePaths.has(path) && local.status === 'clean' && !local.isFolderPlaceholder) {
      nextFilesMap.delete(path);
      changedCount += 1;
    }
  }

  return {
    updatedFiles: Array.from(nextFilesMap.values()).sort((a, b) => a.path.localeCompare(b.path)),
    conflicts,
    newHeadSha,
    changedCount,
  };
}

/**
 * Atomic multi-file commit & push via GitHub Git Data API
 * (create blobs -> create tree -> create commit -> update ref).
 */
export async function commitAndPushChanges(
  token: string,
  repo: RepoRecord,
  changedFiles: FileRecord[],
  message: string
): Promise<{ commitSha: string; committedBlobs: Map<string, string> }> {
  const basePath = `${GITHUB_API}/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.name)}`;

  // 1. Get latest branch ref commit
  const ref = await ghFetch<RefResponse>(
    `${basePath}/git/ref/heads/${encodeURIComponent(repo.branch)}`,
    token
  );
  const latestCommitSha = ref.object.sha;

  // 2. Get base tree sha
  const latestCommit = await ghFetch<CommitResponse>(
    `${basePath}/git/commits/${latestCommitSha}`,
    token
  );
  const baseTreeSha = latestCommit.tree.sha;

  // 3. Create blobs for added/modified files
  const committedBlobs = new Map<string, string>();
  const treeEntries: Array<{
    path: string;
    mode: string;
    type: 'blob';
    sha: string | null;
  }> = [];

  for (const file of changedFiles) {
    if (file.isFolderPlaceholder) continue;
    if (file.status === 'deleted') {
      treeEntries.push({
        path: file.path,
        mode: '100644',
        type: 'blob',
        sha: null, // deleting from tree
      });
    } else {
      const createdBlob = await ghFetch<{ sha: string }>(`${basePath}/git/blobs`, token, {
        method: 'POST',
        body: JSON.stringify({
          content: encodeBase64Utf8(file.content),
          encoding: 'base64',
        }),
      });
      committedBlobs.set(file.path, createdBlob.sha);
      treeEntries.push({
        path: file.path,
        mode: '100644',
        type: 'blob',
        sha: createdBlob.sha,
      });
    }
  }

  if (treeEntries.length === 0) {
    throw new Error('No file changes to commit.');
  }

  // 4. Create new tree
  const newTree = await ghFetch<{ sha: string }>(`${basePath}/git/trees`, token, {
    method: 'POST',
    body: JSON.stringify({
      base_tree: baseTreeSha,
      tree: treeEntries,
    }),
  });

  // 5. Create commit
  const newCommit = await ghFetch<{ sha: string }>(`${basePath}/git/commits`, token, {
    method: 'POST',
    body: JSON.stringify({
      message: message.trim() || 'Update files from PocketCode',
      tree: newTree.sha,
      parents: [latestCommitSha],
    }),
  });

  // 6. Fast-forward branch ref
  await ghFetch(`${basePath}/git/refs/heads/${encodeURIComponent(repo.branch)}`, token, {
    method: 'PATCH',
    body: JSON.stringify({
      sha: newCommit.sha,
      force: false,
    }),
  });

  return { commitSha: newCommit.sha, committedBlobs };
}
