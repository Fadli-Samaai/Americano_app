import { useTournamentStore } from '../store/tournamentStore';
import { computeStandings } from '../engine/standings';
import { Trash2, Trophy } from 'lucide-react';

export function HistoryScreen() {
  const { tournaments, deleteTournament } = useTournamentStore();
  const completed = [...tournaments]
    .filter(t => t.status === 'completed')
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  if (completed.length === 0) {
    return (
      <div className="p-4 text-center py-20 text-slate-500">
        <Trophy size={40} className="mx-auto mb-3 opacity-30" />
        <p className="font-medium">No completed tournaments yet.</p>
        <p className="text-sm mt-1">Finish a tournament to see it here.</p>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4">
      <h1 className="text-xl font-bold pt-4 text-white">History</h1>
      {completed.map(t => {
        const standings = computeStandings(t);
        const winner = standings[0];
        const winnerName = t.players.find(p => p.id === winner?.playerId)?.name;
        const winnerColor = t.players.find(p => p.id === winner?.playerId)?.avatarColor;

        return (
          <div key={t.id} className="bg-slate-800 rounded-2xl p-4">
            <div className="flex justify-between items-start gap-3">
              <div className="flex-1 min-w-0">
                <div className="font-bold text-white truncate">{t.name}</div>
                <div className="text-sm text-slate-400 mt-1 capitalize">
                  {t.format} · {t.players.length} players · {t.totalRounds} rounds
                </div>
                {winnerName && (
                  <div className="text-sm text-yellow-400 mt-2 flex items-center gap-2">
                    <div
                      className="w-4 h-4 rounded-full"
                      style={{ backgroundColor: winnerColor }}
                    />
                    🏆 {winnerName} · {winner?.totalPoints}pts
                  </div>
                )}
              </div>
              <div className="flex flex-col items-end gap-2 shrink-0">
                <span className="text-xs text-slate-500">
                  {new Date(t.date).toLocaleDateString()}
                </span>
                <button
                  onClick={() => {
                    if (confirm(`Delete "${t.name}"?`)) deleteTournament(t.id);
                  }}
                  className="p-1.5 text-slate-500 hover:text-red-400 transition-colors"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
