import { useState, useEffect } from 'react';
import { Download, X } from 'lucide-react';

// BeforeInstallPromptEvent is not in the standard TS lib
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISSED_KEY = 'install-banner-dismissed';

export function InstallBanner() {
  const [prompt, setPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);
  const [isIos, setIsIos] = useState(false);

  useEffect(() => {
    // Don't show if already dismissed or already installed
    if (localStorage.getItem(DISMISSED_KEY)) return;
    if (window.matchMedia('(display-mode: standalone)').matches) return;
    if ((navigator as { standalone?: boolean }).standalone) return;

    // iOS Safari — no beforeinstallprompt, show manual instructions
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) && !(window as { MSStream?: unknown }).MSStream;
    if (ios) {
      setIsIos(true);
      setVisible(true);
      return;
    }

    // Chrome / Edge / Android — use the native prompt
    const handler = (e: Event) => {
      e.preventDefault();
      setPrompt(e as BeforeInstallPromptEvent);
      setVisible(true);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  function dismiss() {
    localStorage.setItem(DISMISSED_KEY, '1');
    setVisible(false);
  }

  async function install() {
    if (!prompt) return;
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    if (outcome === 'accepted') setVisible(false);
  }

  if (!visible) return null;

  return (
    <div
      className="fixed bottom-[calc(env(safe-area-inset-bottom)+88px)] left-4 right-4 max-w-lg mx-auto z-50"
      style={{ left: 'max(16px, calc((100vw - 512px) / 2 + 16px))', right: 'max(16px, calc((100vw - 512px) / 2 + 16px))' }}
    >
      <div
        className="glass-card rounded-2xl px-4 py-3 flex items-start gap-3"
        style={{ backdropFilter: 'blur(24px)', WebkitBackdropFilter: 'blur(24px)' }}
      >
        {/* Icon */}
        <div
          className="shrink-0 w-9 h-9 rounded-xl flex items-center justify-center mt-0.5"
          style={{ background: 'rgba(10,132,255,0.18)', border: '1px solid rgba(10,132,255,0.35)' }}
        >
          <Download size={17} className="text-ios-blue" />
        </div>

        {/* Text */}
        <div className="flex-1 min-w-0">
          <p className="text-white text-sm font-semibold leading-snug">Add to Home Screen</p>
          {isIos ? (
            <p className="text-ios-l3 text-xs mt-0.5 leading-relaxed">
              Tap <span className="text-ios-l2">Share</span> then{' '}
              <span className="text-ios-l2">Add to Home Screen</span> to save your data permanently.
            </p>
          ) : (
            <p className="text-ios-l3 text-xs mt-0.5 leading-relaxed">
              Install the app so your tournaments are never lost when you clear your browser.
            </p>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 shrink-0 mt-0.5">
          {!isIos && (
            <button
              onClick={install}
              className="glass-btn-primary rounded-xl px-3 py-1.5 text-white text-xs font-semibold"
            >
              Install
            </button>
          )}
          <button
            onClick={dismiss}
            className="w-7 h-7 flex items-center justify-center rounded-full"
            style={{ background: 'rgba(255,255,255,0.08)' }}
            aria-label="Dismiss"
          >
            <X size={14} className="text-ios-l3" />
          </button>
        </div>
      </div>
    </div>
  );
}
