import JSZip from 'jszip';
import type { FileRecord } from '../types/ide';
import { makeFileId, normalizePath } from './db';

export async function exportProjectAsZip(repoName: string, files: FileRecord[]): Promise<void> {
  const zip = new JSZip();
  for (const file of files) {
    if (file.status === 'deleted' || file.isFolderPlaceholder) continue;
    zip.file(file.path, file.content);
  }
  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${repoName || 'pocketcode-project'}.zip`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const TEXT_EXTENSIONS = new Set([
  'html', 'htm', 'css', 'scss', 'sass', 'less', 'js', 'mjs', 'cjs', 'jsx',
  'ts', 'tsx', 'json', 'md', 'markdown', 'txt', 'py', 'svg', 'xml', 'yml', 'yaml',
  'env', 'gitignore', 'csv', 'sql', 'sh', 'toml', 'ini',
]);

function isLikelyTextFile(path: string): boolean {
  const name = path.split('/').pop()?.toLowerCase() || '';
  if (name.startsWith('.') && !name.includes('.', 1)) return true;
  const ext = name.includes('.') ? name.split('.').pop() || '' : '';
  return TEXT_EXTENSIONS.has(ext);
}

export async function importFilesOrZip(
  fileList: FileList,
  repoId: string
): Promise<FileRecord[]> {
  const imported: FileRecord[] = [];
  const now = Date.now();

  for (let i = 0; i < fileList.length; i++) {
    const f = fileList[i];
    if (f.name.toLowerCase().endsWith('.zip')) {
      const zip = await JSZip.loadAsync(f);
      const entries = Object.values(zip.files);
      // Detect common root folder wrapper
      const nonDirPaths = entries.filter((e) => !e.dir).map((e) => e.name);
      const firstSegments = new Set(nonDirPaths.map((p) => p.split('/')[0]));
      const stripRoot =
        firstSegments.size === 1 && nonDirPaths.every((p) => p.includes('/'));

      for (const entry of entries) {
        if (entry.dir) continue;
        let path = normalizePath(entry.name);
        if (stripRoot) {
          path = path.split('/').slice(1).join('/');
        }
        if (!path || path.startsWith('__MACOSX') || path.includes('/.git/')) continue;
        if (!isLikelyTextFile(path)) continue;
        const content = await entry.async('string');
        imported.push({
          id: makeFileId(repoId, path),
          repoId,
          path,
          content,
          originalContent: '',
          sha: '',
          status: 'added',
          updatedAt: now,
        });
      }
    } else {
      const path = normalizePath(f.name);
      const content = await f.text();
      imported.push({
        id: makeFileId(repoId, path),
        repoId,
        path,
        content,
        originalContent: '',
        sha: '',
        status: 'added',
        updatedAt: now,
      });
    }
  }

  return imported;
}
