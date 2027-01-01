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

  function dismiss() {
    markInstallModalSeen();
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-5"
      style={{ background: 'rgba(0,0,0,0.60)', backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)' }}
      onClick={dismiss}
    >
      <div
        className="w-full max-w-[340px] rounded-[24px] p-5 relative"
        style={{
          background: 'rgba(255,255,255,0.06)',
          border: '1px solid rgba(255,255,255,0.14)',
          boxShadow: 'inset 0 1px 0 0 rgba(255,255,255,0.18)',
          backdropFilter: 'blur(40px)',
          WebkitBackdropFilter: 'blur(40px)',
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* X close button */}
        <button
          onClick={dismiss}
          className="absolute top-4 right-4 w-7 h-7 flex items-center justify-center rounded-full"
          style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.10)' }}
          aria-label="Close"
        >
          <X size={14} style={{ color: '#8E8E93' }} />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3 mb-4 pr-8">
          <div
            className="shrink-0 rounded-xl p-2.5"
            style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.12)' }}
          >
            <Download size={18} style={{ color: '#8E8E93' }} />
          </div>
          <div>
            <p className="text-white text-lg font-semibold leading-tight">Add to Home Screen</p>
            <p className="text-xs mt-1" style={{ color: '#A1A1AA' }}>
              Saves your data on your device so you won't lose it.
            </p>
          </div>
        </div>

        {/* Steps */}
        <div className="space-y-2.5">
          {ios ? (
            <>
              <Step n={1} icon={<Share size={14} style={{ color: '#8E8E93' }} />}>
                Tap the <span className="text-white font-medium">Share</span> button in Safari
              </Step>
              <Step n={2} icon={<PlusSquare size={14} style={{ color: '#8E8E93' }} />}>
                Tap <span className="text-white font-medium">Add to Home Screen</span>
              </Step>
              <Step n={3} icon={<Download size={14} style={{ color: '#8E8E93' }} />}>
                Tap <span className="text-white font-medium">Add</span> in the top right
              </Step>
            </>
          ) : (
            <>
              <Step n={1} icon={<MoreVertical size={14} style={{ color: '#8E8E93' }} />}>
                Tap the <span className="text-white font-medium">menu (⋮)</span> in Chrome
              </Step>
              <Step n={2} icon={<Download size={14} style={{ color: '#8E8E93' }} />}>
                Tap <span className="text-white font-medium">Add to Home screen</span>
              </Step>
              <Step n={3} icon={<PlusSquare size={14} style={{ color: '#8E8E93' }} />}>
                Tap <span className="text-white font-medium">Install</span>
              </Step>
            </>
          )}
        </div>

        {/* Close button */}
        <button
          onClick={dismiss}
          className="mt-5 w-full py-2.5 rounded-2xl text-sm font-medium transition-colors"
          style={{
            background: 'rgba(255,255,255,0.06)',
            border: '1px solid rgba(255,255,255,0.08)',
            color: '#D4D4D8',
          }}
        >
          Close
        </button>
      </div>
    </div>
  );
}

function Step({ n, icon, children }: { n: number; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2.5">
      <div
        className="shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-semibold"
        style={{
          background: 'rgba(255,255,255,0.10)',
          border: '1px solid rgba(255,255,255,0.14)',
          color: '#D4D4D8',
        }}
      >
        {n}
      </div>
      <div className="flex items-center gap-1.5 flex-1">
        {icon}
        <p className="text-xs leading-snug" style={{ color: '#A1A1AA' }}>{children}</p>
      </div>
    </div>
  );
}
