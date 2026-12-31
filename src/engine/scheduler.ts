import type { Player, Match, Round } from '../types';

function matchId(round: number, court: number): string {
  return `r${round}c${court}`;
}

type FourPlayers = [string, string, string, string];

export type Matrix = Record<string, Record<string, number>>;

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
  totalRounds: number
): Round[] {
  return generateAmericanoSchedule(players, courtsCount, totalRounds, generateMixedRound);
}

export function generateAmericanoSchedule(
  players: Player[],
  courtsCount: number,
  totalRounds: number,
  makeRound: typeof generateRound = generateRound
): Round[] {
  const partnerMatrix = createMatrix(players.map(p => p.id));
  const opponentMatrix = createMatrix(players.map(p => p.id));
  const restingTracker: Record<string, number> = {};
  for (const p of players) restingTracker[p.id] = 0;

  const rounds: Round[] = [];
  for (let r = 1; r <= totalRounds; r++) {
    const round = makeRound(r, players, courtsCount, partnerMatrix, opponentMatrix, restingTracker);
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
  restingTracker: Record<string, number>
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
  const ranked = standings
    .filter(s => activePIds.includes(s.playerId))
    .sort((a, b) => b.totalPoints - a.totalPoints)
    .map(s => s.playerId);

  const missing = activePIds.filter(id => !ranked.includes(id));
  ranked.push(...shuffle(missing));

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

  return { roundNumber, status: 'pending', matches, restingPlayerIds };
}
