import { useState, useEffect, useRef } from 'react';
import { useTournamentStore } from '../../store/tournamentStore';
import { ScoreInput } from './ScoreInput';
import { Leaderboard } from './Leaderboard';
import { Podium } from './Podium';
import { BroadcastModal } from './BroadcastModal';
import { computeStandings } from '../../engine/standings';
import { SegmentedControl } from '../ui/SegmentedControl';
import { ChevronRight, Users, Tv } from 'lucide-react';
import { updateBroadcast, buildPayload } from '../../services/broadcast';
import { playAlarm, formatCountdown } from '../../utils/alarm';
import type { Match } from '../../types';

type Tab = 'matches' | 'standings';

export function ActiveTournament({
  onEnd,
  onHeadToHead,
}: {
  onEnd: () => void;
  onHeadToHead?: (playerId: string) => void;
}) {
  const [tab, setTab] = useState<Tab>('matches');
  const [editingMatch, setEditingMatch] = useState<{ roundNum: number; match: Match } | null>(null);
  const [showBroadcast, setShowBroadcast] = useState(false);
  const [remaining, setRemaining] = useState<number>(0);
  const {
    getActiveTournament, completeRound,
    activeTimerEndsAt, activeTimerForRound, setActiveTimer,
  } = useTournamentStore();
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const alarmFiredRef = useRef<number | null>(null);
  const timerWasPositiveRef = useRef(false);

  const tournament = getActiveTournament();

  // Auto-sync broadcast — push immediately on completion, debounce otherwise
  useEffect(() => {
    if (!tournament) return;
    const stored = localStorage.getItem(`broadcast:${tournament.id}`);
    if (!stored) return;
    let parsed: { code: string; hostToken: string };
    try { parsed = JSON.parse(stored) as { code: string; hostToken: string }; } catch { return; }

    // Completed: push immediately so the TV never misses the final state
    if (tournament.status === 'completed') {
      updateBroadcast(parsed.code, parsed.hostToken, buildPayload(tournament, null));
      return;
    }

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      updateBroadcast(parsed.code, parsed.hostToken, buildPayload(tournament, activeTimerEndsAt));
    }, 400);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [tournament, activeTimerEndsAt]);

  // Auto-start timer when active round changes (timed mode only)
  useEffect(() => {
    if (!tournament || tournament.scoringMode !== 'timed') return;
    const activeRound = tournament.rounds.find(r => r.status === 'active');
    if (!activeRound) { setActiveTimer(null, null); return; }

    // Resume if the store already has a valid timer for THIS exact round
    if (
      activeTimerEndsAt &&
      activeTimerForRound === activeRound.roundNumber &&
      new Date(activeTimerEndsAt).getTime() > Date.now()
    ) {
      alarmFiredRef.current = null;
      return;
    }

    // Start a fresh timer (new round, or expired/missing timer)
    const endsAt = new Date(Date.now() + tournament.roundDurationSec * 1000).toISOString();
    setActiveTimer(endsAt, activeRound.roundNumber);
    alarmFiredRef.current = null;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tournament?.rounds.find(r => r.status === 'active')?.roundNumber]);

  // Countdown tick — only fire alarm if countdown was witnessed transitioning to 0
  useEffect(() => {
    if (!activeTimerEndsAt) { setRemaining(0); timerWasPositiveRef.current = false; return; }
    const tick = () => {
      const r = (new Date(activeTimerEndsAt).getTime() - Date.now()) / 1000;
      setRemaining(r);
      if (r > 0) timerWasPositiveRef.current = true;
      if (r <= 0 && alarmFiredRef.current !== -1) {
        alarmFiredRef.current = -1;
        if (timerWasPositiveRef.current) playAlarm(); // skip alarm if restored already-expired
        timerWasPositiveRef.current = false;
        setActiveTimer(null, null);
      }
    };
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [activeTimerEndsAt]);

  if (!tournament) {
    return (
      <div className="flex flex-col items-center justify-center h-full py-20 px-8 text-center">
        <div className="text-5xl mb-4">🎾</div>
        <p className="font-semibold text-ios-l1">No active tournament</p>
        <p className="text-sm text-ios-l2 mt-1">Go to Home to start one</p>
      </div>
    );
  }

  if (tournament.status === 'completed') {
    return <Podium tournament={tournament} onClose={onEnd} />;
  }

  const activeRound = tournament.rounds.find(r => r.status === 'active');
  const standings   = computeStandings(tournament);
  const allScored   = activeRound?.matches.every(m => m.scoreA !== null && m.scoreB !== null);

  return (
    <div className="relative flex flex-col h-full">
      {/* Glass sticky header */}
      <div
        className="shrink-0 px-4 pt-14 pb-3"
        style={{
          backdropFilter: 'blur(40px) saturate(1.5)',
          WebkitBackdropFilter: 'blur(40px) saturate(1.5)',
          borderBottom: '1px solid rgba(255,255,255,0.10)',
          background: 'rgba(5,7,11,0.70)',
        }}
      >
        <div className="flex items-start justify-between mb-3">
          <div>
            <h1 className="font-bold text-[20px] tracking-tight text-ios-l1 leading-tight">
              {tournament.name}
            </h1>
            <p className="text-sm text-ios-l2 capitalize">{tournament.format}</p>
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <button
              onClick={() => setShowBroadcast(true)}
              className="glass-pill flex items-center gap-1.5 px-3 py-1.5 text-sm text-white"
            >
              <Tv size={15} />
              <span className="text-xs font-medium">TV</span>
            </button>
            {activeTimerEndsAt && remaining > 0 && (
              <div
                className="px-3 py-1.5 rounded-full"
                style={{
                  background: remaining <= 30 ? 'rgba(255,59,48,0.18)' : 'rgba(10,132,255,0.15)',
                  border: `1px solid ${remaining <= 30 ? 'rgba(255,59,48,0.35)' : 'rgba(10,132,255,0.25)'}`,
                }}
              >
                <span
                  className="font-bold text-sm font-tabular"
                  style={{ color: remaining <= 30 ? '#FF3B30' : '#0A84FF' }}
                >
                  {formatCountdown(remaining)}
                </span>
              </div>
            )}
            {activeRound && (
              <div
                className="px-3 py-1.5 rounded-full"
                style={{
                  background: 'rgba(10,132,255,0.15)',
                  border: '1px solid rgba(10,132,255,0.25)',
                  boxShadow: 'inset 0 1px 0 0 rgba(255,255,255,0.15)',
                }}
              >
                <span className="text-ios-blue font-semibold text-sm font-tabular">
                  {activeRound.roundNumber} / {tournament.totalRounds}
                </span>
              </div>
            )}
          </div>
        </div>
        <SegmentedControl
          options={[{ id: 'matches', label: 'Matches' }, { id: 'standings', label: 'Standings' }]}
          value={tab}
          onChange={v => setTab(v as Tab)}
        />
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {tab === 'standings' && (
          <div className="p-4">
            <Leaderboard
              standings={standings}
              players={tournament.players}
              onPlayerSelect={onHeadToHead}
            />
          </div>
        )}

        {tab === 'matches' && (
          <div className="p-4 space-y-3 pb-6">
            {!activeRound && (
              <div className="text-center py-16">
                <div className="text-4xl mb-3">✅</div>
                <p className="font-semibold text-ios-l1">All rounds complete</p>
              </div>
            )}

            {activeRound && (
              <>
                {activeRound.restingPlayerIds.length > 0 && (
                  <div
                    className="px-4 py-3 flex items-center gap-2.5"
                    style={{
                      background: 'rgba(255,159,10,0.10)',
                      border: '1px solid rgba(255,159,10,0.20)',
                      borderRadius: '16px',
                    }}
                  >
                    <Users size={14} strokeWidth={1.75} className="text-ios-orange shrink-0" />
                    <p className="text-sm text-ios-l2">
                      <span className="text-ios-orange font-medium">Resting · </span>
                      {activeRound.restingPlayerIds
                        .map(id => tournament.players.find(p => p.id === id)?.name ?? id)
                        .join(', ')}
                    </p>
                  </div>
                )}

                {activeRound.matches.map(match => {
                  const pName  = (id: string) => tournament.players.find(p => p.id === id)?.name  ?? id;
                  const pColor = (id: string) => tournament.players.find(p => p.id === id)?.avatarColor ?? '#888';
                  const hasScore = match.scoreA !== null && match.scoreB !== null;
                  const aWins = hasScore && (match.scoreA ?? 0) > (match.scoreB ?? 0);
                  const bWins = hasScore && (match.scoreB ?? 0) > (match.scoreA ?? 0);

                  return (
                    <button
                      key={match.id}
                      onClick={() => setEditingMatch({ roundNum: activeRound.roundNumber, match })}
                      className="w-full p-4 text-left transition-all duration-150 active:scale-[0.98]"
                      style={{
                        background: 'rgba(255,255,255,0.06)',
                        backdropFilter: 'blur(40px) saturate(1.5)',
                        WebkitBackdropFilter: 'blur(40px) saturate(1.5)',
                        border: hasScore ? '1px solid rgba(48,209,88,0.25)' : '1px solid rgba(255,255,255,0.10)',
                        borderRadius: '20px',
                        boxShadow: 'inset 0 1px 0 0 rgba(255,255,255,0.14), 0 4px 16px rgba(0,0,0,0.3)',
                      }}
                    >
                      <div className="flex items-center mb-3">
                        <p className="text-[10px] font-semibold text-ios-l3 uppercase tracking-wider">
                          Court {match.courtNumber}
                        </p>
                        {tournament.balanceByLevel && (() => {
                          const ids = [...match.teamA, ...match.teamB];
                          const avg = ids.reduce((sum, id) => {
                            const p = tournament.players.find(pl => pl.id === id);
                            return sum + (p?.playtomicLevel ?? 3.0);
                          }, 0) / ids.length;
                          return (
                            <span
                              className="text-[10px] font-semibold px-2 py-0.5 rounded-full ml-2"
                              style={{ background: 'rgba(255,255,255,0.09)', border: '1px solid rgba(255,255,255,0.18)', color: '#8E8E93' }}
                            >
                              Avg {avg.toFixed(1)}
                            </span>
                          );
                        })()}
                      </div>
                      <div className="flex items-center gap-2">
                        {/* Team A */}
                        <div className={`flex-1 space-y-1.5 transition-opacity ${aWins ? 'opacity-100' : hasScore ? 'opacity-45' : ''}`}>
                          {match.teamA.map(id => (
                            <div key={id} className="flex items-center gap-2">
                              <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: pColor(id) }} />
                              <span className="text-ios-l1 font-medium text-[15px] truncate">{pName(id)}</span>
                            </div>
                          ))}
                        </div>
                        {/* Score / CTA */}
                        <div className="shrink-0 px-2">
                          {hasScore ? (
                            <div className="flex items-center gap-2">
                              <span className={`text-[28px] font-bold font-tabular ${aWins ? 'text-ios-green' : 'text-ios-l1'}`}>
                                {match.scoreA}
                              </span>
                              <span className="text-ios-l4 text-lg">–</span>
                              <span className={`text-[28px] font-bold font-tabular ${bWins ? 'text-ios-green' : 'text-ios-l1'}`}>
                                {match.scoreB}
                              </span>
                            </div>
                          ) : (
                            <div
                              className="flex items-center gap-1 px-3 py-1.5 text-ios-blue text-xs font-semibold"
                              style={{
                                background: 'rgba(10,132,255,0.15)',
                                border: '1px solid rgba(10,132,255,0.25)',
                                borderRadius: '9999px',
                              }}
                            >
                              Score <ChevronRight size={11} strokeWidth={2} />
                            </div>
                          )}
                        </div>
                        {/* Team B */}
                        <div className={`flex-1 space-y-1.5 text-right transition-opacity ${bWins ? 'opacity-100' : hasScore ? 'opacity-45' : ''}`}>
                          {match.teamB.map(id => (
                            <div key={id} className="flex items-center justify-end gap-2">
                              <span className="text-ios-l1 font-medium text-[15px] truncate">{pName(id)}</span>
                              <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: pColor(id) }} />
                            </div>
                          ))}
                        </div>
                      </div>
                    </button>
                  );
                })}

                <button
                  onClick={() => completeRound(tournament.id, activeRound.roundNumber)}
                  disabled={!allScored}
                  className="w-full mt-2 font-semibold py-4 text-[17px] transition-all duration-150 active:scale-[0.97]"
                  style={
                    allScored
                      ? { background: 'rgba(10,132,255,0.90)', backdropFilter: 'blur(24px)', WebkitBackdropFilter: 'blur(24px)',
                          border: '1px solid rgba(255,255,255,0.30)', borderRadius: '9999px', color: '#fff',
                          boxShadow: 'inset 0 1px 0 0 rgba(255,255,255,0.45), 0 8px 24px -4px rgba(10,132,255,0.5)' }
                      : { background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.10)',
                          borderRadius: '9999px', color: 'rgba(255,255,255,0.35)' }
                  }
                >
                  {activeRound.roundNumber >= tournament.totalRounds
                    ? 'Finish Tournament'
                    : `Complete Round ${activeRound.roundNumber}`}
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Broadcast modal */}
      {showBroadcast && (
        <BroadcastModal tournament={tournament} onClose={() => setShowBroadcast(false)} />
      )}

      {/* Bottom sheet overlay */}
      {editingMatch && (
        <>
          <div className="absolute inset-0 bg-black/50 z-10" onClick={() => setEditingMatch(null)} />
          <div
            className="absolute inset-x-0 bottom-0 z-20 overflow-y-auto max-h-[92dvh]"
            style={{
              background: 'rgba(20,20,22,0.92)',
              backdropFilter: 'blur(60px) saturate(1.8)',
              WebkitBackdropFilter: 'blur(60px) saturate(1.8)',
              borderTop: '1px solid rgba(255,255,255,0.18)',
              borderRadius: '28px 28px 0 0',
              boxShadow: '0 -8px 40px rgba(0,0,0,0.6), inset 0 1px 0 0 rgba(255,255,255,0.22)',
            }}
          >
            <ScoreInput
              tournament={tournament}
              roundNum={editingMatch.roundNum}
              match={editingMatch.match}
              onClose={() => setEditingMatch(null)}
            />
          </div>
        </>
      )}
    </div>
  );
}
