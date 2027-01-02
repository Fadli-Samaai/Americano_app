import { useState, useEffect, useRef, useCallback } from 'react';
import { Maximize2, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { BroadcastPayload } from '../../services/broadcast';
import { fetchBroadcast, subscribeToBroadcast } from '../../services/broadcast';
import { playAlarm, formatCountdown } from '../../utils/alarm';

interface Props {
  code: string;
  onBack: () => void;
}

const RANK_COLORS: Record<number, string> = {
  1: '#FFD60A',
  2: '#C0C0C0',
  3: '#C8703A',
};

// ── Helper: per-round scores for one player ──────────────────────
function getPlayerRoundScores(playerId: string, rounds: BroadcastPayload['rounds']): number[] {
  const scores: number[] = [];
  for (const round of rounds) {
    for (const match of round.matches) {
      if (match.teamA.includes(playerId) && match.scoreA !== null) {
        scores.push(match.scoreA); break;
      }
      if (match.teamB.includes(playerId) && match.scoreB !== null) {
        scores.push(match.scoreB); break;
      }
    }
  }
  return scores;
}

// ── Helper: point differentials (scored - conceded) ──────────────
function computePointDiffs(
  rounds: BroadcastPayload['rounds'],
  players: BroadcastPayload['players'],
): Record<string, number> {
  const scored: Record<string, number> = {};
  const conceded: Record<string, number> = {};
  for (const p of players) { scored[p.id] = 0; conceded[p.id] = 0; }
  for (const round of rounds) {
    for (const match of round.matches) {
      if (match.scoreA === null || match.scoreB === null) continue;
      for (const id of match.teamA) {
        scored[id] = (scored[id] ?? 0) + match.scoreA;
        conceded[id] = (conceded[id] ?? 0) + match.scoreB;
      }
      for (const id of match.teamB) {
        scored[id] = (scored[id] ?? 0) + match.scoreB;
        conceded[id] = (conceded[id] ?? 0) + match.scoreA;
      }
    }
  }
  const diffs: Record<string, number> = {};
  for (const p of players) diffs[p.id] = (scored[p.id] ?? 0) - (conceded[p.id] ?? 0);
  return diffs;
}

// ── Helper: find the match with the highest combined score ────────
function findHighestMatch(rounds: BroadcastPayload['rounds']): {
  roundNum: number; courtNumber: number;
  scoreA: number; scoreB: number;
  teamA: string[]; teamB: string[];
} | null {
  let best: { roundNum: number; courtNumber: number; scoreA: number; scoreB: number; teamA: string[]; teamB: string[] } | null = null;
  let bestTotal = -1;
  for (const round of rounds) {
    for (const match of round.matches) {
      if (match.scoreA === null || match.scoreB === null) continue;
      const total = match.scoreA + match.scoreB;
      if (total > bestTotal) {
        bestTotal = total;
        best = { roundNum: round.roundNumber, courtNumber: match.courtNumber, scoreA: match.scoreA, scoreB: match.scoreB, teamA: match.teamA, teamB: match.teamB };
      }
    }
  }
  return best;
}

// ── Sparkline (live standings) ────────────────────────────────────
function Sparkline({ scores, color = '#0A84FF' }: { scores: number[]; color?: string }) {
  if (scores.length < 2) return null;
  const W = 56, H = 22;
  const max = Math.max(...scores, 1);
  const points = scores.map((s, i) => {
    const x = (i / (scores.length - 1)) * W;
    const y = H - 2 - (s / max) * (H - 4);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
  const lastY = H - 2 - (scores[scores.length - 1] / max) * (H - 4);
  return (
    <svg width={W} height={H} style={{ overflow: 'visible', flexShrink: 0 }}>
      <polyline points={points} fill="none" stroke={color} strokeWidth="1.5"
        strokeLinecap="round" strokeLinejoin="round" opacity="0.75" />
      <circle cx={W} cy={lastY} r="2" fill={color} />
    </svg>
  );
}

// ── Sculpted metallic SVG Trophy ─────────────────────────────────
function TrophySvg({ rank, className }: { rank: 1 | 2 | 3; className?: string }) {
  const u = `tr${rank}`;
  // 5-stop left→right metallic gradient: bright specular → highlight → mid → shadow → deep shadow
  const stops: Record<1|2|3, [string,string,string,string,string]> = {
    1: ['#FFFCE0','#F8D86A','#D4AF37','#A87E1A','#6A4E08'],
    2: ['#FFFFFF','#E4E4EC','#B8B8C8','#848494','#484858'],
    3: ['#FFE0C0','#F0A870','#C07030','#8E4E18','#4E2208'],
  };
  const rimColor: Record<1|2|3,string> = {
    1:'rgba(255,255,210,0.70)', 2:'rgba(255,255,255,0.70)', 3:'rgba(255,220,170,0.60)',
  };
  const [s0,s1,s2,s3,s4] = stops[rank];
  return (
    <svg viewBox="0 0 100 110" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
      <defs>
        {/* Metallic gradient: horizontal left→right */}
        <linearGradient id={`${u}m`} x1="0" y1="0.5" x2="1" y2="0.5">
          <stop offset="0%"   stopColor={s0} />
          <stop offset="20%"  stopColor={s1} />
          <stop offset="48%"  stopColor={s2} />
          <stop offset="75%"  stopColor={s3} />
          <stop offset="100%" stopColor={s4} />
        </linearGradient>
        {/* Top-down sheen for base tiers */}
        <linearGradient id={`${u}sh`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%"   stopColor="rgba(255,255,255,0.28)" />
          <stop offset="60%"  stopColor="rgba(255,255,255,0.05)" />
          <stop offset="100%" stopColor="rgba(0,0,0,0.0)" />
        </linearGradient>
        {/* Soft contact shadow under base */}
        <radialGradient id={`${u}cs`} cx="50%" cy="30%" r="50%">
          <stop offset="0%"   stopColor="rgba(0,0,0,0.60)" />
          <stop offset="100%" stopColor="rgba(0,0,0,0.0)" />
        </radialGradient>
      </defs>

      {/* Contact shadow */}
      <ellipse cx="50" cy="108" rx="28" ry="4.5" fill={`url(#${u}cs)`} />

      {/* Cup body — smooth bezier chalice: wide rim, tapered waist, flared base */}
      <path
        d="M 14 12
           C 10 12 9 16 11 20
           L 17 60
           C 17 70 24 76 34 79
           Q 50 83 66 79
           C 76 76 83 70 83 60
           L 89 20
           C 91 16 90 12 86 12
           Z"
        fill={`url(#${u}m)`}
      />

      {/* Rim top specular arc */}
      <path d="M 14 13 Q 50 9 86 13"
        stroke={rimColor[rank]} strokeWidth="2.8" strokeLinecap="round" fill="none" />

      {/* Left-edge body specular (white streak) */}
      <path d="M 14 18 C 12 28 13 44 16 58"
        stroke="rgba(255,255,255,0.32)" strokeWidth="4" strokeLinecap="round" fill="none" />

      {/* Secondary curved body highlight */}
      <path d="M 22 16 C 20 28 21 44 24 58"
        stroke="rgba(255,255,255,0.10)" strokeWidth="6" strokeLinecap="round" fill="none" />

      {/* Left S-curve handle */}
      <path d="M 14 28 C 1 26 -1 40 1 50 C 3 60 14 62 15 56"
        stroke={`url(#${u}m)`} strokeWidth="8.5" strokeLinecap="round" fill="none" />
      {/* Left handle inner specular */}
      <path d="M 14 28 C 3 27 1 38 3 47"
        stroke="rgba(255,255,255,0.20)" strokeWidth="2.5" strokeLinecap="round" fill="none" />

      {/* Right S-curve handle */}
      <path d="M 86 28 C 99 26 101 40 99 50 C 97 60 86 62 85 56"
        stroke={`url(#${u}m)`} strokeWidth="8.5" strokeLinecap="round" fill="none" />

      {/* Slender stem */}
      <path d="M 42 81 L 39 96 L 61 96 L 58 81 Z" fill={`url(#${u}m)`} />
      {/* Stem left-edge highlight */}
      <path d="M 42 81 L 39 96 L 43 96 L 44 81 Z" fill="rgba(255,255,255,0.16)" />

      {/* Base upper tier */}
      <rect x="30" y="96" width="40" height="5" rx="1.5" fill={`url(#${u}m)`} />
      <rect x="30" y="96" width="40" height="2.5" rx="1" fill={`url(#${u}sh)`} />

      {/* Base lower tier (slightly wider) */}
      <rect x="20" y="101" width="60" height="6" rx="2" fill={`url(#${u}m)`} />
      <rect x="20" y="101" width="60" height="3" rx="1.5" fill={`url(#${u}sh)`} />

      {/* Rank number — dark shadow */}
      <text x="51" y="51" textAnchor="middle" dominantBaseline="middle"
        fontSize="28" fontWeight="900" fill="rgba(0,0,0,0.44)"
        style={{ fontFamily: 'ui-sans-serif, system-ui, sans-serif' }}>
        {rank}
      </text>
      {/* Rank number — subtle white reflection */}
      <text x="50" y="50" textAnchor="middle" dominantBaseline="middle"
        fontSize="28" fontWeight="900" fill="rgba(255,255,255,0.18)"
        style={{ fontFamily: 'ui-sans-serif, system-ui, sans-serif' }}>
        {rank}
      </text>
    </svg>
  );
}

// ── Laurel branch SVG decoration ─────────────────────────────────
function LaurelBranch({ flip = false }: { flip?: boolean }) {
  return (
    <svg width="34" height="34" viewBox="0 0 34 34" fill="none"
      style={{ transform: flip ? 'scaleX(-1)' : undefined, opacity: 0.65, flexShrink: 0 }}>
      <path d="M 32 30 Q 22 20 17 4" stroke="#D4AF37" strokeWidth="1.2" fill="none" strokeLinecap="round" opacity="0.6" />
      <ellipse cx="28" cy="26" rx="5.5" ry="2.4" transform="rotate(-42 28 26)" fill="#D4AF37" opacity="0.52" />
      <ellipse cx="24" cy="20" rx="5" ry="2.2" transform="rotate(-56 24 20)" fill="#D4AF37" opacity="0.46" />
      <ellipse cx="21" cy="14" rx="4.5" ry="2" transform="rotate(-66 21 14)" fill="#D4AF37" opacity="0.40" />
      <ellipse cx="19" cy="9" rx="4" ry="1.8" transform="rotate(-76 19 9)" fill="#D4AF37" opacity="0.34" />
      <ellipse cx="17" cy="4" rx="3.5" ry="1.5" transform="rotate(-84 17 4)" fill="#D4AF37" opacity="0.28" />
    </svg>
  );
}

// ── Gold confetti (metallic flakes — varied sizes for depth) ──────
const CONFETTI: Array<{ x: string; y: string; w: number; h: number; rot: number; color: string; opacity: number; blur?: number }> = [
  // foreground (sharp, higher opacity)
  { x: '4%',  y: '7%',  w: 10, h: 4,  rot: -30, color: '#F5D061', opacity: 0.80 },
  { x: '19%', y: '13%', w: 10, h: 4,  rot: 48,  color: '#FFF2B2', opacity: 0.70 },
  { x: '27%', y: '6%',  w: 9,  h: 3,  rot: -22, color: '#F5D061', opacity: 0.78 },
  { x: '44%', y: '11%', w: 9,  h: 3,  rot: 22,  color: '#FFF2B2', opacity: 0.65 },
  { x: '14%', y: '34%', w: 10, h: 4,  rot: -55, color: '#F5D061', opacity: 0.68 },
  { x: '2%',  y: '71%', w: 9,  h: 3,  rot: 36,  color: '#FFF2B2', opacity: 0.52 },
  // mid-plane
  { x: '11%', y: '3%',  w: 6,  h: 14, rot: 16,  color: '#D4AF37', opacity: 0.58 },
  { x: '37%', y: '2%',  w: 6,  h: 14, rot: 34,  color: '#D4AF37', opacity: 0.54 },
  { x: '29%', y: '40%', w: 9,  h: 3,  rot: -40, color: '#D4AF37', opacity: 0.50 },
  { x: '33%', y: '54%', w: 9,  h: 3,  rot: -12, color: '#D4AF37', opacity: 0.40 },
  { x: '41%', y: '77%', w: 6,  h: 14, rot: -26, color: '#F5D061', opacity: 0.42 },
  { x: '21%', y: '87%', w: 9,  h: 3,  rot: 14,  color: '#D4AF37', opacity: 0.38 },
  { x: '39%', y: '24%', w: 6,  h: 14, rot: 30,  color: '#9A7B2C', opacity: 0.46 },
  { x: '6%',  y: '60%', w: 9,  h: 3,  rot: 18,  color: '#FFF2B2', opacity: 0.40 },
  // background (blurred, lower opacity — depth-of-field)
  { x: '2%',  y: '27%', w: 14, h: 5,  rot: -10, color: '#9A7B2C', opacity: 0.28, blur: 1.5 },
  { x: '47%', y: '43%', w: 14, h: 5,  rot: 58,  color: '#9A7B2C', opacity: 0.26, blur: 2 },
  { x: '8%',  y: '49%', w: 6,  h: 16, rot: -44, color: '#D4AF37', opacity: 0.30, blur: 1.5 },
  { x: '24%', y: '20%', w: 12, h: 4,  rot: 12,  color: '#F5D061', opacity: 0.24, blur: 2 },
  { x: '43%', y: '65%', w: 14, h: 5,  rot: -35, color: '#FFF2B2', opacity: 0.26, blur: 1.5 },
  { x: '16%', y: '76%', w: 6,  h: 16, rot: 42,  color: '#9A7B2C', opacity: 0.22, blur: 2 },
];

// ── TV Performance Chart — glow lines + glass pill labels ─────────
type StandingEntry = BroadcastPayload['standings'][number];

function TVPerformanceChart({
  rounds, players, standings,
}: {
  rounds: BroadcastPayload['rounds'];
  players: BroadcastPayload['players'];
  standings: BroadcastPayload['standings'];
}) {
  const scoredRounds = rounds.filter(r => r.matches.some(m => m.scoreA !== null));
  if (scoredRounds.length < 2) {
    return (
      <div className="flex items-center justify-center h-full">
        <p style={{ color: 'rgba(255,255,255,0.22)', fontSize: '13px' }}>Not enough rounds to chart</p>
      </div>
    );
  }

  const W = 620, H = 200;
  const PL = 36, PR = 116, PT = 4, PB = 34;
  const cW = W - PL - PR, cH = H - PT - PB;

  const series = (standings as StandingEntry[]).slice(0, 10).map(s => {
    const player = players.find(p => p.id === s.playerId);
    const color = (player as { avatarColor?: string } | undefined)?.avatarColor ?? '#8E8E93';
    let cum = 0;
    const pts = scoredRounds.map(round => {
      for (const match of round.matches) {
        if (match.teamA.includes(s.playerId) && match.scoreA !== null) { cum += match.scoreA; break; }
        if (match.teamB.includes(s.playerId) && match.scoreB !== null) { cum += match.scoreB; break; }
      }
      return cum;
    });
    return {
      playerId: s.playerId,
      name: (player?.name ?? s.playerId).split(' ')[0],
      color,
      pts,
    };
  });

  const maxPts = Math.max(...series.flatMap(s => s.pts), 1);
  const toX = (i: number) => PL + (i / Math.max(scoredRounds.length - 1, 1)) * cW;
  const toY = (v: number) => PT + cH - (v / maxPts) * cH;
  const yTicks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" style={{ overflow: 'visible' }}>
      <defs>
        {/* Per-player glow filters (top 3 only) */}
        {series.slice(0, 3).map(s => {
          const sid = `gf${s.playerId.replace(/[^a-z0-9]/gi, '')}`;
          return (
            <filter key={sid} id={sid} x="-80%" y="-80%" width="260%" height="260%">
              <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          );
        })}
        {/* Per-player area fill gradients */}
        {series.map(s => {
          const aid = `ag${s.playerId.replace(/[^a-z0-9]/gi, '')}`;
          return (
            <linearGradient key={aid} id={aid} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.color} stopOpacity="0.16" />
              <stop offset="100%" stopColor={s.color} stopOpacity="0" />
            </linearGradient>
          );
        })}
      </defs>

      {/* Y grid + labels */}
      {yTicks.map(t => (
        <g key={t}>
          <line x1={PL} y1={PT + cH * (1 - t)} x2={W - PR} y2={PT + cH * (1 - t)}
            stroke="rgba(255,255,255,0.07)" strokeWidth="1"
            strokeDasharray={t > 0 ? '5 5' : undefined} />
          <text x={PL - 6} y={PT + cH * (1 - t) + 4}
            textAnchor="end" fontSize="10" fill="rgba(255,255,255,0.22)">
            {Math.round(maxPts * t)}
          </text>
        </g>
      ))}

      {/* X-axis: Round N labels */}
      {scoredRounds.map((r, i) => (
        <text key={i} x={toX(i)} y={H - 6}
          textAnchor="middle" fontSize="10" fill="rgba(255,255,255,0.28)">
          Round {r.roundNumber}
        </text>
      ))}

      {/* Area fills — render below lines */}
      {series.map(s => {
        const aid = `ag${s.playerId.replace(/[^a-z0-9]/gi, '')}`;
        const areaPoints = s.pts.map((p, i) => `${toX(i).toFixed(1)},${toY(p).toFixed(1)}`).join(' ');
        const fX = toX(0).toFixed(1);
        const lX = toX(s.pts.length - 1).toFixed(1);
        const bY = (PT + cH).toFixed(1);
        return (
          <polygon key={s.playerId}
            points={`${fX},${bY} ${areaPoints} ${lX},${bY}`}
            fill={`url(#${aid})`} />
        );
      })}

      {/* Lines + glow + endpoint pill labels */}
      {series.map((s, rank) => {
        const isTop = rank < 3;
        const sid = `gf${s.playerId.replace(/[^a-z0-9]/gi, '')}`;
        const linePoints = s.pts.map((p, i) => `${toX(i).toFixed(1)},${toY(p).toFixed(1)}`).join(' ');
        const lastX = toX(s.pts.length - 1);
        const lastY = toY(s.pts[s.pts.length - 1] ?? 0);
        const pillW = Math.min(s.name.length * 6.5 + 16, 92);
        return (
          <g key={s.playerId}>
            {/* Soft glow layer */}
            {isTop && (
              <polyline points={linePoints} fill="none" stroke={s.color}
                strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"
                opacity="0.22" filter={`url(#${sid})`} />
            )}
            {/* Main line */}
            <polyline points={linePoints} fill="none" stroke={s.color}
              strokeWidth={isTop ? 2.5 : 1.5} strokeLinecap="round" strokeLinejoin="round"
              opacity={isTop ? 1 : 0.38} />
            {/* Endpoint dot */}
            <circle cx={lastX} cy={lastY} r={isTop ? 3.5 : 2.5}
              fill={s.color} opacity={isTop ? 1 : 0.5} />
            {/* Glass pill label */}
            <rect x={lastX + 6} y={lastY - 9} width={pillW} height={18} rx={9}
              fill={`${s.color}20`} stroke={s.color} strokeWidth="0.75"
              strokeOpacity={isTop ? 0.6 : 0.25} opacity={isTop ? 1 : 0.42} />
            <text x={lastX + 6 + pillW / 2} y={lastY + 4.5}
              textAnchor="middle" fontSize={isTop ? 9.5 : 8.5}
              fill="rgba(255,255,255,0.90)" fontWeight={isTop ? '700' : '500'}
              opacity={isTop ? 1 : 0.42}>
              {s.name}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

// ── Main component ───────────────────────────────────────────────
export function TVDisplay({ code, onBack }: Props) {
  const [payload, setPayload] = useState<BroadcastPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const tvAlarmFiredRef = useRef<string | null>(null);
  const [tvRemaining, setTvRemaining] = useState<number>(0);

  const tvUrl = `https://americano.fadlisamaai.com/#tv/${code}`;

  const loadData = useCallback(async () => {
    try {
      const data = await fetchBroadcast(code);
      if (!data) setError('Broadcast not found or has ended.');
      else setPayload(data);
    } catch {
      setError('Failed to load broadcast.');
    } finally {
      setLoading(false);
    }
  }, [code]);

  useEffect(() => {
    loadData();
    const unsubscribe = subscribeToBroadcast(code, (p) => setPayload(p));
    const requestWakeLock = async () => {
      try {
        if (navigator.wakeLock) wakeLockRef.current = await navigator.wakeLock.request('screen');
      } catch { /* ignore */ }
    };
    requestWakeLock();
    const onVisibility = () => { if (document.visibilityState === 'visible') loadData(); };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      unsubscribe();
      document.removeEventListener('visibilitychange', onVisibility);
      if (wakeLockRef.current) { wakeLockRef.current.release().catch(() => {}); wakeLockRef.current = null; }
    };
  }, [code, loadData]);

  useEffect(() => {
    const endsAt = payload?.timerEndsAt;
    if (!endsAt) { setTvRemaining(0); return; }
    const tick = () => {
      const r = (new Date(endsAt).getTime() - Date.now()) / 1000;
      setTvRemaining(r);
      if (r <= 0 && tvAlarmFiredRef.current !== endsAt) {
        tvAlarmFiredRef.current = endsAt;
        playAlarm();
      }
    };
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [payload?.timerEndsAt]);

  function handleFullscreen() {
    document.documentElement.requestFullscreen().catch(() => {});
  }

  if (loading) {
    return (
      <div className="bg-black w-screen h-[100dvh] flex items-center justify-center">
        <div className="w-12 h-12 rounded-full border-2 border-transparent border-t-ios-blue animate-spin" />
      </div>
    );
  }

  if (error || !payload) {
    return (
      <div className="bg-black w-screen h-[100dvh] flex items-center justify-center p-6">
        <div className="glass-card p-8 max-w-sm w-full text-center space-y-4">
          <p className="text-white font-semibold">{error ?? 'Broadcast unavailable'}</p>
          <button onClick={onBack} className="glass-btn-primary px-6 py-2.5 text-sm font-semibold text-white">Back</button>
        </div>
      </div>
    );
  }

  // ── Shared derived data ─────────────────────────────────────────
  const pName = (id: string) => payload.players.find(p => p.id === id)?.name ?? id;
  const pColor = (id: string) => (payload.players.find(p => p.id === id) as { avatarColor?: string } | undefined)?.avatarColor ?? '#8E8E93';
  const teamStr = (ids: string[]) => ids.map(pName).join(' & ');

  const currentRound = payload.rounds.length > 0 ? payload.rounds[payload.rounds.length - 1] : null;
  const activePlayerIds = new Set<string>();
  if (currentRound) {
    for (const m of currentRound.matches) {
      m.teamA.forEach(id => activePlayerIds.add(id));
      m.teamB.forEach(id => activePlayerIds.add(id));
    }
  }
  const restingPlayers = payload.players.filter(p => !activePlayerIds.has(p.id));

  const isCountdownMode = !!(payload.timerEndsAt && tvRemaining > 0);
  const numCourts = currentRound?.matches.length ?? 0;
  const clockColor = tvRemaining <= 10 ? '#FF3B30' : tvRemaining <= 30 ? '#FF9F0A' : '#FFFFFF';
  const clockGlow = tvRemaining <= 10
    ? 'drop-shadow-[0_0_45px_rgba(255,59,48,0.45)]'
    : tvRemaining <= 30
    ? 'drop-shadow-[0_0_45px_rgba(255,159,10,0.40)]'
    : 'drop-shadow-[0_0_45px_rgba(255,255,255,0.22)]';

  // ─────────────────────────────────────────────────────────────────
  // ── COMPLETED ────────────────────────────────────────────────────
  // ─────────────────────────────────────────────────────────────────
  if (payload.status === 'completed') {
    const pointDiffs = computePointDiffs(payload.rounds, payload.players);
    const highestMatch = findHighestMatch(payload.rounds);
    const top1 = payload.standings[0] ?? null;
    const top2 = payload.standings[1] ?? null;
    const top3 = payload.standings[2] ?? null;
    const bestDiffEntry = [...payload.standings].sort(
      (a, b) => (pointDiffs[b.playerId] ?? 0) - (pointDiffs[a.playerId] ?? 0)
    )[0] ?? null;

    // pedestal configs: [left=2nd, center=1st, right=3rd]
    const pedestals: Array<{
      entry: typeof top1;
      rank: 1 | 2 | 3;
      h: number;
      roundedClass: string;
      bg: string;
      border: string;
      shadow: string;
      nameSz: string;
      ptsSz: string;
      ptsColor: string;
      zClass: string;
    }> = [
      {
        entry: top2, rank: 2, h: 215,
        roundedClass: 'rounded-tl-2xl',
        bg: 'linear-gradient(160deg, rgba(220,220,235,0.14) 0%, rgba(160,160,180,0.06) 50%, rgba(60,60,80,0.30) 100%)',
        border: '1px solid rgba(255,255,255,0.22)',
        shadow: 'inset 0 1px 0 0 rgba(255,255,255,0.45), inset 2px 0 12px rgba(255,255,255,0.04), 0 24px 48px rgba(0,0,0,0.70)',
        nameSz: 'text-lg', ptsSz: 'text-3xl', ptsColor: 'rgba(235,235,245,0.95)',
        zClass: 'z-0',
      },
      {
        entry: top1, rank: 1, h: 275,
        roundedClass: 'rounded-t-2xl',
        bg: 'linear-gradient(160deg, rgba(240,200,80,0.22) 0%, rgba(180,140,30,0.12) 50%, rgba(80,50,8,0.32) 100%)',
        border: '1px solid rgba(212,175,55,0.42)',
        shadow: 'inset 0 1px 0 0 rgba(255,235,160,0.55), inset 2px 0 16px rgba(212,175,55,0.06), 0 28px 56px rgba(0,0,0,0.75)',
        nameSz: 'text-2xl', ptsSz: 'text-5xl', ptsColor: '#F5D061',
        zClass: 'z-10',
      },
      {
        entry: top3, rank: 3, h: 180,
        roundedClass: 'rounded-tr-2xl',
        bg: 'linear-gradient(160deg, rgba(220,130,70,0.16) 0%, rgba(160,80,30,0.08) 50%, rgba(80,30,8,0.32) 100%)',
        border: '1px solid rgba(200,112,58,0.32)',
        shadow: 'inset 0 1px 0 0 rgba(255,190,130,0.38), inset -2px 0 12px rgba(200,112,58,0.04), 0 24px 48px rgba(0,0,0,0.70)',
        nameSz: 'text-lg', ptsSz: 'text-3xl', ptsColor: '#E8A06C',
        zClass: 'z-0',
      },
    ];

    // trophy sizes: #1 ~w-32, #2/#3 ~w-24
    const trophySizes: Record<1 | 2 | 3, number> = { 1: 128, 2: 96, 3: 96 };
    const trophyGlows: Record<1 | 2 | 3, string> = {
      1: 'drop-shadow(0 0 28px rgba(245,208,97,0.48))',
      2: 'drop-shadow(0 0 18px rgba(200,200,220,0.35))',
      3: 'drop-shadow(0 0 18px rgba(200,112,58,0.38))',
    };

    return (
      <div
        className="text-white w-screen h-[100dvh] flex flex-col overflow-hidden"
        style={{ background: '#06080C' }}
      >
        {/* ── Ambient spotlights ──────────────────────────────────── */}
        <div className="pointer-events-none fixed inset-0" style={{ zIndex: 0 }}>
          {/* Warm gold behind podium */}
          <div className="absolute inset-0" style={{
            background: 'radial-gradient(circle at 26% 36%, rgba(212,175,55,0.22), transparent 52%)',
          }} />
          {/* Soft top-center gold sheen */}
          <div className="absolute inset-0" style={{
            background: 'radial-gradient(ellipse at 50% 0%, rgba(212,175,55,0.14), transparent 40%)',
          }} />
        </div>

        {/* ── Header bar ─────────────────────────────────────────── */}
        <div
          className="shrink-0 px-8 flex items-center justify-between relative"
          style={{
            height: '72px', zIndex: 10,
            borderBottom: '1px solid rgba(255,255,255,0.09)',
            background: 'rgba(6,8,12,0.75)',
            backdropFilter: 'blur(20px)',
          }}
        >
          {/* Left: name + format */}
          <div className="flex flex-col justify-center min-w-0" style={{ flex: '1' }}>
            <p className="text-2xl font-bold text-white truncate leading-tight">{payload.tournamentName}</p>
            <span
              className="mt-0.5 self-start px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize"
              style={{
                background: 'rgba(255,255,255,0.08)',
                border: '1px solid rgba(255,255,255,0.14)',
                color: 'rgba(255,255,255,0.50)',
              }}
            >
              {payload.format}
            </span>
          </div>

          {/* Center: gold badge + laurels + subtitle */}
          <div className="flex flex-col items-center shrink-0 px-6">
            <div className="flex items-center gap-2">
              <LaurelBranch />
              <div
                className="flex items-center gap-2.5 px-6 py-2 rounded-full"
                style={{
                  background: 'rgba(212,175,55,0.12)',
                  border: '1px solid rgba(212,175,55,0.40)',
                  boxShadow: '0 0 24px rgba(212,175,55,0.20)',
                }}
              >
                {/* Mini trophy icon */}
                <svg width="18" height="18" viewBox="0 0 100 96" fill="none">
                  <defs>
                    <linearGradient id="hdrg" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#FFF3A3" />
                      <stop offset="100%" stopColor="#D4AF37" />
                    </linearGradient>
                  </defs>
                  <path d="M 18 10 L 82 10 L 72 68 Q 60 74 50 74 Q 40 74 28 68 Z" fill="url(#hdrg)" />
                  <path d="M 19 30 Q 3 30 3 47 Q 3 60 19 56" stroke="url(#hdrg)" strokeWidth="7" strokeLinecap="round" fill="none" />
                  <path d="M 81 30 Q 97 30 97 47 Q 97 60 81 56" stroke="url(#hdrg)" strokeWidth="7" strokeLinecap="round" fill="none" />
                  <rect x="43" y="74" width="14" height="12" fill="url(#hdrg)" />
                  <rect x="22" y="86" width="56" height="10" rx="3" fill="url(#hdrg)" />
                </svg>
                <span
                  className="text-sm font-bold tracking-[0.18em]"
                  style={{ color: '#F0D060' }}
                >
                  TOURNAMENT COMPLETE
                </span>
              </div>
              <LaurelBranch flip />
            </div>
            <p className="text-xs tracking-[0.20em] uppercase mt-1.5" style={{ color: 'rgba(255,255,255,0.35)' }}>
              {payload.totalRounds} Rounds · {payload.players.length} Players · Final Scoreboard
            </p>
          </div>

          {/* Right: close */}
          <div className="flex justify-end" style={{ flex: '1' }}>
            <button
              onClick={onBack}
              className="flex items-center justify-center rounded-full"
              style={{
                width: '38px', height: '38px',
                background: 'rgba(255,255,255,0.07)',
                border: '1px solid rgba(255,255,255,0.12)',
                color: 'rgba(255,255,255,0.50)',
              }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* ── Body: 5/12 left | 7/12 right ───────────────────────── */}
        <div
          className="flex-1 overflow-hidden relative"
          style={{ display: 'grid', gridTemplateColumns: '5fr 7fr', zIndex: 1 }}
        >
          {/* ════════════════════════════════════════════════════════
              LEFT: Podium + Awards
          ════════════════════════════════════════════════════════ */}
          <div
            className="relative flex flex-col overflow-hidden"
            style={{ borderRight: '1px solid rgba(255,255,255,0.07)' }}
          >
            {/* Gold confetti */}
            <div className="absolute inset-0 pointer-events-none overflow-hidden">
              {CONFETTI.map((c, i) => (
                <div key={i} className="absolute"
                  style={{
                    left: c.x, top: c.y,
                    transform: `rotate(${c.rot}deg)`,
                    opacity: c.opacity,
                    filter: c.blur ? `blur(${c.blur}px)` : undefined,
                  }}>
                  <div style={{ width: c.w, height: c.h, background: c.color, borderRadius: '1px' }} />
                </div>
              ))}
            </div>

            {/* FINAL PODIUM label */}
            <div className="shrink-0 px-7 pt-5 flex items-center gap-2 relative z-10">
              <svg width="14" height="14" viewBox="0 0 100 96" fill="none">
                <path d="M 18 10 L 82 10 L 72 68 Q 60 74 50 74 Q 40 74 28 68 Z" fill="#D4AF37" opacity="0.75" />
                <path d="M 19 30 Q 3 30 3 47 Q 3 60 19 56" stroke="#D4AF37" strokeWidth="7" strokeLinecap="round" fill="none" opacity="0.75" />
                <path d="M 81 30 Q 97 30 97 47 Q 97 60 81 56" stroke="#D4AF37" strokeWidth="7" strokeLinecap="round" fill="none" opacity="0.75" />
                <rect x="43" y="74" width="14" height="12" fill="#D4AF37" opacity="0.75" />
                <rect x="22" y="86" width="56" height="10" rx="3" fill="#D4AF37" opacity="0.75" />
              </svg>
              <span className="text-xs font-semibold tracking-[0.20em] uppercase" style={{ color: 'rgba(255,255,255,0.40)' }}>
                Final Podium
              </span>
            </div>

            {/* 3-tier connected podium */}
            <div className="flex-1 flex flex-col justify-center px-6 relative z-10" style={{ paddingTop: '152px', paddingBottom: '12px' }}>
              <div
                className="grid grid-cols-3 items-end w-full max-w-[560px] mx-auto"
                style={{ gap: 0, overflow: 'visible' }}
              >
                {pedestals.map(({ entry, rank, h, roundedClass, bg, border, shadow, nameSz, ptsSz, ptsColor, zClass }) => {
                  if (!entry) return <div key={rank} />;
                  const playerObj = payload.players.find(p => p.id === entry.playerId);
                  const name = playerObj?.name ?? entry.playerId;
                  const gamesPlayed = entry.wins + entry.draws + entry.losses;
                  const avg = gamesPlayed > 0 ? (entry.totalPoints / gamesPlayed).toFixed(1) : '—';
                  const tsz = trophySizes[rank];
                  const isFirst = rank === 1;
                  return (
                    <div
                      key={rank}
                      className={`relative flex flex-col items-center ${zClass}`}
                      style={{ overflow: 'visible' }}
                    >
                      {/* Trophy — floats above pedestal */}
                      <div
                        className="absolute left-1/2 -translate-x-1/2"
                        style={{
                          width: tsz, height: tsz,
                          top: -(tsz + 8),
                          filter: trophyGlows[rank],
                          zIndex: 20,
                        }}
                      >
                        <TrophySvg rank={rank} className="w-full h-full" />
                      </div>

                      {/* Pedestal — player info INSIDE */}
                      <div
                        className={`w-full ${roundedClass} flex flex-col items-center px-3 pt-3 pb-4 overflow-hidden relative`}
                        style={{
                          height: `${h}px`,
                          background: bg,
                          border,
                          boxShadow: shadow,
                          backdropFilter: 'blur(24px)',
                        }}
                      >
                        {/* Angled inner glass sheen overlay */}
                        <div className="absolute inset-0 pointer-events-none" style={{
                          background: 'linear-gradient(135deg, rgba(255,255,255,0.10) 0%, transparent 45%, rgba(0,0,0,0.20) 100%)',
                          borderRadius: 'inherit',
                        }} />
                        {/* Top bevel / specular rim */}
                        <div
                          className="w-full shrink-0 rounded-t-xl mb-3 relative z-10"
                          style={{
                            height: isFirst ? '14px' : '10px',
                            background: `linear-gradient(180deg, rgba(255,255,255,${isFirst ? '0.30' : '0.18'}) 0%, rgba(255,255,255,0) 100%)`,
                          }}
                        />
                        {/* Name */}
                        <p className={`${nameSz} font-bold text-white text-center truncate w-full px-2 leading-tight relative z-10`}>
                          {name.split(' ')[0]}
                        </p>
                        {/* Points */}
                        <div className="flex items-baseline gap-1 mt-1 relative z-10">
                          <span className={`${ptsSz} font-extrabold tabular-nums`} style={{ color: ptsColor, lineHeight: 1.1 }}>
                            {entry.totalPoints}
                          </span>
                          <span className="text-xs font-bold" style={{ color: `${ptsColor}80` }}>PTS</span>
                        </div>
                        {/* Record */}
                        <p className="text-xs mt-1 text-center relative z-10" style={{ color: 'rgba(255,255,255,0.45)' }}>
                          {entry.wins}W · {entry.draws}D · {entry.losses}L
                          {gamesPlayed > 0 ? ` · ${avg} avg` : ''}
                        </p>
                        {/* CHAMPION label — gold pill with hairlines */}
                        {isFirst && (
                          <div className="mt-auto w-full flex items-center gap-2 px-3 pb-1 relative z-10">
                            <div style={{ flex: 1, height: '1px', background: 'rgba(212,175,55,0.35)' }} />
                            <span
                              className="text-[10px] font-black tracking-[0.28em] uppercase px-2.5 py-0.5 rounded-full"
                              style={{
                                color: 'rgba(245,215,80,0.95)',
                                background: 'rgba(212,175,55,0.14)',
                                border: '1px solid rgba(212,175,55,0.38)',
                              }}
                            >
                              Champion
                            </span>
                            <div style={{ flex: 1, height: '1px', background: 'rgba(212,175,55,0.35)' }} />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Floor reflection */}
              <div
                className="w-full max-w-[560px] mx-auto shrink-0"
                style={{
                  height: '18px',
                  background: 'linear-gradient(to bottom, rgba(212,175,55,0.07), transparent)',
                }}
              />
            </div>

            {/* Awards & Highlights */}
            <div
              className="shrink-0 mx-5 mb-5 rounded-2xl px-5 py-4 relative z-10"
              style={{
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(255,255,255,0.10)',
                boxShadow: 'inset 0 1px 0 0 rgba(255,255,255,0.10)',
              }}
            >
              <p className="text-xs font-semibold tracking-[0.18em] uppercase mb-3" style={{ color: 'rgba(255,255,255,0.35)' }}>
                Awards &amp; Highlights
              </p>
              <div className="divide-y divide-white/[0.06]">
                {top1 && (
                  <div className="flex items-center gap-3 py-2.5">
                    {/* Gold medal icon */}
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className="shrink-0">
                      <circle cx="12" cy="14" r="7" fill="rgba(212,175,55,0.20)" stroke="#D4AF37" strokeWidth="1.5" />
                      <circle cx="12" cy="14" r="4.5" fill="rgba(212,175,55,0.30)" />
                      <path d="M 9 4 L 9 9 L 12 7 L 15 9 L 15 4" stroke="#D4AF37" strokeWidth="1.5" strokeLinejoin="round" fill="none" />
                      <text x="12" y="18" textAnchor="middle" fontSize="5.5" fontWeight="800" fill="#D4AF37" style={{fontFamily:'system-ui,sans-serif'}}>★</text>
                    </svg>
                    <div className="flex-1 min-w-0">
                      <p className="text-[10px] tracking-[0.10em] uppercase font-semibold" style={{ color: 'rgba(255,255,255,0.32)' }}>Top Scorer</p>
                      <p className="font-semibold truncate leading-tight" style={{ fontSize: '14px', color: '#fff' }}>
                        {payload.players.find(p => p.id === top1.playerId)?.name ?? top1.playerId}
                      </p>
                    </div>
                    <span className="font-black tabular-nums shrink-0" style={{ fontSize: '17px', color: '#FFD60A' }}>
                      {top1.totalPoints} pts
                    </span>
                  </div>
                )}
                {bestDiffEntry && bestDiffEntry.playerId !== top1?.playerId && (pointDiffs[bestDiffEntry.playerId] ?? 0) > 0 && (
                  <div className="flex items-center gap-3 py-2.5">
                    {/* Trending-up arrow icon */}
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className="shrink-0">
                      <polyline points="3,17 9,11 13,15 21,7" stroke="#30D158" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      <polyline points="15,7 21,7 21,13" stroke="#30D158" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <div className="flex-1 min-w-0">
                      <p className="text-[10px] tracking-[0.10em] uppercase font-semibold" style={{ color: 'rgba(255,255,255,0.32)' }}>Best Point Diff</p>
                      <p className="font-semibold truncate leading-tight" style={{ fontSize: '14px', color: '#fff' }}>
                        {payload.players.find(p => p.id === bestDiffEntry.playerId)?.name ?? bestDiffEntry.playerId}
                      </p>
                    </div>
                    <span className="font-black tabular-nums shrink-0" style={{ fontSize: '17px', color: '#30D158' }}>
                      +{pointDiffs[bestDiffEntry.playerId]}
                    </span>
                  </div>
                )}
                {highestMatch && (
                  <div className="flex items-center gap-3 py-2.5">
                    {/* Lightning bolt icon */}
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className="shrink-0">
                      <path d="M13 2L4.5 13.5H11L10 22L19.5 10.5H13L13 2Z" fill="rgba(255,159,10,0.25)" stroke="#FF9F0A" strokeWidth="1.5" strokeLinejoin="round" />
                    </svg>
                    <div className="flex-1 min-w-0">
                      <p className="text-[10px] tracking-[0.10em] uppercase font-semibold" style={{ color: 'rgba(255,255,255,0.32)' }}>
                        Highest Match · R{highestMatch.roundNum} Ct{highestMatch.courtNumber}
                      </p>
                      <p className="font-semibold truncate leading-tight" style={{ fontSize: '13px', color: 'rgba(255,255,255,0.78)' }}>
                        {highestMatch.teamA.map(id => pName(id)).join(' & ')}
                        <span style={{ color: 'rgba(255,255,255,0.28)', fontWeight: 400 }}> vs </span>
                        {highestMatch.teamB.map(id => pName(id)).join(' & ')}
                      </p>
                    </div>
                    <span className="font-black tabular-nums shrink-0" style={{ fontSize: '17px', color: '#FF9F0A' }}>
                      {highestMatch.scoreA}–{highestMatch.scoreB}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ════════════════════════════════════════════════════════
              RIGHT: Standings + Chart + QR
          ════════════════════════════════════════════════════════ */}
          <div className="flex flex-col overflow-hidden px-6 py-5 gap-4">

            {/* Final Standings card */}
            <div
              className="shrink-0 rounded-2xl overflow-hidden"
              style={{
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid rgba(255,255,255,0.09)',
                boxShadow: 'inset 0 1px 0 0 rgba(255,255,255,0.09)',
              }}
            >
              {/* Card title */}
              <div className="px-5 pt-4 pb-2">
                <p className="text-xs font-semibold tracking-[0.18em] uppercase" style={{ color: 'rgba(255,255,255,0.35)' }}>
                  Final Standings
                </p>
              </div>

              {/* Column header */}
              <div
                className="mx-3 mb-2 rounded-lg px-3 py-2 grid"
                style={{
                  gridTemplateColumns: '44px 1fr 80px 52px 52px 76px',
                  background: 'rgba(255,255,255,0.04)',
                }}
              >
                {(['RANK', 'PLAYER', 'RECORD', 'AVG', 'DIFF', 'TOTAL PTS'] as const).map(h => (
                  <p key={h}
                    className="text-[11px] font-semibold tracking-wider uppercase"
                    style={{
                      color: 'rgba(255,255,255,0.32)',
                      textAlign: h === 'RANK' || h === 'PLAYER' ? 'left' : 'right',
                    }}>
                    {h}
                  </p>
                ))}
              </div>

              {/* Rows */}
              <div className="divide-y divide-white/[0.04] pb-2">
                {payload.standings.map((s, i) => {
                  const rank = i + 1;
                  const rankColor = RANK_COLORS[rank] ?? 'rgba(255,255,255,0.40)';
                  const player = payload.players.find(p => p.id === s.playerId);
                  const name = player?.name ?? s.playerId;
                  const gamesPlayed = s.wins + s.draws + s.losses;
                  const avg = gamesPlayed > 0 ? (s.totalPoints / gamesPlayed).toFixed(1) : '—';
                  const diff = pointDiffs[s.playerId] ?? 0;
                  const playerColor = (player as { avatarColor?: string } | undefined)?.avatarColor ?? '#8E8E93';
                  return (
                    <div
                      key={s.playerId}
                      className="grid items-center px-3 py-2 mx-0"
                      style={{
                        gridTemplateColumns: '44px 1fr 80px 52px 52px 76px',
                        background: rank <= 3 ? `${rankColor}09` : 'transparent',
                        borderLeft: rank <= 3 ? `2px solid ${rankColor}55` : '2px solid transparent',
                      }}
                    >
                      {/* Rank pill */}
                      <div className="flex items-center">
                        <span
                          className="inline-flex items-center justify-center rounded-md text-xs font-black tabular-nums"
                          style={{
                            width: '28px', height: '20px',
                            background: rank <= 3 ? `${rankColor}18` : 'rgba(255,255,255,0.06)',
                            border: `1px solid ${rank <= 3 ? `${rankColor}40` : 'rgba(255,255,255,0.10)'}`,
                            color: rank <= 3 ? rankColor : 'rgba(255,255,255,0.40)',
                          }}
                        >
                          {rank}
                        </span>
                      </div>
                      {/* Player */}
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-2 h-2 rounded-full shrink-0" style={{ background: playerColor }} />
                        <span className="font-semibold truncate" style={{
                          fontSize: '14px',
                          color: rank <= 3 ? '#fff' : 'rgba(255,255,255,0.72)',
                        }}>
                          {name}
                        </span>
                      </div>
                      <p className="text-right text-xs tabular-nums" style={{ color: 'rgba(255,255,255,0.38)' }}>
                        {s.wins}W·{s.draws}D·{s.losses}L
                      </p>
                      <p className="text-right text-sm font-semibold tabular-nums" style={{ color: 'rgba(255,255,255,0.52)' }}>
                        {avg}
                      </p>
                      <p className="text-right text-sm font-bold tabular-nums" style={{
                        color: diff > 0 ? '#30D158' : diff < 0 ? '#FF375F' : 'rgba(255,255,255,0.30)',
                      }}>
                        {diff > 0 ? '+' : ''}{diff}
                      </p>
                      <p className="text-right font-bold tabular-nums" style={{
                        fontSize: '15px',
                        color: rank <= 3 ? rankColor : 'rgba(255,255,255,0.62)',
                      }}>
                        {s.totalPoints} <span className="text-[10px] font-semibold opacity-60">pts</span>
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Cumulative Points chart card */}
            <div
              className="flex-1 min-h-0 rounded-2xl overflow-hidden flex flex-col p-5 relative"
              style={{
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid rgba(255,255,255,0.09)',
                boxShadow: 'inset 0 1px 0 0 rgba(255,255,255,0.09)',
              }}
            >
              <p className="text-xs font-semibold tracking-[0.18em] uppercase mb-2 shrink-0" style={{ color: 'rgba(255,255,255,0.35)' }}>
                Cumulative Points Over Time
              </p>
              <div className="flex-1 min-h-0">
                <TVPerformanceChart
                  rounds={payload.rounds}
                  players={payload.players}
                  standings={payload.standings}
                />
              </div>

              {/* Docked QR badge — bottom-right of chart card */}
              <div
                className="absolute bottom-4 right-4 flex items-center gap-3 px-3 py-2.5 rounded-xl"
                style={{
                  background: 'rgba(0,0,0,0.55)',
                  border: '1px solid rgba(255,255,255,0.10)',
                  backdropFilter: 'blur(12px)',
                }}
              >
                <div className="rounded-lg overflow-hidden" style={{ background: '#fff', padding: '3px' }}>
                  <QRCodeSVG size={38} value={tvUrl} bgColor="#ffffff" fgColor="#000000" />
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: 'rgba(255,255,255,0.40)' }}>
                    Scan to view results
                  </p>
                  <p className="text-[10px] mt-0.5" style={{ color: 'rgba(255,255,255,0.22)' }}>
                    americano.fadlisamaai.com/#tv/{code}
                  </p>
                </div>
              </div>
            </div>

          </div>
        </div>
      </div>
    );
  }

  // ── Header bar — switches content by mode ───────────────────────
  const sharedHeader = (
    <div
      className="shrink-0 px-6 py-3 flex items-center justify-between"
      style={{ borderBottom: '1px solid rgba(255,255,255,0.08)', minHeight: '60px' }}
    >
      <div className="flex items-center gap-3 min-w-0">
        <span className="text-xl font-bold truncate">{payload.tournamentName}</span>
        <span className="glass-pill px-3 py-1 text-xs font-medium text-ios-l2 capitalize shrink-0">
          {payload.format}
        </span>
      </div>

      {isCountdownMode ? (
        <div
          className="shrink-0 flex items-center gap-2 px-4 py-1.5 rounded-full"
          style={{ background: 'rgba(52,211,153,0.12)', border: '1px solid rgba(52,211,153,0.28)' }}
        >
          <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" style={{ animation: 'pulse 2s infinite' }} />
          <span className="text-xs font-bold text-emerald-400 tracking-widest">LIVE COUNTDOWN</span>
        </div>
      ) : (
        <div className="shrink-0 text-base font-semibold tabular-nums text-ios-l2">
          Round <span className="text-white">{payload.currentRoundNumber}</span> / {payload.totalRounds}
        </div>
      )}

      {isCountdownMode ? (
        <div className="flex items-center gap-3 shrink-0">
          <div
            className="px-3.5 py-1.5 rounded-full"
            style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.14)' }}
          >
            <span className="text-xs font-bold tracking-widest text-zinc-300">ROOM CODE: {code}</span>
          </div>
          <button onClick={handleFullscreen} className="glass-pill w-9 h-9 flex items-center justify-center text-ios-l2">
            <Maximize2 size={16} />
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-3 shrink-0">
          <div
            className="flex items-center gap-2 px-3 py-1 rounded-full"
            style={{ background: 'rgba(52,211,153,0.15)', border: '1px solid rgba(52,211,153,0.3)' }}
          >
            <span className="w-2 h-2 rounded-full bg-green-400" style={{ animation: 'pulse 2s infinite' }} />
            <span className="text-xs font-bold text-green-400 tracking-widest">LIVE</span>
          </div>
          <button onClick={handleFullscreen} className="glass-pill w-9 h-9 flex items-center justify-center text-ios-l2">
            <Maximize2 size={16} />
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="bg-black text-white w-screen h-[100dvh] flex flex-col overflow-hidden">
      {sharedHeader}

      {/* ── STATE A: Full-Screen Countdown ──────────────────────────── */}
      {isCountdownMode && (
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Massive clock */}
          <div className="flex-1 flex flex-col items-center justify-center">
            <div className="flex items-center gap-2 mb-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" style={{ animation: 'pulse 2s infinite' }} />
              <span className="text-sm font-semibold tracking-[0.25em] text-zinc-400 uppercase">Time Remaining</span>
            </div>
            <span
              className={`font-bold tabular-nums leading-none tracking-tight ${clockGlow}`}
              style={{ fontSize: 'clamp(7rem, 22vw, 20rem)', color: clockColor, transition: 'color 0.3s ease' }}
            >
              {formatCountdown(tvRemaining)}
            </span>
            <div
              className="mt-6 px-6 py-2.5 rounded-full uppercase"
              style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.14)' }}
            >
              <span className="text-sm font-semibold tracking-wider text-zinc-200">
                Round {payload.currentRoundNumber} of {payload.totalRounds}
                {numCourts > 0 ? ' · Match in Progress' : ''}
              </span>
            </div>
          </div>

          {/* Full-width courts bar */}
          {currentRound && numCourts > 0 && (
            <div className="shrink-0 px-8 pb-4">
              <div
                className="w-full rounded-2xl px-8 py-5 divide-x divide-white/[0.10]"
                style={{
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.12)',
                  display: 'grid',
                  gridTemplateColumns: `repeat(${numCourts}, minmax(0, 1fr))`,
                }}
              >
                {currentRound.matches.map((match, idx) => (
                  <div
                    key={match.id}
                    className="flex flex-col gap-2"
                    style={{
                      paddingLeft: idx === 0 ? 0 : '1.5rem',
                      paddingRight: idx === numCourts - 1 ? 0 : '1.5rem',
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold tracking-widest text-zinc-400 uppercase">
                        Court {match.courtNumber}
                      </span>
                      <span className="text-xs font-semibold text-emerald-400">● Live</span>
                    </div>
                    <div className="flex items-center min-w-0">
                      <span className="text-xl xl:text-2xl font-bold text-white truncate">
                        {teamStr(match.teamA)}
                      </span>
                      <span className="text-sm font-semibold text-zinc-500 shrink-0 mx-3">VS</span>
                      <span className="text-xl xl:text-2xl font-bold text-white truncate">
                        {teamStr(match.teamB)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex justify-end mt-3">
                <div
                  className="flex items-center gap-3 px-3.5 py-2 rounded-xl"
                  style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.10)' }}
                >
                  <QRCodeSVG size={32} value={tvUrl} bgColor="transparent" fgColor="rgba(255,255,255,0.45)" />
                  <p className="text-[10px] text-zinc-500">
                    Scan to follow live · americano.fadlisamaai.com/#tv/{code}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── STATE B: Courts + Standings Dashboard ───────────────────── */}
      {!isCountdownMode && (
        <div className="flex-1 overflow-hidden" style={{ display: 'grid', gridTemplateColumns: '7fr 5fr' }}>

          {/* Left: courts */}
          <div
            className="flex flex-col gap-4 p-6 overflow-y-auto"
            style={{ borderRight: '1px solid rgba(255,255,255,0.06)' }}
          >
            <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wider shrink-0">Current Round</p>

            {currentRound ? (
              <>
                {currentRound.matches.map((match) => {
                  const hasScore = match.scoreA !== null && match.scoreB !== null;
                  const aWins = hasScore && (match.scoreA ?? 0) > (match.scoreB ?? 0);
                  const bWins = hasScore && (match.scoreB ?? 0) > (match.scoreA ?? 0);
                  return (
                    <div
                      key={match.id}
                      className="rounded-2xl p-5 shrink-0"
                      style={{
                        background: hasScore ? 'rgba(48,209,88,0.06)' : 'rgba(255,255,255,0.05)',
                        border: hasScore ? '1px solid rgba(48,209,88,0.20)' : '1px solid rgba(255,255,255,0.09)',
                      }}
                    >
                      <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-4">
                        Court {match.courtNumber}
                      </p>
                      <div className="flex items-center justify-between mb-3">
                        <div className="space-y-1">
                          {match.teamA.map(id => (
                            <p key={id} className="text-2xl font-semibold"
                              style={{ opacity: hasScore && !aWins ? 0.4 : 1 }}>
                              {pName(id)}
                            </p>
                          ))}
                        </div>
                        <span className="text-4xl font-bold tabular-nums"
                          style={{ color: aWins ? '#30D158' : undefined }}>
                          {match.scoreA !== null ? match.scoreA : '—'}
                        </span>
                      </div>
                      <div className="border-t border-white/[0.06] my-2" />
                      <div className="flex items-center justify-between mt-3">
                        <div className="space-y-1">
                          {match.teamB.map(id => (
                            <p key={id} className="text-2xl font-semibold"
                              style={{ opacity: hasScore && !bWins ? 0.4 : 1 }}>
                              {pName(id)}
                            </p>
                          ))}
                        </div>
                        <span className="text-4xl font-bold tabular-nums"
                          style={{ color: bWins ? '#30D158' : undefined }}>
                          {match.scoreB !== null ? match.scoreB : '—'}
                        </span>
                      </div>
                    </div>
                  );
                })}

                {restingPlayers.length > 0 && (
                  <div className="shrink-0 flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">Resting</span>
                    {restingPlayers.map(p => (
                      <span key={p.id} className="glass-pill px-3 py-1 text-xs text-ios-l2">{p.name}</span>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="flex items-center justify-center h-32">
                <p className="text-zinc-500">No active round</p>
              </div>
            )}
          </div>

          {/* Right: standings with sparklines + QR */}
          <div className="flex flex-col overflow-hidden p-6">
            <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3 shrink-0">Standings</p>

            <div className="flex-1 overflow-y-auto space-y-2">
              {payload.standings.map((s, i) => {
                const rank = i + 1;
                const rankColor = RANK_COLORS[rank] ?? '#FFFFFF';
                const player = payload.players.find(p => p.id === s.playerId);
                const name = player?.name ?? s.playerId;
                const gamesPlayed = s.wins + s.draws + s.losses;
                const avg = gamesPlayed > 0 ? (s.totalPoints / gamesPlayed).toFixed(1) : null;
                const roundScores = getPlayerRoundScores(s.playerId, payload.rounds);
                const sparkColor = pColor(s.playerId);
                return (
                  <div
                    key={s.playerId}
                    className="flex items-center gap-2.5 px-3 py-2.5 rounded-2xl"
                    style={{
                      background: rank <= 3 ? `${rankColor}10` : 'rgba(255,255,255,0.04)',
                      border: rank <= 3 ? `1px solid ${rankColor}30` : '1px solid rgba(255,255,255,0.07)',
                    }}
                  >
                    <span className="text-sm font-bold tabular-nums w-6 shrink-0" style={{ color: rankColor }}>
                      #{rank}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-white truncate text-sm leading-tight">{name}</p>
                      {avg && (
                        <p className="text-[10px] text-zinc-600 leading-tight">
                          avg {avg} · {s.wins}W {s.draws}D {s.losses}L
                        </p>
                      )}
                    </div>
                    <Sparkline scores={roundScores} color={sparkColor} />
                    <span className="text-ios-blue font-bold tabular-nums text-sm shrink-0">{s.totalPoints}</span>
                  </div>
                );
              })}
            </div>

            {/* QR docked */}
            <div
              className="shrink-0 mt-4 pt-4 flex items-center gap-3"
              style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}
            >
              <QRCodeSVG size={52} value={tvUrl} bgColor="transparent" fgColor="rgba(255,255,255,0.5)" />
              <div className="min-w-0">
                <p className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider mb-0.5">Scan to follow</p>
                <p className="text-[10px] text-zinc-600 break-all leading-relaxed">{tvUrl}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
