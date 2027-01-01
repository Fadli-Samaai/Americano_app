import { useState, useEffect, useMemo } from 'react';
import { Home } from './components/Home';
import { TournamentSetup } from './components/setup/TournamentSetup';
import { ActiveTournament } from './components/tournament/ActiveTournament';
import { HistoryScreen } from './components/HistoryScreen';
import { HeadToHeadView } from './components/HeadToHeadView';
import { TVCodeEntry } from './components/tv/TVCodeEntry';
import { TVDisplay } from './components/tv/TVDisplay';
import { InstallModal, shouldShowInstallModal, markInstallModalSeen } from './components/InstallModal';
import { useTournamentStore } from './store/tournamentStore';
import { Home as HomeIcon, Play, Clock, Plus } from 'lucide-react';

type Screen = 'home' | 'setup' | 'play' | 'history' | 'headToHead' | 'tv';

const VALID_SCREENS = new Set<Screen>(['home', 'setup', 'play', 'history', 'headToHead', 'tv']);

function hashToScreen(hash: string): Screen {
  const h = hash.replace('#', '');
  if (h === 'tv' || h.startsWith('tv/')) return 'tv';
  const s = h as Screen;
  return VALID_SCREENS.has(s) ? s : 'home';
}

const NAV_ITEMS: { id: Screen; icon: typeof HomeIcon; label: string }[] = [
  { id: 'home',    icon: HomeIcon, label: 'Home'    },
  { id: 'play',    icon: Play,     label: 'Play'    },
  { id: 'history', icon: Clock,    label: 'History' },
  { id: 'setup',   icon: Plus,     label: 'New'     },
];

export default function App() {
  const [screen, setScreenState] = useState<Screen>(() => hashToScreen(window.location.hash));
  const [h2hInitialPlayerId, setH2hInitialPlayerId] = useState<string | null>(null);
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [tvCode, setTvCode] = useState<string | null>(() => {
    const h = window.location.hash.replace('#', '');
    return h.startsWith('tv/') ? h.slice(3).toUpperCase() : null;
  });
  const { setActiveTournament, tournaments } = useTournamentStore();
  const showNav = screen !== 'setup' && screen !== 'headToHead' && screen !== 'tv';

  const isInstalled =
    window.matchMedia('(display-mode: standalone)').matches ||
    !!(navigator as { standalone?: boolean }).standalone;

  function setScreen(s: Screen) {
    if (s !== 'tv') setTvCode(null);
    window.location.hash = s === 'home' ? '' : s;
    setScreenState(s);
  }

  const allPlayers = useMemo(() => {
    const seen = new Set<string>();
    const result = [];
    for (const t of tournaments) {
      for (const p of t.players) {
        if (!seen.has(p.id)) {
          seen.add(p.id);
          result.push(p);
        }
      }
    }
    return result;
  }, [tournaments]);

  useEffect(() => {
    document.documentElement.classList.add('dark');
    if (shouldShowInstallModal()) setShowInstallModal(true);

    function onHashChange() {
      const h = window.location.hash.replace('#', '');
      setScreenState(hashToScreen(window.location.hash));
      if (h.startsWith('tv/')) {
        setTvCode(h.slice(3).toUpperCase());
      } else if (h === 'tv') {
        setTvCode(null);
      }
    }
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  return (
    <>
      {/* ── Ambient canvas sheen ────────────────────────────────────────── */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        {/* Neutral-white radial sheen — top center */}
        <div
          className="absolute -top-60 left-1/2 -translate-x-1/2 w-[600px] h-[480px] rounded-full"
          style={{ background: 'rgba(255,255,255,0.04)', filter: 'blur(100px)' }}
        />
      </div>

      {/* ── TV route — full viewport, bypasses mobile shell ─────────────── */}
      {screen === 'tv' && (
        tvCode
          ? <TVDisplay code={tvCode} onBack={() => { setTvCode(null); setScreen('home'); }} />
          : <TVCodeEntry onJoin={(c) => { setTvCode(c); window.location.hash = `tv/${c}`; }} onBack={() => setScreen('home')} />
      )}

      {/* ── Mobile shell ─────────────────────────────────────────────────── */}
      {screen !== 'tv' && (
        <div className="h-full max-w-lg mx-auto flex flex-col">
          <div className={`flex-1 overflow-y-auto ${showNav ? 'pb-nav' : ''}`}>
            {screen === 'home' && (
              <Home
                onNewTournament={() => setScreen('setup')}
                onResume={() => setScreen('play')}
                onInstallInfo={!isInstalled ? () => setShowInstallModal(true) : undefined}
              />
            )}
            {screen === 'setup' && (
              <TournamentSetup
                onStart={() => setScreen('play')}
                onCancel={() => setScreen('home')}
              />
            )}
            {screen === 'play' && (
              <ActiveTournament
                onEnd={() => {
                  setActiveTournament(null);
                  setScreen('home');
                }}
                onHeadToHead={(id) => {
                  setH2hInitialPlayerId(id);
                  setScreen('headToHead');
                }}
              />
            )}
            {screen === 'history' && (
              <HistoryScreen
                onHeadToHead={() => setScreen('headToHead')}
              />
            )}
            {screen === 'headToHead' && (
              <HeadToHeadView
                tournaments={tournaments}
                allPlayers={allPlayers}
                initialPlayerAId={h2hInitialPlayerId ?? undefined}
                onClose={() => setScreen('home')}
              />
            )}
          </div>
        </div>
      )}

      {/* ── Install modal ──────────────────────────────────────────────── */}
      {showInstallModal && (
        <InstallModal onClose={() => { markInstallModalSeen(); setShowInstallModal(false); }} />
      )}

      {/* ── Floating glass tab bar ──────────────────────────────────────── */}
      {showNav && (
        <nav
          className="fixed left-0 right-0 max-w-lg mx-auto z-50 px-4"
          style={{ bottom: 'max(20px, calc(env(safe-area-inset-bottom) + 8px))' }}
        >
          <div className="glass-nav p-1.5 flex">
            {NAV_ITEMS.map(({ id, icon: Icon, label }) => (
              <button
                key={id}
                onClick={() => setScreen(id)}
                className="relative flex-1 flex flex-col items-center justify-center py-2 gap-0.5 rounded-full transition-all duration-150 active:scale-[0.93]"
              >
                {/* Active lens */}
                {screen === id && (
                  <span
                    className="absolute inset-0 rounded-full"
                    style={{
                      background: 'rgba(255,255,255,0.14)',
                      boxShadow: 'inset 0 1px 0 0 rgba(255,255,255,0.22)',
                    }}
                  />
                )}
                <Icon
                  size={21}
                  strokeWidth={screen === id ? 2 : 1.75}
                  className={`relative z-10 transition-colors duration-150 ${
                    screen === id ? 'text-ios-blue' : 'text-ios-l3'
                  }`}
                />
                <span
                  className={`relative z-10 text-[10px] font-medium tracking-tight transition-colors duration-150 ${
                    screen === id ? 'text-ios-blue' : 'text-ios-l3'
                  }`}
                >
                  {label}
                </span>
              </button>
            ))}
          </div>
        </nav>
      )}
    </>
  );
}
