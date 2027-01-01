import { describe, it, expect } from 'vitest';
import { getEffectiveLevel, isMixedGenderPool } from './levels';
import { generateMexicanoRound, generateAmericanoSchedule, generateRound, BalanceOptions, createMatrix } from './scheduler';
import type { Player } from '../types';

function makePlayer(id: string, level: number, gender?: 'M' | 'F'): Player {
  return {
    id,
    name: id,
    gender,
    avatarColor: '#fff',
    groupIds: [],
    playtomicLevel: level,
  };
}

describe('getEffectiveLevel', () => {
  it('in a single-gender pool, genderOffset has zero effect on female player', () => {
    const p = makePlayer('f1', 3.5, 'F');
    // mixed=false means single-gender pool
    expect(getEffectiveLevel(p, 0.5, false)).toBe(3.5);
  });

  it('in a mixed pool, female player gets offset applied', () => {
    const p = makePlayer('f1', 3.0, 'F');
    expect(getEffectiveLevel(p, 0.5, true)).toBe(2.5);
  });

  it('in a mixed pool, male player is unaffected by offset', () => {
    const p = makePlayer('m1', 3.0, 'M');
    expect(getEffectiveLevel(p, 0.5, true)).toBe(3.0);
  });

  it('clamps at 1.0 when offset would push below minimum', () => {
    const p = makePlayer('f1', 1.0, 'F');
    expect(getEffectiveLevel(p, 1.0, true)).toBe(1.0);
  });

  it('clamps at 1.0 even when offset is larger than level - 1.0', () => {
    const p = makePlayer('f1', 1.2, 'F');
    expect(getEffectiveLevel(p, 1.0, true)).toBe(1.0);
  });
});

describe('isMixedGenderPool', () => {
  it('returns true for pool with both M and F', () => {
    const players = [makePlayer('m1', 3.0, 'M'), makePlayer('f1', 3.0, 'F')];
    expect(isMixedGenderPool(players)).toBe(true);
  });

  it('returns false for all-male pool', () => {
    const players = [makePlayer('m1', 3.0, 'M'), makePlayer('m2', 3.0, 'M')];
    expect(isMixedGenderPool(players)).toBe(false);
  });

  it('returns false for all-female pool', () => {
    const players = [makePlayer('f1', 3.0, 'F'), makePlayer('f2', 3.0, 'F')];
    expect(isMixedGenderPool(players)).toBe(false);
  });

  it('returns false for pool with no gender set', () => {
    const players = [makePlayer('p1', 3.0), makePlayer('p2', 3.0)];
    expect(isMixedGenderPool(players)).toBe(false);
  });
});

describe('Mexicano R1 seeding with balance', () => {
  it('8 players 4M(3.0) + 4F(3.0): M players seeded above F players with genderOffset=0.5', () => {
    const males = ['m1', 'm2', 'm3', 'm4'].map(id => makePlayer(id, 3.0, 'M'));
    const females = ['f1', 'f2', 'f3', 'f4'].map(id => makePlayer(id, 3.0, 'F'));
    const players = [...males, ...females];

    const balanceOpts: BalanceOptions = {
      genderOffset: 0.5,
      playersById: new Map(players.map(p => [p.id, p])),
      isMixedGenderPool: true,
    };

    const standings = players.map(p => ({ playerId: p.id, totalPoints: 0 }));
    const restingTracker: Record<string, number> = {};
    for (const p of players) restingTracker[p.id] = 0;
    const partnerMatrix = createMatrix(players.map(p => p.id));
    const opponentMatrix = createMatrix(players.map(p => p.id));

    const round = generateMexicanoRound(
      1, players, 2, standings, 'balanced',
      partnerMatrix, opponentMatrix, restingTracker,
      balanceOpts
    );

    expect(round.matches).toHaveLength(2);

    // Court 1 (highest avg) should have all males (effective 3.0 vs 2.5 for females)
    const court1Match = round.matches.find(m => m.courtNumber === 1)!;
    const court1Players = [...court1Match.teamA, ...court1Match.teamB];
    const maleIds = new Set(males.map(p => p.id));
    const court1AllMale = court1Players.every(id => maleIds.has(id));
    expect(court1AllMale).toBe(true);

    // Court 2 should have all females
    const court2Match = round.matches.find(m => m.courtNumber === 2)!;
    const court2Players = [...court2Match.teamA, ...court2Match.teamB];
    const femaleIds = new Set(females.map(p => p.id));
    const court2AllFemale = court2Players.every(id => femaleIds.has(id));
    expect(court2AllFemale).toBe(true);
  });
});

describe('Americano 8+ players / 2+ courts balancing', () => {
  it('8 players: 4 at level 4.0 and 4 at level 2.0 — each match should have balanced teams', () => {
    const highPlayers = ['h1', 'h2', 'h3', 'h4'].map(id => makePlayer(id, 4.0));
    const lowPlayers  = ['l1', 'l2', 'l3', 'l4'].map(id => makePlayer(id, 2.0));
    const players = [...highPlayers, ...lowPlayers];

    const balanceOpts: BalanceOptions = {
      genderOffset: 0,
      playersById: new Map(players.map(p => [p.id, p])),
      isMixedGenderPool: false,
    };

    const rounds = generateAmericanoSchedule(players, 2, 1, generateRound, balanceOpts);
    const round = rounds[0];

    for (const match of round.matches) {
      const sumA = match.teamA.reduce((s, id) => {
        const p = players.find(pl => pl.id === id)!;
        return s + p.playtomicLevel;
      }, 0);
      const sumB = match.teamB.reduce((s, id) => {
        const p = players.find(pl => pl.id === id)!;
        return s + p.playtomicLevel;
      }, 0);
      // Each team should have one high + one low player => sum = 6.0 each
      // The mismatch should be minimized
      expect(Math.abs(sumA - sumB)).toBeLessThanOrEqual(2.0);
    }
  });
});

describe('Single-gender pool: genderOffset has zero effect', () => {
  it('8 all-male players with genderOffset=1.0: effective levels equal raw levels', () => {
    const players = ['m1','m2','m3','m4','m5','m6','m7','m8'].map((id, i) =>
      makePlayer(id, 2.0 + i * 0.5, 'M')
    );

    expect(isMixedGenderPool(players)).toBe(false);

    for (const p of players) {
      const effectiveLevel = getEffectiveLevel(p, 1.0, false);
      expect(effectiveLevel).toBe(p.playtomicLevel);
    }
  });
});

describe('8-player open Americano 4M+4F balance with genderOffset', () => {
  it('engine minimizes effectiveLevel mismatch rather than matching M+M vs F+F', () => {
    const males   = ['m1','m2','m3','m4'].map(id => makePlayer(id, 3.0, 'M'));
    const females = ['f1','f2','f3','f4'].map(id => makePlayer(id, 3.0, 'F'));
    const players = [...males, ...females];

    const balanceOpts: BalanceOptions = {
      genderOffset: 0.5,
      playersById: new Map(players.map(p => [p.id, p])),
      isMixedGenderPool: true,
    };

    const rounds = generateAmericanoSchedule(players, 2, 1, generateRound, balanceOpts);
    const round = rounds[0];

    expect(round.matches).toHaveLength(2);

    const maleIds = new Set(males.map(p => p.id));
    const femaleIds = new Set(females.map(p => p.id));

    // With balance optimization, teams should not be purely M vs purely F
    // when a balanced split (M+F vs M+F) is available with lower mismatch.
    // In a court with 2M+2F, validMixedSplit would require M+F teams.
    // But in open Americano courts may have any mix — check that mismatch is minimized.
    for (const match of round.matches) {
      const ids = [...match.teamA, ...match.teamB];
      const malesOnCourt = ids.filter(id => maleIds.has(id)).length;
      const femalesOnCourt = ids.filter(id => femaleIds.has(id)).length;

      if (malesOnCourt === 2 && femalesOnCourt === 2) {
        // In a 2M+2F court, applyBalanceOptimization enforces M+F teams
        // because isMixedTeamGroup is detected. Each team should have 1M+1F.
        const teamAGenders = match.teamA.map(id => maleIds.has(id) ? 'M' : 'F').sort();
        const teamBGenders = match.teamB.map(id => maleIds.has(id) ? 'M' : 'F').sort();
        expect(teamAGenders).toEqual(['F', 'M']);
        expect(teamBGenders).toEqual(['F', 'M']);
      }
    }
  });
});
