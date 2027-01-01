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
  2: '#8E8E93',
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

// ── Multi-line cumulative performance chart ───────────────────────
type StandingEntry = BroadcastPayload['standings'][number];

function PerformanceChart({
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
        <p className="text-zinc-600 text-sm">Not enough rounds to chart</p>
      </div>
    );
  }

  const W = 500, H = 180;
  const PL = 32, PR = 80, PT = 12, PB = 28;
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
            stroke="rgba(255,255,255,0.05)" strokeWidth="1"
          />
          <text x={PL - 4} y={PT + cH * (1 - t) + 3.5}
            textAnchor="end" fontSize="8" fill="rgba(255,255,255,0.22)">
            {Math.round(maxPts * t)}
          </text>
        </g>
      ))}

      {/* X axis labels */}
      {scoredRounds.map((_, i) => (
        <text key={i} x={toX(i)} y={H - 6}
          textAnchor="middle" fontSize="8" fill="rgba(255,255,255,0.28)">
          R{i + 1}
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
              opacity={isTop ? 1 : 0.4}
            />
            <circle cx={lastX} cy={lastY} r={isTop ? 3 : 2}
              fill={s.color} opacity={isTop ? 1 : 0.5} />
            <text x={lastX + 5} y={lastY + 3.5}
              fontSize={isTop ? 9 : 8} fill={s.color}
              opacity={isTop ? 1 : 0.5}>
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

  // ── COMPLETED: full-screen podium + chart ───────────────────────
  if (payload.status === 'completed') {
    return (
      <div className="bg-black text-white w-screen h-[100dvh] flex flex-col overflow-hidden">

        {/* Header */}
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
          <div
            className="shrink-0 px-4 py-1.5 rounded-full"
            style={{ background: 'rgba(255,214,10,0.12)', border: '1px solid rgba(255,214,10,0.28)' }}
          >
            <span className="text-xs font-bold text-yellow-400 tracking-widest">TOURNAMENT COMPLETE</span>
          </div>
          <button
            onClick={onBack}
            className="glass-pill w-9 h-9 flex items-center justify-center text-ios-l2 shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body: podium left, chart right */}
        <div
          className="flex-1 overflow-hidden"
          style={{ display: 'grid', gridTemplateColumns: '5fr 7fr' }}
        >
          {/* Left: Top 3 podium */}
          <div
            className="flex flex-col justify-center gap-4 p-8 overflow-y-auto"
            style={{ borderRight: '1px solid rgba(255,255,255,0.06)' }}
          >
            <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wider shrink-0">Final Standings</p>

            {payload.standings.slice(0, 3).map((s, i) => {
              const rank = i + 1;
              const rankColor = RANK_COLORS[rank] ?? '#FFFFFF';
              const player = payload.players.find(p => p.id === s.playerId);
              const name = player?.name ?? s.playerId;
              const gamesPlayed = s.wins + s.draws + s.losses;
              const avg = gamesPlayed > 0 ? (s.totalPoints / gamesPlayed).toFixed(1) : '—';
              const roundScores = getPlayerRoundScores(s.playerId, payload.rounds);
              const sparkColor = pColor(s.playerId);
              return (
                <div
                  key={s.playerId}
                  className="rounded-2xl p-5 shrink-0"
                  style={{ background: `${rankColor}0D`, border: `1px solid ${rankColor}30` }}
                >
                  <div className="flex items-center gap-4">
                    <span className="text-3xl shrink-0">{rank === 1 ? '🥇' : rank === 2 ? '🥈' : '🥉'}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-xl font-bold text-white truncate">{name}</p>
                      <p className="text-xs text-zinc-500 mt-0.5">
                        {s.wins}W · {s.draws}D · {s.losses}L · avg {avg} pts/game
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-3xl font-bold tabular-nums" style={{ color: rankColor }}>
                        {s.totalPoints}
                      </p>
                      <p className="text-xs text-zinc-600">pts</p>
                    </div>
                  </div>
                  {roundScores.length >= 2 && (
                    <div
                      className="mt-3 pt-3 flex items-center gap-2"
                      style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}
                    >
                      <span className="text-[10px] text-zinc-600 uppercase tracking-wider">per round</span>
                      <Sparkline scores={roundScores} color={sparkColor} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Right: chart + rest of field */}
          <div className="flex flex-col p-6 gap-5 overflow-hidden">
            <div>
              <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">
                Cumulative Points — All Players
              </p>
              <div style={{ height: '180px' }}>
                <PerformanceChart
                  rounds={payload.rounds}
                  players={payload.players}
                  standings={payload.standings}
                />
              </div>
            </div>

            {/* Rest of field (rank 4+) */}
            {payload.standings.length > 3 && (
              <div className="flex-1 overflow-y-auto">
                <p className="text-xs font-semibold text-zinc-600 uppercase tracking-wider mb-2">Rest of the field</p>
                <div className="grid grid-cols-2 gap-2">
                  {payload.standings.slice(3).map((s, i) => {
                    const rank = i + 4;
                    const player = payload.players.find(p => p.id === s.playerId);
                    const name = player?.name ?? s.playerId;
                    const gamesPlayed = s.wins + s.draws + s.losses;
                    const avg = gamesPlayed > 0 ? (s.totalPoints / gamesPlayed).toFixed(1) : '—';
                    const roundScores = getPlayerRoundScores(s.playerId, payload.rounds);
                    return (
                      <div
                        key={s.playerId}
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl"
                        style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)' }}
                      >
                        <span className="text-xs text-zinc-500 w-5 shrink-0 tabular-nums">#{rank}</span>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-zinc-200 truncate">{name}</p>
                          <p className="text-[10px] text-zinc-600">avg {avg} · {s.wins}W {s.losses}L</p>
                        </div>
                        <Sparkline scores={roundScores} color={pColor(s.playerId)} />
                        <span className="text-sm font-bold tabular-nums text-ios-blue shrink-0">
                          {s.totalPoints}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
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
