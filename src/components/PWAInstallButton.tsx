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
            ? 'flex items-center gap-1.5 min-h-[36px] px-3 rounded bg-[#007ACC] hover:bg-[#1A8AD4] text-white text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer'
            : 'flex items-center justify-center gap-2 w-full min-h-[44px] px-4 rounded bg-[#007ACC] hover:bg-[#1A8AD4] text-white text-sm font-medium whitespace-nowrap cursor-pointer'
        }
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>Install App</span>
      </button>
    );
  }

  // Show iOS guide on iOS devices (or as subtle install instructions inside settings)
  if (isIOS || !compact) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={
            compact
              ? 'flex items-center gap-1.5 min-h-[36px] px-2.5 rounded border border-[#3E3E42] hover:bg-[#37373D] text-[#D4D4D4] text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer'
              : 'flex items-center justify-center gap-2 w-full min-h-[44px] px-4 rounded border border-[#3E3E42] bg-[#2D2D30] hover:bg-[#37373D] text-[#D4D4D4] text-sm font-medium whitespace-nowrap cursor-pointer'
          }
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>{isIOS ? 'Install on iOS' : 'Add to Home Screen'}</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-guide-title"
          >
            <div className="w-full max-w-sm rounded-lg bg-[#252526] border border-[#3E3E42] p-5 shadow-2xl">
              <div className="flex items-center justify-between gap-3 mb-3">
                <h3 id="pwa-guide-title" className="text-base font-semibold text-[#D4D4D4]">
                  Install PocketCode
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close"
                  className="flex items-center justify-center w-9 h-9 rounded hover:bg-[#37373D] text-[#858585] hover:text-[#D4D4D4] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-3 text-sm text-[#D4D4D4]">
                <p className="text-[#858585] leading-relaxed">
                  Install PocketCode on your home screen for full-screen editing and offline access.
                </p>
                <div className="flex items-start gap-3 p-3 rounded bg-[#1E1E1E] border border-[#3E3E42]">
                  <Share className="w-5 h-5 text-[#007ACC] shrink-0 mt-0.5" />
                  <span>
                    1. On iPhone / iPad Safari, tap the <strong>Share</strong> button in the browser bar.
                  </span>
                </div>
                <div className="flex items-start gap-3 p-3 rounded bg-[#1E1E1E] border border-[#3E3E42]">
                  <PlusSquare className="w-5 h-5 text-[#73C991] shrink-0 mt-0.5" />
                  <span>
                    2. Scroll down and select <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full min-h-[44px] rounded bg-[#007ACC] hover:bg-[#1A8AD4] text-sm font-medium text-white cursor-pointer"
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
