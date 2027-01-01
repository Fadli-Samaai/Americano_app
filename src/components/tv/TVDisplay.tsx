import { useState, useEffect, useRef, useCallback } from 'react';
import { Maximize2 } from 'lucide-react';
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
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
    };
  }, [code, loadData]);

  // Countdown tick + alarm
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
          <button onClick={onBack} className="glass-btn-primary px-6 py-2.5 text-sm font-semibold text-white">
            Back
          </button>
        </div>
      </div>
    );
  }

  const isCountdownMode = !!(payload.timerEndsAt && tvRemaining > 0);

  const currentRound = payload.rounds.length > 0
    ? payload.rounds[payload.rounds.length - 1]
    : null;

  const activePlayerIds = new Set<string>();
  if (currentRound) {
    for (const m of currentRound.matches) {
      m.teamA.forEach(id => activePlayerIds.add(id));
      m.teamB.forEach(id => activePlayerIds.add(id));
    }
  }
  const restingPlayers = payload.players.filter(p => !activePlayerIds.has(p.id));
  const pName = (id: string) => payload.players.find(p => p.id === id)?.name ?? id;
  const teamStr = (ids: string[]) => ids.map(pName).join(' & ');

  // Clock color: white → amber at ≤30s → red at ≤10s
  const clockColor = tvRemaining <= 10 ? '#FF3B30' : tvRemaining <= 30 ? '#FF9F0A' : '#FFFFFF';
  const clockGlow = tvRemaining <= 10
    ? 'drop-shadow-[0_0_45px_rgba(255,59,48,0.45)]'
    : tvRemaining <= 30
    ? 'drop-shadow-[0_0_45px_rgba(255,159,10,0.40)]'
    : 'drop-shadow-[0_0_45px_rgba(255,255,255,0.22)]';

  const numCourts = currentRound?.matches.length ?? 0;

  return (
    <div className="bg-black text-white w-screen h-[100dvh] flex flex-col overflow-hidden">

      {/* ── Header bar — content switches by mode ─────────────────────── */}
      <div
        className="shrink-0 px-6 py-3 flex items-center justify-between"
        style={{ borderBottom: '1px solid rgba(255,255,255,0.08)', minHeight: '60px' }}
      >
        {/* Left: tournament name + format (always) */}
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-xl font-bold truncate">{payload.tournamentName}</span>
          <span className="glass-pill px-3 py-1 text-xs font-medium text-ios-l2 capitalize shrink-0">
            {payload.format}
          </span>
        </div>

        {/* Center */}
        {isCountdownMode ? (
          /* Pulsing LIVE COUNTDOWN pill */
          <div
            className="shrink-0 flex items-center gap-2 px-4 py-1.5 rounded-full"
            style={{ background: 'rgba(52,211,153,0.12)', border: '1px solid rgba(52,211,153,0.28)' }}
          >
            <span
              className="w-2 h-2 rounded-full bg-emerald-400 shrink-0"
              style={{ animation: 'pulse 2s infinite' }}
            />
            <span className="text-xs font-bold text-emerald-400 tracking-widest">LIVE COUNTDOWN</span>
          </div>
        ) : (
          /* Round indicator */
          <div className="shrink-0 text-base font-semibold tabular-nums text-ios-l2">
            Round{' '}
            <span className="text-white">{payload.currentRoundNumber}</span>
            {' / '}{payload.totalRounds}
          </div>
        )}

        {/* Right */}
        {isCountdownMode ? (
          /* Room code pill + fullscreen */
          <div className="flex items-center gap-3 shrink-0">
            <div
              className="px-3.5 py-1.5 rounded-full"
              style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.14)' }}
            >
              <span className="text-xs font-bold tracking-widest text-zinc-300">
                ROOM CODE: {code}
              </span>
            </div>
            <button
              onClick={handleFullscreen}
              className="glass-pill w-9 h-9 flex items-center justify-center text-ios-l2"
            >
              <Maximize2 size={16} />
            </button>
          </div>
        ) : (
          /* LIVE pill + fullscreen */
          <div className="flex items-center gap-3 shrink-0">
            <div
              className="flex items-center gap-2 px-3 py-1 rounded-full"
              style={{ background: 'rgba(52,211,153,0.15)', border: '1px solid rgba(52,211,153,0.3)' }}
            >
              <span
                className="w-2 h-2 rounded-full bg-green-400"
                style={{ animation: 'pulse 2s infinite' }}
              />
              <span className="text-xs font-bold text-green-400 tracking-widest">LIVE</span>
            </div>
            <button
              onClick={handleFullscreen}
              className="glass-pill w-9 h-9 flex items-center justify-center text-ios-l2"
            >
              <Maximize2 size={16} />
            </button>
          </div>
        )}
      </div>

      {/* ── STATE A: Full-Screen Countdown ────────────────────────────── */}
      {isCountdownMode && (
        <div className="flex-1 flex flex-col overflow-hidden">

          {/* Massive clock */}
          <div className="flex-1 flex flex-col items-center justify-center">
            {/* Label above */}
            <div className="flex items-center gap-2 mb-2">
              <span
                className="w-2 h-2 rounded-full bg-emerald-400 shrink-0"
                style={{ animation: 'pulse 2s infinite' }}
              />
              <span className="text-sm font-semibold tracking-[0.25em] text-zinc-400 uppercase">
                Time Remaining
              </span>
            </div>

            {/* The clock */}
            <span
              className={`font-bold tabular-nums leading-none tracking-tight ${clockGlow}`}
              style={{
                fontSize: 'clamp(7rem, 22vw, 20rem)',
                color: clockColor,
                transition: 'color 0.3s ease',
              }}
            >
              {formatCountdown(tvRemaining)}
            </span>

            {/* Pill below */}
            <div
              className="mt-6 px-6 py-2.5 rounded-full uppercase"
              style={{
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.14)',
              }}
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
                    style={{ paddingLeft: idx === 0 ? 0 : '1.5rem', paddingRight: idx === numCourts - 1 ? 0 : '1.5rem' }}
                  >
                    {/* Court label row */}
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold tracking-widest text-zinc-400 uppercase">
                        Court {match.courtNumber}
                      </span>
                      <span className="text-xs font-semibold text-emerald-400">● Live</span>
                    </div>
                    {/* Teams row */}
                    <div className="flex items-center gap-0 min-w-0">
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

              {/* Right-aligned QR pill */}
              <div className="flex justify-end mt-3">
                <div
                  className="flex items-center gap-3 px-3.5 py-2 rounded-xl"
                  style={{
                    background: 'rgba(255,255,255,0.05)',
                    border: '1px solid rgba(255,255,255,0.10)',
                  }}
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

      {/* ── STATE B: Courts + Standings Dashboard ─────────────────────── */}
      {!isCountdownMode && (
        <div
          className="flex-1 overflow-hidden"
          style={{ display: 'grid', gridTemplateColumns: '7fr 5fr' }}
        >
          {/* Left: current round courts */}
          <div
            className="flex flex-col gap-4 p-6 overflow-y-auto"
            style={{ borderRight: '1px solid rgba(255,255,255,0.06)' }}
          >
            <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wider shrink-0">
              Current Round
            </p>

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
                      {/* Team A */}
                      <div className="flex items-center justify-between mb-3">
                        <div className="space-y-1">
                          {match.teamA.map(id => (
                            <p
                              key={id}
                              className="text-2xl font-semibold"
                              style={{ opacity: hasScore && !aWins ? 0.4 : 1 }}
                            >
                              {pName(id)}
                            </p>
                          ))}
                        </div>
                        <span
                          className="text-4xl font-bold tabular-nums"
                          style={{ color: aWins ? '#30D158' : undefined }}
                        >
                          {match.scoreA !== null ? match.scoreA : '—'}
                        </span>
                      </div>
                      <div className="border-t border-white/[0.06] my-2" />
                      {/* Team B */}
                      <div className="flex items-center justify-between mt-3">
                        <div className="space-y-1">
                          {match.teamB.map(id => (
                            <p
                              key={id}
                              className="text-2xl font-semibold"
                              style={{ opacity: hasScore && !bWins ? 0.4 : 1 }}
                            >
                              {pName(id)}
                            </p>
                          ))}
                        </div>
                        <span
                          className="text-4xl font-bold tabular-nums"
                          style={{ color: bWins ? '#30D158' : undefined }}
                        >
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

          {/* Right: standings + QR docked at bottom */}
          <div className="flex flex-col overflow-hidden p-6">
            <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3 shrink-0">
              Standings
            </p>
            <div className="flex-1 overflow-y-auto space-y-2">
              {payload.standings.map((s, i) => {
                const rank = i + 1;
                const rankColor = RANK_COLORS[rank] ?? '#FFFFFF';
                const player = payload.players.find(p => p.id === s.playerId);
                const name = player?.name ?? s.playerId;
                return (
                  <div
                    key={s.playerId}
                    className="flex items-center gap-3 px-4 py-3 rounded-2xl"
                    style={{
                      background: rank <= 3 ? `${rankColor}10` : 'rgba(255,255,255,0.04)',
                      border: rank <= 3 ? `1px solid ${rankColor}30` : '1px solid rgba(255,255,255,0.07)',
                    }}
                  >
                    <span
                      className="text-sm font-bold tabular-nums w-6 shrink-0"
                      style={{ color: rankColor }}
                    >
                      #{rank}
                    </span>
                    <span className="flex-1 font-semibold text-white truncate">{name}</span>
                    <span className="text-ios-blue font-bold tabular-nums">{s.totalPoints}</span>
                    <span className="text-xs text-zinc-500 tabular-nums">
                      {s.wins}‑{s.draws}‑{s.losses}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* QR docked at bottom of standings */}
            <div
              className="shrink-0 mt-4 pt-4 flex items-center gap-3"
              style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}
            >
              <QRCodeSVG size={56} value={tvUrl} bgColor="transparent" fgColor="rgba(255,255,255,0.5)" />
              <div className="min-w-0">
                <p className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider mb-0.5">
                  Scan to follow
                </p>
                <p className="text-[10px] text-zinc-600 break-all leading-relaxed">{tvUrl}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Tournament ended overlay ───────────────────────────────────── */}
      {payload.status === 'completed' && (
        <div className="absolute inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-10">
          <div className="glass-card p-8 max-w-sm w-full text-center space-y-6">
            <h2 className="text-2xl font-bold text-white">Tournament Ended</h2>
            <div className="space-y-3">
              {payload.standings.slice(0, 3).map((s, i) => {
                const rank = i + 1;
                const rankColor = RANK_COLORS[rank] ?? '#FFFFFF';
                const player = payload.players.find(p => p.id === s.playerId);
                return (
                  <div
                    key={s.playerId}
                    className="flex items-center gap-3 px-4 py-3 rounded-2xl"
                    style={{ background: `${rankColor}15`, border: `1px solid ${rankColor}30` }}
                  >
                    <span className="text-lg font-bold" style={{ color: rankColor }}>
                      {rank === 1 ? '🥇' : rank === 2 ? '🥈' : '🥉'}
                    </span>
                    <span className="flex-1 font-semibold text-white">
                      {player?.name ?? s.playerId}
                    </span>
                    <span className="text-ios-blue font-bold tabular-nums">{s.totalPoints}</span>
                  </div>
                );
              })}
            </div>
            <button onClick={onBack} className="glass-pill px-6 py-2.5 text-sm font-semibold text-white">
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
