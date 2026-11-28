import React, { useState } from 'react';
import { Download, MonitorSmartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ variant?: 'header' | 'card' }> = ({
  variant = 'header',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showDesktopGuide, setShowDesktopGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'card') {
      return (
        <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-300">
          Running as an installed standalone desktop/mobile app.
        </div>
      );
    }
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowDesktopGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          variant === 'card'
            ? 'inline-flex items-center gap-2 rounded-xl bg-[#FF6B00] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#ff7f24] whitespace-nowrap shrink-0 cursor-pointer'
            : 'inline-flex items-center gap-2 rounded-xl border border-[#FF6B00]/40 bg-[#FF6B00]/15 px-3 py-2 text-xs font-semibold text-[#FF8C2A] transition hover:bg-[#FF6B00] hover:text-white whitespace-nowrap shrink-0 cursor-pointer'
        }
      >
        <Download className="h-3.5 w-3.5" />
        <span>{isInstallable ? 'Install App' : 'Install Desktop App'}</span>
      </button>

      {showDesktopGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#14171D] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FF6B00]/15 text-[#FF6B00]">
                  <MonitorSmartphone className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    Install NNADIX TOOLS
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Run offline as a standalone Mac, Windows, or Mobile app
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowDesktopGuide(false)}
                className="rounded-lg p-1 text-zinc-400 hover:bg-white/5 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-2 text-sm text-zinc-300">
                <li>1. Tap the <strong>Share</strong> icon in Safari.</li>
                <li>2. Scroll down and select <strong>Add to Home Screen</strong>.</li>
              </ol>
            ) : (
              <div className="mt-4 space-y-3 text-sm text-zinc-300">
                <p>
                  Open this app in <strong>Google Chrome</strong> or{' '}
                  <strong>Microsoft Edge</strong> on macOS or Windows:
                </p>
                <ol className="space-y-1.5 text-xs text-zinc-400">
                  <li>
                    1. Click the <strong>Install icon</strong> in the right side of the browser address bar (or open Browser Menu → <em>Save and Share / Apps → Install NNADIX TOOLS</em>).
                  </li>
                  <li>
                    2. Confirm <strong>Install</strong> to add NNADIX TOOLS to your Mac Dock / Applications or Windows Start Menu.
                  </li>
                </ol>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowDesktopGuide(false)}
              className="mt-5 w-full rounded-xl bg-[#FF6B00] py-2.5 text-sm font-semibold text-white transition hover:bg-[#ff7f24] cursor-pointer"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl border border-amber-500/35 bg-[#191510]/95 px-3.5 py-2 text-xs font-medium text-amber-300 shadow-lg backdrop-blur-md">
      <WifiOff className="h-3.5 w-3.5 text-amber-400" />
      <span>Offline Mode — All local sales & inventory data remain active</span>
    </div>
  );
};
