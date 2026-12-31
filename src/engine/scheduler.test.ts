import { describe, it, expect } from 'vitest';
import { generateAmericanoSchedule } from './scheduler';
import type { Player } from '../types';

function makePlayers(n: number): Player[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `p${i + 1}`,
    name: `Player ${i + 1}`,
    avatarColor: '#fff',
    groupIds: [],
  }));
}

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
