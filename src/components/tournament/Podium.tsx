import type { Tournament } from '../../types';
import { computeStandings } from '../../engine/standings';
import { Leaderboard } from './Leaderboard';
import { Home } from 'lucide-react';

export function Podium({
  tournament,
  onClose,
}: {
  tournament: Tournament;
  onClose: () => void;
}) {
  const standings = computeStandings(tournament);
  const top3 = standings.slice(0, 3);

  const pName = (id: string) =>
    tournament.players.find(p => p.id === id)?.name ?? id;
  const pColor = (id: string) =>
    tournament.players.find(p => p.id === id)?.avatarColor ?? '#888';

  // Podium order: 2nd, 1st, 3rd
  const podiumSlots = [
    { stat: top3[1], rank: 2, height: 'h-20' },
    { stat: top3[0], rank: 1, height: 'h-28' },
    { stat: top3[2], rank: 3, height: 'h-16' },
  ].filter(slot => slot.stat !== undefined) as {
    stat: (typeof top3)[0];
    rank: number;
    height: string;
  }[];

  const rankColors = ['', 'text-yellow-400', 'text-slate-300', 'text-amber-600'];
  const rankBg = ['', 'bg-yellow-500/20', 'bg-slate-400/20', 'bg-amber-700/20'];

  return (
    <div className="p-4 space-y-6 pb-8">
      <div className="text-center pt-6">
        <div className="text-5xl mb-2">🏆</div>
        <h1 className="text-2xl font-black text-white">{tournament.name}</h1>
        <p className="text-slate-400 text-sm mt-1">Tournament Complete!</p>
      </div>

      {/* Podium visualization */}
      {top3.length > 0 && (
        <div className="flex items-end justify-center gap-3 py-4">
          {podiumSlots.map(({ stat, rank, height }) => (
            <div key={stat.playerId} className="flex flex-col items-center gap-2">
              <div
                className="w-12 h-12 rounded-full border-4 flex items-center justify-center font-black text-white text-lg shadow-lg"
                style={{
                  backgroundColor: pColor(stat.playerId),
                  borderColor: rank === 1 ? '#eab308' : rank === 2 ? '#94a3b8' : '#b45309',
                }}
              />
              <span className={`text-sm font-bold ${rankColors[rank]} text-center max-w-[70px] truncate`}>
                {pName(stat.playerId)}
              </span>
              <span className="text-xs text-slate-400">{stat.totalPoints}pts</span>
              <div
                className={`w-24 ${height} ${rankBg[rank]} rounded-t-xl flex items-start justify-center pt-2`}
              >
                <span className={`text-3xl font-black ${rankColors[rank]}`}>
                  {rank}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      <Leaderboard standings={standings} players={tournament.players} />

      <button
        onClick={onClose}
        className="w-full bg-slate-800 hover:bg-slate-700 text-white font-bold py-4 rounded-2xl flex items-center justify-center gap-2 text-lg transition-colors"
      >
        <Home size={20} /> Back to Home
      </button>
    </div>
  );
}
