import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { get, set, del } from 'idb-keyval';
import type { Tournament, Round } from '../types';
import {
  generateAmericanoSchedule,
  generateMixedSchedule,
  generateMexicanoRound,
  generateRound,
  createMatrix,
  updateMatrix,
  BalanceOptions,
} from '../engine/scheduler';
import { isMixedGenderPool } from '../engine/levels';
import { computeStandings } from '../engine/standings';

interface TournamentStore {
  tournaments: Tournament[];
  activeTournamentId: string | null;
  activeTimerEndsAt: string | null;
  activeTimerForRound: number | null;

  createTournament: (t: Omit<Tournament, 'id' | 'rounds' | 'status'>) => string;
  startTournament: (id: string) => void;
  setActiveTournament: (id: string | null) => void;
  setActiveTimer: (endsAt: string | null, roundNumber: number | null) => void;
  updateScore: (
    tournamentId: string,
    roundNum: number,
    matchId: string,
    scoreA: number,
    scoreB: number
  ) => void;
  completeRound: (tournamentId: string, roundNum: number) => void;
  deleteTournament: (id: string) => void;
  endTournament: (id: string) => void;
  getActiveTournament: () => Tournament | undefined;
}

export const useTournamentStore = create<TournamentStore>()(
  persist(
    (set, get) => ({
      tournaments: [],
      activeTournamentId: null,
      activeTimerEndsAt: null,
      activeTimerForRound: null,

      setActiveTimer: (endsAt, roundNumber) => set({ activeTimerEndsAt: endsAt, activeTimerForRound: roundNumber }),

      createTournament: (data) => {
        const id = crypto.randomUUID();
        const tournament: Tournament = { ...data, id, status: 'setup', rounds: [] };
        set(s => ({ tournaments: [...s.tournaments, tournament] }));
        return id;
      },

      startTournament: (id) => {
        set(s => ({
          tournaments: s.tournaments.map(t => {
            if (t.id !== id) return t;

            const shouldBalance =
              t.balanceByLevel &&
              (t.format === 'mexicano' || (t.players.length >= 8 && t.courtsCount >= 2));

            const balanceOpts: BalanceOptions | undefined = shouldBalance
              ? {
                  genderOffset: t.genderOffset ?? 0.5,
                  playersById: new Map(t.players.map(p => [p.id, p])),
                  isMixedGenderPool: isMixedGenderPool(t.players),
                }
              : undefined;

            let rounds: Round[] = [];
            if (t.format === 'mixed') {
              rounds = generateMixedSchedule(t.players, t.courtsCount, t.totalRounds, balanceOpts);
            } else if (t.format === 'americano' || t.format === 'team') {
              rounds = generateAmericanoSchedule(t.players, t.courtsCount, t.totalRounds, generateRound, balanceOpts);
            } else {
              const partnerMatrix = createMatrix(t.players.map(p => p.id));
              const opponentMatrix = createMatrix(t.players.map(p => p.id));
              const restingTracker: Record<string, number> = {};
              for (const p of t.players) restingTracker[p.id] = 0;
              const r1 = generateMexicanoRound(
                1, t.players, t.courtsCount,
                t.players.map(p => ({ playerId: p.id, totalPoints: 0 })),
                t.mexicanoPairingRule, partnerMatrix, opponentMatrix, restingTracker,
                balanceOpts
              );
              rounds = [{ ...r1, status: 'active' }];
            }
            if (rounds.length > 0 && t.format !== 'mexicano') {
              rounds[0] = { ...rounds[0], status: 'active' };
            }
            return { ...t, status: 'active', rounds };
          }),
          activeTournamentId: id,
        }));
      },

      setActiveTournament: (id) => set({ activeTournamentId: id }),

      updateScore: (tournamentId, roundNum, matchId, scoreA, scoreB) => {
        set(s => ({
          tournaments: s.tournaments.map(t => {
            if (t.id !== tournamentId) return t;
            return {
              ...t,
              rounds: t.rounds.map(r => {
                if (r.roundNumber !== roundNum) return r;
                return {
                  ...r,
                  matches: r.matches.map(m =>
                    m.id === matchId ? { ...m, scoreA, scoreB } : m
                  ),
                };
              }),
            };
          }),
        }));
      },

      completeRound: (tournamentId, roundNum) => {
        set(s => ({
          tournaments: s.tournaments.map(t => {
            if (t.id !== tournamentId) return t;
            let rounds = t.rounds.map(r =>
              r.roundNumber === roundNum ? { ...r, status: 'completed' as const } : r
            );

            if (t.format === 'mexicano' && roundNum < t.totalRounds) {
              const standings = computeStandings({ ...t, rounds });
              const partnerMatrix = createMatrix(t.players.map(p => p.id));
              const opponentMatrix = createMatrix(t.players.map(p => p.id));
              const restingTracker: Record<string, number> = {};
              for (const p of t.players) restingTracker[p.id] = 0;
              for (const r of rounds) {
                if (r.status === 'completed') {
                  for (const pid of r.restingPlayerIds) restingTracker[pid]++;
                  for (const m of r.matches) {
                    updateMatrix(partnerMatrix, m);
                    for (const ap of m.teamA) {
                      for (const bp of m.teamB) {
                        opponentMatrix[ap][bp] = (opponentMatrix[ap]?.[bp] ?? 0) + 1;
                        opponentMatrix[bp][ap] = (opponentMatrix[bp]?.[ap] ?? 0) + 1;
                      }
                    }
                  }
                }
              }

              const shouldBalance =
                t.balanceByLevel &&
                (t.format === 'mexicano' || (t.players.length >= 8 && t.courtsCount >= 2));
              const balanceOpts: BalanceOptions | undefined = shouldBalance
                ? {
                    genderOffset: t.genderOffset ?? 0.5,
                    playersById: new Map(t.players.map(p => [p.id, p])),
                    isMixedGenderPool: isMixedGenderPool(t.players),
                  }
                : undefined;

              const nextRound = generateMexicanoRound(
                roundNum + 1, t.players, t.courtsCount,
                standings.map(st => ({ playerId: st.playerId, totalPoints: st.totalPoints })),
                t.mexicanoPairingRule, partnerMatrix, opponentMatrix, restingTracker,
                balanceOpts
              );
              rounds = [...rounds, { ...nextRound, status: 'active' }];
            } else if (t.format !== 'mexicano') {
              rounds = rounds.map(r =>
                r.roundNumber === roundNum + 1 ? { ...r, status: 'active' as const } : r
              );
            }

            const isComplete = roundNum >= t.totalRounds;
            return { ...t, rounds, status: isComplete ? 'completed' : 'active' };
          }),
        }));
      },

      deleteTournament: (id) => {
        set(s => ({
          tournaments: s.tournaments.filter(t => t.id !== id),
          activeTournamentId: s.activeTournamentId === id ? null : s.activeTournamentId,
        }));
      },

      endTournament: (id) => {
        set(s => ({
          tournaments: s.tournaments.map(t =>
            t.id === id ? { ...t, status: 'completed' } : t
          ),
          activeTournamentId: s.activeTournamentId === id ? null : s.activeTournamentId,
        }));
      },

      getActiveTournament: () => {
        const { tournaments, activeTournamentId } = get();
        return tournaments.find(t => t.id === activeTournamentId);
      },
    }),
    {
      name: 'americano-storage',
      storage: createJSONStorage(() => ({
        getItem: (name) => get<string>(name).then(v => v ?? null),
        setItem: (name, value) => set(name, value),
        removeItem: (name) => del(name),
      })),
    }
  )
);
