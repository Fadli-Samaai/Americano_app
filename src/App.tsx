import { useState, useEffect } from 'react';
import { Home } from './components/Home';
import { TournamentSetup } from './components/setup/TournamentSetup';
import { ActiveTournament } from './components/tournament/ActiveTournament';
import { HistoryScreen } from './components/HistoryScreen';
import { useTournamentStore } from './store/tournamentStore';
import { Home as HomeIcon, Play, Clock, Plus } from 'lucide-react';

type Screen = 'home' | 'setup' | 'play' | 'history';

const NAV_ITEMS: { id: Screen; icon: typeof HomeIcon; label: string }[] = [
  { id: 'home',    icon: HomeIcon, label: 'Home'    },
  { id: 'play',    icon: Play,     label: 'Play'    },
  { id: 'history', icon: Clock,    label: 'History' },
  { id: 'setup',   icon: Plus,     label: 'New'     },
];

export default function App() {
  const [screen, setScreen] = useState<Screen>('home');
  const { setActiveTournament } = useTournamentStore();

  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);

  return (
    <div className="h-[100dvh] bg-ios-bg text-ios-l1 flex flex-col max-w-lg mx-auto overflow-hidden">
      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto">
        {screen === 'home' && (
          <Home
            onNewTournament={() => setScreen('setup')}
            onResume={() => setScreen('play')}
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
          />
        )}
        {screen === 'history' && <HistoryScreen />}
      </div>

      {/* Bottom tab bar — glass */}
      <nav
        className="shrink-0 flex backdrop-blur-2xl bg-black/80 border-t border-white/[0.10]"
        style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 8px)' }}
      >
        {NAV_ITEMS.map(({ id, icon: Icon, label }) => (
          <button
            key={id}
            onClick={() => setScreen(id)}
            className={`flex-1 flex flex-col items-center justify-center pt-2 pb-1 gap-0.5 transition-colors active:scale-95 duration-150 ${
              screen === id ? 'text-ios-blue' : 'text-ios-l3'
            }`}
          >
            <Icon size={22} strokeWidth={1.75} />
            <span className="text-[10px] font-medium tracking-tight">{label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
