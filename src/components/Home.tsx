import { useTournamentStore } from '../store/tournamentStore';
import { Plus, ChevronRight, Users } from 'lucide-react';
import type { Tournament } from '../types';

const FORMAT_LABELS: Record<string, string> = {
  americano: 'Americano',
  mexicano: 'Mexicano',
  mixed: 'Mixed',
  team: 'Team',
};

function TournamentRow({ t, onResume }: { t: Tournament; onResume: () => void }) {
  const { setActiveTournament } = useTournamentStore();

  const statusConfig = {
    active:    { label: 'Live',  color: 'text-ios-green bg-ios-green/15'  },
    completed: { label: 'Done',  color: 'text-ios-l3 bg-ios-surface'      },
    setup:     { label: 'Setup', color: 'text-ios-blue bg-ios-blue/15'    },
  }[t.status];

  return (
    <button
      onClick={() => { setActiveTournament(t.id); onResume(); }}
      className="w-full flex items-center gap-3 px-4 py-3.5 active:bg-white/[0.04] transition-colors duration-150 text-left"
    >
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-ios-l1 truncate leading-snug">{t.name}</p>
        <p className="text-sm text-ios-l2 mt-0.5 flex items-center gap-2">
          <span>{FORMAT_LABELS[t.format]}</span>
          <span className="w-px h-3 bg-ios-surface inline-block" />
          <span className="flex items-center gap-1">
            <Users size={11} strokeWidth={1.75} />
            {t.players.length}
          </span>
          <span className="w-px h-3 bg-ios-surface inline-block" />
          <span>{new Date(t.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
        </p>
      </div>
      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full shrink-0 ${statusConfig.color}`}>
        {statusConfig.label}
      </span>
      <ChevronRight size={15} strokeWidth={1.75} className="text-ios-l4 shrink-0" />
    </button>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-xs font-semibold text-ios-l2 uppercase tracking-wider px-4 mb-1.5">
      {children}
    </p>
  );
}

function GroupedList({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-4 bg-ios-card rounded-2xl overflow-hidden divide-y divide-ios-sep">
      {children}
    </div>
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
    <div className="pb-6">
      {/* Large title header */}
      <div className="px-4 pt-14 pb-6">
        <h1 className="text-[34px] font-bold tracking-tight text-ios-l1 leading-none">
          Padel
        </h1>
        <h1 className="text-[34px] font-bold tracking-tight text-ios-l2 leading-none">
          Tracker
        </h1>
      </div>

      {/* New Tournament CTA */}
      <div className="px-4 mb-8">
        <button
          onClick={onNewTournament}
          className="w-full bg-ios-blue active:bg-ios-blue/80 text-white font-semibold text-[17px] rounded-2xl py-4 flex items-center justify-center gap-2.5 transition-all duration-150 active:scale-[0.98]"
        >
          <Plus size={20} strokeWidth={2} />
          New Tournament
        </button>
      </div>

      {/* Live tournaments */}
      {active.length > 0 && (
        <div className="mb-6">
          <SectionLabel>Live</SectionLabel>
          <GroupedList>
            {active.map(t => (
              <TournamentRow key={t.id} t={t} onResume={onResume} />
            ))}
          </GroupedList>
        </div>
      )}

      {/* Recent */}
      {others.length > 0 && (
        <div className="mb-6">
          <SectionLabel>Recent</SectionLabel>
          <GroupedList>
            {others.slice(0, 6).map(t => (
              <TournamentRow key={t.id} t={t} onResume={onResume} />
            ))}
          </GroupedList>
        </div>
      )}

      {/* Empty state */}
      {tournaments.length === 0 && (
        <div className="text-center py-20 px-8">
          <div className="text-5xl mb-4">🎾</div>
          <p className="font-semibold text-ios-l1">No tournaments yet</p>
          <p className="text-sm text-ios-l2 mt-1">Tap New Tournament to get started</p>
        </div>
      )}
    </div>
  );
}
