import { useState } from 'react';
import { X, LogOut, KeyRound, Smartphone } from 'lucide-react';
import type { AppSettings, GitHubUser } from '../../types/ide';
import { PWAInstallButton } from '../PWAInstallButton';

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  githubUser: GitHubUser | null;
  onClose: () => void;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onSaveToken: (token: string) => Promise<void>;
  onDisconnectGitHub: () => void;
}

export function SettingsModal({
  open,
  settings,
  githubUser,
  onClose,
  onUpdateSettings,
  onSaveToken,
  onDisconnectGitHub,
}: SettingsModalProps) {
  const [tokenInput, setTokenInput] = useState(settings.githubToken);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleSaveToken = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveToken(tokenInput.trim());
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md max-h-[85vh] overflow-y-auto rounded-t-xl sm:rounded-lg bg-[#252526] border border-[#3E3E42] shadow-2xl"
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#3E3E42] sticky top-0 bg-[#252526]">
          <h3 className="text-base font-semibold text-[#D4D4D4]">Settings</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex items-center justify-center w-9 h-9 rounded hover:bg-[#37373D] text-[#858585] hover:text-[#D4D4D4] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-5">
          {/* Editor Settings */}
          <section className="space-y-3">
            <h4 className="text-xs font-semibold text-[#858585]">Editor</h4>

            <div className="flex items-center justify-between gap-4">
              <label htmlFor="tab-size" className="text-sm text-[#D4D4D4]">
                Tab Size
              </label>
              <div className="flex items-center gap-1 p-0.5 rounded bg-[#1E1E1E] border border-[#3E3E42]">
                {([2, 4] as const).map((size) => (
                  <button
                    key={size}
                    id={size === 2 ? 'tab-size' : undefined}
                    type="button"
                    onClick={() => onUpdateSettings({ tabSize: size })}
                    className={`min-w-[44px] min-h-[34px] rounded text-xs font-mono font-medium cursor-pointer ${
                      settings.tabSize === size
                        ? 'bg-[#007ACC] text-white'
                        : 'text-[#858585] hover:text-[#D4D4D4]'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-4">
              <span className="text-sm text-[#D4D4D4]">Font Size</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ fontSize: Math.max(11, settings.fontSize - 1) })
                  }
                  className="w-9 h-9 rounded bg-[#2D2D30] hover:bg-[#37373D] border border-[#3E3E42] text-sm font-bold text-[#D4D4D4] cursor-pointer"
                >
                  −
                </button>
                <span className="w-10 text-center font-mono text-sm tabular-nums">
                  {settings.fontSize}px
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ fontSize: Math.min(22, settings.fontSize + 1) })
                  }
                  className="w-9 h-9 rounded bg-[#2D2D30] hover:bg-[#37373D] border border-[#3E3E42] text-sm font-bold text-[#D4D4D4] cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4">
              <span className="text-sm text-[#D4D4D4]">Word Wrap</span>
              <button
                type="button"
                role="switch"
                aria-checked={settings.wordWrap}
                onClick={() => onUpdateSettings({ wordWrap: !settings.wordWrap })}
                className={`w-12 h-7 rounded-full transition-colors p-0.5 cursor-pointer ${
                  settings.wordWrap ? 'bg-[#007ACC]' : 'bg-[#3C3C3C]'
                }`}
              >
                <span
                  className={`block w-6 h-6 rounded-full bg-white transition-transform ${
                    settings.wordWrap ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between gap-4">
              <span className="text-sm text-[#D4D4D4]">Auto Save (IndexedDB)</span>
              <button
                type="button"
                role="switch"
                aria-checked={settings.autoSave}
                onClick={() => onUpdateSettings({ autoSave: !settings.autoSave })}
                className={`w-12 h-7 rounded-full transition-colors p-0.5 cursor-pointer ${
                  settings.autoSave ? 'bg-[#007ACC]' : 'bg-[#3C3C3C]'
                }`}
              >
                <span
                  className={`block w-6 h-6 rounded-full bg-white transition-transform ${
                    settings.autoSave ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </section>

          <hr className="border-[#3E3E42]" />

          {/* GitHub Token */}
          <section className="space-y-3">
            <h4 className="text-xs font-semibold text-[#858585] flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5" />
              <span>GitHub Authentication</span>
            </h4>
            {githubUser ? (
              <div className="flex items-center justify-between gap-3 p-3 rounded bg-[#1E1E1E] border border-[#3E3E42]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={githubUser.avatar_url}
                    alt={githubUser.login}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full border border-[#3E3E42]"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#D4D4D4] truncate">
                      {githubUser.name || githubUser.login}
                    </div>
                    <div className="text-xs text-[#858585] truncate">@{githubUser.login}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onDisconnectGitHub();
                    setTokenInput('');
                  }}
                  className="flex items-center gap-1.5 min-h-[36px] px-3 rounded bg-[#2D2D30] hover:bg-[#37373D] border border-[#3E3E42] text-xs font-medium text-[#F48771] cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Disconnect</span>
                </button>
              </div>
            ) : (
              <form onSubmit={handleSaveToken} className="space-y-2">
                <input
                  type="password"
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="Personal Access Token (repo scope)"
                  className="w-full min-h-[42px] px-3 rounded bg-[#3C3C3C] border border-[#3E3E42] focus:border-[#007ACC] text-xs font-mono text-[#D4D4D4] placeholder-[#858585] outline-none"
                />
                <button
                  type="submit"
                  disabled={saving || !tokenInput.trim()}
                  className="w-full min-h-[42px] rounded bg-[#007ACC] hover:bg-[#1A8AD4] text-sm font-medium text-white disabled:opacity-40 cursor-pointer"
                >
                  {saving ? 'Verifying...' : 'Connect GitHub'}
                </button>
                <p className="text-[11px] text-[#858585] leading-relaxed">
                  Stored locally in IndexedDB only. Sent directly to api.github.com over HTTPS.
                </p>
              </form>
            )}
          </section>

          <hr className="border-[#3E3E42]" />

          {/* PWA Install */}
          <section className="space-y-2.5">
            <h4 className="text-xs font-semibold text-[#858585] flex items-center gap-1.5">
              <Smartphone className="w-3.5 h-3.5" />
              <span>Install as App (PWA)</span>
            </h4>
            <PWAInstallButton />
            <p className="text-[11px] text-[#858585] leading-relaxed">
              Add PocketCode to your home screen for offline coding, full-screen layout, and native-feeling navigation.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
