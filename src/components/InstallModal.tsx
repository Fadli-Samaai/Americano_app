import { X, Share, MoreVertical, PlusSquare, Download } from 'lucide-react';

const SEEN_KEY = 'install-modal-seen';

function isInstalled() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    !!(navigator as { standalone?: boolean }).standalone
  );
}

function isIos() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) &&
    !(window as { MSStream?: unknown }).MSStream;
}

export function shouldShowInstallModal(): boolean {
  if (isInstalled()) return false;
  return !localStorage.getItem(SEEN_KEY);
}

export function markInstallModalSeen() {
  localStorage.setItem(SEEN_KEY, '1');
}

interface InstallPrompt {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}

interface Props {
  installPrompt: InstallPrompt | null;
  onClose: () => void;
}

export function InstallModal({ installPrompt, onClose }: Props) {
  const ios = isIos();

  function dismiss() {
    markInstallModalSeen();
    onClose();
  }

  async function handleInstall() {
    if (installPrompt) {
      // Android / Chrome — trigger the native prompt
      await installPrompt.prompt();
      const { outcome } = await installPrompt.userChoice;
      if (outcome === 'accepted') { onClose(); return; }
    } else if (ios && navigator.share) {
      // iOS Safari — open the share sheet so user can tap "Add to Home Screen"
      try {
        await navigator.share({ title: "Let's Play Americano", url: window.location.href });
      } catch {
        // user cancelled share sheet — that's fine, keep modal open
      }
      return;
    }
    // Fallback: just close (steps are visible)
    dismiss();
  }

  const installLabel = installPrompt
    ? 'Install Now'
    : ios
      ? 'Open Share Menu'
      : 'How to Install';

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-5"
      style={{ background: 'rgba(0,0,0,0.60)', backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)' }}
      onClick={dismiss}
    >
      <div
        className="glass-card w-full max-w-[340px] rounded-[24px] p-5 relative"
        style={{ backdropFilter: 'blur(40px)', WebkitBackdropFilter: 'blur(40px)' }}
        onClick={e => e.stopPropagation()}
      >
        {/* Close button */}
        <button
          onClick={dismiss}
          className="absolute top-4 right-4 w-7 h-7 flex items-center justify-center rounded-full"
          style={{ background: 'rgba(255,255,255,0.10)' }}
          aria-label="Close"
        >
          <X size={14} className="text-ios-l2" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3 mb-3 pr-8">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{ background: 'rgba(10,132,255,0.18)', border: '1px solid rgba(10,132,255,0.35)' }}
          >
            <Download size={18} className="text-ios-blue" />
          </div>
          <div>
            <p className="text-white font-bold text-base leading-tight">Add to Home Screen</p>
            <p className="text-ios-l3 text-xs mt-0.5">Saves your data on your device so you won't lose it.</p>
          </div>
        </div>

        {/* Steps */}
        <div className="space-y-2.5 mt-4">
          {ios ? (
            <>
              <Step n={1} icon={<Share size={14} className="text-ios-blue" />}>
                Tap the <span className="text-ios-l1 font-semibold">Share</span> button in Safari
              </Step>
              <Step n={2} icon={<PlusSquare size={14} className="text-ios-blue" />}>
                Tap <span className="text-ios-l1 font-semibold">Add to Home Screen</span>
              </Step>
              <Step n={3} icon={<Download size={14} className="text-ios-blue" />}>
                Tap <span className="text-ios-l1 font-semibold">Add</span> in the top right
              </Step>
            </>
          ) : (
            <>
              <Step n={1} icon={<MoreVertical size={14} className="text-ios-blue" />}>
                Tap the <span className="text-ios-l1 font-semibold">menu (⋮)</span> in Chrome
              </Step>
              <Step n={2} icon={<Download size={14} className="text-ios-blue" />}>
                Tap <span className="text-ios-l1 font-semibold">Add to Home screen</span>
              </Step>
              <Step n={3} icon={<PlusSquare size={14} className="text-ios-blue" />}>
                Tap <span className="text-ios-l1 font-semibold">Install</span>
              </Step>
            </>
          )}
        </div>

        {/* Install CTA */}
        <button
          onClick={handleInstall}
          className="glass-btn-primary mt-5 w-full py-2.5 rounded-2xl text-white text-sm font-semibold"
        >
          {installLabel}
        </button>
      </div>
    </div>
  );
}

function Step({ n, icon, children }: { n: number; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2.5">
      <div
        className="shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold text-ios-blue"
        style={{ background: 'rgba(10,132,255,0.15)', border: '1px solid rgba(10,132,255,0.25)' }}
      >
        {n}
      </div>
      <div className="flex items-center gap-1.5 flex-1">
        {icon}
        <p className="text-ios-l2 text-xs leading-snug">{children}</p>
      </div>
    </div>
  );
}
