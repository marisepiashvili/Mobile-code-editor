export type FileStatus = 'clean' | 'modified' | 'added' | 'deleted';

export type TabId = 'explorer' | 'editor' | 'preview' | 'git';

export interface AppSettings {
  id: 'config';
  githubToken: string;
  tabSize: 2 | 4;
  wordWrap: boolean;
  fontSize: number;
  autoSave: boolean;
  autoReloadPreview: boolean;
  activeRepoId: string | null;
}

export interface RepoRecord {
  id: string;
  owner: string;
  name: string;
  branch: string;
  lastSynced: number;
  isLocal: boolean;
  defaultBranch?: string;
  description?: string;
  private?: boolean;
  headCommitSha?: string;
}

export interface FileRecord {
  id: string; // `${repoId}:${path}`
  repoId: string;
  path: string;
  content: string;
  originalContent: string;
  sha: string;
  status: FileStatus;
  isFolderPlaceholder?: boolean;
  updatedAt?: number;
}

export interface GitHubUser {
  login: string;
  avatar_url: string;
  name: string | null;
  public_repos: number;
  total_private_repos?: number;
}

export interface GitHubRepoSummary {
  id: number;
  name: string;
  full_name: string;
  owner: { login: string; avatar_url: string };
  private: boolean;
  description: string | null;
  default_branch: string;
  updated_at: string;
  language: string | null;
}

export interface GitHubBranch {
  name: string;
  commit: { sha: string; url: string };
}

export interface ConsoleEntry {
  id: string;
  level: 'log' | 'warn' | 'error' | 'info';
  args: string[];
  timestamp: number;
}

export interface ToastMessage {
  id: string;
  message: string;
  type: 'info' | 'success' | 'error' | 'warning';
}

export interface ConflictItem {
  path: string;
  localContent: string;
  remoteContent: string;
  remoteSha: string;
}
