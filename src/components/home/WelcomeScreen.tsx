import { useRef } from 'react';
import {
  FolderPlus,
  Upload,
  Github,
  HardDrive,
  GitBranch,
  ArrowRight,
  Trash2,
  Code2,
  Globe,
  Lock,
} from 'lucide-react';
import type { GitHubRepoSummary, GitHubUser, RepoRecord } from '../../types/ide';

interface WelcomeScreenProps {
  repos: RepoRecord[];
  activeRepo: RepoRecord | null;
  githubUser: GitHubUser | null;
  githubRepos: GitHubRepoSummary[];
  isOnline: boolean;
  isBusy: boolean;
  onOpenRepo: (repo: RepoRecord) => void;
  onContinueActive: () => void;
  onCreateProject: () => void;
  onImportFiles: (fileList: FileList) => void;
  onDeleteRepo: (repo: RepoRecord) => void;
  onConnectGitHub: () => void;
  onBrowseGitHubRepos: () => void;
  onCloneGitHubRepo: (repo: GitHubRepoSummary) => void;
}

const SHORTCUTS = [
  { trigger: '!', desc: 'HTML5 boilerplate' },
  { trigger: '.card>h2+p', desc: 'Emmet markup' },
  { trigger: 'clg', desc: 'console.log()' },
  { trigger: 'rafce', desc: 'React component' },
  { trigger: 'us / ue', desc: 'useState · useEffect' },
  { trigger: 'flex / grid', desc: 'CSS layout' },
];

function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Date(timestamp).toLocaleDateString();
}

export function WelcomeScreen({
  repos,
  activeRepo,
  githubUser,
  githubRepos,
  isOnline,
  isBusy,
  onOpenRepo,
  onContinueActive,
  onCreateProject,
  onImportFiles,
  onDeleteRepo,
  onConnectGitHub,
  onBrowseGitHubRepos,
  onCloneGitHubRepo,
}: WelcomeScreenProps) {
  const importInputRef = useRef<HTMLInputElement>(null);

  const sortedRepos = [...repos].sort((a, b) => (b.lastSynced || 0) - (a.lastSynced || 0));
  const recentGitHub = githubRepos.slice(0, 4);

  return (
    <div className="flex-1 min-h-0 w-full overflow-y-auto bg-[#0F1115] text-[#E6E8EE]">
      <div className="mx-auto w-full max-w-5xl px-6 py-10 sm:px-10 sm:py-14 lg:py-20">
        {/* Quiet, airy hero */}
        <header className="mb-12 sm:mb-14 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-6 pb-10 border-b border-white/[0.07]">
          <div className="space-y-4 max-w-xl">
            <div className="flex items-center gap-3.5">
              <img
                src="/icon.svg"
                alt="PocketCode"
                className="w-11 h-11 rounded-xl shrink-0"
              />
              <div>
                <h1 className="text-2xl sm:text-[32px] font-semibold tracking-tight text-white leading-none">
                  PocketCode
                </h1>
                <p className="text-xs sm:text-sm text-[#8B92A5] mt-1.5">
                  HTML · CSS · JavaScript · GitHub
                </p>
              </div>
            </div>
            <p className="text-sm sm:text-[15px] text-[#9BA3B8] leading-relaxed">
              A focused, clutter-free code editor built for touch screens. Write offline with Emmet and live preview, then push straight to GitHub.
            </p>
          </div>

          {activeRepo && (
            <button
              type="button"
              onClick={onContinueActive}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-lg bg-[#1C2029] hover:bg-[#232834] text-sm font-medium text-[#E6E8EE] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Code2 className="w-4 h-4 text-[#5B9CF6]" />
              <span>Resume {activeRepo.name}</span>
              <ArrowRight className="w-4 h-4 text-[#8B92A5]" />
            </button>
          )}
        </header>

        {/* Airy two-column layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16">
          {/* Left column: Start & Recent Projects */}
          <div className="lg:col-span-7 space-y-12">
            {/* Start actions */}
            <section aria-labelledby="welcome-start-heading" className="space-y-4">
              <h2
                id="welcome-start-heading"
                className="text-xs font-medium text-[#8B92A5]"
              >
                Start
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={onCreateProject}
                  className="flex items-center gap-3.5 min-h-[58px] px-4 rounded-xl bg-[#5B9CF6] hover:bg-[#74AEFF] active:scale-[0.99] text-[#0B0E14] text-left cursor-pointer transition-all"
                >
                  <FolderPlus className="w-5 h-5 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">New Project</div>
                    <div className="text-xs text-[#0B0E14]/75 truncate">Starter workspace</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => importInputRef.current?.click()}
                  className="flex items-center gap-3.5 min-h-[58px] px-4 rounded-xl bg-[#14171D] hover:bg-[#1C2029] text-left cursor-pointer transition-colors"
                >
                  <Upload className="w-5 h-5 text-[#6FD094] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#E6E8EE] truncate">Import ZIP</div>
                    <div className="text-xs text-[#8B92A5] truncate">Or local files</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={githubUser ? onBrowseGitHubRepos : onConnectGitHub}
                  disabled={isBusy}
                  className="sm:col-span-2 flex items-center justify-between gap-3 min-h-[56px] px-4 rounded-xl bg-[#14171D] hover:bg-[#1C2029] text-left cursor-pointer transition-colors disabled:opacity-50"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    {githubUser ? (
                      <img
                        src={githubUser.avatar_url}
                        alt={githubUser.login}
                        referrerPolicy="no-referrer"
                        className="w-6 h-6 rounded-full shrink-0"
                      />
                    ) : (
                      <Github className="w-5 h-5 text-[#E6E8EE] shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#E6E8EE] truncate">
                        {githubUser ? 'GitHub Repositories' : 'Connect GitHub'}
                      </div>
                      <div className="text-xs text-[#8B92A5] truncate">
                        {githubUser
                          ? `@${githubUser.login}`
                          : isOnline
                          ? 'Pull, diff, commit and push directly'
                          : 'Offline mode active'}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#8B92A5] shrink-0" />
                </button>
              </div>

              <input
                ref={importInputRef}
                type="file"
                multiple
                accept=".zip,.html,.htm,.css,.js,.jsx,.ts,.tsx,.json,.py,.md,.txt,.svg,.xml,.yml,.yaml"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    onImportFiles(e.target.files);
                    e.target.value = '';
                  }
                }}
              />
            </section>

            {/* Recent Projects — clean hairline list without outer card box */}
            <section aria-labelledby="welcome-recent-heading" className="space-y-3">
              <div className="flex items-center justify-between">
                <h2
                  id="welcome-recent-heading"
                  className="text-xs font-medium text-[#8B92A5]"
                >
                  Recent Projects
                </h2>
                <span className="text-xs text-[#8B92A5] tabular-nums">
                  {sortedRepos.length}
                </span>
              </div>

              {sortedRepos.length === 0 ? (
                <p className="text-sm text-[#8B92A5] py-4">
                  No saved projects yet. Create one above to get started.
                </p>
              ) : (
                <div className="divide-y divide-white/[0.06] border-t border-b border-white/[0.06]">
                  {sortedRepos.map((repo) => {
                    const isCurrent = activeRepo?.id === repo.id;
                    return (
                      <div
                        key={repo.id}
                        className="group flex items-center gap-2 -mx-2 px-2 rounded-lg hover:bg-[#14171D] transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => onOpenRepo(repo)}
                          className="flex items-center gap-3.5 flex-1 min-w-0 py-3.5 text-left cursor-pointer"
                        >
                          {repo.isLocal ? (
                            <HardDrive className="w-4 h-4 text-[#5B9CF6] shrink-0" />
                          ) : (
                            <GitBranch className="w-4 h-4 text-[#6FD094] shrink-0" />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-medium text-[#E6E8EE] truncate">
                                {repo.isLocal ? repo.name : `${repo.owner}/${repo.name}`}
                              </span>
                              {isCurrent && (
                                <span className="text-[11px] text-[#5B9CF6] font-medium shrink-0">
                                  Active
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-[#8B92A5] truncate mt-0.5 flex items-center gap-1.5">
                              <span className="font-mono">{repo.branch}</span>
                              <span aria-hidden="true">·</span>
                              <span>{repo.isLocal ? 'Local' : 'GitHub'}</span>
                              {repo.lastSynced > 0 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{formatRelativeTime(repo.lastSynced)}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </button>
                        {repo.id !== 'local:pocketcode-starter' && (
                          <button
                            type="button"
                            onClick={() => onDeleteRepo(repo)}
                            aria-label={`Remove ${repo.name}`}
                            title="Remove from device"
                            className="flex items-center justify-center w-10 h-10 rounded-lg hover:bg-[#232834] text-[#8B92A5] hover:text-[#F07C7C] shrink-0 opacity-70 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Right column: GitHub Quick Open & Shortcuts */}
          <div className="lg:col-span-5 space-y-12">
            {githubUser && recentGitHub.length > 0 && (
              <section aria-labelledby="welcome-gh-heading" className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2
                    id="welcome-gh-heading"
                    className="text-xs font-medium text-[#8B92A5]"
                  >
                    GitHub Repositories
                  </h2>
                  <button
                    type="button"
                    onClick={onBrowseGitHubRepos}
                    className="text-xs font-medium text-[#5B9CF6] hover:text-[#74AEFF] cursor-pointer"
                  >
                    View all
                  </button>
                </div>
                <div className="divide-y divide-white/[0.06] border-t border-b border-white/[0.06]">
                  {recentGitHub.map((gh) => (
                    <button
                      key={gh.id}
                      type="button"
                      disabled={isBusy}
                      onClick={() => onCloneGitHubRepo(gh)}
                      className="w-full flex items-start gap-3 -mx-2 px-2 py-3 rounded-lg hover:bg-[#14171D] text-left cursor-pointer disabled:opacity-50 transition-colors"
                    >
                      {gh.private ? (
                        <Lock className="w-4 h-4 text-[#E6C07B] shrink-0 mt-0.5" />
                      ) : (
                        <Globe className="w-4 h-4 text-[#6FD094] shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium text-[#E6E8EE] truncate">
                          {gh.full_name}
                        </div>
                        <div className="text-xs text-[#8B92A5] truncate mt-0.5">
                          {gh.default_branch}
                          {gh.language ? ` · ${gh.language}` : ''}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Minimal Quick Shortcuts reference */}
            <section aria-labelledby="welcome-shortcuts-heading" className="space-y-3">
              <h2
                id="welcome-shortcuts-heading"
                className="text-xs font-medium text-[#8B92A5]"
              >
                Shortcuts
              </h2>
              <p className="text-xs text-[#8B92A5] leading-relaxed">
                Type an abbreviation in the editor and tap <span className="text-[#E6E8EE] font-medium">Tab</span> on the toolbar to expand.
              </p>
              <div className="divide-y divide-white/[0.06] border-t border-b border-white/[0.06]">
                {SHORTCUTS.map((s) => (
                  <div
                    key={s.trigger}
                    className="flex items-center justify-between gap-3 py-3 text-xs"
                  >
                    <code className="font-mono text-[#93C1FF]">{s.trigger}</code>
                    <span className="text-[#8B92A5] text-right">{s.desc}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
