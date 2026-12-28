import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { AppSettings, FileRecord, FileStatus, RepoRecord } from '../types/ide';

interface PocketCodeDB extends DBSchema {
  settings: {
    key: 'config';
    value: AppSettings;
  };
  repos: {
    key: string;
    value: RepoRecord;
  };
  files: {
    key: string;
    value: FileRecord;
    indexes: { 'by-repo': string };
  };
}

const DB_NAME = 'pocketcode-ide-db';
const DB_VERSION = 1;

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'config',
  githubToken: '',
  tabSize: 2,
  wordWrap: false,
  fontSize: 14,
  autoSave: true,
  autoReloadPreview: true,
  activeRepoId: 'local:pocketcode-starter',
};

let dbPromise: Promise<IDBPDatabase<PocketCodeDB>> | null = null;

export function getDB(): Promise<IDBPDatabase<PocketCodeDB>> {
  if (!dbPromise) {
    dbPromise = openDB<PocketCodeDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('repos')) {
          db.createObjectStore('repos', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('files')) {
          const fileStore = db.createObjectStore('files', { keyPath: 'id' });
          fileStore.createIndex('by-repo', 'repoId');
        }
      },
    });
  }
  return dbPromise;
}

export function makeFileId(repoId: string, path: string): string {
  return `${repoId}:${path}`;
}

export function normalizePath(path: string): string {
  return path.replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/+$/, '').replace(/\/+/g, '/');
}

export async function getSettings(): Promise<AppSettings> {
  const db = await getDB();
  const saved = await db.get('settings', 'config');
  if (!saved) {
    await db.put('settings', DEFAULT_SETTINGS);
    return { ...DEFAULT_SETTINGS };
  }
  return { ...DEFAULT_SETTINGS, ...saved };
}

export async function saveSettings(partial: Partial<AppSettings>): Promise<AppSettings> {
  const db = await getDB();
  const current = await getSettings();
  const next: AppSettings = { ...current, ...partial, id: 'config' };
  await db.put('settings', next);
  return next;
}

export async function getAllRepos(): Promise<RepoRecord[]> {
  const db = await getDB();
  return db.getAll('repos');
}

export async function getRepo(repoId: string): Promise<RepoRecord | undefined> {
  const db = await getDB();
  return db.get('repos', repoId);
}

export async function putRepo(repo: RepoRecord): Promise<void> {
  const db = await getDB();
  await db.put('repos', repo);
}

export async function deleteRepoAndFiles(repoId: string): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['repos', 'files'], 'readwrite');
  await tx.objectStore('repos').delete(repoId);
  const index = tx.objectStore('files').index('by-repo');
  const keys = await index.getAllKeys(repoId);
  await Promise.all(keys.map((k) => tx.objectStore('files').delete(k)));
  await tx.done;
}

export async function getRepoFiles(repoId: string): Promise<FileRecord[]> {
  const db = await getDB();
  const files = await db.getAllFromIndex('files', 'by-repo', repoId);
  return files.sort((a, b) => a.path.localeCompare(b.path));
}

export async function putFile(file: FileRecord): Promise<void> {
  const db = await getDB();
  await db.put('files', file);
}

export async function putFilesBulk(files: FileRecord[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('files', 'readwrite');
  await Promise.all(files.map((f) => tx.store.put(f)));
  await tx.done;
}

export async function deleteFileHard(fileId: string): Promise<void> {
  const db = await getDB();
  await db.delete('files', fileId);
}

export async function replaceRepoFiles(repoId: string, newFiles: FileRecord[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('files', 'readwrite');
  const index = tx.store.index('by-repo');
  const existingKeys = await index.getAllKeys(repoId);
  await Promise.all(existingKeys.map((k) => tx.store.delete(k)));
  await Promise.all(newFiles.map((f) => tx.store.put(f)));
  await tx.done;
}

export function computeUpdatedStatus(file: FileRecord, nextContent: string): FileStatus {
  if (file.status === 'added') return 'added';
  if (file.status === 'deleted') return 'deleted';
  return nextContent === file.originalContent ? 'clean' : 'modified';
}

const STARTER_INDEX_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>PocketCode Starter</title>
  <link rel="stylesheet" href="style.css" />
</head>
<body>
  <main class="shell">
    <header class="hero">
      <p class="eyebrow">HTML · CSS · JavaScript</p>
      <h1>Ready to code on mobile.</h1>
      <p class="lead">
        Edit this project directly in CodeMirror 6. Try typing <code>!</code> or
        <code>.card&gt;h2+p</code> then press the lightning button on the toolbar.
      </p>
    </header>

    <section class="panel" id="counter-panel">
      <div class="stat">
        <span class="label">Tap count</span>
        <strong id="count">0</strong>
      </div>
      <div class="actions">
        <button id="dec-btn" type="button">−</button>
        <button id="inc-btn" type="button" class="primary">Increment</button>
        <button id="reset-btn" type="button">Reset</button>
      </div>
    </section>

    <section class="tips">
      <h2>Quick shortcuts</h2>
      <ul>
        <li><code>!</code> + Expand — HTML5 boilerplate</li>
        <li><code>clg</code> + Expand — console.log()</li>
        <li><code>rafce</code> + Expand — React component</li>
        <li><code>flex</code> / <code>grid</code> + Expand — CSS layout</li>
      </ul>
    </section>
  </main>
  <script src="script.js"></script>
</body>
</html>
`;

const STARTER_STYLE_CSS = `:root {
  --bg: #121214;
  --surface: #1e1e22;
  --border: #323238;
  --text: #e4e4e7;
  --muted: #9ca3af;
  --accent: #007acc;
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  background: var(--bg);
  color: var(--text);
  font-family: system-ui, -apple-system, sans-serif;
  line-height: 1.5;
  padding: 24px 16px;
}

.shell {
  max-width: 560px;
  margin: 0 auto;
  display: grid;
  gap: 20px;
}

.eyebrow {
  font-size: 12px;
  color: var(--accent);
  font-weight: 600;
  margin-bottom: 6px;
}

h1 {
  font-size: 28px;
  line-height: 1.15;
  letter-spacing: -0.02em;
  margin-bottom: 10px;
}

.lead {
  color: var(--muted);
  font-size: 14px;
}

code {
  font-family: ui-monospace, SFMono-Regular, monospace;
  background: #27272a;
  color: #7dd3fc;
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 0.9em;
}

.panel,
.tips {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 18px;
}

.stat {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 16px;
}

.label {
  font-size: 13px;
  color: var(--muted);
}

#count {
  font-size: 32px;
  font-variant-numeric: tabular-nums;
  color: #fff;
}

.actions {
  display: flex;
  gap: 8px;
}

button {
  flex: 1;
  min-height: 44px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: #27272a;
  color: var(--text);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}

button.primary {
  flex: 2;
  background: var(--accent);
  border-color: var(--accent);
  color: #fff;
}

button:active {
  transform: scale(0.98);
}

.tips h2 {
  font-size: 15px;
  margin-bottom: 10px;
}

.tips ul {
  list-style: none;
  display: grid;
  gap: 8px;
  font-size: 13px;
  color: var(--muted);
}
`;

const STARTER_SCRIPT_JS = `let count = 0;

const countEl = document.getElementById('count');
const incBtn = document.getElementById('inc-btn');
const decBtn = document.getElementById('dec-btn');
const resetBtn = document.getElementById('reset-btn');

function render() {
  countEl.textContent = String(count);
}

incBtn.addEventListener('click', () => {
  count += 1;
  render();
  console.log('Counter incremented:', count);
});

decBtn.addEventListener('click', () => {
  count -= 1;
  render();
  console.log('Counter decremented:', count);
});

resetBtn.addEventListener('click', () => {
  count = 0;
  render();
  console.info('Counter reset to 0');
});

console.log('PocketCode starter initialized');
`;

const STARTER_README = `# PocketCode Starter

A clean local workspace stored offline in IndexedDB.

## Features to try
- **Auto-close tags & linked editing**: Rename \`<h1>\` to \`<h2>\` and watch the closing tag update live.
- **Emmet & Snippets**: Type \`!\`, \`.container>ul>li*3\`, \`div.card>h2+p\`, \`clg\`, \`rafce\`, \`us\`, \`ue\`, \`flex\`, or \`grid\` and tap the **Expand** button on the accessory toolbar.
- **Live Preview**: Open the Preview tab to test HTML/CSS/JS with the built-in Console.
- **GitHub Sync**: Connect a Personal Access Token in the Git tab or Settings to pull, diff, commit, and push directly to GitHub.
`;

export async function ensureStarterRepo(): Promise<RepoRecord> {
  const starterId = 'local:pocketcode-starter';
  const existing = await getRepo(starterId);
  if (existing) return existing;

  const repo: RepoRecord = {
    id: starterId,
    owner: 'local',
    name: 'pocketcode-starter',
    branch: 'main',
    lastSynced: Date.now(),
    isLocal: true,
    description: 'Offline HTML/CSS/JS starter project',
  };
  await putRepo(repo);

  const now = Date.now();
  const starterFiles: FileRecord[] = [
    {
      id: makeFileId(starterId, 'index.html'),
      repoId: starterId,
      path: 'index.html',
      content: STARTER_INDEX_HTML,
      originalContent: STARTER_INDEX_HTML,
      sha: 'local-index',
      status: 'clean',
      updatedAt: now,
    },
    {
      id: makeFileId(starterId, 'style.css'),
      repoId: starterId,
      path: 'style.css',
      content: STARTER_STYLE_CSS,
      originalContent: STARTER_STYLE_CSS,
      sha: 'local-style',
      status: 'clean',
      updatedAt: now,
    },
    {
      id: makeFileId(starterId, 'script.js'),
      repoId: starterId,
      path: 'script.js',
      content: STARTER_SCRIPT_JS,
      originalContent: STARTER_SCRIPT_JS,
      sha: 'local-script',
      status: 'clean',
      updatedAt: now,
    },
    {
      id: makeFileId(starterId, 'README.md'),
      repoId: starterId,
      path: 'README.md',
      content: STARTER_README,
      originalContent: STARTER_README,
      sha: 'local-readme',
      status: 'clean',
      updatedAt: now,
    },
  ];
  await putFilesBulk(starterFiles);
  return repo;
}

export async function createLocalProject(name: string): Promise<RepoRecord> {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '') || `project-${Date.now()}`;
  const id = `local:${slug}`;
  const repo: RepoRecord = {
    id,
    owner: 'local',
    name: slug,
    branch: 'main',
    lastSynced: Date.now(),
    isLocal: true,
    description: 'Local offline project',
  };
  await putRepo(repo);
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${slug}</title>
  <link rel="stylesheet" href="style.css" />
</head>
<body>
  <h1>${slug}</h1>
  <script src="script.js"></script>
</body>
</html>
`;
  const css = `body {\n  font-family: system-ui, sans-serif;\n  padding: 24px;\n}\n`;
  const js = `console.log('${slug} ready');\n`;
  await putFilesBulk([
    {
      id: makeFileId(id, 'index.html'),
      repoId: id,
      path: 'index.html',
      content: html,
      originalContent: html,
      sha: 'local-1',
      status: 'clean',
      updatedAt: Date.now(),
    },
    {
      id: makeFileId(id, 'style.css'),
      repoId: id,
      path: 'style.css',
      content: css,
      originalContent: css,
      sha: 'local-2',
      status: 'clean',
      updatedAt: Date.now(),
    },
    {
      id: makeFileId(id, 'script.js'),
      repoId: id,
      path: 'script.js',
      content: js,
      originalContent: js,
      sha: 'local-3',
      status: 'clean',
      updatedAt: Date.now(),
    },
  ]);
  return repo;
}
