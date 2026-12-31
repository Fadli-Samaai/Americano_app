import { useState } from 'react';
import { useTournamentStore } from '../../store/tournamentStore';
import { ScoreInput } from './ScoreInput';
import { Leaderboard } from './Leaderboard';
import { Podium } from './Podium';
import { computeStandings } from '../../engine/standings';
import { ChevronRight, Trophy, Users } from 'lucide-react';
import type { Match } from '../../types';

type Tab = 'matches' | 'standings';

export function ActiveTournament({ onEnd }: { onEnd: () => void }) {
  const [tab, setTab] = useState<Tab>('matches');
  const [editingMatch, setEditingMatch] = useState<{
    roundNum: number;
    match: Match;
  } | null>(null);
  const { getActiveTournament, completeRound } = useTournamentStore();

  const tournament = getActiveTournament();
  if (!tournament) {
    return (
      <div className="p-4 text-center py-20 text-slate-400">
        <Trophy size={40} className="mx-auto mb-3 opacity-30" />
        <p>No active tournament.</p>
        <p className="text-sm mt-1">Go to Home to start one.</p>
      </div>
    );
  }

  if (tournament.status === 'completed') {
    return <Podium tournament={tournament} onClose={onEnd} />;
  }

  const activeRound = tournament.rounds.find(r => r.status === 'active');
  const standings = computeStandings(tournament);
  const allScored = activeRound?.matches.every(
    m => m.scoreA !== null && m.scoreB !== null
  );

  if (editingMatch) {
    return (
      <ScoreInput
        tournament={tournament}
        roundNum={editingMatch.roundNum}
        match={editingMatch.match}
        onClose={() => setEditingMatch(null)}
      />
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="bg-slate-800 px-4 py-3 border-b border-slate-700">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="font-bold text-white text-lg leading-tight">
              {tournament.name}
            </h1>
            <p className="text-slate-400 text-sm capitalize">{tournament.format}</p>
          </div>
          {activeRound && (
            <div className="bg-sky-500/20 px-3 py-1.5 rounded-full">
              <span className="text-sky-400 font-bold text-sm">
                Round {activeRound.roundNumber}/{tournament.totalRounds}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex bg-slate-800 border-b border-slate-700">
        {(['matches', 'standings'] as Tab[]).map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 py-3 text-sm font-medium capitalize transition-colors ${
              tab === t
                ? 'text-sky-400 border-b-2 border-sky-400'
                : 'text-slate-400'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'standings' && (
        <div className="flex-1 overflow-y-auto p-4">
          <Leaderboard standings={standings} players={tournament.players} />
        </div>
      )}

      {tab === 'matches' && (
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {!activeRound && (
            <div className="text-center py-16 text-slate-500">
              <Trophy size={40} className="mx-auto mb-3 opacity-30" />
              <p>All rounds complete!</p>
            </div>
          )}

          {activeRound && (
            <>
              {activeRound.restingPlayerIds.length > 0 && (
                <div className="bg-slate-800 rounded-xl p-3 flex items-center gap-2">
                  <Users size={16} className="text-amber-400" />
                  <span className="text-slate-300 text-sm">
                    <span className="text-amber-400 font-medium">Resting: </span>
                    {activeRound.restingPlayerIds
                      .map(
                        id =>
                          tournament.players.find(p => p.id === id)?.name ?? id
                      )
                      .join(', ')}
                  </span>
                </div>
              )}

              {activeRound.matches.map(match => {
                const pName = (id: string) =>
                  tournament.players.find(p => p.id === id)?.name ?? id;
                const pColor = (id: string) =>
                  tournament.players.find(p => p.id === id)?.avatarColor ?? '#888';
                const hasScore =
                  match.scoreA !== null && match.scoreB !== null;

                return (
                  <button
                    key={match.id}
                    onClick={() =>
                      setEditingMatch({ roundNum: activeRound.roundNumber, match })
                    }
                    className={`w-full bg-slate-800 rounded-2xl p-4 text-left active:scale-95 transition-all ${
                      hasScore ? 'ring-1 ring-lime-500/40' : ''
                    }`}
                  >
                    <div className="text-xs font-semibold text-slate-500 mb-3 uppercase tracking-wide">
                      Court {match.courtNumber}
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex-1 space-y-1.5">
                        {match.teamA.map(id => (
                          <div key={id} className="flex items-center gap-2">
                            <div
                              className="w-3 h-3 rounded-full shrink-0"
                              style={{ backgroundColor: pColor(id) }}
                            />
                            <span className="text-white font-medium text-sm">
                              {pName(id)}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="flex items-center gap-2 shrink-0 px-2">
                        {hasScore ? (
                          <div className="flex items-center gap-2">
                            <span className="text-2xl font-black text-lime-400">
                              {match.scoreA}
                            </span>
                            <span className="text-slate-600 font-bold">–</span>
                            <span className="text-2xl font-black text-lime-400">
                              {match.scoreB}
                            </span>
                          </div>
                        ) : (
                          <div className="bg-sky-500/20 text-sky-400 text-xs font-semibold px-3 py-2 rounded-full flex items-center gap-1">
                            Score <ChevronRight size={12} />
                          </div>
                        )}
                      </div>

                      <div className="flex-1 space-y-1.5 text-right">
                        {match.teamB.map(id => (
                          <div key={id} className="flex items-center justify-end gap-2">
                            <span className="text-white font-medium text-sm">
                              {pName(id)}
                            </span>
                            <div
                              className="w-3 h-3 rounded-full shrink-0"
                              style={{ backgroundColor: pColor(id) }}
                            />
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
                className="w-full bg-lime-500 disabled:bg-slate-700 disabled:text-slate-500 text-white font-bold py-4 rounded-2xl text-lg transition-colors mt-2 shadow-lg shadow-lime-500/20"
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
  );
}
