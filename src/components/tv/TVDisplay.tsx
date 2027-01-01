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
  const [error, setError]     = useState<string | null>(null);
  const standingsRef          = useRef<HTMLDivElement>(null);
  const scrollAnimRef         = useRef<ReturnType<typeof setInterval> | null>(null);
  const wakeLockRef           = useRef<WakeLockSentinel | null>(null);

  const tvUrl = `https://americano.fadlisamaai.com/#tv/${code}`;
  const [tvRemaining, setTvRemaining] = useState<number>(0);
  const tvAlarmFiredRef = useRef<string | null>(null); // tracks timerEndsAt for which alarm fired

  // Load initial data
  const loadData = useCallback(async () => {
    try {
      const data = await fetchBroadcast(code);
      if (!data) {
        setError('Broadcast not found or has ended.');
      } else {
        setPayload(data);
      }
    } catch {
      setError('Failed to load broadcast.');
    } finally {
      setLoading(false);
    }
  }, [code]);

  useEffect(() => {
    loadData();
    const unsubscribe = subscribeToBroadcast(code, (p) => setPayload(p));

    // Wake lock
    const requestWakeLock = async () => {
      try {
        if (navigator.wakeLock) {
          wakeLockRef.current = await navigator.wakeLock.request('screen');
        }
      } catch {
        // ignore
      }
    };
    requestWakeLock();

    // Re-fetch on visibility change
    const onVisibility = () => {
      if (document.visibilityState === 'visible') loadData();
    };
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

  // Auto-scroll standings
  useEffect(() => {
    const el = standingsRef.current;
    if (!el) return;

    let direction = 1;
    let pauseFrames = 0;

    if (scrollAnimRef.current) clearInterval(scrollAnimRef.current);

    scrollAnimRef.current = setInterval(() => {
      if (!el) return;
      if (pauseFrames > 0) {
        pauseFrames--;
        return;
      }
      const maxScroll = el.scrollHeight - el.clientHeight;
      if (maxScroll <= 0) return;

      if (direction === 1) {
        el.scrollTop += 0.5;
        if (el.scrollTop >= maxScroll) {
          direction = -1;
          pauseFrames = 40; // ~2s at 50ms interval
        }
      } else {
        el.scrollTop -= 0.5;
        if (el.scrollTop <= 0) {
          direction = 1;
          pauseFrames = 40;
        }
      }
    }, 50);

    return () => {
      if (scrollAnimRef.current) clearInterval(scrollAnimRef.current);
    };
  }, [payload]);

  // TV countdown tick + alarm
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
      <div className="bg-black h-screen flex items-center justify-center">
        <div className="w-12 h-12 rounded-full border-2 border-transparent border-t-ios-blue animate-spin" />
      </div>
    );
  }

  if (error || !payload) {
    return (
      <div className="bg-black h-screen flex items-center justify-center p-6">
        <div className="glass-card p-8 max-w-sm w-full text-center space-y-4">
          <p className="text-white font-semibold">{error ?? 'Broadcast unavailable'}</p>
          <button onClick={onBack} className="glass-btn-primary px-6 py-2.5 text-sm font-semibold text-white">
            Back
          </button>
        </div>
      </div>
    );
  }

  const currentRound = payload.rounds.length > 0
    ? payload.rounds[payload.rounds.length - 1]
    : null;

  // Players in current round matches
  const activePlayerIds = new Set<string>();
  if (currentRound) {
    for (const m of currentRound.matches) {
      m.teamA.forEach(id => activePlayerIds.add(id));
      m.teamB.forEach(id => activePlayerIds.add(id));
    }
  }
  const restingPlayers = payload.players.filter(p => !activePlayerIds.has(p.id));

  return (
    <div className="bg-black text-white h-screen flex flex-col overflow-hidden">
      {/* Header bar */}
      <div
        className="shrink-0 px-6 py-4 flex items-center justify-between"
        style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}
      >
        {/* Left: tournament name + format */}
        <div className="flex items-center gap-3">
          <span className="text-2xl font-bold">{payload.tournamentName}</span>
          <span className="glass-pill px-3 py-1 text-xs font-medium text-ios-l2 capitalize">
            {payload.format}
          </span>
        </div>

        {/* Center: round info + timer */}
        <div className="flex flex-col items-center gap-1">
          <div className="text-lg font-semibold tabular-nums text-ios-l2">
            Round{' '}
            <span className="text-white">{payload.currentRoundNumber}</span>
            {' / '}
            {payload.totalRounds}
          </div>
          {payload.timerEndsAt && tvRemaining > 0 && (
            <div
              className="px-4 py-1 rounded-full tabular-nums font-bold text-2xl"
              style={{
                background: tvRemaining <= 30 ? 'rgba(255,59,48,0.18)' : 'rgba(10,132,255,0.12)',
                border: `1px solid ${tvRemaining <= 30 ? 'rgba(255,59,48,0.40)' : 'rgba(10,132,255,0.30)'}`,
                color: tvRemaining <= 30 ? '#FF3B30' : '#0A84FF',
              }}
            >
              {formatCountdown(tvRemaining)}
            </div>
          )}
        </div>

        {/* Right: LIVE pill + fullscreen */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1 rounded-full"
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
      </div>

      {/* Main grid */}
      <div className="flex-1 grid lg:grid-cols-12 gap-4 p-6 overflow-hidden">
        {/* Left: current round matches */}
        <div className="lg:col-span-7 flex flex-col gap-4 overflow-y-auto">
          <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wider shrink-0">
            Current Round
          </p>

          {currentRound ? (
            <>
              {currentRound.matches.map((match) => {
                const pName = (id: string) =>
                  payload.players.find(p => p.id === id)?.name ?? id;

                return (
                  <div
                    key={match.id}
                    className="glass-card p-5 shrink-0"
                  >
                    <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-4">
                      Court {match.courtNumber}
                    </p>
                    {/* Team A */}
                    <div className="flex items-center justify-between mb-3">
                      <div className="space-y-1">
                        {match.teamA.map(id => (
                          <p key={id} className="text-lg font-semibold">{pName(id)}</p>
                        ))}
                      </div>
                      <span className="text-3xl font-bold tabular-nums text-ios-blue">
                        {match.scoreA !== null ? match.scoreA : '—'}
                      </span>
                    </div>
                    {/* Divider */}
                    <div className="border-t border-white/[0.06] my-2" />
                    {/* Team B */}
                    <div className="flex items-center justify-between mt-3">
                      <div className="space-y-1">
                        {match.teamB.map(id => (
                          <p key={id} className="text-lg font-semibold">{pName(id)}</p>
                        ))}
                      </div>
                      <span className="text-3xl font-bold tabular-nums text-ios-blue">
                        {match.scoreB !== null ? match.scoreB : '—'}
                      </span>
                    </div>
                  </div>
                );
              })}

              {/* Resting players */}
              {restingPlayers.length > 0 && (
                <div className="shrink-0 flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                    Resting
                  </span>
                  {restingPlayers.map(p => (
                    <span key={p.id} className="glass-pill px-3 py-1 text-xs text-ios-l2">
                      {p.name}
                    </span>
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

        {/* Right: standings */}
        <div className="lg:col-span-5 flex flex-col overflow-hidden">
          <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3 shrink-0">
            Standings
          </p>
          <div
            ref={standingsRef}
            className="flex-1 overflow-hidden space-y-2"
            style={{ scrollBehavior: 'auto' }}
          >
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
                    background: rank <= 3
                      ? `${rankColor}10`
                      : 'rgba(255,255,255,0.04)',
                    border: rank <= 3
                      ? `1px solid ${rankColor}30`
                      : '1px solid rgba(255,255,255,0.07)',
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
        </div>
      </div>

      {/* QR widget — bottom right, large screens only */}
      <div
        className="hidden lg:block absolute bottom-6 right-6 rounded-2xl p-3"
        style={{
          background: 'rgba(255,255,255,0.05)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          border: '1px solid rgba(255,255,255,0.10)',
        }}
      >
        <QRCodeSVG
          size={80}
          value={tvUrl}
          bgColor="transparent"
          fgColor="rgba(255,255,255,0.7)"
        />
        <p className="text-[10px] text-zinc-500 text-center mt-1">Scan to follow</p>
      </div>

      {/* Tournament ended overlay */}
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
