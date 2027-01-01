import type { Player, Match, Round } from '../types';
import { getEffectiveLevel } from './levels';

function matchId(round: number, court: number): string {
  return `r${round}c${court}`;
}

type FourPlayers = [string, string, string, string];

export type Matrix = Record<string, Record<string, number>>;

export interface BalanceOptions {
  genderOffset: number;
  playersById: Map<string, Player>;
  isMixedGenderPool: boolean;
}

export function createMatrix(playerIds: string[]): Matrix {
  const m: Matrix = {};
  for (const p of playerIds) {
    m[p] = {};
    for (const q of playerIds) m[p][q] = 0;
  }
  return m;
}

export function updateMatrix(matrix: Matrix, match: Match): void {
  const inc = (a: string, b: string) => {
    matrix[a][b] = (matrix[a]?.[b] ?? 0) + 1;
    matrix[b][a] = (matrix[b]?.[a] ?? 0) + 1;
  };
  inc(match.teamA[0], match.teamA[1]);
  inc(match.teamB[0], match.teamB[1]);
}

function scoreRound(
  proposals: FourPlayers[],
  partnerMatrix: Matrix,
  opponentMatrix: Matrix
): number {
  let score = 0;
  for (const [a, b, c, d] of proposals) {
    score += (partnerMatrix[a]?.[b] ?? 0) * 10 + (partnerMatrix[c]?.[d] ?? 0) * 10;
    score += (opponentMatrix[a]?.[c] ?? 0) + (opponentMatrix[a]?.[d] ?? 0);
    score += (opponentMatrix[b]?.[c] ?? 0) + (opponentMatrix[b]?.[d] ?? 0);
  }
  return score;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function applyBalanceOptimization(round: Round, opts: BalanceOptions): Round {
  const { genderOffset, playersById, isMixedGenderPool } = opts;

  const effLevel = (id: string): number => {
    const p = playersById.get(id);
    if (!p) return 3.0;
    return getEffectiveLevel(p, genderOffset, isMixedGenderPool);
  };

  const optimizedMatches = round.matches.map(match => {
    const [a, b, c, d] = [...match.teamA, ...match.teamB] as [string, string, string, string];

    // Detect 2M+2F group → must preserve M+F teams
    const genders = [a, b, c, d].map(id => playersById.get(id)?.gender);
    const isMixedTeamGroup =
      genders.filter(g => g === 'M').length === 2 &&
      genders.filter(g => g === 'F').length === 2;

    const validMixedSplit = (t1: [string, string], t2: [string, string]) => {
      if (!isMixedTeamGroup) return true;
      const ok = (t: [string, string]) => {
        const gs = t.map(id => playersById.get(id)?.gender).sort();
        return gs[0] === 'F' && gs[1] === 'M';
      };
      return ok(t1) && ok(t2);
    };

    const splits: [[string, string], [string, string]][] = [
      [[a, b], [c, d]],
      [[a, c], [b, d]],
      [[a, d], [b, c]],
    ];

    let bestTeamA = match.teamA;
    let bestTeamB = match.teamB;
    let bestMismatch = Math.abs(
      effLevel(match.teamA[0]) + effLevel(match.teamA[1]) -
      effLevel(match.teamB[0]) - effLevel(match.teamB[1])
    );

    for (const [t1, t2] of splits) {
      if (!validMixedSplit(t1, t2)) continue;
      const mm = Math.abs(effLevel(t1[0]) + effLevel(t1[1]) - effLevel(t2[0]) - effLevel(t2[1]));
      if (mm < bestMismatch) { bestMismatch = mm; bestTeamA = t1; bestTeamB = t2; }
    }

    return { ...match, teamA: bestTeamA, teamB: bestTeamB };
  });

  // Sort by court average level descending, reassign court numbers
  const sorted = [...optimizedMatches].sort((ma, mb) => {
    const avg = (m: Match) =>
      (effLevel(m.teamA[0]) + effLevel(m.teamA[1]) + effLevel(m.teamB[0]) + effLevel(m.teamB[1])) / 4;
    return avg(mb) - avg(ma);
  });

  return { ...round, matches: sorted.map((m, i) => ({ ...m, courtNumber: i + 1 })) };
}

export function generateRound(
  roundNumber: number,
  players: Player[],
  courtsCount: number,
  partnerMatrix: Matrix,
  opponentMatrix: Matrix,
  restingTracker: Record<string, number>
): Round {
  const playerIds = players.map(p => p.id);
  const playersPerRound = courtsCount * 4;

  let restingPlayerIds: string[] = [];
  if (playerIds.length > playersPerRound) {
    const restCount = playerIds.length - playersPerRound;
    const sorted = [...playerIds].sort((a, b) => {
      const diff = (restingTracker[a] ?? 0) - (restingTracker[b] ?? 0);
      return diff !== 0 ? diff : Math.random() - 0.5;
    });
    restingPlayerIds = sorted.slice(0, restCount);
  }

  const activePIds = playerIds.filter(id => !restingPlayerIds.includes(id));
  const courts = Math.min(courtsCount, Math.floor(activePIds.length / 4));

  let bestMatches: FourPlayers[] = [];
  let bestScore = Infinity;

  for (let attempt = 0; attempt < 50; attempt++) {
    const shuffled = shuffle(activePIds);
    const proposals: FourPlayers[] = [];
    for (let c = 0; c < courts; c++) {
      const base = c * 4;
      proposals.push([shuffled[base], shuffled[base + 1], shuffled[base + 2], shuffled[base + 3]]);
    }
    const s = scoreRound(proposals, partnerMatrix, opponentMatrix);
    if (s < bestScore) {
      bestScore = s;
      bestMatches = proposals;
    }
  }

  const matches: Match[] = bestMatches.map(([a, b, c, d], i) => ({
    id: matchId(roundNumber, i + 1),
    courtNumber: i + 1,
    teamA: [a, b],
    teamB: [c, d],
    scoreA: null,
    scoreB: null,
  }));

  return {
    roundNumber,
    status: 'pending',
    matches,
    restingPlayerIds,
  };
}

/**
 * Every team is one male + one female. Courts are limited by the smaller group,
 * and rest is rotated separately within each gender.
 */
export function generateMixedRound(
  roundNumber: number,
  players: Player[],
  courtsCount: number,
  partnerMatrix: Matrix,
  opponentMatrix: Matrix,
  restingTracker: Record<string, number>
): Round {
  const males = players.filter(p => p.gender === 'M').map(p => p.id);
  const females = players.filter(p => p.gender === 'F').map(p => p.id);
  const courts = Math.min(courtsCount, Math.floor(males.length / 2), Math.floor(females.length / 2));

  // Those who have rested most play first; ties are broken randomly.
  const pickActive = (ids: string[]) =>
    shuffle(ids)
      .sort((a, b) => (restingTracker[b] ?? 0) - (restingTracker[a] ?? 0))
      .slice(0, courts * 2);
  const activeMales = pickActive(males);
  const activeFemales = pickActive(females);

  let bestMatches: FourPlayers[] = [];
  let bestScore = Infinity;
  for (let attempt = 0; attempt < 50; attempt++) {
    const m = shuffle(activeMales);
    const f = shuffle(activeFemales);
    const proposals: FourPlayers[] = [];
    for (let c = 0; c < courts; c++) {
      proposals.push([m[c * 2], f[c * 2], m[c * 2 + 1], f[c * 2 + 1]]);
    }
    const s = scoreRound(proposals, partnerMatrix, opponentMatrix);
    if (s < bestScore) {
      bestScore = s;
      bestMatches = proposals;
    }
  }

  const active = new Set([...activeMales, ...activeFemales]);
  return {
    roundNumber,
    status: 'pending',
    matches: bestMatches.map(([a, b, c, d], i) => ({
      id: matchId(roundNumber, i + 1),
      courtNumber: i + 1,
      teamA: [a, b],
      teamB: [c, d],
      scoreA: null,
      scoreB: null,
    })),
    restingPlayerIds: players.map(p => p.id).filter(id => !active.has(id)),
  };
}

export function generateMixedSchedule(
  players: Player[],
  courtsCount: number,
  totalRounds: number,
  balanceOpts?: BalanceOptions
): Round[] {
  return generateAmericanoSchedule(players, courtsCount, totalRounds, generateMixedRound, balanceOpts);
}

export function generateAmericanoSchedule(
  players: Player[],
  courtsCount: number,
  totalRounds: number,
  makeRound: typeof generateRound = generateRound,
  balanceOpts?: BalanceOptions
): Round[] {
  const partnerMatrix = createMatrix(players.map(p => p.id));
  const opponentMatrix = createMatrix(players.map(p => p.id));
  const restingTracker: Record<string, number> = {};
  for (const p of players) restingTracker[p.id] = 0;

  const rounds: Round[] = [];
  for (let r = 1; r <= totalRounds; r++) {
    let round = makeRound(r, players, courtsCount, partnerMatrix, opponentMatrix, restingTracker);
    for (const id of round.restingPlayerIds) restingTracker[id]++;
    for (const m of round.matches) {
      updateMatrix(partnerMatrix, m);
      for (const ap of m.teamA) {
        for (const bp of m.teamB) {
          opponentMatrix[ap][bp] = (opponentMatrix[ap]?.[bp] ?? 0) + 1;
          opponentMatrix[bp][ap] = (opponentMatrix[bp]?.[ap] ?? 0) + 1;
        }
      }
    }
    if (balanceOpts) round = applyBalanceOptimization(round, balanceOpts);
    rounds.push(round);
  }
  return rounds;
}

export function generateMexicanoRound(
  roundNumber: number,
  players: Player[],
  courtsCount: number,
  standings: { playerId: string; totalPoints: number }[],
  pairingRule: 'balanced' | 'competitive',
  _partnerMatrix: Matrix,
  _opponentMatrix: Matrix,
  restingTracker: Record<string, number>,
  balanceOpts?: BalanceOptions
): Round {
  const playerIds = players.map(p => p.id);
  const playersPerRound = courtsCount * 4;

  let restingPlayerIds: string[] = [];
  if (playerIds.length > playersPerRound) {
    const restCount = playerIds.length - playersPerRound;
    const sorted = [...playerIds].sort((a, b) => (restingTracker[a] ?? 0) - (restingTracker[b] ?? 0));
    restingPlayerIds = sorted.slice(0, restCount);
  }

  const activePIds = playerIds.filter(id => !restingPlayerIds.includes(id));

  let ranked: string[];
  if (balanceOpts && roundNumber === 1) {
    ranked = [...activePIds].sort((a, b) => {
      const pa = balanceOpts.playersById.get(a);
      const pb = balanceOpts.playersById.get(b);
      const ea = pa ? getEffectiveLevel(pa, balanceOpts.genderOffset, balanceOpts.isMixedGenderPool) : 3.0;
      const eb = pb ? getEffectiveLevel(pb, balanceOpts.genderOffset, balanceOpts.isMixedGenderPool) : 3.0;
      return eb - ea; // descending
    });
  } else {
    ranked = standings
      .filter(s => activePIds.includes(s.playerId))
      .sort((a, b) => b.totalPoints - a.totalPoints)
      .map(s => s.playerId);

    const missing = activePIds.filter(id => !ranked.includes(id));
    ranked.push(...shuffle(missing));
  }

  const courts = Math.min(courtsCount, Math.floor(ranked.length / 4));
  const matches: Match[] = [];

  for (let c = 0; c < courts; c++) {
    const base = c * 4;
    const p1 = ranked[base], p2 = ranked[base + 1], p3 = ranked[base + 2], p4 = ranked[base + 3];
    let teamA: [string, string], teamB: [string, string];
    if (pairingRule === 'balanced') {
      teamA = [p1, p4]; teamB = [p2, p3];
    } else {
      teamA = [p1, p3]; teamB = [p2, p4];
    }
    matches.push({ id: matchId(roundNumber, c + 1), courtNumber: c + 1, teamA, teamB, scoreA: null, scoreB: null });
  }

  const baseRound: Round = { roundNumber, status: 'pending', matches, restingPlayerIds };
  return balanceOpts ? applyBalanceOptimization(baseRound, balanceOpts) : baseRound;
}
