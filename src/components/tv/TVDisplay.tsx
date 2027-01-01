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

// ── Sparkline ────────────────────────────────────────────────────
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

// ── TV-scale cumulative performance chart ─────────────────────────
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
        <p style={{ color: 'rgba(255,255,255,0.25)', fontSize: '13px' }}>Not enough rounds to chart</p>
      </div>
    );
  }

  const W = 620, H = 200;
  const PL = 36, PR = 96, PT = 14, PB = 40;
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
      {/* Grid */}
      {yTicks.map(t => (
        <g key={t}>
          <line
            x1={PL} y1={PT + cH * (1 - t)}
            x2={W - PR} y2={PT + cH * (1 - t)}
            stroke="rgba(255,255,255,0.06)" strokeWidth="1"
          />
          <text x={PL - 6} y={PT + cH * (1 - t) + 4}
            textAnchor="end" fontSize="10" fill="rgba(255,255,255,0.22)">
            {Math.round(maxPts * t)}
          </text>
        </g>
      ))}

      {/* X-axis labels: "Round N" */}
      {scoredRounds.map((r, i) => (
        <text key={i} x={toX(i)} y={H - 8}
          textAnchor="middle" fontSize="10" fill="rgba(255,255,255,0.32)">
          Round {r.roundNumber}
        </text>
      ))}

      {/* Player lines */}
      {series.map((s, rank) => {
        const isTop = rank < 3;
        const linePoints = s.pts.map((p, i) => `${toX(i).toFixed(1)},${toY(p).toFixed(1)}`).join(' ');
        const lastX = toX(s.pts.length - 1);
        const lastY = toY(s.pts[s.pts.length - 1] ?? 0);
        return (
          <g key={s.playerId}>
            <polyline
              points={linePoints}
              fill="none"
              stroke={s.color}
              strokeWidth={isTop ? 2.5 : 1.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={isTop ? 1 : 0.38}
            />
            <circle cx={lastX} cy={lastY} r={isTop ? 3.5 : 2.5}
              fill={s.color} opacity={isTop ? 1 : 0.5} />
            <text x={lastX + 6} y={lastY + 4}
              fontSize={isTop ? 11 : 9} fill={s.color}
              opacity={isTop ? 1 : 0.5}>
              {s.name}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

// ── Confetti particles (static decorative SVG) ────────────────────
const CONFETTI: Array<{ x: string; y: string; w: number; h: number; rot: number; color: string; shape: 'rect' | 'circle' }> = [
  { x: '8%',  y: '12%', w: 10, h: 5,  rot: -25, color: '#FFD60A', shape: 'rect' },
  { x: '15%', y: '6%',  w: 7,  h: 7,  rot: 0,   color: '#0A84FF', shape: 'circle' },
  { x: '22%', y: '18%', w: 12, h: 4,  rot: 40,  color: '#30D158', shape: 'rect' },
  { x: '4%',  y: '35%', w: 8,  h: 8,  rot: 0,   color: '#FF375F', shape: 'circle' },
  { x: '30%', y: '9%',  w: 9,  h: 4,  rot: -15, color: '#FFD60A', shape: 'rect' },
  { x: '40%', y: '5%',  w: 6,  h: 6,  rot: 0,   color: '#BF5AF2', shape: 'circle' },
  { x: '12%', y: '55%', w: 10, h: 4,  rot: 60,  color: '#FF9F0A', shape: 'rect' },
  { x: '45%', y: '14%', w: 8,  h: 3,  rot: 20,  color: '#0A84FF', shape: 'rect' },
  { x: '3%',  y: '70%', w: 7,  h: 7,  rot: 0,   color: '#FFD60A', shape: 'circle' },
  { x: '35%', y: '75%', w: 11, h: 4,  rot: -35, color: '#30D158', shape: 'rect' },
  { x: '20%', y: '85%', w: 6,  h: 6,  rot: 0,   color: '#FF375F', shape: 'circle' },
  { x: '48%', y: '80%', w: 9,  h: 3,  rot: 55,  color: '#FFD60A', shape: 'rect' },
];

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

  // ── COMPLETED: full-screen widescreen scoreboard ────────────────
  if (payload.status === 'completed') {
    const pointDiffs = computePointDiffs(payload.rounds, payload.players);
    const highestMatch = findHighestMatch(payload.rounds);

    const top1 = payload.standings[0] ?? null;
    const top2 = payload.standings[1] ?? null;
    const top3 = payload.standings[2] ?? null;

    // Best point differential (among all players)
    const bestDiffEntry = [...payload.standings].sort(
      (a, b) => (pointDiffs[b.playerId] ?? 0) - (pointDiffs[a.playerId] ?? 0)
    )[0] ?? null;

    const podiumItems: Array<{ entry: typeof top1; rank: 1 | 2 | 3; medal: string; platformH: string }> = [
      { entry: top2, rank: 2, medal: '🥈', platformH: '160px' },
      { entry: top1, rank: 1, medal: '🥇', platformH: '224px' },
      { entry: top3, rank: 3, medal: '🥉', platformH: '128px' },
    ];

    return (
      <div
        className="text-white w-screen h-[100dvh] flex flex-col overflow-hidden"
        style={{ background: '#06080C' }}
      >
        {/* ── Top bar ─────────────────────────────────────────────── */}
        <div
          className="shrink-0 px-8 flex items-center justify-between"
          style={{
            height: '64px',
            borderBottom: '1px solid rgba(255,255,255,0.09)',
            background: 'rgba(255,255,255,0.03)',
          }}
        >
          {/* Left: name + format */}
          <div className="flex items-center gap-3 min-w-0" style={{ flex: '1' }}>
            <span className="text-[22px] font-bold truncate">{payload.tournamentName}</span>
            <span
              className="shrink-0 px-3 py-1 rounded-full text-xs font-semibold capitalize"
              style={{
                background: 'rgba(255,255,255,0.08)',
                border: '1px solid rgba(255,255,255,0.14)',
                color: 'rgba(255,255,255,0.55)',
              }}
            >
              {payload.format}
            </span>
          </div>

          {/* Center: gold badge */}
          <div className="flex flex-col items-center shrink-0 px-8">
            <div
              className="flex items-center gap-2 px-5 py-1.5 rounded-full"
              style={{
                background: 'rgba(255,214,10,0.12)',
                border: '1px solid rgba(255,214,10,0.30)',
                boxShadow: '0 0 32px rgba(255,214,10,0.12)',
              }}
            >
              <span style={{ fontSize: '15px' }}>🏆</span>
              <span className="text-sm font-black tracking-[0.18em]" style={{ color: '#FFD60A' }}>
                TOURNAMENT COMPLETE
              </span>
            </div>
            <span className="text-[10px] font-semibold tracking-widest mt-1" style={{ color: 'rgba(255,255,255,0.28)' }}>
              {payload.totalRounds} ROUNDS · {payload.players.length} PLAYERS · FINAL SCOREBOARD
            </span>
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
                color: 'rgba(255,255,255,0.5)',
              }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* ── Body ────────────────────────────────────────────────── */}
        <div
          className="flex-1 overflow-hidden"
          style={{ display: 'grid', gridTemplateColumns: '5fr 7fr' }}
        >
          {/* ── Left: Podium + Awards ──────────────────────────────── */}
          <div
            className="relative flex flex-col overflow-hidden"
            style={{ borderRight: '1px solid rgba(255,255,255,0.07)' }}
          >
            {/* Confetti */}
            <div className="absolute inset-0 pointer-events-none overflow-hidden">
              {CONFETTI.map((c, i) => (
                <div
                  key={i}
                  className="absolute"
                  style={{
                    left: c.x, top: c.y,
                    transform: `rotate(${c.rot}deg)`,
                    opacity: 0.55,
                  }}
                >
                  {c.shape === 'circle'
                    ? <div style={{ width: c.w, height: c.h, borderRadius: '50%', background: c.color }} />
                    : <div style={{ width: c.w, height: c.h, background: c.color, borderRadius: '2px' }} />
                  }
                </div>
              ))}
            </div>

            {/* Podium */}
            <div className="flex-1 flex flex-col items-center justify-center px-6 py-6 relative z-10">
              <div className="grid grid-cols-3 items-end gap-4 w-full max-w-[540px] mx-auto">
                {podiumItems.map(({ entry, rank, medal, platformH }) => {
                  if (!entry) return null;
                  const rankColor = RANK_COLORS[rank];
                  const playerName = payload.players.find(p => p.id === entry.playerId)?.name ?? entry.playerId;
                  const diff = pointDiffs[entry.playerId] ?? 0;
                  const isFirst = rank === 1;
                  return (
                    <div key={entry.playerId} className="flex flex-col items-center">
                      {/* Above-platform info */}
                      <div className="flex flex-col items-center mb-3 text-center px-1">
                        <span style={{ fontSize: isFirst ? '40px' : '28px', lineHeight: 1 }}>{medal}</span>
                        <p
                          className="font-bold truncate w-full text-center mt-2"
                          style={{ fontSize: isFirst ? '20px' : '15px', color: isFirst ? '#fff' : 'rgba(255,255,255,0.82)' }}
                        >
                          {playerName.split(' ')[0]}
                        </p>
                        <p
                          className="font-black tabular-nums"
                          style={{ fontSize: isFirst ? '38px' : '26px', color: rankColor, lineHeight: 1.1, marginTop: '2px' }}
                        >
                          {entry.totalPoints}
                        </p>
                        <p style={{ fontSize: '10px', color: 'rgba(255,255,255,0.30)', marginTop: '1px' }}>pts</p>
                      </div>

                      {/* Platform */}
                      <div
                        className="w-full rounded-t-2xl flex flex-col items-center justify-end pb-4 gap-1"
                        style={{
                          height: platformH,
                          background: `linear-gradient(180deg, ${rankColor}28 0%, ${rankColor}0C 100%)`,
                          border: `1px solid ${rankColor}40`,
                          borderBottom: 'none',
                          boxShadow: `inset 0 1px 0 0 ${rankColor}50, 0 -6px 32px -4px ${rankColor}25`,
                        }}
                      >
                        {isFirst && (
                          <span
                            className="font-black tracking-widest uppercase"
                            style={{ fontSize: '11px', color: `${rankColor}CC`, letterSpacing: '0.15em' }}
                          >
                            CHAMPION
                          </span>
                        )}
                        <span
                          className="font-black tabular-nums"
                          style={{ fontSize: '15px', color: `${rankColor}80`, letterSpacing: '0.05em' }}
                        >
                          #{rank}
                        </span>
                        {diff !== 0 && (
                          <span style={{ fontSize: '10px', color: diff > 0 ? '#30D158' : '#FF375F' }}>
                            {diff > 0 ? '+' : ''}{diff}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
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
              <p
                className="text-[10px] font-black tracking-[0.20em] mb-3 uppercase"
                style={{ color: 'rgba(255,255,255,0.35)' }}
              >
                Awards & Highlights
              </p>
              <div className="space-y-2.5">
                {/* Top Scorer */}
                {top1 && (
                  <div className="flex items-center gap-3">
                    <span style={{ fontSize: '18px' }}>🏅</span>
                    <div className="flex-1 min-w-0">
                      <p style={{ fontSize: '11px', color: 'rgba(255,255,255,0.40)', letterSpacing: '0.08em' }}>TOP SCORER</p>
                      <p className="font-semibold truncate" style={{ fontSize: '14px', color: '#fff' }}>
                        {payload.players.find(p => p.id === top1.playerId)?.name ?? top1.playerId}
                      </p>
                    </div>
                    <span className="font-black tabular-nums" style={{ fontSize: '18px', color: '#FFD60A' }}>
                      {top1.totalPoints}
                    </span>
                  </div>
                )}

                {/* Best Diff */}
                {bestDiffEntry && bestDiffEntry.playerId !== top1?.playerId && (pointDiffs[bestDiffEntry.playerId] ?? 0) > 0 && (
                  <div className="flex items-center gap-3">
                    <span style={{ fontSize: '18px' }}>📈</span>
                    <div className="flex-1 min-w-0">
                      <p style={{ fontSize: '11px', color: 'rgba(255,255,255,0.40)', letterSpacing: '0.08em' }}>BEST POINT DIFF</p>
                      <p className="font-semibold truncate" style={{ fontSize: '14px', color: '#fff' }}>
                        {payload.players.find(p => p.id === bestDiffEntry.playerId)?.name ?? bestDiffEntry.playerId}
                      </p>
                    </div>
                    <span className="font-black tabular-nums" style={{ fontSize: '18px', color: '#30D158' }}>
                      +{pointDiffs[bestDiffEntry.playerId]}
                    </span>
                  </div>
                )}

                {/* Highest Match */}
                {highestMatch && (
                  <div className="flex items-center gap-3">
                    <span style={{ fontSize: '18px' }}>⚡</span>
                    <div className="flex-1 min-w-0">
                      <p style={{ fontSize: '11px', color: 'rgba(255,255,255,0.40)', letterSpacing: '0.08em' }}>
                        HIGHEST MATCH — R{highestMatch.roundNum} CT{highestMatch.courtNumber}
                      </p>
                      <p className="font-semibold truncate" style={{ fontSize: '13px', color: 'rgba(255,255,255,0.75)' }}>
                        {highestMatch.teamA.map(id => pName(id)).join(' & ')}
                        <span style={{ color: 'rgba(255,255,255,0.35)' }}> vs </span>
                        {highestMatch.teamB.map(id => pName(id)).join(' & ')}
                      </p>
                    </div>
                    <span className="font-black tabular-nums" style={{ fontSize: '18px', color: '#FF9F0A' }}>
                      {highestMatch.scoreA}–{highestMatch.scoreB}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ── Right: Standings table + Chart + QR ─────────────────── */}
          <div className="flex flex-col overflow-hidden px-6 py-5 gap-4">

            {/* Standings table */}
            <div
              className="shrink-0 rounded-2xl overflow-hidden"
              style={{
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid rgba(255,255,255,0.09)',
                boxShadow: 'inset 0 1px 0 0 rgba(255,255,255,0.09)',
              }}
            >
              {/* Table header */}
              <div
                className="grid px-4 py-2.5"
                style={{
                  gridTemplateColumns: '32px 1fr 80px 52px 52px 72px',
                  borderBottom: '1px solid rgba(255,255,255,0.08)',
                  background: 'rgba(255,255,255,0.03)',
                }}
              >
                {['RANK', 'PLAYER', 'RECORD', 'AVG', 'DIFF', 'TOTAL PTS'].map(h => (
                  <p key={h} className="text-[10px] font-black tracking-widest uppercase"
                    style={{
                      color: 'rgba(255,255,255,0.28)',
                      textAlign: h === 'PLAYER' ? 'left' : 'right',
                      paddingLeft: h === 'PLAYER' ? '14px' : undefined,
                    }}>
                    {h}
                  </p>
                ))}
              </div>

              {/* Rows */}
              <div className="divide-y divide-white/[0.05]">
                {payload.standings.map((s, i) => {
                  const rank = i + 1;
                  const rankColor = RANK_COLORS[rank] ?? 'rgba(255,255,255,0.45)';
                  const player = payload.players.find(p => p.id === s.playerId);
                  const name = player?.name ?? s.playerId;
                  const gamesPlayed = s.wins + s.draws + s.losses;
                  const avg = gamesPlayed > 0 ? (s.totalPoints / gamesPlayed).toFixed(1) : '—';
                  const diff = pointDiffs[s.playerId] ?? 0;
                  const playerColor = (player as { avatarColor?: string } | undefined)?.avatarColor ?? '#8E8E93';
                  return (
                    <div
                      key={s.playerId}
                      className="grid items-center px-4 py-2"
                      style={{
                        gridTemplateColumns: '32px 1fr 80px 52px 52px 72px',
                        background: rank <= 3 ? `${rankColor}09` : 'transparent',
                        borderLeft: rank <= 3 ? `2px solid ${rankColor}60` : '2px solid transparent',
                      }}
                    >
                      <span className="font-black tabular-nums text-right text-sm"
                        style={{ color: rankColor }}>
                        {rank}
                      </span>
                      <div className="flex items-center gap-2 min-w-0 pl-2">
                        <div className="w-2 h-2 rounded-full shrink-0" style={{ background: playerColor }} />
                        <span className="font-semibold truncate" style={{ fontSize: '14px', color: rank <= 3 ? '#fff' : 'rgba(255,255,255,0.75)' }}>
                          {name}
                        </span>
                      </div>
                      <p className="text-right text-xs tabular-nums" style={{ color: 'rgba(255,255,255,0.40)' }}>
                        {s.wins}W·{s.draws}D·{s.losses}L
                      </p>
                      <p className="text-right text-sm font-semibold tabular-nums" style={{ color: 'rgba(255,255,255,0.55)' }}>
                        {avg}
                      </p>
                      <p
                        className="text-right text-sm font-bold tabular-nums"
                        style={{ color: diff > 0 ? '#30D158' : diff < 0 ? '#FF375F' : 'rgba(255,255,255,0.35)' }}
                      >
                        {diff > 0 ? '+' : ''}{diff}
                      </p>
                      <p className="text-right font-black tabular-nums" style={{ fontSize: '16px', color: rank <= 3 ? rankColor : 'rgba(255,255,255,0.65)' }}>
                        {s.totalPoints}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Chart — glass card matching standings */}
            <div
              className="flex-1 min-h-0 rounded-2xl overflow-hidden flex flex-col p-5"
              style={{
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid rgba(255,255,255,0.09)',
                boxShadow: 'inset 0 1px 0 0 rgba(255,255,255,0.09)',
              }}
            >
              <p
                className="text-[10px] font-black tracking-[0.20em] uppercase mb-3 shrink-0"
                style={{ color: 'rgba(255,255,255,0.28)' }}
              >
                Cumulative Points
              </p>
              <div className="flex-1 min-h-0">
                <TVPerformanceChart
                  rounds={payload.rounds}
                  players={payload.players}
                  standings={payload.standings}
                />
              </div>
            </div>

            {/* QR badge */}
            <div
              className="shrink-0 flex items-center gap-3 self-end px-4 py-3 rounded-2xl"
              style={{
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(255,255,255,0.10)',
                boxShadow: 'inset 0 1px 0 0 rgba(255,255,255,0.09)',
              }}
            >
              <QRCodeSVG size={44} value={tvUrl} bgColor="transparent" fgColor="rgba(255,255,255,0.55)" />
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: 'rgba(255,255,255,0.35)' }}>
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
