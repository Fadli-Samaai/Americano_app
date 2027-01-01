import type { PlayerStats, Player } from '../../types';

const RANK_META = [
  { glow: 'rgba(255,214,0,0.35)',  bg: 'rgba(255,214,0,0.08)',  num: '#FFD60A', border: 'rgba(255,214,0,0.20)' },
  { glow: 'rgba(142,142,147,0.3)', bg: 'rgba(142,142,147,0.07)', num: '#8E8E93', border: 'rgba(142,142,147,0.18)' },
  { glow: 'rgba(205,127,50,0.3)',  bg: 'rgba(205,127,50,0.07)', num: '#CD7F32', border: 'rgba(205,127,50,0.18)' },
];

export function Leaderboard({
  standings,
  players,
  onPlayerSelect,
}: {
  standings: PlayerStats[];
  players: Player[];
  onPlayerSelect?: (playerId: string) => void;
}) {
  const pName  = (id: string) => players.find(p => p.id === id)?.name  ?? id;
  const pColor = (id: string) => players.find(p => p.id === id)?.avatarColor ?? '#888';

  return (
    <div>
      {/* Header */}
      <div className="grid grid-cols-[2rem_1fr_3rem_3rem_5rem_3.5rem] gap-1 px-3 pb-2 text-[10px] font-semibold text-ios-l3 uppercase tracking-wider">
        <div>#</div><div>Player</div>
        <div className="text-right font-tabular">Pts</div>
        <div className="text-right font-tabular">MP</div>
        <div className="text-center">W/D/L</div>
        <div className="text-right font-tabular">+/−</div>
      </div>

      <div className="space-y-1.5">
        {standings.map((s, i) => {
          const diff = s.pointsFor - s.pointsAgainst;
          const meta = RANK_META[i];
          const Tag = onPlayerSelect ? 'button' : 'div';
          return (
            <Tag
              key={s.playerId}
              {...(onPlayerSelect
                ? { onClick: () => onPlayerSelect(s.playerId) }
                : {})}
              className={`grid grid-cols-[2rem_1fr_3rem_3rem_5rem_3.5rem] gap-1 items-center px-3 py-3.5 w-full text-left${
                onPlayerSelect ? ' active:opacity-70 transition-opacity cursor-pointer' : ''
              }`}
              style={
                meta
                  ? { background: meta.bg, border: `1px solid ${meta.border}`, borderRadius: '16px',
                      boxShadow: `inset 0 1px 0 0 rgba(255,255,255,0.12), 0 0 16px ${meta.glow}` }
                  : { background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '14px' }
              }
            >
              <div
                className="text-sm font-bold font-tabular"
                style={{ color: meta ? meta.num : '#636366' }}
              >{i + 1}</div>

              <div className="flex items-center gap-2 min-w-0">
                <div className="w-5 h-5 rounded-full shrink-0" style={{ backgroundColor: pColor(s.playerId) }} />
                <span className="text-ios-l1 font-medium text-sm truncate">{pName(s.playerId)}</span>
              </div>

              <div className="text-right font-bold text-ios-green text-sm font-tabular">{s.totalPoints}</div>
              <div className="text-right text-ios-l2 text-sm font-tabular">{s.matchesPlayed}</div>
              <div className="text-center text-ios-l2 text-xs font-tabular">{s.wins}/{s.draws}/{s.losses}</div>
              <div className={`text-right text-xs font-semibold font-tabular ${
                diff > 0 ? 'text-ios-green' : diff < 0 ? 'text-ios-red' : 'text-ios-l3'
              }`}>
                {diff > 0 ? '+' : ''}{diff}
              </div>
            </Tag>
          );
        })}
      </div>
    </div>
  );
}
