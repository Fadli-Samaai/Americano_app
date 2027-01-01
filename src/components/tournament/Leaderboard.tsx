import type { PlayerStats, Player } from '../../types';

const RANK_STYLE = [
  { bg: 'bg-ios-yellow/10',  num: 'text-ios-yellow' },
  { bg: 'bg-[#8E8E93]/10',   num: 'text-[#8E8E93]'  },
  { bg: 'bg-[#B45309]/10',   num: 'text-[#CD7F32]'  },
];

export function Leaderboard({ standings, players }: {
  standings: PlayerStats[];
  players: Player[];
}) {
  const pName  = (id: string) => players.find(p => p.id === id)?.name  ?? id;
  const pColor = (id: string) => players.find(p => p.id === id)?.avatarColor ?? '#888';

  return (
    <div>
      {/* Column headers */}
      <div className="grid grid-cols-[2rem_1fr_3rem_3rem_5rem_3.5rem] gap-1 px-3 pb-2 text-[10px] font-semibold text-ios-l3 uppercase tracking-wider">
        <div>#</div>
        <div>Player</div>
        <div className="text-right font-tabular">Pts</div>
        <div className="text-right font-tabular">MP</div>
        <div className="text-center">W/D/L</div>
        <div className="text-right font-tabular">+/−</div>
      </div>

      <div className="space-y-0.5">
        {standings.map((s, i) => {
          const diff  = s.pointsFor - s.pointsAgainst;
          const style = RANK_STYLE[i];
          return (
            <div
              key={s.playerId}
              className={`grid grid-cols-[2rem_1fr_3rem_3rem_5rem_3.5rem] gap-1 items-center px-3 py-3.5 rounded-2xl ${
                style ? style.bg : 'bg-ios-card/50'
              }`}
            >
              {/* Rank */}
              <div className={`text-sm font-bold font-tabular ${style ? style.num : 'text-ios-l3'}`}>
                {i + 1}
              </div>

              {/* Player */}
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className="w-5 h-5 rounded-full shrink-0"
                  style={{ backgroundColor: pColor(s.playerId) }}
                />
                <span className="text-ios-l1 font-medium text-sm truncate">
                  {pName(s.playerId)}
                </span>
              </div>

              {/* Points */}
              <div className="text-right font-bold text-ios-green text-sm font-tabular">
                {s.totalPoints}
              </div>

              {/* Matches played */}
              <div className="text-right text-ios-l2 text-sm font-tabular">
                {s.matchesPlayed}
              </div>

              {/* W/D/L */}
              <div className="text-center text-ios-l2 text-xs font-tabular">
                {s.wins}/{s.draws}/{s.losses}
              </div>

              {/* Diff */}
              <div className={`text-right text-xs font-semibold font-tabular ${
                diff > 0 ? 'text-ios-green' : diff < 0 ? 'text-ios-red' : 'text-ios-l3'
              }`}>
                {diff > 0 ? '+' : ''}{diff}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
