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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex flex-col w-full sm:max-w-lg max-h-[85vh] rounded-t-2xl sm:rounded-2xl bg-[#14171D] border border-white/[0.09] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/[0.07] shrink-0">
          <h3 className="text-base font-semibold text-[#E6E8EE]">Projects & Repositories</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex items-center justify-center w-9 h-9 rounded hover:bg-[#232834] text-[#8B92A5] hover:text-[#E6E8EE] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Segmented tabs */}
        <div className="px-4 pt-3 pb-2 space-y-2.5 shrink-0">
          <div className="grid grid-cols-2 gap-1 p-1 rounded bg-[#0F1115] border border-white/[0.07]">
            <button
              type="button"
              onClick={() => setTab('local')}
              className={`min-h-[36px] rounded text-xs font-semibold cursor-pointer ${
                tab === 'local'
                  ? 'bg-[#5B9CF6] text-[#0B0E14] font-semibold'
                  : 'text-[#8B92A5] hover:text-[#E6E8EE]'
              }`}
            >
              On Device ({localRepos.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('github')}
              className={`min-h-[36px] rounded text-xs font-semibold cursor-pointer ${
                tab === 'github'
                  ? 'bg-[#5B9CF6] text-[#0B0E14] font-semibold'
                  : 'text-[#8B92A5] hover:text-[#E6E8EE]'
              }`}
            >
              GitHub ({githubRepos.length})
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#8B92A5] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={tab === 'github' ? 'Search GitHub repositories...' : 'Filter local projects...'}
                className="w-full min-h-[40px] pl-9 pr-3 rounded bg-[#1C2029] border border-white/[0.07] focus:border-[#5B9CF6] text-xs text-[#E6E8EE] placeholder-[#666E82] outline-none"
              />
            </div>
            {tab === 'local' ? (
              <button
                type="button"
                onClick={onCreateLocalProject}
                className="flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg bg-[#5B9CF6] hover:bg-[#74AEFF] text-xs font-semibold text-[#0B0E14] whitespace-nowrap shrink-0 cursor-pointer"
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
                  className="flex items-center justify-center w-10 h-10 rounded bg-[#1C2029] hover:bg-[#232834] border border-white/[0.07] text-[#E6E8EE] disabled:opacity-40 cursor-pointer"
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
              <p className="py-8 text-center text-xs text-[#8B92A5]">No local projects match.</p>
            ) : (
              filteredLocal.map((r) => {
                const isActive = r.id === activeRepoId;
                return (
                  <div
                    key={r.id}
                    className={`flex items-center gap-2 rounded border p-2.5 ${
                      isActive
                        ? 'bg-[#5B9CF6]/15 border-[#5B9CF6]'
                        : 'bg-[#0F1115] border-white/[0.07] hover:bg-[#1C2029]'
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
                      <HardDrive className="w-4 h-4 text-[#5B9CF6] shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium text-[#E6E8EE] truncate">
                          {r.isLocal ? r.name : `${r.owner}/${r.name}`}
                        </div>
                        <div className="text-[11px] text-[#8B92A5] truncate">
                          {r.branch} · {r.isLocal ? 'Local offline' : 'Cached GitHub'}
                        </div>
                      </div>
                    </button>
                    {r.id !== 'local:pocketcode-starter' && (
                      <button
                        type="button"
                        onClick={() => onDeleteLocalRepo(r)}
                        aria-label={`Remove ${r.name}`}
                        className="flex items-center justify-center w-9 h-9 rounded hover:bg-[#232834] text-[#8B92A5] hover:text-[#F07C7C] shrink-0 cursor-pointer"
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
              <p className="text-sm text-[#8B92A5]">Connect your GitHub token to browse public and private repositories.</p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onGoToGitAuth();
                }}
                className="min-h-[42px] px-4 rounded-lg bg-[#5B9CF6] hover:bg-[#74AEFF] text-sm font-semibold text-[#0B0E14] cursor-pointer"
              >
                Connect GitHub Token
              </button>
            </div>
          ) : isLoadingRepos ? (
            <div className="py-10 text-center text-xs text-[#8B92A5]">Loading repositories...</div>
          ) : filteredGitHub.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#8B92A5]">No repositories found.</div>
          ) : (
            filteredGitHub.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  onCloneGitHubRepo(r);
                  onClose();
                }}
                className="w-full flex items-start gap-3 p-3 rounded border border-white/[0.07] bg-[#0F1115] hover:bg-[#1C2029] text-left cursor-pointer"
              >
                {r.private ? (
                  <Lock className="w-4 h-4 text-[#E6C07B] shrink-0 mt-0.5" />
                ) : (
                  <Globe className="w-4 h-4 text-[#6FD094] shrink-0 mt-0.5" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-[#E6E8EE] truncate">{r.full_name}</div>
                  {r.description && (
                    <div className="text-xs text-[#8B92A5] truncate mt-0.5">{r.description}</div>
                  )}
                  <div className="text-[11px] text-[#8B92A5] mt-1 flex items-center gap-2">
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
