import { useMemo, useState } from 'react';
import {
  GitBranch,
  Download,
  RefreshCw,
  UploadCloud,
  KeyRound,
  AlertTriangle,
  Plus,
  RotateCcw,
  CheckCircle2,
  FolderGit2,
} from 'lucide-react';
import type {
  ConflictItem,
  FileRecord,
  GitHubBranch,
  GitHubUser,
  RepoRecord,
} from '../../types/ide';
import { DiffViewer } from './DiffViewer';

interface GitPanelProps {
  repo: RepoRecord | null;
  files: FileRecord[];
  githubToken: string;
  githubUser: GitHubUser | null;
  branches: GitHubBranch[];
  conflicts: ConflictItem[];
  isOnline: boolean;
  isBusy: boolean;
  syncStatusText: string;
  onSaveToken: (token: string) => Promise<void>;
  onOpenRepoPicker: () => void;
  onSwitchBranch: (branchName: string) => void;
  onCreateBranch: () => void;
  onPull: () => void;
  onCommitAndPush: (message: string) => Promise<void>;
  onRevertFile: (file: FileRecord) => void;
  onResolveConflict: (conflict: ConflictItem, choice: 'local' | 'remote') => void;
  onOpenFile: (file: FileRecord) => void;
}

export function GitPanel({
  repo,
  files,
  githubToken,
  githubUser,
  branches,
  conflicts,
  isOnline,
  isBusy,
  syncStatusText,
  onSaveToken,
  onOpenRepoPicker,
  onSwitchBranch,
  onCreateBranch,
  onPull,
  onCommitAndPush,
  onRevertFile,
  onResolveConflict,
}: GitPanelProps) {
  const [commitMessage, setCommitMessage] = useState('');
  const [tokenInput, setTokenInput] = useState(githubToken);
  const [selectedDiffId, setSelectedDiffId] = useState<string | null>(null);
  const [savingToken, setSavingToken] = useState(false);

  const changes = useMemo(
    () =>
      files
        .filter((f) => !f.isFolderPlaceholder && f.status !== 'clean')
        .sort((a, b) => a.path.localeCompare(b.path)),
    [files]
  );

  const selectedDiffFile = useMemo(
    () => changes.find((c) => c.id === selectedDiffId) || null,
    [changes, selectedDiffId]
  );

  if (selectedDiffFile) {
    return (
      <DiffViewer
        file={selectedDiffFile}
        onClose={() => setSelectedDiffId(null)}
        onRevertFile={(file) => {
          onRevertFile(file);
          setSelectedDiffId(null);
        }}
      />
    );
  }

  const handleTokenSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenInput.trim()) return;
    setSavingToken(true);
    try {
      await onSaveToken(tokenInput.trim());
    } finally {
      setSavingToken(false);
    }
  };

  const handlePush = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commitMessage.trim() || changes.length === 0) return;
    await onCommitAndPush(commitMessage.trim());
    setCommitMessage('');
  };

  const statusColor = (status: FileRecord['status']) => {
    if (status === 'modified') return 'text-[#E2C08D]';
    if (status === 'added') return 'text-[#73C991]';
    if (status === 'deleted') return 'text-[#F48771]';
    return 'text-[#858585]';
  };

  const statusLetter = (status: FileRecord['status']) => {
    if (status === 'modified') return 'M';
    if (status === 'added') return 'A';
    if (status === 'deleted') return 'D';
    return '';
  };

  return (
    <div className="flex flex-col h-full bg-[#252526] text-[#D4D4D4] overflow-hidden">
      {/* Top Bar: branch + Pull / Sync */}
      <div className="px-3 py-2.5 border-b border-[#3E3E42] shrink-0 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <GitBranch className="w-4 h-4 text-[#007ACC] shrink-0" />
            {!repo?.isLocal && branches.length > 0 ? (
              <select
                value={repo?.branch || ''}
                onChange={(e) => onSwitchBranch(e.target.value)}
                disabled={isBusy}
                aria-label="Select branch"
                className="min-h-[36px] flex-1 min-w-0 px-2 rounded bg-[#3C3C3C] border border-[#3E3E42] text-xs font-mono text-[#D4D4D4] outline-none"
              >
                {branches.map((b) => (
                  <option key={b.name} value={b.name}>
                    {b.name}
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-xs font-mono text-[#D4D4D4] truncate">
                {repo ? `${repo.name} · ${repo.branch}` : 'No repository'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {!repo?.isLocal && githubUser && (
              <button
                type="button"
                onClick={onCreateBranch}
                disabled={isBusy || !isOnline}
                title="Create new branch"
                aria-label="Create new branch"
                className="flex items-center justify-center w-9 h-9 rounded bg-[#2D2D30] hover:bg-[#37373D] border border-[#3E3E42] text-[#D4D4D4] disabled:opacity-40 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onPull}
              disabled={isBusy || !repo || repo.isLocal || !isOnline}
              title="Pull remote changes"
              className="flex items-center gap-1 min-h-[36px] px-2.5 rounded bg-[#2D2D30] hover:bg-[#37373D] border border-[#3E3E42] text-xs font-medium text-[#D4D4D4] disabled:opacity-40 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Pull</span>
            </button>
            <button
              type="button"
              onClick={onPull}
              disabled={isBusy || !repo || repo.isLocal || !isOnline}
              title="Sync with GitHub"
              className="flex items-center justify-center w-9 h-9 rounded bg-[#2D2D30] hover:bg-[#37373D] border border-[#3E3E42] text-[#D4D4D4] disabled:opacity-40 cursor-pointer"
              aria-label="Sync repository"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isBusy ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {syncStatusText && (
          <div className="text-[11px] text-[#75BEFF] font-mono truncate">{syncStatusText}</div>
        )}
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {/* GitHub Auth Box when disconnected */}
        {!githubUser && (
          <div className="rounded-lg bg-[#1E1E1E] border border-[#3E3E42] p-3.5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#D4D4D4]">
              <KeyRound className="w-4 h-4 text-[#007ACC]" />
              <span>Connect GitHub</span>
            </div>
            <p className="text-xs text-[#858585] leading-relaxed">
              Enter a GitHub Personal Access Token (classic or fine-grained with <code className="text-[#9CDCFE]">repo</code> scope).
              It is stored strictly on this device and sent only to <code className="text-[#9CDCFE]">api.github.com</code>.
            </p>
            <form onSubmit={handleTokenSubmit} className="space-y-2">
              <input
                type="password"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="ghp_... or github_pat_..."
                className="w-full min-h-[42px] px-3 rounded bg-[#3C3C3C] border border-[#3E3E42] focus:border-[#007ACC] text-xs font-mono text-[#D4D4D4] placeholder-[#858585] outline-none"
              />
              <button
                type="submit"
                disabled={savingToken || !tokenInput.trim() || !isOnline}
                className="w-full min-h-[42px] rounded bg-[#007ACC] hover:bg-[#1A8AD4] text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
              >
                {savingToken ? 'Connecting...' : 'Save Token & Connect'}
              </button>
            </form>
          </div>
        )}

        {/* Connected User + Switch Repo */}
        {githubUser && (
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#3E3E42]">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={githubUser.avatar_url}
                alt={githubUser.login}
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-full border border-[#3E3E42] shrink-0"
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#D4D4D4] truncate">
                  {githubUser.login}
                </div>
                <div className="text-[11px] text-[#858585] truncate">
                  {repo?.isLocal ? 'Local workspace active' : `${repo?.owner}/${repo?.name}`}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenRepoPicker}
              className="flex items-center gap-1.5 min-h-[34px] px-2.5 rounded bg-[#2D2D30] hover:bg-[#37373D] border border-[#3E3E42] text-xs font-medium text-[#D4D4D4] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FolderGit2 className="w-3.5 h-3.5 text-[#007ACC]" />
              <span>Repos</span>
            </button>
          </div>
        )}

        {/* Conflict Warnings */}
        {conflicts.length > 0 && (
          <div className="rounded-lg bg-[#3A2F1B]/50 border border-[#E2C08D]/60 p-3 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#E2C08D]">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{conflicts.length} Merge {conflicts.length === 1 ? 'Conflict' : 'Conflicts'}</span>
            </div>
            {conflicts.map((conflict) => (
              <div
                key={conflict.path}
                className="flex items-center justify-between gap-2 text-xs bg-[#1E1E1E] rounded p-2 border border-[#3E3E42]"
              >
                <span className="font-mono truncate flex-1">{conflict.path}</span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onResolveConflict(conflict, 'local')}
                    className="min-h-[30px] px-2 rounded bg-[#007ACC] text-white text-[11px] font-medium cursor-pointer"
                  >
                    Keep Local
                  </button>
                  <button
                    type="button"
                    onClick={() => onResolveConflict(conflict, 'remote')}
                    className="min-h-[30px] px-2 rounded bg-[#37373D] text-[#D4D4D4] text-[11px] font-medium cursor-pointer"
                  >
                    Use Remote
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Commit Form */}
        {repo && !repo.isLocal && (
          <form onSubmit={handlePush} className="space-y-2">
            <textarea
              value={commitMessage}
              onChange={(e) => setCommitMessage(e.target.value)}
              placeholder="Commit message (e.g. Update layout styles)"
              rows={2}
              className="w-full p-2.5 rounded bg-[#3C3C3C] border border-[#3E3E42] focus:border-[#007ACC] text-xs text-[#D4D4D4] placeholder-[#858585] outline-none resize-none"
            />
            <button
              type="submit"
              disabled={isBusy || !commitMessage.trim() || changes.length === 0 || !isOnline}
              className="flex items-center justify-center gap-2 w-full min-h-[44px] rounded bg-[#007ACC] hover:bg-[#1A8AD4] text-white text-sm font-semibold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <UploadCloud className="w-4 h-4" />
              <span>
                {!isOnline
                  ? 'Offline — Changes queued locally'
                  : `Commit & Push${changes.length > 0 ? ` (${changes.length})` : ''}`}
              </span>
            </button>
          </form>
        )}

        {repo?.isLocal && (
          <div className="rounded bg-[#1E1E1E] border border-[#3E3E42] p-3 text-xs text-[#858585] flex items-start justify-between gap-3">
            <span>
              Working in a local workspace. Changes are saved offline in IndexedDB.
              Open a GitHub repository to push commits.
            </span>
          </div>
        )}

        {/* Changes List */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-semibold text-[#D4D4D4]">
              Changes
            </h3>
            <span className="text-xs text-[#858585] tabular-nums">{changes.length}</span>
          </div>

          {changes.length === 0 ? (
            <div className="flex items-center gap-2 py-6 justify-center text-xs text-[#858585]">
              <CheckCircle2 className="w-4 h-4 text-[#73C991]" />
              <span>Working tree clean</span>
            </div>
          ) : (
            <div className="divide-y divide-[#3E3E42] border border-[#3E3E42] rounded bg-[#1E1E1E] overflow-hidden">
              {changes.map((file) => {
                const name = file.path.split('/').pop() || file.path;
                return (
                  <div
                    key={file.id}
                    className="flex items-center gap-1 pr-1.5 min-h-[46px] hover:bg-[#2A2D2E]"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedDiffId(file.id)}
                      className="flex items-center gap-2.5 flex-1 min-w-0 px-3 py-2 text-left cursor-pointer"
                    >
                      <div className="min-w-0 flex-1">
                        <div className={`text-xs font-mono font-medium truncate ${statusColor(file.status)}`}>
                          {name}
                        </div>
                        <div className="text-[11px] text-[#858585] font-mono truncate">
                          {file.path}
                        </div>
                      </div>
                      <span className={`font-mono text-xs font-bold w-5 text-center shrink-0 ${statusColor(file.status)}`}>
                        {statusLetter(file.status)}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRevertFile(file)}
                      title="Discard changes"
                      aria-label={`Revert ${file.path}`}
                      className="flex items-center justify-center w-9 h-9 rounded hover:bg-[#37373D] text-[#858585] hover:text-[#F48771] shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
