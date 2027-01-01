import type { ReactNode } from 'react';
import { useTournamentStore } from '../store/tournamentStore';
import { Plus, ChevronRight, Users, Trash2, FlagTriangleRight, Info } from 'lucide-react';
import type { Tournament } from '../types';

const FORMAT_LABELS: Record<string, string> = {
  americano: 'Americano',
  mexicano:  'Mexicano',
  mixed:     'Mixed',
  team:      'Team',
};

function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <p className="text-xs font-semibold text-ios-l2 uppercase tracking-wider px-4 mb-2">
      {children}
    </p>
  );
}

function TournamentRow({ t, onResume, onDelete, onEnd }: {
  t: Tournament;
  onResume: () => void;
  onDelete?: () => void;
  onEnd?: () => void;
}) {
  const { setActiveTournament } = useTournamentStore();
  const isLive = t.status === 'active';

  const statusCfg = {
    active:    { label: 'Live',  cls: 'text-ios-green bg-ios-green/[0.15] border border-ios-green/20'  },
    completed: { label: 'Done',  cls: 'text-ios-l3 bg-white/[0.06] border border-white/[0.10]'         },
    setup:     { label: 'Setup', cls: 'text-ios-blue bg-ios-blue/[0.15] border border-ios-blue/20'     },
  }[t.status];

  return (
    <div className="flex items-center gap-2 px-4 py-3 transition-all duration-150">
      {/* Resume tap area */}
      <button
        onClick={() => { setActiveTournament(t.id); onResume(); }}
        className="flex-1 min-w-0 flex items-center gap-3 text-left active:opacity-70 transition-opacity"
      >
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-ios-l1 truncate leading-snug">{t.name}</p>
          <p className="text-sm text-ios-l2 mt-0.5 flex items-center gap-2">
            <span>{FORMAT_LABELS[t.format]}</span>
            <span className="w-px h-3 bg-white/10 inline-block" />
            <span className="flex items-center gap-1">
              <Users size={11} strokeWidth={1.75} />
              {t.players.length}
            </span>
            <span className="w-px h-3 bg-white/10 inline-block" />
            <span>{new Date(t.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
          </p>
        </div>
        <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full shrink-0 ${statusCfg.cls}`}>
          {statusCfg.label}
        </span>
        {!isLive && <ChevronRight size={14} strokeWidth={1.75} className="text-ios-l4 shrink-0" />}
      </button>

      {/* Live action buttons */}
      {isLive && (
        <div className="flex items-center gap-1.5 shrink-0">
          {onEnd && (
            <button
              onClick={onEnd}
              className="w-8 h-8 flex items-center justify-center rounded-full active:opacity-60 transition-opacity"
              style={{ background: 'rgba(255,255,255,0.09)', border: '1px solid rgba(255,255,255,0.18)', boxShadow: 'inset 0 1px 0 0 rgba(255,255,255,0.28)' }}
            >
              <FlagTriangleRight size={14} strokeWidth={1.75} className="text-ios-l2" />
            </button>
          )}
          {onDelete && (
            <button
              onClick={onDelete}
              className="w-8 h-8 flex items-center justify-center rounded-full active:opacity-60 transition-opacity"
              style={{ background: 'rgba(255,59,48,0.12)', border: '1px solid rgba(255,59,48,0.22)', boxShadow: 'inset 0 1px 0 0 rgba(255,255,255,0.12)' }}
            >
              <Trash2 size={14} strokeWidth={1.75} className="text-ios-red" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function GlassGroup({ children }: { children: ReactNode }) {
  return (
    <div
      className="mx-4 overflow-hidden"
      style={{
        background:       'rgba(255,255,255,0.06)',
        backdropFilter:   'blur(40px) saturate(1.5)',
        WebkitBackdropFilter: 'blur(40px) saturate(1.5)',
        border:           '1px solid rgba(255,255,255,0.12)',
        borderRadius:     '20px',
        boxShadow:        'inset 0 1px 0 0 rgba(255,255,255,0.18), 0 8px 24px -4px rgba(0,0,0,0.5)',
      }}
    >
      {children}
    </div>
  );
}

export function Home({
  onNewTournament,
  onResume,
  onInstallInfo,
}: {
  onNewTournament: () => void;
  onResume: () => void;
  onInstallInfo?: () => void;
}) {
  const { tournaments, deleteTournament, endTournament } = useTournamentStore();
  const sorted = [...tournaments].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );
  const active = sorted.filter(t => t.status === 'active');
  const others  = sorted.filter(t => t.status !== 'active');

  return (
    <div className="pb-4">
      {/* Large title */}
      <div className="px-4 pt-8 pb-6">
        <div className="flex items-center justify-between">
          <h1 className="text-[34px] font-bold tracking-tight text-ios-l1 leading-none">Let's Play</h1>
          {onInstallInfo && (
            <button
              onClick={onInstallInfo}
              className="w-8 h-8 flex items-center justify-center rounded-full"
              style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.12)' }}
              aria-label="Install app"
            >
              <Info size={16} className="text-ios-l3" />
            </button>
          )}
        </div>
        <h1 className="text-[34px] font-bold tracking-tight text-ios-l2 leading-none">Americano</h1>
      </div>

      {/* New Tournament — glass CTA */}
      <div className="px-4 mb-8">
        <button
          onClick={onNewTournament}
          className="glass-btn-primary w-full text-white font-semibold text-[17px] py-4 flex items-center justify-center gap-2.5 transition-all duration-150 active:scale-[0.97]"
        >
          <Plus size={20} strokeWidth={2} />
          New Tournament
        </button>
      </div>

      {/* Live */}
      {active.length > 0 && (
        <div className="mb-6">
          <SectionLabel>Live</SectionLabel>
          <GlassGroup>
            {active.map((t, i) => (
              <div key={t.id}>
                {i > 0 && <div className="mx-4 h-px bg-white/[0.08]" />}
                <TournamentRow
                  t={t}
                  onResume={onResume}
                  onEnd={() => { if (confirm(`End "${t.name}"? It will be marked as completed.`)) endTournament(t.id); }}
                  onDelete={() => { if (confirm(`Delete "${t.name}"? This cannot be undone.`)) deleteTournament(t.id); }}
                />
              </div>
            ))}
          </GlassGroup>
        </div>
      )}

      {/* Recent */}
      {others.length > 0 && (
        <div className="mb-6">
          <SectionLabel>Recent</SectionLabel>
          <GlassGroup>
            {others.slice(0, 6).map((t, i) => (
              <div key={t.id}>
                {i > 0 && <div className="mx-4 h-px bg-white/[0.08]" />}
                <TournamentRow t={t} onResume={onResume} />
              </div>
            ))}
          </GlassGroup>
        </div>
      )}

      {/* Empty state */}
      {tournaments.length === 0 && (
        <div className="px-4">
          <div
            className="p-8 text-center"
            style={{
              background:       'rgba(255,255,255,0.05)',
              backdropFilter:   'blur(40px) saturate(1.5)',
              WebkitBackdropFilter: 'blur(40px) saturate(1.5)',
              border:           '1px solid rgba(255,255,255,0.10)',
              borderRadius:     '24px',
              boxShadow:        'inset 0 1px 0 0 rgba(255,255,255,0.15)',
            }}
          >
            <div
              className="w-16 h-16 rounded-full flex items-center justify-center text-2xl mx-auto mb-4"
              style={{
                background: 'rgba(255,255,255,0.10)',
                border:     '1px solid rgba(255,255,255,0.18)',
                boxShadow:  'inset 0 1px 0 0 rgba(255,255,255,0.20)',
              }}
            >
              🎾
            </div>
            <p className="font-semibold text-ios-l1">No tournaments yet</p>
            <p className="text-sm text-ios-l2 mt-1">Tap New Tournament to get started</p>
          </div>
        </div>
      )}
    </div>
  );
}
