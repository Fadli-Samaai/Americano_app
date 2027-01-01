import { describe, it, expect } from 'vitest';
import { computeHeadToHead } from './headToHead';
import type { Tournament, Player, Round, Match } from '../types';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makePlayer(id: string, name: string): Player {
  return {
    id,
    name,
    avatarColor: '#888',
    groupIds: [],
    playtomicLevel: 3.0,
  };
}

function makeMatch(
  id: string,
  teamA: [string, string],
  teamB: [string, string],
  scoreA: number | null,
  scoreB: number | null
): Match {
  return { id, courtNumber: 1, teamA, teamB, scoreA, scoreB };
}

function makeRound(
  roundNumber: number,
  matches: Match[],
  status: 'completed' | 'active' | 'pending' = 'completed'
): Round {
  return { roundNumber, status, matches, restingPlayerIds: [] };
}

function makeTournament(
  id: string,
  name: string,
  date: string,
  players: Player[],
  rounds: Round[]
): Tournament {
  return {
    id,
    name,
    date,
    format: 'americano',
    scoringMode: 'points',
    targetPoints: 21,
    roundDurationSec: 600,
    courtsCount: 1,
    mexicanoPairingRule: 'balanced',
    status: 'completed',
    players,
    rounds,
    totalRounds: rounds.length,
    balanceByLevel: false,
    genderOffset: 0,
  };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('computeHeadToHead – opponents W/D/L and point diff', () => {
  it('aggregates wins, draws, losses and winRate correctly across 2 tournaments', () => {
    const p1 = makePlayer('p1', 'Alice');
    const p2 = makePlayer('p2', 'Bob');
    const p3 = makePlayer('p3', 'Carol');
    const p4 = makePlayer('p4', 'Dave');

    // Tournament 1: A wins 2, B wins 1, 1 draw  (4 matches)
    const t1 = makeTournament('t1', 'T1', '2024-01-01', [p1, p2, p3, p4], [
      makeRound(1, [
        makeMatch('m1', ['p1', 'p3'], ['p2', 'p4'], 21, 15), // A wins
        makeMatch('m2', ['p1', 'p3'], ['p2', 'p4'], 15, 21), // B wins
      ]),
      makeRound(2, [
        makeMatch('m3', ['p1', 'p3'], ['p2', 'p4'], 18, 18), // draw
        makeMatch('m4', ['p1', 'p3'], ['p2', 'p4'], 21, 17), // A wins
      ]),
    ]);

    const stats = computeHeadToHead([t1], 'p1', 'p2');
    const opp = stats.asOpponents;

    expect(opp.matchesPlayed).toBe(4);
    expect(opp.winsA).toBe(2);
    expect(opp.winsB).toBe(1);
    expect(opp.draws).toBe(1);
    expect(opp.winRateA).toBe(50);

    // pointsForA: 21+15+18+21=75  pointsForB: 15+21+18+17=71  diff=4  avg=1
    expect(opp.pointsForA).toBe(75);
    expect(opp.pointsForB).toBe(71);
    expect(opp.avgPointDiffA).toBeCloseTo(1.0);
  });
});

describe('computeHeadToHead – partners stats', () => {
  it('aggregates partner wins, losses, winRate and avgPointDiff', () => {
    const p1 = makePlayer('p1', 'Alice');
    const p2 = makePlayer('p2', 'Bob');
    const p3 = makePlayer('p3', 'Carol');
    const p4 = makePlayer('p4', 'Dave');

    // 3 matches as partners: W(21-14), L(12-21), W(18-15)
    const t1 = makeTournament('t1', 'T1', '2024-02-01', [p1, p2, p3, p4], [
      makeRound(1, [
        makeMatch('m1', ['p1', 'p2'], ['p3', 'p4'], 21, 14), // W  diff+7
        makeMatch('m2', ['p1', 'p2'], ['p3', 'p4'], 12, 21), // L  diff-9
      ]),
      makeRound(2, [
        makeMatch('m3', ['p1', 'p2'], ['p3', 'p4'], 18, 15), // W  diff+3
      ]),
    ]);

    const stats = computeHeadToHead([t1], 'p1', 'p2');
    const par = stats.asPartners;

    expect(par.matchesPlayed).toBe(3);
    expect(par.wins).toBe(2);
    expect(par.losses).toBe(1);
    expect(par.draws).toBe(0);
    expect(par.winRate).toBe(67); // round(2/3*100)=67
    // avgPointsScored: (21+12+18)/3 = 17
    expect(par.avgPointsScored).toBeCloseTo(17.0);
    // avgPointDiff: (7-9+3)/3 = 1/3
    expect(par.avgPointDiff).toBeCloseTo(1 / 3);
  });
});

describe('computeHeadToHead – null scores are ignored', () => {
  it('skips matches with null scores', () => {
    const p1 = makePlayer('p1', 'Alice');
    const p2 = makePlayer('p2', 'Bob');
    const p3 = makePlayer('p3', 'Carol');
    const p4 = makePlayer('p4', 'Dave');

    const t1 = makeTournament('t1', 'T1', '2024-03-01', [p1, p2, p3, p4], [
      makeRound(1, [
        makeMatch('m1', ['p1', 'p3'], ['p2', 'p4'], null, null), // should be skipped
        makeMatch('m2', ['p1', 'p3'], ['p2', 'p4'], 21, 15),     // counted
      ]),
    ]);

    const stats = computeHeadToHead([t1], 'p1', 'p2');
    expect(stats.asOpponents.matchesPlayed).toBe(1);
    expect(stats.asOpponents.recentMatches).toHaveLength(1);
  });
});

describe('computeHeadToHead – cross-tournament name matching', () => {
  it('aggregates when player has different id but same name in another tournament', () => {
    // Tournament 1: p1 = Alice (id p1)
    const p1t1 = makePlayer('p1', 'Alice');
    const p2t1 = makePlayer('p2', 'Bob');
    const p3t1 = makePlayer('p3', 'Carol');
    const p4t1 = makePlayer('p4', 'Dave');

    // Tournament 2: Alice has a different id 'px'
    const p1t2 = makePlayer('px', 'Alice');
    const p2t2 = makePlayer('py', 'Bob');
    const p3t2 = makePlayer('p3', 'Carol');
    const p4t2 = makePlayer('p4', 'Dave');

    const t1 = makeTournament('t1', 'T1', '2024-04-01', [p1t1, p2t1, p3t1, p4t1], [
      makeRound(1, [makeMatch('m1', ['p1', 'p3'], ['p2', 'p4'], 21, 15)]), // A wins
    ]);

    const t2 = makeTournament('t2', 'T2', '2024-04-02', [p1t2, p2t2, p3t2, p4t2], [
      makeRound(1, [makeMatch('m2', ['px', 'p3'], ['py', 'p4'], 15, 21)]), // B wins
    ]);

    // Query by canonical IDs from t1 (p1, p2) — name-fallback should match px/py in t2
    const stats = computeHeadToHead([t1, t2], 'p1', 'p2');
    expect(stats.asOpponents.matchesPlayed).toBe(2);
    expect(stats.asOpponents.winsA).toBe(1);
    expect(stats.asOpponents.winsB).toBe(1);
  });
});

describe('computeHeadToHead – streak calculation', () => {
  it('detects 3 consecutive wins for A', () => {
    const p1 = makePlayer('p1', 'Alice');
    const p2 = makePlayer('p2', 'Bob');
    const p3 = makePlayer('p3', 'Carol');
    const p4 = makePlayer('p4', 'Dave');

    // 3 wins for A (newest rounds listed first by round number; dates same)
    const t1 = makeTournament('t1', 'T1', '2024-05-01', [p1, p2, p3, p4], [
      makeRound(1, [makeMatch('m1', ['p1', 'p3'], ['p2', 'p4'], 21, 15)]), // A wins
      makeRound(2, [makeMatch('m2', ['p1', 'p3'], ['p2', 'p4'], 21, 16)]), // A wins
      makeRound(3, [makeMatch('m3', ['p1', 'p3'], ['p2', 'p4'], 21, 14)]), // A wins
    ]);

    const stats = computeHeadToHead([t1], 'p1', 'p2');
    expect(stats.asOpponents.currentStreak.player).toBe('A');
    expect(stats.asOpponents.currentStreak.count).toBe(3);
  });

  it('breaks streak when winner changes', () => {
    const p1 = makePlayer('p1', 'Alice');
    const p2 = makePlayer('p2', 'Bob');
    const p3 = makePlayer('p3', 'Carol');
    const p4 = makePlayer('p4', 'Dave');

    // rounds 1-2: B wins; round 3: A wins  → newest-first: A, B, B → streak A=1
    const t1 = makeTournament('t1', 'T1', '2024-06-01', [p1, p2, p3, p4], [
      makeRound(1, [makeMatch('m1', ['p1', 'p3'], ['p2', 'p4'], 15, 21)]), // B wins
      makeRound(2, [makeMatch('m2', ['p1', 'p3'], ['p2', 'p4'], 14, 21)]), // B wins
      makeRound(3, [makeMatch('m3', ['p1', 'p3'], ['p2', 'p4'], 21, 17)]), // A wins
    ]);

    const stats = computeHeadToHead([t1], 'p1', 'p2');
    // Newest first: round3(A wins), round2(B wins), round1(B wins)
    // streak starts with A, then B breaks it → streak = A,1
    expect(stats.asOpponents.currentStreak.player).toBe('A');
    expect(stats.asOpponents.currentStreak.count).toBe(1);
  });
});
