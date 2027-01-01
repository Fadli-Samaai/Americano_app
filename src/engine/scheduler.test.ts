import { describe, it, expect } from 'vitest';
import { generateAmericanoSchedule, generateMixedSchedule } from './scheduler';
import type { Player } from '../types';

function makePlayers(n: number): Player[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `p${i + 1}`,
    name: `Player ${i + 1}`,
    avatarColor: '#fff',
    groupIds: [],
    playtomicLevel: 3.0,
  }));
}

function makeMixedPlayers(males: number, females: number): Player[] {
  return makePlayers(males + females).map((p, i) => ({ ...p, gender: i < males ? 'M' : 'F' }));
}

describe('generateMixedSchedule', () => {
  it.each([
    [4, 4, 2, 2],
    [5, 3, 2, 1],
    [6, 4, 3, 2],
    [2, 2, 1, 1],
  ])('%i males + %i females on %i courts: mixed teams only', (m, f, courts, expected) => {
    const players = makeMixedPlayers(m, f);
    const gender = Object.fromEntries(players.map(p => [p.id, p.gender]));
    for (const round of generateMixedSchedule(players, courts, 7)) {
      expect(round.matches).toHaveLength(expected);
      for (const match of round.matches) {
        for (const team of [match.teamA, match.teamB]) {
          expect(team.map(id => gender[id]).sort()).toEqual(['F', 'M']);
        }
      }
      const ids = [...round.matches.flatMap(x => [...x.teamA, ...x.teamB]), ...round.restingPlayerIds];
      expect(ids).toHaveLength(players.length);
      expect(new Set(ids).size).toBe(players.length);
    }
  });

  it('shares rest evenly within each gender', () => {
    const players = makeMixedPlayers(5, 3);
    const rests: Record<string, number> = Object.fromEntries(players.map(p => [p.id, 0]));
    for (const round of generateMixedSchedule(players, 2, 7)) {
      for (const id of round.restingPlayerIds) rests[id]++;
    }
    for (const g of ['M', 'F']) {
      const counts = players.filter(p => p.gender === g).map(p => rests[p.id]);
      expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
    }
  });
});

describe('generateAmericanoSchedule', () => {
  it('generates correct number of rounds', () => {
    const players = makePlayers(8);
    const rounds = generateAmericanoSchedule(players, 2, 7);
    expect(rounds).toHaveLength(7);
  });

  it('each round has correct number of matches for 8 players on 2 courts', () => {
    const players = makePlayers(8);
    const rounds = generateAmericanoSchedule(players, 2, 7);
    for (const round of rounds) {
      expect(round.matches).toHaveLength(2);
    }
  });

  it('no player appears twice in same round', () => {
    const players = makePlayers(8);
    const rounds = generateAmericanoSchedule(players, 2, 7);
    for (const round of rounds) {
      const ids = round.matches.flatMap(m => [...m.teamA, ...m.teamB]);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it('handles 5 players with 1 court - 1 resting per round', () => {
    const players = makePlayers(5);
    const rounds = generateAmericanoSchedule(players, 1, 5);
    for (const round of rounds) {
      expect(round.matches).toHaveLength(1);
      expect(round.restingPlayerIds).toHaveLength(1);
    }
  });

  it('handles 12 players on 3 courts', () => {
    const players = makePlayers(12);
    const rounds = generateAmericanoSchedule(players, 3, 11);
    for (const round of rounds) {
      expect(round.matches).toHaveLength(3);
      expect(round.restingPlayerIds).toHaveLength(0);
    }
  });
});
