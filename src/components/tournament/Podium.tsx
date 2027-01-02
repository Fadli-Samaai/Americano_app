import type { Tournament } from '../../types';
import { computeStandings } from '../../engine/standings';
import { TrophySvg, LaurelBranch } from '../ui/TrophySvg';
import { ChevronLeft } from 'lucide-react';

// ── Sparse gold confetti (top-half concentrated) ──────────────────
const CONFETTI: Array<{ x: string; y: string; w: number; h: number; rot: number; color: string; opacity: number; blur?: number }> = [
  { x: '6%',  y: '4%',  w: 9,  h: 3,  rot: -28, color: '#F5D061', opacity: 0.72 },
  { x: '18%', y: '9%',  w: 9,  h: 3,  rot: 44,  color: '#FFF2B2', opacity: 0.62 },
  { x: '30%', y: '5%',  w: 8,  h: 3,  rot: -18, color: '#F5D061', opacity: 0.70 },
  { x: '55%', y: '8%',  w: 8,  h: 3,  rot: 20,  color: '#FFF2B2', opacity: 0.60 },
  { x: '70%', y: '4%',  w: 9,  h: 3,  rot: -38, color: '#F5D061', opacity: 0.68 },
  { x: '85%', y: '11%', w: 8,  h: 3,  rot: 52,  color: '#D4AF37', opacity: 0.58 },
  { x: '92%', y: '6%',  w: 7,  h: 3,  rot: -12, color: '#FFF2B2', opacity: 0.54 },
  { x: '12%', y: '22%', w: 5,  h: 12, rot: 18,  color: '#D4AF37', opacity: 0.44 },
  { x: '42%', y: '2%',  w: 5,  h: 12, rot: 32,  color: '#D4AF37', opacity: 0.48 },
  { x: '78%', y: '18%', w: 5,  h: 12, rot: -22, color: '#9A7B2C', opacity: 0.40 },
  { x: '3%',  y: '35%', w: 10, h: 3,  rot: -42, color: '#F5D061', opacity: 0.28, blur: 1.5 },
  { x: '62%', y: '28%', w: 11, h: 4,  rot: 24,  color: '#D4AF37', opacity: 0.24, blur: 2   },
];

export function Podium({ tournament, onClose }: { tournament: Tournament; onClose: () => void }) {
  const standings = computeStandings(tournament);
  const top3 = standings.slice(0, 3);

  const pName  = (id: string) => tournament.players.find(p => p.id === id)?.name  ?? id;
  const pColor = (id: string) => tournament.players.find(p => p.id === id)?.avatarColor ?? '#888';

  // 2-1-3 visual order
  const podiumSlots: Array<{ stat: typeof standings[0]; rank: 1 | 2 | 3; h: number }> = [];
  if (top3[1]) podiumSlots.push({ stat: top3[1], rank: 2, h: 130 });
  if (top3[0]) podiumSlots.push({ stat: top3[0], rank: 1, h: 165 });
  if (top3[2]) podiumSlots.push({ stat: top3[2], rank: 3, h: 115 });

  const pedBg: Record<1 | 2 | 3, string> = {
    1: 'linear-gradient(160deg, rgba(240,200,80,0.20) 0%, rgba(180,140,20,0.12) 60%, rgba(90,60,0,0.08) 100%)',
    2: 'linear-gradient(160deg, rgba(220,220,235,0.14) 0%, rgba(160,160,180,0.09) 60%, rgba(60,60,80,0.06) 100%)',
    3: 'linear-gradient(160deg, rgba(220,130,70,0.16) 0%, rgba(160,80,30,0.10) 60%, rgba(60,20,0,0.06) 100%)',
  };
  const pedBorder: Record<1 | 2 | 3, string> = {
    1: '1px solid rgba(212,175,55,0.40)',
    2: '1px solid rgba(255,255,255,0.20)',
    3: '1px solid rgba(200,112,58,0.30)',
  };
  const trophySizes: Record<1 | 2 | 3, number> = { 1: 64, 2: 48, 3: 48 };
  const trophyGlows: Record<1 | 2 | 3, string> = {
    1: 'drop-shadow(0 0 16px rgba(245,208,97,0.55))',
    2: 'drop-shadow(0 0 10px rgba(200,200,220,0.40))',
    3: 'drop-shadow(0 0 10px rgba(200,112,58,0.42))',
  };
  const roundedClass: Record<1 | 2 | 3, string> = {
    1: 'rounded-t-2xl',
    2: 'rounded-tl-2xl',
    3: 'rounded-tr-2xl',
  };
  const nameColor: Record<1 | 2 | 3, string> = {
    1: 'rgba(245,215,80,0.95)',
    2: '#E4E4EC',
    3: '#F0A870',
  };

  const diffColor = (d: number) => d > 0 ? '#30D158' : d < 0 ? '#FF453A' : '#8E8E93';
  const diffStr   = (d: number) => d > 0 ? `+${d}` : `${d}`;

  return (
    <div
      className="relative min-h-full overflow-x-hidden"
      style={{ background: '#000000' }}
    >
      {/* Golden radial spotlight */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: 'radial-gradient(ellipse 80% 45% at 50% 24%, rgba(212,175,55,0.18) 0%, transparent 70%)',
          zIndex: 0,
        }}
      />

      {/* Confetti */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" style={{ zIndex: 1 }}>
        {CONFETTI.map((c, i) => (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: c.x,
              top: c.y,
              width: c.w,
              height: c.h,
              background: c.color,
              opacity: c.opacity,
              borderRadius: 1,
              transform: `rotate(${c.rot}deg)`,
              filter: c.blur ? `blur(${c.blur}px)` : undefined,
            }}
          />
        ))}
      </div>

      {/* Scrollable content */}
      <div className="relative pb-28" style={{ zIndex: 2 }}>

        {/* Back button */}
        <div className="px-4 pt-14 pb-2">
          <button
            onClick={onClose}
            className="glass-pill flex items-center gap-0.5 px-3 py-2 text-white active:scale-[0.95] transition-transform duration-150"
          >
            <ChevronLeft size={18} strokeWidth={2} />
            <span className="text-[15px] font-medium">Home</span>
          </button>
        </div>

        {/* Header: laurels + badge + tournament name */}
        <div className="flex flex-col items-center px-6 pt-2 pb-6 gap-2">
          {/* Laurel + badge row */}
          <div className="flex items-center gap-2">
            <LaurelBranch size={28} />
            <div
              className="flex items-center gap-1.5 px-3 py-1 rounded-full"
              style={{
                background: 'rgba(212,175,55,0.14)',
                border: '1px solid rgba(212,175,55,0.40)',
              }}
            >
              <TrophySvg rank={1} className="w-4 h-4" />
              <span
                className="text-[11px] font-black tracking-[0.20em] uppercase"
                style={{ color: 'rgba(245,215,80,0.95)' }}
              >
                Tournament Complete
              </span>
            </div>
            <LaurelBranch size={28} flip />
          </div>
          {/* Tournament name */}
          <h1 className="text-2xl font-bold tracking-tight text-ios-l1 text-center leading-tight">
            {tournament.name}
          </h1>
          <p className="text-sm text-ios-l3 tracking-wide uppercase">
            {tournament.totalRounds} Rounds · {tournament.players.length} Players
          </p>
        </div>

        {/* 3-tier glass podium */}
        {podiumSlots.length > 0 && (
          <div className="px-4 pb-2">
            <div className="grid grid-cols-3 items-end gap-0">
              {podiumSlots.map(({ stat, rank, h }) => {
                const tsz = trophySizes[rank];
                return (
                  <div
                    key={stat.playerId}
                    className="relative flex flex-col"
                    style={{ paddingTop: tsz + 12 }}
                  >
                    {/* Trophy floating above pedestal */}
                    <div
                      className="absolute left-1/2 -translate-x-1/2"
                      style={{ width: tsz, height: tsz, top: 4, filter: trophyGlows[rank], zIndex: 10 }}
                    >
                      <TrophySvg rank={rank} className="w-full h-full" />
                    </div>

                    {/* Pedestal face */}
                    <div
                      className={`relative flex flex-col items-center overflow-hidden ${roundedClass[rank]}`}
                      style={{
                        height: h,
                        background: pedBg[rank],
                        backdropFilter: 'blur(20px) saturate(1.4)',
                        WebkitBackdropFilter: 'blur(20px) saturate(1.4)',
                        border: pedBorder[rank],
                        borderBottom: 'none',
                        boxShadow: 'inset 0 1px 0 0 rgba(255,255,255,0.14)',
                      }}
                    >
                      {/* Glass sheen overlay */}
                      <div
                        className="absolute inset-0 pointer-events-none"
                        style={{
                          background: 'linear-gradient(135deg, rgba(255,255,255,0.09) 0%, transparent 45%, rgba(0,0,0,0.18) 100%)',
                          borderRadius: 'inherit',
                        }}
                      />

                      {/* Player info */}
                      <div className="relative z-10 flex flex-col items-center px-2 pt-3 w-full">
                        {/* Avatar dot */}
                        <div
                          className="w-8 h-8 rounded-full border-2 mb-1.5 shrink-0"
                          style={{
                            backgroundColor: pColor(stat.playerId),
                            borderColor: rank === 1 ? 'rgba(245,215,80,0.70)' : 'rgba(255,255,255,0.28)',
                          }}
                        />
                        <span
                          className="text-[12px] font-bold text-center leading-tight w-full truncate px-1"
                          style={{ color: nameColor[rank] }}
                        >
                          {pName(stat.playerId)}
                        </span>
                        <span className="text-[11px] font-semibold text-ios-l2 font-tabular mt-0.5">
                          {stat.totalPoints} pts
                        </span>
                      </div>

                      {/* Champion pill for rank 1 */}
                      {rank === 1 && (
                        <div className="mt-auto w-full flex items-center gap-2 px-2 pb-2 relative z-10">
                          <div style={{ flex: 1, height: 1, background: 'rgba(212,175,55,0.35)' }} />
                          <span
                            className="text-[9px] font-black tracking-[0.22em] uppercase px-2 py-0.5 rounded-full whitespace-nowrap"
                            style={{
                              color: 'rgba(245,215,80,0.95)',
                              background: 'rgba(212,175,55,0.14)',
                              border: '1px solid rgba(212,175,55,0.38)',
                            }}
                          >
                            Champion
                          </span>
                          <div style={{ flex: 1, height: 1, background: 'rgba(212,175,55,0.35)' }} />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            {/* Shared stage base */}
            <div
              style={{
                height: 6,
                background: 'linear-gradient(180deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0.04) 100%)',
                border: '1px solid rgba(255,255,255,0.12)',
                borderTop: 'none',
                borderRadius: '0 0 12px 12px',
              }}
            />
          </div>
        )}

        {/* Final Standings glass card */}
        <div className="px-4 pt-4">
          <div
            className="rounded-2xl overflow-hidden"
            style={{
              background: 'rgba(255,255,255,0.05)',
              backdropFilter: 'blur(40px) saturate(1.4)',
              WebkitBackdropFilter: 'blur(40px) saturate(1.4)',
              border: '1px solid rgba(255,255,255,0.10)',
              boxShadow: 'inset 0 1px 0 0 rgba(255,255,255,0.12)',
            }}
          >
            {/* Card header */}
            <div className="px-4 pt-3 pb-2">
              <p className="text-[11px] font-semibold text-ios-l3 uppercase tracking-widest">
                Final Standings
              </p>
            </div>

            {/* Column headers */}
            <div
              className="grid px-4 pb-2"
              style={{ gridTemplateColumns: '28px 1fr 64px 36px 44px' }}
            >
              <span className="text-[10px] font-semibold text-ios-l4 uppercase tracking-wider text-center">#</span>
              <span className="text-[10px] font-semibold text-ios-l4 uppercase tracking-wider">Player</span>
              <span className="text-[10px] font-semibold text-ios-l4 uppercase tracking-wider text-center">W-D-L</span>
              <span className="text-[10px] font-semibold text-ios-l4 uppercase tracking-wider text-right">Diff</span>
              <span className="text-[10px] font-semibold text-ios-l4 uppercase tracking-wider text-right">Pts</span>
            </div>

            {/* Rows */}
            <div className="divide-y divide-white/[0.06]">
              {standings.map((s, i) => {
                const rank = i + 1;
                const diff = s.pointsFor - s.pointsAgainst;
                const isTop3 = rank <= 3;
                const rankBg: Record<number, string> = {
                  1: 'rgba(212,175,55,0.22)',
                  2: 'rgba(180,180,200,0.16)',
                  3: 'rgba(200,112,58,0.18)',
                };
                const rankBorder: Record<number, string> = {
                  1: 'rgba(212,175,55,0.50)',
                  2: 'rgba(200,200,220,0.40)',
                  3: 'rgba(200,112,58,0.40)',
                };
                const rankTextColor: Record<number, string> = {
                  1: 'rgba(245,215,80,0.95)',
                  2: '#D0D0E0',
                  3: '#E08850',
                };
                return (
                  <div
                    key={s.playerId}
                    className="grid items-center px-4 py-2.5"
                    style={{ gridTemplateColumns: '28px 1fr 64px 36px 44px' }}
                  >
                    {/* Rank badge */}
                    <div className="flex justify-center">
                      <div
                        className="w-6 h-6 rounded-full flex items-center justify-center"
                        style={
                          isTop3
                            ? { background: rankBg[rank], border: `1px solid ${rankBorder[rank]}` }
                            : { background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.12)' }
                        }
                      >
                        <span
                          className="text-[11px] font-bold font-tabular"
                          style={{ color: isTop3 ? rankTextColor[rank] : 'rgba(255,255,255,0.45)' }}
                        >
                          {rank}
                        </span>
                      </div>
                    </div>

                    {/* Player */}
                    <div className="flex items-center gap-2 min-w-0">
                      <div
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: pColor(s.playerId) }}
                      />
                      <span className="text-[14px] font-medium text-ios-l1 truncate">
                        {pName(s.playerId)}
                      </span>
                    </div>

                    {/* W-D-L */}
                    <span className="text-[12px] font-tabular text-ios-l3 text-center">
                      {s.wins}-{s.draws}-{s.losses}
                    </span>

                    {/* Diff */}
                    <span
                      className="text-[12px] font-semibold font-tabular text-right"
                      style={{ color: diffColor(diff) }}
                    >
                      {diffStr(diff)}
                    </span>

                    {/* Pts */}
                    <span
                      className="text-[14px] font-bold font-tabular text-right"
                      style={{ color: rank === 1 ? 'rgba(245,215,80,0.95)' : 'rgba(255,255,255,0.80)' }}
                    >
                      {s.totalPoints}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Awards & Highlights glass card */}
        <div className="px-4 pt-3">
          <div
            className="rounded-2xl overflow-hidden"
            style={{
              background: 'rgba(255,255,255,0.05)',
              backdropFilter: 'blur(40px) saturate(1.4)',
              WebkitBackdropFilter: 'blur(40px) saturate(1.4)',
              border: '1px solid rgba(255,255,255,0.10)',
              boxShadow: 'inset 0 1px 0 0 rgba(255,255,255,0.12)',
            }}
          >
            <div className="px-4 pt-3 pb-1">
              <p className="text-[11px] font-semibold text-ios-l3 uppercase tracking-widest">
                Awards & Highlights
              </p>
            </div>

            <div className="divide-y divide-white/[0.06]">
              {/* Top Scorer */}
              {standings[0] && (
                <div className="flex items-center gap-3 px-4 py-3">
                  <div className="shrink-0 w-8 h-8 flex items-center justify-center">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <circle cx="12" cy="14" r="7" stroke="#F5D061" strokeWidth="1.6" fill="rgba(245,208,97,0.12)" />
                      <path d="M9 10 L9 7 Q9 5 11 4.5 L11 3 Q11 1.5 12 1.5 Q13 1.5 13 3 L13 4.5 Q15 5 15 7 L15 10"
                        stroke="#F5D061" strokeWidth="1.4" fill="rgba(245,208,97,0.20)" strokeLinejoin="round" />
                      <text x="12" y="18" textAnchor="middle" dominantBaseline="middle"
                        fontSize="8" fontWeight="800" fill="#F5D061"
                        style={{ fontFamily: 'ui-sans-serif, system-ui, sans-serif' }}>★</text>
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-semibold text-ios-l3 uppercase tracking-wider">Top Scorer</p>
                    <p className="text-[14px] font-semibold text-ios-l1 truncate">{pName(standings[0].playerId)}</p>
                  </div>
                  <span
                    className="text-[13px] font-bold font-tabular shrink-0"
                    style={{ color: 'rgba(245,215,80,0.90)' }}
                  >
                    {standings[0].totalPoints} pts
                  </span>
                </div>
              )}

              {/* Best Differential */}
              {(() => {
                const best = [...standings].sort(
                  (a, b) => (b.pointsFor - b.pointsAgainst) - (a.pointsFor - a.pointsAgainst)
                )[0];
                if (!best) return null;
                const d = best.pointsFor - best.pointsAgainst;
                return (
                  <div className="flex items-center gap-3 px-4 py-3">
                    <div className="shrink-0 w-8 h-8 flex items-center justify-center">
                      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <polyline points="3,17 9,11 13,15 21,7" stroke="#30D158" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
                        <polyline points="15,7 21,7 21,13" stroke="#30D158" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
                      </svg>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[11px] font-semibold text-ios-l3 uppercase tracking-wider">Best Differential</p>
                      <p className="text-[14px] font-semibold text-ios-l1 truncate">{pName(best.playerId)}</p>
                    </div>
                    <span className="text-[13px] font-bold font-tabular shrink-0" style={{ color: '#30D158' }}>
                      {d > 0 ? `+${d}` : d}
                    </span>
                  </div>
                );
              })()}

              {/* Most Wins */}
              {(() => {
                const best = [...standings].sort((a, b) => b.wins - a.wins)[0];
                if (!best) return null;
                return (
                  <div className="flex items-center gap-3 px-4 py-3">
                    <div className="shrink-0 w-8 h-8 flex items-center justify-center">
                      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M13 2L4.5 13.5H11L10 22L19.5 10.5H13L13 2Z"
                          stroke="#FF9F0A" strokeWidth="1.6" strokeLinejoin="round" fill="rgba(255,159,10,0.15)" />
                      </svg>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[11px] font-semibold text-ios-l3 uppercase tracking-wider">Most Wins</p>
                      <p className="text-[14px] font-semibold text-ios-l1 truncate">{pName(best.playerId)}</p>
                    </div>
                    <span className="text-[13px] font-bold font-tabular shrink-0" style={{ color: '#FF9F0A' }}>
                      {best.wins}W
                    </span>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
