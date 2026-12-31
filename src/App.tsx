import { useState, useEffect } from 'react';
import { Home } from './components/Home';
import { TournamentSetup } from './components/setup/TournamentSetup';
import { ActiveTournament } from './components/tournament/ActiveTournament';
import { HistoryScreen } from './components/HistoryScreen';
import { useTournamentStore } from './store/tournamentStore';
import { Home as HomeIcon, Play, Trophy, History } from 'lucide-react';

type Screen = 'home' | 'setup' | 'play' | 'history';

export default function App() {
  const [screen, setScreen] = useState<Screen>('home');
  const { setActiveTournament } = useTournamentStore();

  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);

  return (
    <div className="min-h-screen bg-slate-900 text-white flex flex-col max-w-lg mx-auto relative">
      <div className="flex-1 overflow-y-auto pb-20">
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
          <ActiveTournament onEnd={() => { setActiveTournament(null); setScreen('home'); }} />
        )}
        {screen === 'history' && <HistoryScreen />}
      </div>

      <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-lg bg-slate-800 border-t border-slate-700 flex pb-safe">
        {(
          [
            { id: 'home' as Screen, icon: HomeIcon, label: 'Home' },
            { id: 'play' as Screen, icon: Play, label: 'Play' },
            { id: 'history' as Screen, icon: History, label: 'History' },
            { id: 'setup' as Screen, icon: Trophy, label: 'New' },
          ]
        ).map(({ id, icon: Icon, label }) => (
          <button
            key={id}
            onClick={() => setScreen(id)}
            className={`flex-1 flex flex-col items-center justify-center py-3 gap-1 transition-colors ${
              screen === id ? 'text-sky-400' : 'text-slate-400'
            }`}
          >
            <Icon size={22} />
            <span className="text-xs font-medium">{label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
