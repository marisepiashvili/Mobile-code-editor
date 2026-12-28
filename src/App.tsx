import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Files,
  Code2,
  Play,
  GitBranch,
  Settings,
  WrapText,
  Search,
  Save,
  X,
  Undo2,
  Redo2,
  PanelRight,
  WifiOff,
  Keyboard,
} from 'lucide-react';
import type {
  AppSettings,
  ConflictItem,
  FileRecord,
  GitHubBranch,
  GitHubRepoSummary,
  GitHubUser,
  RepoRecord,
  TabId,
  ToastMessage,
} from './types/ide';
import {
  DEFAULT_SETTINGS,
  computeUpdatedStatus,
  createLocalProject,
  deleteFileHard,
  deleteRepoAndFiles,
  ensureStarterRepo,
  getAllRepos,
  getRepoFiles,
  getSettings,
  makeFileId,
  normalizePath,
  putFile,
  putFilesBulk,
  putRepo,
  replaceRepoFiles,
  saveSettings,
} from './services/db';
import {
  commitAndPushChanges,
  createBranch,
  fetchRepositoryFiles,
  listBranches,
  listUserRepos,
  pullWithConflictDetection,
  verifyGitHubToken,
} from './services/github';
import { exportProjectAsZip, importFilesOrZip } from './services/zip';
import { getLanguageLabel } from './services/emmetAndSnippets';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { CodeEditor, type CodeEditorHandle } from './components/editor/CodeEditor';
import { AccessoryToolbar } from './components/editor/AccessoryToolbar';
import { ExplorerPanel } from './components/explorer/ExplorerPanel';
import { PreviewPanel } from './components/preview/PreviewPanel';
import { GitPanel } from './components/git/GitPanel';
import { FileIcon } from './components/FileIcon';
import { PWAInstallButton } from './components/PWAInstallButton';
import { RepoModal } from './components/modals/RepoModal';
import { SettingsModal } from './components/modals/SettingsModal';
import { InputModal } from './components/modals/InputModal';
import { WelcomeScreen } from './components/home/WelcomeScreen';

interface DialogState {
  open: boolean;
  mode: 'input' | 'confirm';
  title: string;
  description?: string;
  placeholder?: string;
  initialValue?: string;
  confirmLabel?: string;
  confirmVariant?: 'primary' | 'danger';
  onConfirm: (value: string) => void;
}

const CLOSED_DIALOG: DialogState = {
  open: false,
  mode: 'input',
  title: '',
  onConfirm: () => {},
};

export default function App() {
  const isOnline = useOnlineStatus();
  const editorRef = useRef<CodeEditorHandle>(null);

  const [booted, setBooted] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [repos, setRepos] = useState<RepoRecord[]>([]);
  const [activeRepo, setActiveRepo] = useState<RepoRecord | null>(null);
  const [files, setFiles] = useState<FileRecord[]>([]);
  const [openTabIds, setOpenTabIds] = useState<string[]>([]);
  const [activeFileId, setActiveFileId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>('editor');
  const [showWelcome, setShowWelcome] = useState(true);
  const [desktopSidebar, setDesktopSidebar] = useState<'explorer' | 'git'>('explorer');
  const [desktopPreviewOpen, setDesktopPreviewOpen] = useState(true);
  const [showAccessoryDesktop, setShowAccessoryDesktop] = useState(false);

  const [cursorPos, setCursorPos] = useState({ line: 1, col: 1 });
  const [editorFocused, setEditorFocused] = useState(false);
  const [dirtyUnsavedIds, setDirtyUnsavedIds] = useState<Set<string>>(new Set());

  // Keyboard & visualViewport handling for iOS Safari / Android Chrome
  const [viewportHeight, setViewportHeight] = useState<number | null>(null);
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  // GitHub state
  const [githubUser, setGithubUser] = useState<GitHubUser | null>(null);
  const [githubRepos, setGithubRepos] = useState<GitHubRepoSummary[]>([]);
  const [branches, setBranches] = useState<GitHubBranch[]>([]);
  const [conflicts, setConflicts] = useState<ConflictItem[]>([]);
  const [isLoadingRepos, setIsLoadingRepos] = useState(false);
  const [isGitBusy, setIsGitBusy] = useState(false);
  const [syncStatusText, setSyncStatusText] = useState('');

  // Modals & Toasts
  const [repoModalOpen, setRepoModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [dialog, setDialog] = useState<DialogState>(CLOSED_DIALOG);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const saveTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const showToast = useCallback((message: string, type: ToastMessage['type'] = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  // Track visualViewport for exact virtual keyboard clearance on mobile
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const handleResize = () => {
      const h = Math.round(vv.height);
      const isKb = window.innerHeight - h > 130;
      setKeyboardOpen(isKb);
      setViewportHeight(isKb ? h : null);
    };
    handleResize();
    vv.addEventListener('resize', handleResize);
    vv.addEventListener('scroll', handleResize);
    return () => {
      vv.removeEventListener('resize', handleResize);
      vv.removeEventListener('scroll', handleResize);
    };
  }, []);

  const loadRepoWorkspace = useCallback(async (repo: RepoRecord) => {
    const repoFiles = await getRepoFiles(repo.id);
    setActiveRepo(repo);
    setFiles(repoFiles);
    setConflicts([]);

    const defaultEntry =
      repoFiles.find((f) => f.path === 'index.html' && f.status !== 'deleted') ||
      repoFiles.find((f) => !f.isFolderPlaceholder && f.status !== 'deleted');
    if (defaultEntry) {
      setOpenTabIds([defaultEntry.id]);
      setActiveFileId(defaultEntry.id);
    } else {
      setOpenTabIds([]);
      setActiveFileId(null);
    }
    setDirtyUnsavedIds(new Set());
  }, []);

  // Boot IndexedDB + restore last workspace & GitHub session
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const savedSettings = await getSettings();
        await ensureStarterRepo();
        const allRepos = await getAllRepos();
        if (cancelled) return;
        setSettings(savedSettings);
        setRepos(allRepos);

        const targetRepo =
          allRepos.find((r) => r.id === savedSettings.activeRepoId) || allRepos[0];
        if (targetRepo) {
          await loadRepoWorkspace(targetRepo);
        }

        if (savedSettings.githubToken && navigator.onLine) {
          try {
            const user = await verifyGitHubToken(savedSettings.githubToken);
            if (!cancelled) {
              setGithubUser(user);
              listUserRepos(savedSettings.githubToken)
                .then((list) => !cancelled && setGithubRepos(list))
                .catch(() => {});
            }
          } catch {
            // Token may be expired or offline
          }
        }
      } finally {
        if (!cancelled) setBooted(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadRepoWorkspace]);

  // Load branches when switching to a GitHub repo
  useEffect(() => {
    if (!activeRepo || activeRepo.isLocal || !settings.githubToken || !isOnline) {
      setBranches([]);
      return;
    }
    let cancelled = false;
    listBranches(settings.githubToken, activeRepo.owner, activeRepo.name)
      .then((b) => {
        if (!cancelled) setBranches(b);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeRepo, settings.githubToken, isOnline]);

  const activeFile = useMemo(
    () => files.find((f) => f.id === activeFileId) || null,
    [files, activeFileId]
  );

  const openTabs = useMemo(
    () =>
      openTabIds
        .map((id) => files.find((f) => f.id === id))
        .filter((f): f is FileRecord => !!f && f.status !== 'deleted'),
    [openTabIds, files]
  );

  const changeCount = useMemo(
    () => files.filter((f) => !f.isFolderPlaceholder && f.status !== 'clean').length,
    [files]
  );

  const handleUpdateSettings = useCallback(async (partial: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
    await saveSettings(partial);
  }, []);

  const handleSelectFile = useCallback((file: FileRecord) => {
    setOpenTabIds((prev) => (prev.includes(file.id) ? prev : [...prev, file.id]));
    setActiveFileId(file.id);
    setActiveTab('editor');
  }, []);

  const handleCloseTab = useCallback(
    (fileId: string) => {
      setOpenTabIds((prev) => {
        const next = prev.filter((id) => id !== fileId);
        if (activeFileId === fileId) {
          setActiveFileId(next[next.length - 1] || null);
        }
        return next;
      });
    },
    [activeFileId]
  );

  const persistFile = useCallback(async (file: FileRecord) => {
    await putFile(file);
    setDirtyUnsavedIds((prev) => {
      if (!prev.has(file.id)) return prev;
      const next = new Set(prev);
      next.delete(file.id);
      return next;
    });
  }, []);

  const handleFileContentChange = useCallback(
    (fileId: string, nextContent: string) => {
      let updatedFile: FileRecord | null = null;
      setFiles((prev) =>
        prev.map((f) => {
          if (f.id !== fileId) return f;
          const status = computeUpdatedStatus(f, nextContent);
          updatedFile = { ...f, content: nextContent, status, updatedAt: Date.now() };
          return updatedFile;
        })
      );

      setDirtyUnsavedIds((prev) => {
        const next = new Set(prev);
        next.add(fileId);
        return next;
      });

      if (settings.autoSave) {
        const existingTimer = saveTimersRef.current.get(fileId);
        if (existingTimer) clearTimeout(existingTimer);
        saveTimersRef.current.set(
          fileId,
          setTimeout(() => {
            if (updatedFile) {
              persistFile(updatedFile).catch(() => {});
            }
          }, 350)
        );
      }
    },
    [settings.autoSave, persistFile]
  );

  const handleSaveActiveFile = useCallback(async () => {
    if (!activeFile) return;
    await persistFile(activeFile);
    showToast(`Saved ${activeFile.path}`, 'success');
  }, [activeFile, persistFile, showToast]);

  // Explorer operations
  const handleCreateFile = useCallback(
    (parentDir?: string) => {
      if (!activeRepo) return;
      const prefix = parentDir ? `${parentDir}/` : '';
      setDialog({
        open: true,
        mode: 'input',
        title: 'New File',
        placeholder: `${prefix}index.html`,
        initialValue: prefix,
        confirmLabel: 'Create',
        onConfirm: async (rawName) => {
          const cleanPath = normalizePath(rawName);
          if (!cleanPath) return;
          const id = makeFileId(activeRepo.id, cleanPath);
          const existing = files.find((f) => f.id === id && f.status !== 'deleted');
          if (existing) {
            showToast('A file with that path already exists.', 'warning');
            return;
          }
          const newFile: FileRecord = {
            id,
            repoId: activeRepo.id,
            path: cleanPath,
            content: '',
            originalContent: '',
            sha: '',
            status: 'added',
            updatedAt: Date.now(),
          };
          await putFile(newFile);
          setFiles((prev) =>
            [...prev.filter((f) => f.id !== id), newFile].sort((a, b) =>
              a.path.localeCompare(b.path)
            )
          );
          handleSelectFile(newFile);
          showToast(`Created ${cleanPath}`, 'success');
        },
      });
    },
    [activeRepo, files, handleSelectFile, showToast]
  );

  const handleCreateFolder = useCallback(
    (parentDir?: string) => {
      if (!activeRepo) return;
      const prefix = parentDir ? `${parentDir}/` : '';
      setDialog({
        open: true,
        mode: 'input',
        title: 'New Folder',
        placeholder: `${prefix}components`,
        initialValue: prefix,
        confirmLabel: 'Create',
        onConfirm: async (rawName) => {
          const cleanPath = normalizePath(rawName);
          if (!cleanPath) return;
          const id = makeFileId(activeRepo.id, `${cleanPath}/.gitkeep`);
          const folderPlaceholder: FileRecord = {
            id: makeFileId(activeRepo.id, `__folder__:${cleanPath}`),
            repoId: activeRepo.id,
            path: cleanPath,
            content: '',
            originalContent: '',
            sha: '',
            status: 'clean',
            isFolderPlaceholder: true,
            updatedAt: Date.now(),
          };
          await putFile(folderPlaceholder);
          setFiles((prev) =>
            [...prev.filter((f) => f.id !== folderPlaceholder.id && f.id !== id), folderPlaceholder].sort(
              (a, b) => a.path.localeCompare(b.path)
            )
          );
          showToast(`Created folder ${cleanPath}`, 'success');
        },
      });
    },
    [activeRepo, showToast]
  );

  const handleRenameFile = useCallback(
    (file: FileRecord) => {
      if (!activeRepo) return;
      setDialog({
        open: true,
        mode: 'input',
        title: 'Rename File',
        initialValue: file.path,
        confirmLabel: 'Rename',
        onConfirm: async (rawNewPath) => {
          const nextPath = normalizePath(rawNewPath);
          if (!nextPath || nextPath === file.path) return;
          const newId = makeFileId(activeRepo.id, nextPath);
          if (files.some((f) => f.id === newId && f.status !== 'deleted')) {
            showToast('A file with that name already exists.', 'warning');
            return;
          }

          const created: FileRecord = {
            id: newId,
            repoId: activeRepo.id,
            path: nextPath,
            content: file.content,
            originalContent: '',
            sha: '',
            status: 'added',
            updatedAt: Date.now(),
          };

          if (file.status === 'added' || activeRepo.isLocal) {
            await deleteFileHard(file.id);
            await putFile(created);
            setFiles((prev) =>
              [...prev.filter((f) => f.id !== file.id), created].sort((a, b) =>
                a.path.localeCompare(b.path)
              )
            );
          } else {
            const deletedOld: FileRecord = { ...file, status: 'deleted', updatedAt: Date.now() };
            await putFilesBulk([deletedOld, created]);
            setFiles((prev) =>
              [...prev.filter((f) => f.id !== file.id), deletedOld, created].sort((a, b) =>
                a.path.localeCompare(b.path)
              )
            );
          }

          setOpenTabIds((prev) => prev.map((id) => (id === file.id ? newId : id)));
          if (activeFileId === file.id) setActiveFileId(newId);
          showToast(`Renamed to ${nextPath}`, 'success');
        },
      });
    },
    [activeRepo, files, activeFileId, showToast]
  );

  const handleDeleteFile = useCallback(
    (file: FileRecord) => {
      if (!activeRepo) return;
      setDialog({
        open: true,
        mode: 'confirm',
        title: 'Delete File',
        description: `Are you sure you want to delete "${file.path}"?`,
        confirmLabel: 'Delete',
        confirmVariant: 'danger',
        onConfirm: async () => {
          if (file.status === 'added' || activeRepo.isLocal || !file.sha) {
            await deleteFileHard(file.id);
            setFiles((prev) => prev.filter((f) => f.id !== file.id));
          } else {
            const marked: FileRecord = { ...file, status: 'deleted', updatedAt: Date.now() };
            await putFile(marked);
            setFiles((prev) => prev.map((f) => (f.id === file.id ? marked : f)));
          }
          handleCloseTab(file.id);
          showToast(`Deleted ${file.path}`, 'info');
        },
      });
    },
    [activeRepo, handleCloseTab, showToast]
  );

  const handleDeleteFolder = useCallback(
    (folderPath: string) => {
      if (!activeRepo) return;
      setDialog({
        open: true,
        mode: 'confirm',
        title: 'Delete Folder',
        description: `Delete "${folderPath}" and all files inside it?`,
        confirmLabel: 'Delete',
        confirmVariant: 'danger',
        onConfirm: async () => {
          const targets = files.filter(
            (f) => f.path === folderPath || f.path.startsWith(`${folderPath}/`)
          );
          const toHardDelete: string[] = [];
          const toMarkDeleted: FileRecord[] = [];
          for (const f of targets) {
            if (f.isFolderPlaceholder || f.status === 'added' || activeRepo.isLocal || !f.sha) {
              toHardDelete.push(f.id);
            } else {
              toMarkDeleted.push({ ...f, status: 'deleted', updatedAt: Date.now() });
            }
          }
          await Promise.all(toHardDelete.map((id) => deleteFileHard(id)));
          if (toMarkDeleted.length > 0) await putFilesBulk(toMarkDeleted);
          const deletedSet = new Set(toHardDelete);
          const markedMap = new Map(toMarkDeleted.map((m) => [m.id, m]));
          setFiles((prev) =>
            prev
              .filter((f) => !deletedSet.has(f.id))
              .map((f) => markedMap.get(f.id) || f)
          );
          setOpenTabIds((prev) =>
            prev.filter((id) => !deletedSet.has(id) && !markedMap.has(id))
          );
          if (activeFileId && (deletedSet.has(activeFileId) || markedMap.has(activeFileId))) {
            setActiveFileId(null);
          }
          showToast(`Deleted folder ${folderPath}`, 'info');
        },
      });
    },
    [activeRepo, files, activeFileId, showToast]
  );

  const handleExportZip = useCallback(async () => {
    if (!activeRepo) return;
    try {
      await exportProjectAsZip(activeRepo.name, files);
      showToast(`Exported ${activeRepo.name}.zip`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Export failed', 'error');
    }
  }, [activeRepo, files, showToast]);

  const handleImportFiles = useCallback(
    async (fileList: FileList) => {
      if (!activeRepo) return;
      try {
        const imported = await importFilesOrZip(fileList, activeRepo.id);
        if (imported.length === 0) {
          showToast('No supported text files found to import.', 'warning');
          return;
        }
        await putFilesBulk(imported);
        setFiles((prev) => {
          const map = new Map(prev.map((f) => [f.id, f]));
          for (const item of imported) {
            const existing = map.get(item.id);
            if (existing && existing.sha) {
              map.set(item.id, {
                ...existing,
                content: item.content,
                status: computeUpdatedStatus(existing, item.content),
                updatedAt: Date.now(),
              });
            } else {
              map.set(item.id, item);
            }
          }
          return Array.from(map.values()).sort((a, b) => a.path.localeCompare(b.path));
        });
        showToast(`Imported ${imported.length} file${imported.length === 1 ? '' : 's'}`, 'success');
        if (imported[0]) {
          setOpenTabIds((prev) => (prev.includes(imported[0].id) ? prev : [...prev, imported[0].id]));
          setActiveFileId(imported[0].id);
        }
        setShowWelcome(false);
        setActiveTab('editor');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Import failed', 'error');
      }
    },
    [activeRepo, showToast]
  );

  // GitHub handlers
  const handleSaveToken = useCallback(
    async (token: string) => {
      if (!token) {
        setGithubUser(null);
        setGithubRepos([]);
        await handleUpdateSettings({ githubToken: '' });
        return;
      }
      try {
        const user = await verifyGitHubToken(token);
        setGithubUser(user);
        await handleUpdateSettings({ githubToken: token });
        showToast(`Connected as ${user.login}`, 'success');
        setIsLoadingRepos(true);
        try {
          const list = await listUserRepos(token);
          setGithubRepos(list);
        } finally {
          setIsLoadingRepos(false);
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Invalid GitHub token', 'error');
        throw err;
      }
    },
    [handleUpdateSettings, showToast]
  );

  const handleDisconnectGitHub = useCallback(async () => {
    setGithubUser(null);
    setGithubRepos([]);
    setBranches([]);
    await handleUpdateSettings({ githubToken: '' });
    showToast('GitHub disconnected', 'info');
  }, [handleUpdateSettings, showToast]);

  const handleRefreshGitHubRepos = useCallback(async () => {
    if (!settings.githubToken) return;
    setIsLoadingRepos(true);
    try {
      const list = await listUserRepos(settings.githubToken);
      setGithubRepos(list);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load repositories', 'error');
    } finally {
      setIsLoadingRepos(false);
    }
  }, [settings.githubToken, showToast]);

  const handleCloneGitHubRepo = useCallback(
    async (ghRepo: GitHubRepoSummary, targetBranch?: string) => {
      if (!settings.githubToken) return;
      setIsGitBusy(true);
      const branch = targetBranch || ghRepo.default_branch;
      setSyncStatusText(`Loading ${ghRepo.full_name}...`);
      try {
        const { repo, files: loadedFiles, truncated } = await fetchRepositoryFiles(
          settings.githubToken,
          ghRepo.owner.login,
          ghRepo.name,
          branch,
          (loaded, total) => setSyncStatusText(`Syncing files ${loaded}/${total}...`)
        );
        repo.description = ghRepo.description || undefined;
        repo.private = ghRepo.private;
        repo.defaultBranch = ghRepo.default_branch;
        await putRepo(repo);
        await replaceRepoFiles(repo.id, loadedFiles);
        const allRepos = await getAllRepos();
        setRepos(allRepos);
        await handleUpdateSettings({ activeRepoId: repo.id });
        await loadRepoWorkspace(repo);
        setShowWelcome(false);
        setActiveTab('editor');
        showToast(
          truncated
            ? `Loaded ${loadedFiles.length} files (repo tree truncated)`
            : `Loaded ${ghRepo.full_name} (${loadedFiles.length} files)`,
          truncated ? 'warning' : 'success'
        );
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to load repository', 'error');
      } finally {
        setIsGitBusy(false);
        setSyncStatusText('');
      }
    },
    [settings.githubToken, handleUpdateSettings, loadRepoWorkspace, showToast]
  );

  const handleSwitchBranch = useCallback(
    async (branchName: string) => {
      if (!activeRepo || activeRepo.isLocal || !settings.githubToken) return;
      if (changeCount > 0) {
        showToast('Commit or revert changes before switching branches.', 'warning');
        return;
      }
      setIsGitBusy(true);
      setSyncStatusText(`Switching to ${branchName}...`);
      try {
        const { repo, files: loadedFiles } = await fetchRepositoryFiles(
          settings.githubToken,
          activeRepo.owner,
          activeRepo.name,
          branchName,
          (l, t) => setSyncStatusText(`Loading ${branchName} (${l}/${t})...`)
        );
        repo.description = activeRepo.description;
        repo.private = activeRepo.private;
        repo.defaultBranch = activeRepo.defaultBranch;
        await putRepo(repo);
        await replaceRepoFiles(repo.id, loadedFiles);
        setRepos(await getAllRepos());
        await loadRepoWorkspace(repo);
        showToast(`Switched to branch ${branchName}`, 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Branch switch failed', 'error');
      } finally {
        setIsGitBusy(false);
        setSyncStatusText('');
      }
    },
    [activeRepo, settings.githubToken, changeCount, loadRepoWorkspace, showToast]
  );

  const handleCreateBranch = useCallback(() => {
    if (!activeRepo || activeRepo.isLocal || !settings.githubToken || !activeRepo.headCommitSha) return;
    setDialog({
      open: true,
      mode: 'input',
      title: 'Create Branch',
      description: `Branch from ${activeRepo.branch}`,
      placeholder: 'feature/mobile-nav',
      confirmLabel: 'Create Branch',
      onConfirm: async (name) => {
        const clean = name.trim().replace(/\s+/g, '-');
        if (!clean) return;
        setIsGitBusy(true);
        try {
          await createBranch(
            settings.githubToken,
            activeRepo.owner,
            activeRepo.name,
            clean,
            activeRepo.headCommitSha!
          );
          const updatedBranches = await listBranches(
            settings.githubToken,
            activeRepo.owner,
            activeRepo.name
          );
          setBranches(updatedBranches);
          const updatedRepo = { ...activeRepo, branch: clean };
          await putRepo(updatedRepo);
          setActiveRepo(updatedRepo);
          showToast(`Created and switched to ${clean}`, 'success');
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Failed to create branch', 'error');
        } finally {
          setIsGitBusy(false);
        }
      },
    });
  }, [activeRepo, settings.githubToken, showToast]);

  const handlePull = useCallback(async () => {
    if (!activeRepo || activeRepo.isLocal || !settings.githubToken) return;
    if (!isOnline) {
      showToast('You are offline. Cannot pull from GitHub.', 'warning');
      return;
    }
    setIsGitBusy(true);
    setSyncStatusText('Fetching remote changes...');
    try {
      const result = await pullWithConflictDetection(
        settings.githubToken,
        activeRepo,
        files,
        (l, t) => setSyncStatusText(t > 0 ? `Pulling ${l}/${t}...` : 'Up to date')
      );
      await replaceRepoFiles(activeRepo.id, result.updatedFiles);
      const updatedRepo = {
        ...activeRepo,
        headCommitSha: result.newHeadSha,
        lastSynced: Date.now(),
      };
      await putRepo(updatedRepo);
      setActiveRepo(updatedRepo);
      setFiles(result.updatedFiles);
      setConflicts(result.conflicts);
      if (result.conflicts.length > 0) {
        showToast(
          `Pull completed with ${result.conflicts.length} conflict(s). Resolve in Git tab.`,
          'warning'
        );
      } else if (result.changedCount === 0) {
        showToast('Already up to date.', 'info');
      } else {
        showToast(`Pulled ${result.changedCount} updated file(s).`, 'success');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Pull failed', 'error');
    } finally {
      setIsGitBusy(false);
      setSyncStatusText('');
    }
  }, [activeRepo, settings.githubToken, isOnline, files, showToast]);

  const handleResolveConflict = useCallback(
    async (conflict: ConflictItem, choice: 'local' | 'remote') => {
      if (!activeRepo) return;
      const target = files.find((f) => f.path === conflict.path);
      if (!target) return;
      const resolved: FileRecord =
        choice === 'remote'
          ? {
              ...target,
              content: conflict.remoteContent,
              originalContent: conflict.remoteContent,
              sha: conflict.remoteSha,
              status: 'clean',
              updatedAt: Date.now(),
            }
          : {
              ...target,
              originalContent: conflict.remoteContent,
              sha: conflict.remoteSha,
              status: target.content === conflict.remoteContent ? 'clean' : 'modified',
              updatedAt: Date.now(),
            };
      await putFile(resolved);
      setFiles((prev) => prev.map((f) => (f.id === resolved.id ? resolved : f)));
      setConflicts((prev) => prev.filter((c) => c.path !== conflict.path));
      showToast(`Resolved ${conflict.path} (${choice})`, 'success');
    },
    [activeRepo, files, showToast]
  );

  const handleCommitAndPush = useCallback(
    async (message: string) => {
      if (!activeRepo || activeRepo.isLocal || !settings.githubToken) return;
      const changed = files.filter((f) => !f.isFolderPlaceholder && f.status !== 'clean');
      if (changed.length === 0) return;

      setIsGitBusy(true);
      setSyncStatusText(`Pushing ${changed.length} file(s)...`);
      try {
        const { commitSha, committedBlobs } = await commitAndPushChanges(
          settings.githubToken,
          activeRepo,
          changed,
          message
        );
        const deletedIds = new Set<string>();
        const updatedFiles: FileRecord[] = [];
        for (const f of files) {
          if (f.status === 'deleted') {
            deletedIds.add(f.id);
          } else if (committedBlobs.has(f.path)) {
            updatedFiles.push({
              ...f,
              originalContent: f.content,
              sha: committedBlobs.get(f.path)!,
              status: 'clean',
              updatedAt: Date.now(),
            });
          } else {
            updatedFiles.push(f);
          }
        }
        await Promise.all(Array.from(deletedIds).map((id) => deleteFileHard(id)));
        await putFilesBulk(updatedFiles);
        const updatedRepo = {
          ...activeRepo,
          headCommitSha: commitSha,
          lastSynced: Date.now(),
        };
        await putRepo(updatedRepo);
        setActiveRepo(updatedRepo);
        setFiles(updatedFiles);
        setOpenTabIds((prev) => prev.filter((id) => !deletedIds.has(id)));
        showToast(`Pushed commit ${commitSha.slice(0, 7)} to ${activeRepo.branch}`, 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Commit & Push failed', 'error');
      } finally {
        setIsGitBusy(false);
        setSyncStatusText('');
      }
    },
    [activeRepo, settings.githubToken, files, showToast]
  );

  const handleRevertFile = useCallback(
    async (file: FileRecord) => {
      if (file.status === 'added') {
        await deleteFileHard(file.id);
        setFiles((prev) => prev.filter((f) => f.id !== file.id));
        handleCloseTab(file.id);
      } else {
        const reverted: FileRecord = {
          ...file,
          content: file.originalContent,
          status: 'clean',
          updatedAt: Date.now(),
        };
        await putFile(reverted);
        setFiles((prev) => prev.map((f) => (f.id === file.id ? reverted : f)));
      }
      showToast(`Reverted ${file.path}`, 'info');
    },
    [handleCloseTab, showToast]
  );

  const handleCreateLocalProject = useCallback(() => {
    setRepoModalOpen(false);
    setDialog({
      open: true,
      mode: 'input',
      title: 'New Local Project',
      placeholder: 'my-web-app',
      confirmLabel: 'Create Project',
      onConfirm: async (name) => {
        const repo = await createLocalProject(name);
        setRepos(await getAllRepos());
        await handleUpdateSettings({ activeRepoId: repo.id });
        await loadRepoWorkspace(repo);
        setShowWelcome(false);
        setActiveTab('editor');
        showToast(`Created project ${repo.name}`, 'success');
      },
    });
  }, [handleUpdateSettings, loadRepoWorkspace, showToast]);

  const handleSelectLocalRepo = useCallback(
    async (repo: RepoRecord) => {
      await handleUpdateSettings({ activeRepoId: repo.id });
      await loadRepoWorkspace(repo);
      setShowWelcome(false);
      setActiveTab('editor');
    },
    [handleUpdateSettings, loadRepoWorkspace]
  );

  const handleDeleteLocalRepo = useCallback(
    (repo: RepoRecord) => {
      setDialog({
        open: true,
        mode: 'confirm',
        title: 'Remove Project',
        description: `Remove "${repo.name}" from this device? (Remote GitHub repos are not affected.)`,
        confirmLabel: 'Remove',
        confirmVariant: 'danger',
        onConfirm: async () => {
          await deleteRepoAndFiles(repo.id);
          const remaining = await getAllRepos();
          setRepos(remaining);
          if (activeRepo?.id === repo.id && remaining.length > 0) {
            await handleUpdateSettings({ activeRepoId: remaining[0].id });
            await loadRepoWorkspace(remaining[0]);
          }
          showToast(`Removed ${repo.name}`, 'info');
        },
      });
    },
    [activeRepo, handleUpdateSettings, loadRepoWorkspace, showToast]
  );

  const handleRefreshExplorer = useCallback(async () => {
    if (!activeRepo) return;
    if (!activeRepo.isLocal && settings.githubToken && isOnline) {
      await handlePull();
    } else {
      const refreshed = await getRepoFiles(activeRepo.id);
      setFiles(refreshed);
      showToast('Explorer refreshed', 'info');
    }
  }, [activeRepo, settings.githubToken, isOnline, handlePull, showToast]);

  // Editor Pane (reused on both mobile & desktop)
  const renderEditorPane = (isDesktop: boolean) => (
    <div className="flex flex-col h-full min-w-0 bg-[#0F1115] overflow-hidden">
      {/* Open Tabs & Editor Actions */}
      <div className="flex items-center justify-between h-[42px] bg-[#14171D] border-b border-white/[0.07] shrink-0">
        <div className="flex items-center h-full overflow-x-auto no-scrollbar flex-1 min-w-0">
          {openTabs.map((tabFile) => {
            const name = tabFile.path.split('/').pop() || tabFile.path;
            const isActive = tabFile.id === activeFileId;
            const isUnsaved = dirtyUnsavedIds.has(tabFile.id);
            return (
              <div
                key={tabFile.id}
                className={`flex items-center h-full border-r border-white/[0.07] shrink-0 max-w-[170px] ${
                  isActive
                    ? 'bg-[#0F1115] text-white border-t-2 border-t-[#5B9CF6]'
                    : 'bg-[#1C2029] text-[#8B92A5] hover:bg-[#14171D]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveFileId(tabFile.id)}
                  className="flex items-center gap-1.5 h-full pl-2.5 pr-1 min-w-0 text-xs cursor-pointer"
                >
                  <FileIcon name={name} className="w-3.5 h-3.5 shrink-0" />
                  <span
                    className={`truncate ${
                      tabFile.status === 'modified'
                        ? 'text-[#E6C07B]'
                        : tabFile.status === 'added'
                        ? 'text-[#6FD094]'
                        : ''
                    }`}
                  >
                    {name}
                  </span>
                  {isUnsaved && (
                    <span className="text-[#E6E8EE] text-[10px] font-bold shrink-0" title="Unsaved">
                      *
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleCloseTab(tabFile.id)}
                  aria-label={`Close ${name}`}
                  className="flex items-center justify-center w-7 h-full hover:bg-[#232834] text-[#8B92A5] hover:text-[#E6E8EE] shrink-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>

        {/* Editor quick controls */}
        <div className="flex items-center gap-0.5 px-1 border-l border-white/[0.07] bg-[#14171D] shrink-0">
          <button
            type="button"
            onClick={() => editorRef.current?.undo()}
            title="Undo"
            aria-label="Undo"
            className="flex items-center justify-center w-8 h-8 rounded hover:bg-[#232834] text-[#B4BAC9] cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => editorRef.current?.redo()}
            title="Redo"
            aria-label="Redo"
            className="flex items-center justify-center w-8 h-8 rounded hover:bg-[#232834] text-[#B4BAC9] cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleUpdateSettings({ wordWrap: !settings.wordWrap })}
            title={`Word Wrap ${settings.wordWrap ? 'ON' : 'OFF'}`}
            aria-label="Toggle word wrap"
            className={`flex items-center justify-center w-8 h-8 rounded cursor-pointer ${
              settings.wordWrap
                ? 'bg-[#5B9CF6]/20 text-white'
                : 'hover:bg-[#232834] text-[#B4BAC9]'
            }`}
          >
            <WrapText className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => editorRef.current?.openSearch()}
            title="Find & Replace"
            aria-label="Find and Replace"
            className="flex items-center justify-center w-8 h-8 rounded hover:bg-[#232834] text-[#B4BAC9] cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleSaveActiveFile}
            title="Save file"
            aria-label="Save file"
            className="flex items-center justify-center w-8 h-8 rounded hover:bg-[#232834] text-[#B4BAC9] cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
          </button>
          {isDesktop && (
            <>
              <button
                type="button"
                onClick={() => setShowAccessoryDesktop((v) => !v)}
                title="Toggle Snippet & Symbol Toolbar"
                aria-label="Toggle symbol toolbar"
                className={`flex items-center justify-center w-8 h-8 rounded cursor-pointer ${
                  showAccessoryDesktop
                    ? 'bg-[#5B9CF6]/20 text-white'
                    : 'hover:bg-[#232834] text-[#B4BAC9]'
                }`}
              >
                <Keyboard className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setDesktopPreviewOpen((v) => !v)}
                title="Toggle Live Preview pane"
                aria-label="Toggle Live Preview"
                className={`flex items-center justify-center w-8 h-8 rounded cursor-pointer ${
                  desktopPreviewOpen
                    ? 'bg-[#5B9CF6]/20 text-white'
                    : 'hover:bg-[#232834] text-[#B4BAC9]'
                }`}
              >
                <Play className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Editor Surface */}
      <div className="flex-1 min-h-0 relative overflow-hidden">
        {activeFile ? (
          <CodeEditor
            ref={editorRef}
            fileId={activeFile.id}
            path={activeFile.path}
            value={activeFile.content}
            tabSize={settings.tabSize}
            fontSize={settings.fontSize}
            wordWrap={settings.wordWrap}
            onChange={(val) => handleFileContentChange(activeFile.id, val)}
            onSave={handleSaveActiveFile}
            onCursorChange={(line, col) => setCursorPos({ line, col })}
            onFocusChange={setEditorFocused}
            onFormatted={() => showToast('Formatted document', 'info')}
            onError={(msg) => showToast(msg, 'warning')}
          />
        ) : (
          <div className="h-full flex flex-col items-center justify-center px-6 text-center space-y-3">
            <Code2 className="w-10 h-10 text-[#2A303E]" />
            <div className="text-sm text-[#8B92A5]">Open a file from Explorer or create a new one.</div>
            <button
              type="button"
              onClick={() => handleCreateFile()}
              className="min-h-[40px] px-4 rounded-lg bg-[#5B9CF6] hover:bg-[#74AEFF] text-xs font-semibold text-[#0B0E14] cursor-pointer"
            >
              New File
            </button>
          </div>
        )}
      </div>

      {/* Accessory Toolbar (Always visible on mobile editor, toggleable on desktop) */}
      {activeFile && (!isDesktop || showAccessoryDesktop) && (
        <AccessoryToolbar editorRef={editorRef} />
      )}

      {/* Compact editor position footer (desktop) */}
      {isDesktop && activeFile && (
        <div className="h-[24px] px-3 bg-[#14171D] border-t border-white/[0.06] text-[#8B92A5] text-[11px] font-mono flex items-center justify-between shrink-0 tabular-nums">
          <div className="flex items-center gap-3">
            <span className="text-[#B4BAC9]">{activeRepo?.branch || 'main'}</span>
            <span>{getLanguageLabel(activeFile.path)}</span>
          </div>
          <div className="flex items-center gap-3">
            <span>
              Ln {cursorPos.line}, Col {cursorPos.col}
            </span>
            <span>Spaces: {settings.tabSize}</span>
          </div>
        </div>
      )}
    </div>
  );

  if (!booted) {
    return (
      <div className="h-[100dvh] flex items-center justify-center bg-[#0F1115] text-[#8B92A5] font-mono text-sm">
        Loading PocketCode...
      </div>
    );
  }

  return (
    <div
      className="flex flex-col w-full bg-[#0F1115] text-[#E6E8EE] overflow-hidden"
      style={{ height: viewportHeight ? `${viewportHeight}px` : '100dvh' }}
    >
      {/* Top App Bar (compact, single-line) */}
      <header className="flex items-center justify-between gap-3 px-3.5 h-[48px] bg-[#14171D]/90 backdrop-blur-md border-b border-white/[0.07] shrink-0 pt-safe">
        <button
          type="button"
          onClick={() => setShowWelcome(true)}
          title="Return to Home"
          className="flex items-center gap-2 min-w-0 min-h-[36px] px-1.5 -ml-1.5 rounded hover:bg-[#232834] cursor-pointer transition-colors"
        >
          <img
            src="/icon.svg"
            alt=""
            className="w-5 h-5 shrink-0 rounded-sm"
            aria-hidden="true"
          />
          <span className="text-sm font-semibold tracking-tight text-[#E6E8EE] whitespace-nowrap shrink-0">
            PocketCode
          </span>
        </button>

        {!showWelcome && (
          <button
            type="button"
            onClick={() => setRepoModalOpen(true)}
            className="hidden sm:flex items-center gap-1.5 min-h-[30px] px-2.5 rounded hover:bg-[#232834] text-xs font-mono text-[#B4BAC9] truncate max-w-[260px] cursor-pointer"
          >
            <GitBranch className="w-3.5 h-3.5 text-[#5B9CF6] shrink-0" />
            <span className="truncate">
              {activeRepo ? (activeRepo.isLocal ? activeRepo.name : `${activeRepo.owner}/${activeRepo.name}`) : 'Projects'}
            </span>
          </button>
        )}

        <div className="flex items-center gap-1.5 shrink-0">
          {!isOnline && (
            <span
              className="flex items-center gap-1 text-xs text-[#E6C07B] pr-1 whitespace-nowrap"
              title="Offline mode — edits saved locally"
            >
              <WifiOff className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xs:inline">Offline</span>
            </span>
          )}
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={() => setSettingsModalOpen(true)}
            aria-label="Settings"
            title="Settings"
            className="flex items-center justify-center w-9 h-9 rounded hover:bg-[#232834] text-[#B4BAC9] cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Workspace or Welcome Home Screen */}
      {showWelcome ? (
        <WelcomeScreen
          repos={repos}
          activeRepo={activeRepo}
          githubUser={githubUser}
          githubRepos={githubRepos}
          isOnline={isOnline}
          isBusy={isGitBusy}
          onOpenRepo={handleSelectLocalRepo}
          onContinueActive={() => {
            setShowWelcome(false);
            setActiveTab('editor');
          }}
          onCreateProject={handleCreateLocalProject}
          onImportFiles={handleImportFiles}
          onDeleteRepo={handleDeleteLocalRepo}
          onConnectGitHub={() => {
            setShowWelcome(false);
            setActiveTab('git');
            setDesktopSidebar('git');
          }}
          onBrowseGitHubRepos={() => setRepoModalOpen(true)}
          onCloneGitHubRepo={(r) => handleCloneGitHubRepo(r)}
        />
      ) : (
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Desktop VS Code Multi-Pane Layout (>= 1024px) */}
        <div className="hidden lg:flex w-full h-full min-h-0">
          {/* Activity Bar */}
          <aside className="w-[50px] bg-[#111419] border-r border-white/[0.07] flex flex-col items-center py-2 gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setDesktopSidebar('explorer')}
              title="Explorer"
              aria-label="Explorer sidebar"
              className={`w-[50px] h-[48px] flex items-center justify-center relative cursor-pointer ${
                desktopSidebar === 'explorer'
                  ? 'text-white'
                  : 'text-[#8B92A5] hover:text-[#E6E8EE]'
              }`}
            >
              {desktopSidebar === 'explorer' && (
                <span className="absolute left-0 top-1 bottom-1 w-[2px] bg-[#5B9CF6]" />
              )}
              <Files className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setDesktopSidebar('git')}
              title="Source Control"
              aria-label="Source Control sidebar"
              className={`w-[50px] h-[48px] flex items-center justify-center relative cursor-pointer ${
                desktopSidebar === 'git'
                  ? 'text-white'
                  : 'text-[#8B92A5] hover:text-[#E6E8EE]'
              }`}
            >
              {desktopSidebar === 'git' && (
                <span className="absolute left-0 top-1 bottom-1 w-[2px] bg-[#5B9CF6]" />
              )}
              <GitBranch className="w-5 h-5" />
              {changeCount > 0 && (
                <span className="absolute top-2 right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-[#5B9CF6] text-[#0B0E14] font-semibold text-[10px] font-semibold flex items-center justify-center tabular-nums">
                  {changeCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setDesktopPreviewOpen((v) => !v)}
              title="Toggle Split Preview"
              aria-label="Toggle Split Preview"
              className={`w-[50px] h-[48px] flex items-center justify-center relative cursor-pointer ${
                desktopPreviewOpen
                  ? 'text-[#5B9CF6]'
                  : 'text-[#8B92A5] hover:text-[#E6E8EE]'
              }`}
            >
              <PanelRight className="w-5 h-5" />
            </button>
          </aside>

          {/* Sidebar */}
          <aside className="w-[270px] border-r border-white/[0.07] shrink-0 overflow-hidden">
            {desktopSidebar === 'explorer' ? (
              <ExplorerPanel
                repo={activeRepo}
                files={files}
                activeFileId={activeFileId}
                isRefreshing={isGitBusy}
                onSelectFile={handleSelectFile}
                onOpenRepoPicker={() => setRepoModalOpen(true)}
                onCreateFile={handleCreateFile}
                onCreateFolder={handleCreateFolder}
                onRenameFile={handleRenameFile}
                onDeleteFile={handleDeleteFile}
                onDeleteFolder={handleDeleteFolder}
                onRefresh={handleRefreshExplorer}
                onExportZip={handleExportZip}
                onImportFiles={handleImportFiles}
              />
            ) : (
              <GitPanel
                repo={activeRepo}
                files={files}
                githubToken={settings.githubToken}
                githubUser={githubUser}
                branches={branches}
                conflicts={conflicts}
                isOnline={isOnline}
                isBusy={isGitBusy}
                syncStatusText={syncStatusText}
                onSaveToken={handleSaveToken}
                onOpenRepoPicker={() => setRepoModalOpen(true)}
                onSwitchBranch={handleSwitchBranch}
                onCreateBranch={handleCreateBranch}
                onPull={handlePull}
                onCommitAndPush={handleCommitAndPush}
                onRevertFile={handleRevertFile}
                onResolveConflict={handleResolveConflict}
                onOpenFile={handleSelectFile}
              />
            )}
          </aside>

          {/* Editor Pane */}
          <main className="flex-1 min-w-0 h-full overflow-hidden">
            {renderEditorPane(true)}
          </main>

          {/* Split Live Preview Pane */}
          {desktopPreviewOpen && (
            <section className="w-[38%] min-w-[320px] max-w-[600px] border-l border-white/[0.07] h-full overflow-hidden">
              <PreviewPanel
                files={files}
                autoReload={settings.autoReloadPreview}
                onToggleAutoReload={() =>
                  handleUpdateSettings({ autoReloadPreview: !settings.autoReloadPreview })
                }
              />
            </section>
          )}
        </div>

        {/* Mobile Single-Pane Layout (< 1024px) */}
        <main className="flex-1 min-h-0 w-full lg:hidden overflow-hidden">
          {activeTab === 'explorer' && (
            <ExplorerPanel
              repo={activeRepo}
              files={files}
              activeFileId={activeFileId}
              isRefreshing={isGitBusy}
              onSelectFile={handleSelectFile}
              onOpenRepoPicker={() => setRepoModalOpen(true)}
              onCreateFile={handleCreateFile}
              onCreateFolder={handleCreateFolder}
              onRenameFile={handleRenameFile}
              onDeleteFile={handleDeleteFile}
              onDeleteFolder={handleDeleteFolder}
              onRefresh={handleRefreshExplorer}
              onExportZip={handleExportZip}
              onImportFiles={handleImportFiles}
            />
          )}
          {activeTab === 'editor' && renderEditorPane(false)}
          {activeTab === 'preview' && (
            <PreviewPanel
              files={files}
              autoReload={settings.autoReloadPreview}
              onToggleAutoReload={() =>
                handleUpdateSettings({ autoReloadPreview: !settings.autoReloadPreview })
              }
            />
          )}
          {activeTab === 'git' && (
            <GitPanel
              repo={activeRepo}
              files={files}
              githubToken={settings.githubToken}
              githubUser={githubUser}
              branches={branches}
              conflicts={conflicts}
              isOnline={isOnline}
              isBusy={isGitBusy}
              syncStatusText={syncStatusText}
              onSaveToken={handleSaveToken}
              onOpenRepoPicker={() => setRepoModalOpen(true)}
              onSwitchBranch={handleSwitchBranch}
              onCreateBranch={handleCreateBranch}
              onPull={handlePull}
              onCommitAndPush={handleCommitAndPush}
              onRevertFile={handleRevertFile}
              onResolveConflict={handleResolveConflict}
              onOpenFile={handleSelectFile}
            />
          )}
        </main>
      </div>
      )}

      {/* Mobile Bottom 4-Tab Navigation (hidden on Welcome screen or when keyboard is open) */}
      {!showWelcome && !(keyboardOpen && editorFocused && activeTab === 'editor') && (
        <nav
          className="lg:hidden grid grid-cols-4 bg-[#14171D]/95 backdrop-blur-md border-t border-white/[0.07] shrink-0 pb-safe"
          aria-label="Primary navigation"
        >
          {(
            [
              { id: 'explorer', label: 'Explorer', icon: Files },
              { id: 'editor', label: 'Editor', icon: Code2 },
              { id: 'preview', label: 'Preview', icon: Play },
              { id: 'git', label: 'Git', icon: GitBranch },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`relative flex flex-col items-center justify-center min-h-[54px] gap-1 transition-colors cursor-pointer ${
                  isActive ? 'text-[#5B9CF6]' : 'text-[#8B92A5] hover:text-[#E6E8EE]'
                }`}
              >
                {isActive && (
                  <span className="absolute top-0 left-3 right-3 h-[2px] bg-[#5B9CF6]" />
                )}
                <div className="relative">
                  <Icon className="w-5 h-5" />
                  {id === 'git' && changeCount > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#5B9CF6] text-[#0B0E14] font-semibold text-[10px] font-semibold flex items-center justify-center tabular-nums">
                      {changeCount}
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-medium whitespace-nowrap">{label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Modals */}
      <RepoModal
        open={repoModalOpen}
        localRepos={repos}
        githubRepos={githubRepos}
        githubUser={githubUser}
        activeRepoId={activeRepo?.id || null}
        isLoadingRepos={isLoadingRepos}
        onClose={() => setRepoModalOpen(false)}
        onSelectLocalRepo={handleSelectLocalRepo}
        onCreateLocalProject={handleCreateLocalProject}
        onDeleteLocalRepo={handleDeleteLocalRepo}
        onCloneGitHubRepo={(r) => handleCloneGitHubRepo(r)}
        onRefreshGitHubRepos={handleRefreshGitHubRepos}
        onGoToGitAuth={() => {
          setShowWelcome(false);
          setActiveTab('git');
          setDesktopSidebar('git');
        }}
      />

      <SettingsModal
        open={settingsModalOpen}
        settings={settings}
        githubUser={githubUser}
        onClose={() => setSettingsModalOpen(false)}
        onUpdateSettings={handleUpdateSettings}
        onSaveToken={handleSaveToken}
        onDisconnectGitHub={handleDisconnectGitHub}
      />

      <InputModal
        open={dialog.open}
        mode={dialog.mode}
        title={dialog.title}
        description={dialog.description}
        placeholder={dialog.placeholder}
        initialValue={dialog.initialValue}
        confirmLabel={dialog.confirmLabel}
        confirmVariant={dialog.confirmVariant}
        onConfirm={dialog.onConfirm}
        onClose={() => setDialog(CLOSED_DIALOG)}
      />

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div
          className="fixed top-14 right-3 left-3 sm:left-auto sm:w-80 z-50 flex flex-col gap-2 pointer-events-none"
          aria-live="polite"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`px-3.5 py-2.5 rounded shadow-xl border text-xs font-medium pointer-events-auto ${
                t.type === 'success'
                  ? 'bg-[#14171D] border-[#6FD094]/35 text-[#B8F0CB]'
                  : t.type === 'error'
                  ? 'bg-[#14171D] border-[#F07C7C]/35 text-[#F7BABA]'
                  : t.type === 'warning'
                  ? 'bg-[#14171D] border-[#E6C07B]/35 text-[#F5DFB3]'
                  : 'bg-[#14171D] border-white/[0.07] text-[#E6E8EE]'
              }`}
            >
              {t.message}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
