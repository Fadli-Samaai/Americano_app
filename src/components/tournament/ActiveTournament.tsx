import { useState } from 'react';
import { useTournamentStore } from '../../store/tournamentStore';
import { ScoreInput } from './ScoreInput';
import { Leaderboard } from './Leaderboard';
import { Podium } from './Podium';
import { computeStandings } from '../../engine/standings';
import { SegmentedControl } from '../ui/SegmentedControl';
import { ChevronRight, Users } from 'lucide-react';
import type { Match } from '../../types';

type Tab = 'matches' | 'standings';

export function ActiveTournament({ onEnd }: { onEnd: () => void }) {
  const [tab, setTab] = useState<Tab>('matches');
  const [editingMatch, setEditingMatch] = useState<{ roundNum: number; match: Match } | null>(null);
  const { getActiveTournament, completeRound } = useTournamentStore();

  const tournament = getActiveTournament();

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
    <div className="relative flex flex-col h-[100dvh]">
      {/* Compact sticky header */}
      <div className="shrink-0 backdrop-blur-2xl bg-black/80 border-b border-white/[0.10] px-4 pt-14 pb-3">
        <div className="flex items-start justify-between mb-3">
          <div>
            <h1 className="font-bold text-[20px] tracking-tight text-ios-l1 leading-tight">
              {tournament.name}
            </h1>
            <p className="text-sm text-ios-l2 capitalize">{tournament.format}</p>
          </div>
          {activeRound && (
            <div className="bg-ios-blue/15 px-3 py-1.5 rounded-full mt-0.5">
              <span className="text-ios-blue font-semibold text-sm font-tabular">
                {activeRound.roundNumber} / {tournament.totalRounds}
              </span>
            </div>
          )}
        </div>

        <SegmentedControl
          options={[
            { id: 'matches',   label: 'Matches'   },
            { id: 'standings', label: 'Standings' },
          ]}
          value={tab}
          onChange={v => setTab(v as Tab)}
        />
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {tab === 'standings' && (
          <div className="p-4">
            <Leaderboard standings={standings} players={tournament.players} />
          </div>
        )}

        {tab === 'matches' && (
          <div className="p-4 space-y-3 pb-6">
            {!activeRound && (
              <div className="text-center py-16 text-ios-l2">
                <div className="text-4xl mb-3">✅</div>
                <p className="font-semibold text-ios-l1">All rounds complete</p>
              </div>
            )}

            {activeRound && (
              <>
                {activeRound.restingPlayerIds.length > 0 && (
                  <div className="bg-ios-card rounded-2xl px-4 py-3 flex items-center gap-2.5">
                    <Users size={15} strokeWidth={1.75} className="text-ios-orange shrink-0" />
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

                  const scoreAVal = match.scoreA ?? 0;
                  const scoreBVal = match.scoreB ?? 0;
                  const aWins = hasScore && scoreAVal > scoreBVal;
                  const bWins = hasScore && scoreBVal > scoreAVal;

                  return (
                    <button
                      key={match.id}
                      onClick={() => setEditingMatch({ roundNum: activeRound.roundNumber, match })}
                      className="w-full bg-ios-card rounded-2xl p-4 text-left active:scale-[0.98] transition-transform duration-150"
                    >
                      {/* Court badge */}
                      <p className="text-[10px] font-semibold text-ios-l3 uppercase tracking-wider mb-3">
                        Court {match.courtNumber}
                      </p>

                      <div className="flex items-center gap-2">
                        {/* Team A */}
                        <div className={`flex-1 space-y-1.5 ${aWins ? 'opacity-100' : hasScore ? 'opacity-50' : ''}`}>
                          {match.teamA.map(id => (
                            <div key={id} className="flex items-center gap-2">
                              <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: pColor(id) }} />
                              <span className="text-ios-l1 font-medium text-[15px] truncate">{pName(id)}</span>
                            </div>
                          ))}
                        </div>

                        {/* Score / CTA */}
                        <div className="shrink-0 px-3">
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
                            <div className="flex items-center gap-1 bg-ios-blue/15 text-ios-blue text-xs font-semibold px-3 py-1.5 rounded-full">
                              Score <ChevronRight size={11} strokeWidth={2} />
                            </div>
                          )}
                        </div>

                        {/* Team B */}
                        <div className={`flex-1 space-y-1.5 text-right ${bWins ? 'opacity-100' : hasScore ? 'opacity-50' : ''}`}>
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
                  className="w-full mt-2 bg-ios-blue disabled:bg-ios-surface disabled:text-ios-l3 text-white font-semibold py-4 rounded-2xl text-[17px] transition-all active:scale-[0.98] duration-150"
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

      {/* Score input bottom sheet overlay */}
      {editingMatch && (
        <>
          <div
            className="absolute inset-0 bg-black/60 z-10"
            onClick={() => setEditingMatch(null)}
          />
          <div className="absolute inset-x-0 bottom-0 z-20 bg-ios-card rounded-t-3xl overflow-y-auto max-h-[92dvh]">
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
