import { useMemo, useState } from 'react';
import {
  X,
  Search,
  Lock,
  Globe,
  FolderPlus,
  HardDrive,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type { GitHubRepoSummary, GitHubUser, RepoRecord } from '../../types/ide';

interface RepoModalProps {
  open: boolean;
  localRepos: RepoRecord[];
  githubRepos: GitHubRepoSummary[];
  githubUser: GitHubUser | null;
  activeRepoId: string | null;
  isLoadingRepos: boolean;
  onClose: () => void;
  onSelectLocalRepo: (repo: RepoRecord) => void;
  onCreateLocalProject: () => void;
  onDeleteLocalRepo: (repo: RepoRecord) => void;
  onCloneGitHubRepo: (repo: GitHubRepoSummary) => void;
  onRefreshGitHubRepos: () => void;
  onGoToGitAuth: () => void;
}

export function RepoModal({
  open,
  localRepos,
  githubRepos,
  githubUser,
  activeRepoId,
  isLoadingRepos,
  onClose,
  onSelectLocalRepo,
  onCreateLocalProject,
  onDeleteLocalRepo,
  onCloneGitHubRepo,
  onRefreshGitHubRepos,
  onGoToGitAuth,
}: RepoModalProps) {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'local' | 'github'>(githubUser ? 'github' : 'local');

  const filteredGitHub = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return githubRepos;
    return githubRepos.filter(
      (r) =>
        r.full_name.toLowerCase().includes(q) ||
        (r.description || '').toLowerCase().includes(q)
    );
  }, [githubRepos, query]);

  const filteredLocal = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return localRepos;
    return localRepos.filter((r) =>
      `${r.owner}/${r.name}`.toLowerCase().includes(q)
    );
  }, [localRepos, query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex flex-col w-full sm:max-w-lg max-h-[85vh] rounded-t-xl sm:rounded-lg bg-[#252526] border border-[#3E3E42] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[#3E3E42] shrink-0">
          <h3 className="text-base font-semibold text-[#D4D4D4]">Projects & Repositories</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex items-center justify-center w-9 h-9 rounded hover:bg-[#37373D] text-[#858585] hover:text-[#D4D4D4] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Segmented tabs */}
        <div className="px-4 pt-3 pb-2 space-y-2.5 shrink-0">
          <div className="grid grid-cols-2 gap-1 p-1 rounded bg-[#1E1E1E] border border-[#3E3E42]">
            <button
              type="button"
              onClick={() => setTab('local')}
              className={`min-h-[36px] rounded text-xs font-semibold cursor-pointer ${
                tab === 'local'
                  ? 'bg-[#007ACC] text-white'
                  : 'text-[#858585] hover:text-[#D4D4D4]'
              }`}
            >
              On Device ({localRepos.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('github')}
              className={`min-h-[36px] rounded text-xs font-semibold cursor-pointer ${
                tab === 'github'
                  ? 'bg-[#007ACC] text-white'
                  : 'text-[#858585] hover:text-[#D4D4D4]'
              }`}
            >
              GitHub ({githubRepos.length})
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#858585] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={tab === 'github' ? 'Search GitHub repositories...' : 'Filter local projects...'}
                className="w-full min-h-[40px] pl-9 pr-3 rounded bg-[#3C3C3C] border border-[#3E3E42] focus:border-[#007ACC] text-xs text-[#D4D4D4] placeholder-[#858585] outline-none"
              />
            </div>
            {tab === 'local' ? (
              <button
                type="button"
                onClick={onCreateLocalProject}
                className="flex items-center gap-1.5 min-h-[40px] px-3 rounded bg-[#007ACC] hover:bg-[#1A8AD4] text-xs font-medium text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FolderPlus className="w-4 h-4" />
                <span>New</span>
              </button>
            ) : (
              githubUser && (
                <button
                  type="button"
                  onClick={onRefreshGitHubRepos}
                  disabled={isLoadingRepos}
                  aria-label="Refresh GitHub repositories"
                  className="flex items-center justify-center w-10 h-10 rounded bg-[#2D2D30] hover:bg-[#37373D] border border-[#3E3E42] text-[#D4D4D4] disabled:opacity-40 cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 ${isLoadingRepos ? 'animate-spin' : ''}`} />
                </button>
              )
            )}
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto px-4 pb-5 pt-1 space-y-1.5">
          {tab === 'local' ? (
            filteredLocal.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#858585]">No local projects match.</p>
            ) : (
              filteredLocal.map((r) => {
                const isActive = r.id === activeRepoId;
                return (
                  <div
                    key={r.id}
                    className={`flex items-center gap-2 rounded border p-2.5 ${
                      isActive
                        ? 'bg-[#094771]/50 border-[#007ACC]'
                        : 'bg-[#1E1E1E] border-[#3E3E42] hover:bg-[#2D2D30]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectLocalRepo(r);
                        onClose();
                      }}
                      className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer"
                    >
                      <HardDrive className="w-4 h-4 text-[#007ACC] shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium text-[#D4D4D4] truncate">
                          {r.isLocal ? r.name : `${r.owner}/${r.name}`}
                        </div>
                        <div className="text-[11px] text-[#858585] truncate">
                          {r.branch} · {r.isLocal ? 'Local offline' : 'Cached GitHub'}
                        </div>
                      </div>
                    </button>
                    {r.id !== 'local:pocketcode-starter' && (
                      <button
                        type="button"
                        onClick={() => onDeleteLocalRepo(r)}
                        aria-label={`Remove ${r.name}`}
                        className="flex items-center justify-center w-9 h-9 rounded hover:bg-[#37373D] text-[#858585] hover:text-[#F48771] shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                );
              })
            )
          ) : !githubUser ? (
            <div className="py-8 text-center space-y-3">
              <p className="text-sm text-[#858585]">Connect your GitHub token to browse public and private repositories.</p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onGoToGitAuth();
                }}
                className="min-h-[42px] px-4 rounded bg-[#007ACC] hover:bg-[#1A8AD4] text-sm font-medium text-white cursor-pointer"
              >
                Connect GitHub Token
              </button>
            </div>
          ) : isLoadingRepos ? (
            <div className="py-10 text-center text-xs text-[#858585]">Loading repositories...</div>
          ) : filteredGitHub.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#858585]">No repositories found.</div>
          ) : (
            filteredGitHub.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  onCloneGitHubRepo(r);
                  onClose();
                }}
                className="w-full flex items-start gap-3 p-3 rounded border border-[#3E3E42] bg-[#1E1E1E] hover:bg-[#2D2D30] text-left cursor-pointer"
              >
                {r.private ? (
                  <Lock className="w-4 h-4 text-[#E2C08D] shrink-0 mt-0.5" />
                ) : (
                  <Globe className="w-4 h-4 text-[#73C991] shrink-0 mt-0.5" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-[#D4D4D4] truncate">{r.full_name}</div>
                  {r.description && (
                    <div className="text-xs text-[#858585] truncate mt-0.5">{r.description}</div>
                  )}
                  <div className="text-[11px] text-[#858585] mt-1 flex items-center gap-2">
                    <span>{r.default_branch}</span>
                    {r.language && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{r.language}</span>
                      </>
                    )}
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
