import { useState } from 'react';
import { Download, Share, PlusSquare, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={
          compact
            ? 'flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg bg-[#5B9CF6] hover:bg-[#74AEFF] text-[#0B0E14] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors'
            : 'flex items-center justify-center gap-2 w-full min-h-[44px] px-4 rounded-lg bg-[#5B9CF6] hover:bg-[#74AEFF] text-[#0B0E14] text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors'
        }
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS || !compact) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={
            compact
              ? 'flex items-center gap-1.5 min-h-[34px] px-2.5 rounded-lg bg-[#1C2029] hover:bg-[#232834] text-[#E6E8EE] text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors'
              : 'flex items-center justify-center gap-2 w-full min-h-[44px] px-4 rounded-lg bg-[#1C2029] hover:bg-[#232834] text-[#E6E8EE] text-sm font-medium whitespace-nowrap cursor-pointer transition-colors'
          }
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>{isIOS ? 'Install on iOS' : 'Add to Home Screen'}</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-guide-title"
          >
            <div className="w-full max-w-sm rounded-2xl bg-[#14171D] border border-white/[0.1] p-6 shadow-2xl">
              <div className="flex items-center justify-between gap-3 mb-3">
                <h3 id="pwa-guide-title" className="text-base font-semibold text-[#E6E8EE]">
                  Install PocketCode
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close"
                  className="flex items-center justify-center w-9 h-9 rounded-lg hover:bg-[#232834] text-[#8B92A5] hover:text-[#E6E8EE] cursor-pointer transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-3 text-sm text-[#E6E8EE]">
                <p className="text-[#8B92A5] leading-relaxed">
                  Add PocketCode to your home screen for full-screen editing and offline access.
                </p>
                <div className="flex items-start gap-3 p-3.5 rounded-xl bg-[#0F1115]">
                  <Share className="w-5 h-5 text-[#5B9CF6] shrink-0 mt-0.5" />
                  <span>
                    1. On iPhone / iPad Safari, tap the <strong>Share</strong> button in the browser bar.
                  </span>
                </div>
                <div className="flex items-start gap-3 p-3.5 rounded-xl bg-[#0F1115]">
                  <PlusSquare className="w-5 h-5 text-[#6FD094] shrink-0 mt-0.5" />
                  <span>
                    2. Scroll down and tap <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-[#5B9CF6] hover:bg-[#74AEFF] text-sm font-semibold text-[#0B0E14] cursor-pointer transition-colors"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
