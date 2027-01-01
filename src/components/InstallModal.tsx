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

interface Props {
  onClose: () => void;
}

export function InstallModal({ onClose }: Props) {
  const ios = isIos();

  function close() {
    markInstallModalSeen();
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center"
      style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)' }}
      onClick={close}
    >
      <div
        className="glass-card w-full max-w-lg rounded-t-3xl px-5 pt-5 pb-10 mx-0"
        style={{ backdropFilter: 'blur(40px)', WebkitBackdropFilter: 'blur(40px)' }}
        onClick={e => e.stopPropagation()}
      >
        {/* Handle + close */}
        <div className="flex items-center justify-between mb-5">
          <div className="w-8 h-1 rounded-full mx-auto" style={{ background: 'rgba(255,255,255,0.25)' }} />
          <button
            onClick={close}
            className="absolute right-5 top-5 w-7 h-7 flex items-center justify-center rounded-full"
            style={{ background: 'rgba(255,255,255,0.10)' }}
            aria-label="Close"
          >
            <X size={14} className="text-ios-l2" />
          </button>
        </div>

        {/* Header */}
        <div className="flex items-center gap-3 mb-2">
          <div
            className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
            style={{ background: 'rgba(10,132,255,0.18)', border: '1px solid rgba(10,132,255,0.35)' }}
          >
            <Download size={22} className="text-ios-blue" />
          </div>
          <div>
            <p className="text-white font-bold text-lg leading-tight">Add to Home Screen</p>
            <p className="text-ios-l3 text-sm">Keep your tournaments safe</p>
          </div>
        </div>

        <p className="text-ios-l3 text-sm mb-6 leading-relaxed">
          Installing saves your data as app storage — it won't be lost when you clear your browser cache.
        </p>

        {/* Steps */}
        <div className="space-y-3">
          {ios ? (
            <>
              <Step n={1} icon={<Share size={16} className="text-ios-blue" />}>
                Tap the <span className="text-ios-l1 font-semibold">Share</span> button at the bottom of your Safari browser
              </Step>
              <Step n={2} icon={<PlusSquare size={16} className="text-ios-blue" />}>
                Scroll down and tap{' '}
                <span className="text-ios-l1 font-semibold">Add to Home Screen</span>
              </Step>
              <Step n={3} icon={<Download size={16} className="text-ios-blue" />}>
                Tap <span className="text-ios-l1 font-semibold">Add</span> in the top right — done!
              </Step>
            </>
          ) : (
            <>
              <Step n={1} icon={<MoreVertical size={16} className="text-ios-blue" />}>
                Tap the <span className="text-ios-l1 font-semibold">three-dot menu</span> (⋮) in the top right of Chrome
              </Step>
              <Step n={2} icon={<Download size={16} className="text-ios-blue" />}>
                Tap <span className="text-ios-l1 font-semibold">Add to Home screen</span> or{' '}
                <span className="text-ios-l1 font-semibold">Install app</span>
              </Step>
              <Step n={3} icon={<PlusSquare size={16} className="text-ios-blue" />}>
                Tap <span className="text-ios-l1 font-semibold">Install</span> — the app icon will appear on your home screen
              </Step>
            </>
          )}
        </div>

        {/* Dismiss */}
        <button
          onClick={close}
          className="mt-6 w-full py-3 rounded-2xl text-ios-l2 text-sm font-medium"
          style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.10)' }}
        >
          Maybe later
        </button>
      </div>
    </div>
  );
}

function Step({ n, icon, children }: { n: number; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <div
        className="shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-ios-blue"
        style={{ background: 'rgba(10,132,255,0.15)', border: '1px solid rgba(10,132,255,0.25)' }}
      >
        {n}
      </div>
      <div className="flex items-center gap-2 flex-1 pt-1">
        {icon}
        <p className="text-ios-l2 text-sm leading-snug">{children}</p>
      </div>
    </div>
  );
}
