import { useTournamentStore } from '../store/tournamentStore';
import { computeStandings } from '../engine/standings';
import { Trash2 } from 'lucide-react';

interface Props {
  onHeadToHead: () => void;
}

export function HistoryScreen({ onHeadToHead }: Props) {
  const { tournaments, deleteTournament } = useTournamentStore();
  const completed = [...tournaments]
    .filter(t => t.status === 'completed')
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return (
    <div className="pb-4">
      <div className="px-4 pt-14 pb-6">
        <div className="flex items-center justify-between">
          <h1 className="text-[34px] font-bold tracking-tight text-ios-l1">History</h1>
          <button
            onClick={onHeadToHead}
            style={{
              background: 'rgba(255,255,255,0.09)',
              backdropFilter: 'blur(24px) saturate(1.8)',
              WebkitBackdropFilter: 'blur(24px) saturate(1.8)',
              border: '1px solid rgba(255,255,255,0.18)',
              borderRadius: '9999px',
              boxShadow: 'inset 0 1px 0 0 rgba(255,255,255,0.28)',
              padding: '7px 14px',
              color: '#0A84FF',
              fontSize: '14px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Head-to-Head
          </button>
        </div>
      </div>

      {completed.length === 0 ? (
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
                background: 'rgba(255,159,10,0.15)',
                border:     '1px solid rgba(255,159,10,0.25)',
                boxShadow:  'inset 0 1px 0 0 rgba(255,255,255,0.20)',
              }}
            >
              📋
            </div>
            <p className="font-semibold text-ios-l1">No completed tournaments</p>
            <p className="text-sm text-ios-l2 mt-1">Finish a tournament to see it here</p>
          </div>
        </div>
      ) : (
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
          {completed.map((t, i) => {
            const standings   = computeStandings(t);
            const winner      = standings[0];
            const winnerName  = t.players.find(p => p.id === winner?.playerId)?.name;
            const winnerColor = t.players.find(p => p.id === winner?.playerId)?.avatarColor;

            return (
              <div key={t.id}>
                {i > 0 && <div className="mx-4 h-px bg-white/[0.08]" />}
                <div className="px-4 py-3.5 flex items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-ios-l1 truncate">{t.name}</p>
                    <p className="text-sm text-ios-l2 mt-0.5 capitalize">
                      {t.format} · {t.players.length} players · {t.totalRounds} rounds
                    </p>
                    {winnerName && (
                      <div className="flex items-center gap-2 mt-1.5">
                        <div className="w-3.5 h-3.5 rounded-full shrink-0"
                             style={{ backgroundColor: winnerColor }} />
                        <span className="text-xs text-ios-yellow font-medium">
                          {winnerName} · {winner?.totalPoints} pts
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <span className="text-xs text-ios-l3">
                      {new Date(t.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                    </span>
                    <button
                      onClick={() => { if (confirm(`Delete "${t.name}"?`)) deleteTournament(t.id); }}
                      className="p-1 text-ios-l4 active:text-ios-red transition-colors"
                    >
                      <Trash2 size={15} strokeWidth={1.75} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
