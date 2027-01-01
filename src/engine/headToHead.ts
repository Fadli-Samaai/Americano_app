import type { Tournament, Player } from '../types';

export interface H2HMatch {
  tournamentName: string;
  date: string;
  roundNumber: number;
  scoreA: number;
  scoreB: number;
  partnerAName: string;
  partnerBName: string;
  resultForA: 'W' | 'L' | 'D';
}

export interface H2HPartnerMatch {
  tournamentName: string;
  date: string;
  roundNumber: number;
  scoreFor: number;
  scoreAgainst: number;
  opponents: [string, string];
  result: 'W' | 'L' | 'D';
}

export interface HeadToHeadStats {
  asOpponents: {
    matchesPlayed: number;
    winsA: number;
    winsB: number;
    draws: number;
    winRateA: number;
    pointsForA: number;
    pointsForB: number;
    avgPointDiffA: number;
    currentStreak: { player: 'A' | 'B' | null; count: number };
    recentMatches: H2HMatch[];
  };
  asPartners: {
    matchesPlayed: number;
    wins: number;
    losses: number;
    draws: number;
    winRate: number;
    avgPointsScored: number;
    avgPointDiff: number;
    recentMatches: H2HPartnerMatch[];
  };
}

export function resolveId(players: Player[], nameOrId: string): string | null {
  // First check by id
  const byId = players.find(p => p.id === nameOrId);
  if (byId) return byId.id;
  // Fall back to name match
  const byName = players.find(
    p => p.name.trim().toLowerCase() === nameOrId.trim().toLowerCase()
  );
  return byName ? byName.id : null;
}

export function computeHeadToHead(
  tournaments: Tournament[],
  playerAId: string,
  playerBId: string
): HeadToHeadStats {
  const opponentMatches: H2HMatch[] = [];
  const partnerMatches: H2HPartnerMatch[] = [];

  // Pre-resolve names for A and B across all tournaments so we can do
  // cross-tournament name matching even when ids differ.
  const allPlayers = tournaments.flatMap(t => t.players);
  const playerAName = allPlayers.find(p => p.id === playerAId)?.name ?? playerAId;
  const playerBName = allPlayers.find(p => p.id === playerBId)?.name ?? playerBId;

  for (const tournament of tournaments) {
    // Resolve canonical IDs within this tournament's player list.
    // Try the original id first; if not found, try by resolved name.
    const resolvedA =
      resolveId(tournament.players, playerAId) ??
      resolveId(tournament.players, playerAName);
    const resolvedB =
      resolveId(tournament.players, playerBId) ??
      resolveId(tournament.players, playerBName);

    if (!resolvedA || !resolvedB) continue;

    const pName = (id: string) =>
      tournament.players.find(p => p.id === id)?.name ?? id;

    for (const round of tournament.rounds) {
      if (round.status !== 'completed') continue;

      for (const match of round.matches) {
        if (match.scoreA === null || match.scoreB === null) continue;

        const { teamA, teamB, scoreA, scoreB } = match;

        const aInTeamA = teamA.includes(resolvedA);
        const aInTeamB = teamB.includes(resolvedA);
        const bInTeamA = teamA.includes(resolvedB);
        const bInTeamB = teamB.includes(resolvedB);

        const aPresent = aInTeamA || aInTeamB;
        const bPresent = bInTeamA || bInTeamB;

        if (!aPresent || !bPresent) continue;

        // Opponents: A and B on opposite teams
        if ((aInTeamA && bInTeamB) || (aInTeamB && bInTeamA)) {
          // Normalise so A's perspective is always "for"
          let sA: number;
          let sB: number;
          let partnerAName: string;
          let partnerBName: string;

          if (aInTeamA) {
            sA = scoreA;
            sB = scoreB;
            const partnerAId = teamA.find(id => id !== resolvedA) ?? '';
            const partnerBId = teamB.find(id => id !== resolvedB) ?? '';
            partnerAName = pName(partnerAId);
            partnerBName = pName(partnerBId);
          } else {
            // A is in teamB
            sA = scoreB;
            sB = scoreA;
            const partnerAId = teamB.find(id => id !== resolvedA) ?? '';
            const partnerBId = teamA.find(id => id !== resolvedB) ?? '';
            partnerAName = pName(partnerAId);
            partnerBName = pName(partnerBId);
          }

          const resultForA: 'W' | 'L' | 'D' =
            sA > sB ? 'W' : sA < sB ? 'L' : 'D';

          opponentMatches.push({
            tournamentName: tournament.name,
            date: tournament.date,
            roundNumber: round.roundNumber,
            scoreA: sA,
            scoreB: sB,
            partnerAName,
            partnerBName,
            resultForA,
          });
        }

        // Partners: A and B on the same team
        if ((aInTeamA && bInTeamA) || (aInTeamB && bInTeamB)) {
          let scoreFor: number;
          let scoreAgainst: number;
          let opponentIds: [string, string];

          if (aInTeamA && bInTeamA) {
            scoreFor = scoreA;
            scoreAgainst = scoreB;
            opponentIds = [teamB[0], teamB[1]];
          } else {
            scoreFor = scoreB;
            scoreAgainst = scoreA;
            opponentIds = [teamA[0], teamA[1]];
          }

          const result: 'W' | 'L' | 'D' =
            scoreFor > scoreAgainst ? 'W' : scoreFor < scoreAgainst ? 'L' : 'D';

          partnerMatches.push({
            tournamentName: tournament.name,
            date: tournament.date,
            roundNumber: round.roundNumber,
            scoreFor,
            scoreAgainst,
            opponents: [pName(opponentIds[0]), pName(opponentIds[1])],
            result,
          });
        }
      }
    }
  }

  // Sort newest first: date desc, roundNumber desc
  const sortNewestFirst = <T extends { date: string; roundNumber: number }>(
    arr: T[]
  ): T[] =>
    [...arr].sort((a, b) => {
      const dateDiff = new Date(b.date).getTime() - new Date(a.date).getTime();
      if (dateDiff !== 0) return dateDiff;
      return b.roundNumber - a.roundNumber;
    });

  const sortedOpponent = sortNewestFirst(opponentMatches);
  const sortedPartner = sortNewestFirst(partnerMatches);

  // Compute opponent stats
  const mp = sortedOpponent.length;
  const winsA = sortedOpponent.filter(m => m.resultForA === 'W').length;
  const winsB = sortedOpponent.filter(m => m.resultForA === 'L').length;
  const draws = sortedOpponent.filter(m => m.resultForA === 'D').length;
  const winRateA = mp > 0 ? Math.round((winsA / mp) * 100) : 0;
  const pointsForA = sortedOpponent.reduce((s, m) => s + m.scoreA, 0);
  const pointsForB = sortedOpponent.reduce((s, m) => s + m.scoreB, 0);
  const avgPointDiffA = mp > 0 ? (pointsForA - pointsForB) / mp : 0;

  // Current streak: iterate newest-first, track consecutive winner
  let streakPlayer: 'A' | 'B' | null = null;
  let streakCount = 0;
  for (const m of sortedOpponent) {
    const winner: 'A' | 'B' | null =
      m.resultForA === 'W' ? 'A' : m.resultForA === 'L' ? 'B' : null;
    if (streakCount === 0) {
      streakPlayer = winner;
      streakCount = winner !== null ? 1 : 0;
    } else if (winner !== null && winner === streakPlayer) {
      streakCount++;
    } else {
      break;
    }
  }

  // Compute partner stats
  const pmp = sortedPartner.length;
  const pWins = sortedPartner.filter(m => m.result === 'W').length;
  const pLosses = sortedPartner.filter(m => m.result === 'L').length;
  const pDraws = sortedPartner.filter(m => m.result === 'D').length;
  const pWinRate = pmp > 0 ? Math.round((pWins / pmp) * 100) : 0;
  const totalScored = sortedPartner.reduce((s, m) => s + m.scoreFor, 0);
  const avgPointsScored = pmp > 0 ? totalScored / pmp : 0;
  const totalDiff = sortedPartner.reduce(
    (s, m) => s + (m.scoreFor - m.scoreAgainst),
    0
  );
  const avgPointDiff = pmp > 0 ? totalDiff / pmp : 0;

  return {
    asOpponents: {
      matchesPlayed: mp,
      winsA,
      winsB,
      draws,
      winRateA,
      pointsForA,
      pointsForB,
      avgPointDiffA,
      currentStreak: { player: streakPlayer, count: streakCount },
      recentMatches: sortedOpponent,
    },
    asPartners: {
      matchesPlayed: pmp,
      wins: pWins,
      losses: pLosses,
      draws: pDraws,
      winRate: pWinRate,
      avgPointsScored,
      avgPointDiff,
      recentMatches: sortedPartner,
    },
  };
}
