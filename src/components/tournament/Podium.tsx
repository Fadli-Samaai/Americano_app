import type { Tournament } from '../../types';
import { computeStandings } from '../../engine/standings';
import { Leaderboard } from './Leaderboard';
import { ChevronLeft } from 'lucide-react';

export function Podium({ tournament, onClose }: { tournament: Tournament; onClose: () => void }) {
  const standings = computeStandings(tournament);
  const top3      = standings.slice(0, 3);

  const pName  = (id: string) => tournament.players.find(p => p.id === id)?.name  ?? id;
  const pColor = (id: string) => tournament.players.find(p => p.id === id)?.avatarColor ?? '#888';

  const slots = [
    { stat: top3[1], rank: 2, barH: 'h-20', borderColor: '#8E8E93', glow: 'rgba(142,142,147,0.4)', barBg: 'rgba(142,142,147,0.10)' },
    { stat: top3[0], rank: 1, barH: 'h-28', borderColor: '#FFD60A', glow: 'rgba(255,214,0,0.5)',   barBg: 'rgba(255,214,0,0.10)'   },
    { stat: top3[2], rank: 3, barH: 'h-16', borderColor: '#CD7F32', glow: 'rgba(205,127,50,0.4)',  barBg: 'rgba(205,127,50,0.10)'  },
  ].filter(s => s.stat !== undefined) as {
    stat: (typeof top3)[0]; rank: number; barH: string;
    borderColor: string; glow: string; barBg: string;
  }[];

  const rankNumColor = ['', '#FFD60A', '#8E8E93', '#CD7F32'];

  return (
    <div className="pb-10">
      {/* Back */}
      <div className="px-2 pt-14 pb-2">
        <button
          onClick={onClose}
          className="glass-pill flex items-center gap-0.5 px-3 py-2 text-ios-blue active:scale-[0.95] transition-transform duration-150"
        >
          <ChevronLeft size={18} strokeWidth={2} />
          <span className="text-[15px] font-medium">Home</span>
        </button>
      </div>

      {/* Hero */}
      <div className="text-center px-4 pb-6 pt-2">
        <p className="text-[48px] leading-none mb-2">🏆</p>
        <h1 className="text-[28px] font-bold tracking-tight text-ios-l1">{tournament.name}</h1>
        <p className="text-ios-l2 mt-1">Tournament Complete</p>
      </div>

      {/* Podium */}
      {top3.length > 0 && (
        <div className="flex items-end justify-center gap-4 px-8 pb-8">
          {slots.map(({ stat, rank, barH, borderColor, glow, barBg }) => (
            <div key={stat.playerId} className="flex flex-col items-center gap-1.5">
              <div
                className="w-12 h-12 rounded-full border-[3px]"
                style={{
                  backgroundColor: pColor(stat.playerId),
                  borderColor,
                  boxShadow: `0 0 20px ${glow}`,
                }}
              />
              <span className="text-[13px] font-semibold text-center max-w-[72px] truncate"
                    style={{ color: rankNumColor[rank] }}>
                {pName(stat.playerId)}
              </span>
              <span className="text-xs text-ios-l2 font-tabular">{stat.totalPoints} pts</span>
              <div
                className={`w-24 ${barH} rounded-t-xl flex items-start justify-center pt-2`}
                style={{ background: barBg, border: `1px solid ${borderColor}30`, boxShadow: `inset 0 1px 0 0 rgba(255,255,255,0.12)` }}
              >
                <span className="text-[28px] font-black" style={{ color: rankNumColor[rank] }}>{rank}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Full standings */}
      <div className="px-4">
        <p className="text-xs font-semibold text-ios-l2 uppercase tracking-wider mb-2">Full Standings</p>
        <Leaderboard standings={standings} players={tournament.players} />
      </div>
    </div>
  );
}
