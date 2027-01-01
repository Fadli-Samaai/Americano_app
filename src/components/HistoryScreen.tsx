import { useTournamentStore } from '../store/tournamentStore';
import { computeStandings } from '../engine/standings';
import { Trash2 } from 'lucide-react';

export function HistoryScreen() {
  const { tournaments, deleteTournament } = useTournamentStore();
  const completed = [...tournaments]
    .filter(t => t.status === 'completed')
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return (
    <div className="pb-8">
      <div className="px-4 pt-14 pb-6">
        <h1 className="text-[34px] font-bold tracking-tight text-ios-l1 leading-none">
          History
        </h1>
      </div>

      {completed.length === 0 ? (
        <div className="text-center py-20 px-8">
          <div className="text-5xl mb-4">📋</div>
          <p className="font-semibold text-ios-l1">No completed tournaments</p>
          <p className="text-sm text-ios-l2 mt-1">Finish a tournament to see it here</p>
        </div>
      ) : (
        <div className="mx-4 bg-ios-card rounded-2xl overflow-hidden divide-y divide-ios-sep">
          {completed.map(t => {
            const standings = computeStandings(t);
            const winner = standings[0];
            const winnerName = t.players.find(p => p.id === winner?.playerId)?.name;
            const winnerColor = t.players.find(p => p.id === winner?.playerId)?.avatarColor;

            return (
              <div key={t.id} className="px-4 py-3.5 flex items-start gap-3">
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-ios-l1 truncate">{t.name}</p>
                  <p className="text-sm text-ios-l2 mt-0.5 capitalize">
                    {t.format} · {t.players.length} players · {t.totalRounds} rounds
                  </p>
                  {winnerName && (
                    <div className="flex items-center gap-2 mt-1.5">
                      <div
                        className="w-3.5 h-3.5 rounded-full shrink-0"
                        style={{ backgroundColor: winnerColor }}
                      />
                      <span className="text-xs text-ios-yellow font-medium">
                        {winnerName} · {winner?.totalPoints} pts
                      </span>
                    </div>
                  )}
                </div>
                <div className="flex flex-col items-end gap-2 shrink-0">
                  <span className="text-xs text-ios-l3">
                    {new Date(t.date).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                    })}
                  </span>
                  <button
                    onClick={() => {
                      if (confirm(`Delete "${t.name}"?`)) deleteTournament(t.id);
                    }}
                    className="p-1 text-ios-l4 active:text-ios-red transition-colors"
                  >
                    <Trash2 size={16} strokeWidth={1.75} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
