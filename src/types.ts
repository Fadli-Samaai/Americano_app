export type Gender = 'M' | 'F';

export interface Player {
  id: string;
  name: string;
  gender?: Gender;
  avatarColor: string;
  groupIds: string[];
  playtomicLevel: number;
}

export interface Match {
  id: string;
  courtNumber: number;
  teamA: [string, string];
  teamB: [string, string];
  scoreA: number | null;
  scoreB: number | null;
}

export interface Round {
  roundNumber: number;
  status: 'pending' | 'active' | 'completed';
  matches: Match[];
  restingPlayerIds: string[];
}

export type TournamentFormat = 'americano' | 'mexicano' | 'mixed' | 'team';
export type ScoringMode = 'points' | 'timed';
export type MexicanoPairingRule = 'balanced' | 'competitive';
export type TournamentStatus = 'setup' | 'active' | 'completed';

export interface Tournament {
  id: string;
  name: string;
  date: string;
  format: TournamentFormat;
  scoringMode: ScoringMode;
  targetPoints: number;
  roundDurationSec: number;
  courtsCount: number;
  mexicanoPairingRule: MexicanoPairingRule;
  status: TournamentStatus;
  players: Player[];
  rounds: Round[];
  totalRounds: number;
  balanceByLevel: boolean;
  genderOffset: number;
}

export interface PlayerStats {
  playerId: string;
  totalPoints: number;
  matchesPlayed: number;
  wins: number;
  draws: number;
  losses: number;
  pointsFor: number;
  pointsAgainst: number;
}
