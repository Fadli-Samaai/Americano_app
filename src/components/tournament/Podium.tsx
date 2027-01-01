import type { Tournament } from '../../types';
import { computeStandings } from '../../engine/standings';
import { Leaderboard } from './Leaderboard';
import { ChevronLeft } from 'lucide-react';

export function Podium({ tournament, onClose }: { tournament: Tournament; onClose: () => void }) {
  const standings = computeStandings(tournament);
  const top3 = standings.slice(0, 3);

  const pName  = (id: string) => tournament.players.find(p => p.id === id)?.name  ?? id;
  const pColor = (id: string) => tournament.players.find(p => p.id === id)?.avatarColor ?? '#888';

  // Visual order: 2nd left, 1st centre, 3rd right
  const slots = [
    { stat: top3[1], rank: 2, barH: 'h-20', borderColor: '#8E8E93' },
    { stat: top3[0], rank: 1, barH: 'h-28', borderColor: '#FFD60A' },
    { stat: top3[2], rank: 3, barH: 'h-16', borderColor: '#CD7F32' },
  ].filter(s => s.stat !== undefined) as {
    stat: (typeof top3)[0];
    rank: number;
    barH: string;
    borderColor: string;
  }[];

  const rankNumColor = ['', 'text-ios-yellow', 'text-[#8E8E93]', 'text-[#CD7F32]'];
  const rankBarBg    = ['', 'bg-ios-yellow/10', 'bg-[#8E8E93]/10', 'bg-[#CD7F32]/10'];

  return (
    <div className="pb-10">
      {/* Back nav */}
      <div className="px-2 pt-14 pb-2">
        <button
          onClick={onClose}
          className="flex items-center gap-0.5 text-ios-blue px-2 py-2 active:opacity-60 transition-opacity"
        >
          <ChevronLeft size={20} strokeWidth={2} />
          <span className="text-[17px]">Home</span>
        </button>
      </div>

      {/* Hero */}
      <div className="text-center px-4 pb-6 pt-2">
        <p className="text-[48px] leading-none mb-2">🏆</p>
        <h1 className="text-[28px] font-bold tracking-tight text-ios-l1">{tournament.name}</h1>
        <p className="text-ios-l2 mt-1">Tournament Complete</p>
      </div>

      {/* Podium visualization */}
      {top3.length > 0 && (
        <div className="flex items-end justify-center gap-4 px-8 pb-8">
          {slots.map(({ stat, rank, barH, borderColor }) => (
            <div key={stat.playerId} className="flex flex-col items-center gap-1.5">
              <div
                className="w-11 h-11 rounded-full border-[3px] shadow-lg"
                style={{ backgroundColor: pColor(stat.playerId), borderColor }}
              />
              <span className={`text-[13px] font-semibold ${rankNumColor[rank]} text-center max-w-[72px] truncate`}>
                {pName(stat.playerId)}
              </span>
              <span className="text-xs text-ios-l2 font-tabular">{stat.totalPoints} pts</span>
              <div className={`w-24 ${barH} ${rankBarBg[rank]} rounded-t-xl flex items-start justify-center pt-2`}>
                <span className={`text-[28px] font-black ${rankNumColor[rank]}`}>{rank}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Full standings */}
      <div className="px-4">
        <p className="text-xs font-semibold text-ios-l2 uppercase tracking-wider mb-2">
          Full Standings
        </p>
        <Leaderboard standings={standings} players={tournament.players} />
      </div>
    </div>
  );
}
