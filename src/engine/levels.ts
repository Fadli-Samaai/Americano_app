import type { Player } from '../types';

export function isMixedGenderPool(players: Player[]): boolean {
  const hasMale = players.some(p => p.gender === 'M');
  const hasFemale = players.some(p => p.gender === 'F');
  return hasMale && hasFemale;
}

export function getEffectiveLevel(
  player: Player,
  genderOffset: number,
  mixed: boolean
): number {
  const base = player.playtomicLevel ?? 3.0;
  if (!mixed || player.gender !== 'F') return base;
  return Math.max(1.0, base - genderOffset);
}

export interface LevelTier {
  label: string;
  color: string;
  bgColor: string;
}

export function getLevelTier(level: number): LevelTier {
  if (level < 2.0) return { label: 'Beginner',     color: '#8E8E93', bgColor: 'rgba(142,142,147,0.15)' };
  if (level < 3.5) return { label: 'Intermediate', color: '#32D2C9', bgColor: 'rgba(50,210,201,0.12)'  };
  if (level < 4.5) return { label: 'Advanced',     color: '#0A84FF', bgColor: 'rgba(10,132,255,0.12)'  };
  if (level < 5.5) return { label: 'High Adv',     color: '#BF5AF2', bgColor: 'rgba(191,90,242,0.12)'  };
  return             { label: 'Expert',       color: '#FFD60A', bgColor: 'rgba(255,214,10,0.12)'   };
}
