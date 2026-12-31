import { useTournamentStore } from '../store/tournamentStore';
import { Plus, ChevronRight, Trophy, Users } from 'lucide-react';
import type { Tournament } from '../types';

const FORMAT_LABELS: Record<string, string> = {
  americano: 'Americano',
  mexicano: 'Mexicano',
  mixed: 'Mixed',
  team: 'Team',
};

function TournamentCard({
  t,
  onResume,
}: {
  t: Tournament;
  onResume: () => void;
}) {
  const { setActiveTournament } = useTournamentStore();
  return (
    <button
      onClick={() => {
        setActiveTournament(t.id);
        onResume();
      }}
      className="w-full bg-slate-800 rounded-2xl p-4 flex items-center gap-4 text-left active:scale-95 transition-transform"
    >
      <div className="bg-sky-500/20 rounded-xl p-3">
        <Trophy size={22} className="text-sky-400" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="font-semibold text-white truncate">{t.name}</div>
        <div className="text-sm text-slate-400 flex gap-3 mt-0.5">
          <span>{FORMAT_LABELS[t.format]}</span>
          <span className="flex items-center gap-1">
            <Users size={12} />
            {t.players.length}
          </span>
          <span>{new Date(t.date).toLocaleDateString()}</span>
        </div>
      </div>
      <div
        className={`text-xs font-medium px-2 py-1 rounded-full shrink-0 ${
          t.status === 'active'
            ? 'bg-lime-500/20 text-lime-400'
            : t.status === 'completed'
            ? 'bg-slate-600 text-slate-400'
            : 'bg-sky-500/20 text-sky-400'
        }`}
      >
        {t.status === 'active' ? 'Live' : t.status === 'completed' ? 'Done' : 'Setup'}
      </div>
      <ChevronRight size={16} className="text-slate-500 shrink-0" />
    </button>
  );
}

export function Home({
  onNewTournament,
  onResume,
}: {
  onNewTournament: () => void;
  onResume: () => void;
}) {
  const { tournaments } = useTournamentStore();
  const sorted = [...tournaments].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );
  const active = sorted.filter(t => t.status === 'active');
  const others = sorted.filter(t => t.status !== 'active');

  return (
    <div className="p-4 space-y-6">
      <div className="pt-6">
        <h1 className="text-3xl font-black text-white">Padel Tracker</h1>
        <p className="text-slate-400 text-sm mt-1">Americano & Mexicano</p>
      </div>

      <button
        onClick={onNewTournament}
        className="w-full bg-sky-500 hover:bg-sky-400 active:bg-sky-600 text-white font-bold text-lg rounded-2xl py-5 flex items-center justify-center gap-3 transition-colors shadow-lg shadow-sky-500/25"
      >
        <Plus size={24} />
        New Tournament
      </button>

      {active.length > 0 && (
        <div>
          <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
            Live
          </h2>
          <div className="space-y-3">
            {active.map(t => (
              <TournamentCard key={t.id} t={t} onResume={onResume} />
            ))}
          </div>
        </div>
      )}

      {others.length > 0 && (
        <div>
          <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
            Recent
          </h2>
          <div className="space-y-3">
            {others.slice(0, 5).map(t => (
              <TournamentCard key={t.id} t={t} onResume={onResume} />
            ))}
          </div>
        </div>
      )}

      {tournaments.length === 0 && (
        <div className="text-center py-16 text-slate-500">
          <Trophy size={48} className="mx-auto mb-4 opacity-30" />
          <p className="font-medium">No tournaments yet.</p>
          <p className="text-sm mt-1">Tap New Tournament to get started!</p>
        </div>
      )}
    </div>
  );
}
