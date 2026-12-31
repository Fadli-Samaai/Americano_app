import type { PlayerStats, Player } from '../../types';

const MEDAL = ['🥇', '🥈', '🥉'];

export function Leaderboard({
  standings,
  players,
}: {
  standings: PlayerStats[];
  players: Player[];
}) {
  const pName = (id: string) => players.find(p => p.id === id)?.name ?? id;
  const pColor = (id: string) => players.find(p => p.id === id)?.avatarColor ?? '#888';

  return (
    <div>
      {/* Header row */}
      <div className="grid grid-cols-[1.5rem_1fr_2.5rem_2.5rem_4.5rem_3rem] gap-1 px-2 pb-2 text-xs font-semibold text-slate-500 uppercase tracking-wider">
        <div>#</div>
        <div>Player</div>
        <div className="text-right">Pts</div>
        <div className="text-right">MP</div>
        <div className="text-center">W/D/L</div>
        <div className="text-right">+/−</div>
      </div>

      <div className="space-y-1">
        {standings.map((s, i) => {
          const diff = s.pointsFor - s.pointsAgainst;
          return (
            <div
              key={s.playerId}
              className={`grid grid-cols-[1.5rem_1fr_2.5rem_2.5rem_4.5rem_3rem] gap-1 items-center px-2 py-3 rounded-xl ${
                i === 0
                  ? 'bg-yellow-500/10'
                  : i === 1
                  ? 'bg-slate-400/10'
                  : i === 2
                  ? 'bg-amber-700/10'
                  : 'bg-slate-800/60'
              }`}
            >
              <div className="text-sm">
                {i < 3 ? (
                  MEDAL[i]
                ) : (
                  <span className="text-slate-500 font-bold">{i + 1}</span>
                )}
              </div>
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className="w-5 h-5 rounded-full shrink-0"
                  style={{ backgroundColor: pColor(s.playerId) }}
                />
                <span className="text-white font-medium text-sm truncate">
                  {pName(s.playerId)}
                </span>
              </div>
              <div className="text-right font-black text-lime-400 text-sm">
                {s.totalPoints}
              </div>
              <div className="text-right text-slate-400 text-sm">
                {s.matchesPlayed}
              </div>
              <div className="text-center text-slate-400 text-xs">
                {s.wins}/{s.draws}/{s.losses}
              </div>
              <div
                className={`text-right text-xs font-semibold ${
                  diff > 0
                    ? 'text-green-400'
                    : diff < 0
                    ? 'text-red-400'
                    : 'text-slate-400'
                }`}
              >
                {diff > 0 ? '+' : ''}
                {diff}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
