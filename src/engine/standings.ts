import type { Tournament, PlayerStats } from '../types';

export function computeStandings(tournament: Tournament): PlayerStats[] {
  const stats: Record<string, PlayerStats> = {};

  for (const player of tournament.players) {
    stats[player.id] = {
      playerId: player.id,
      totalPoints: 0,
      matchesPlayed: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      pointsFor: 0,
      pointsAgainst: 0,
    };
  }

  for (const round of tournament.rounds) {
    if (round.status !== 'completed') continue;
    for (const match of round.matches) {
      if (match.scoreA === null || match.scoreB === null) continue;
      const { teamA, teamB, scoreA, scoreB } = match;

      for (const pid of teamA) {
        const s = stats[pid];
        if (!s) continue;
        s.totalPoints += scoreA;
        s.pointsFor += scoreA;
        s.pointsAgainst += scoreB;
        s.matchesPlayed++;
        if (scoreA > scoreB) s.wins++;
        else if (scoreA === scoreB) s.draws++;
        else s.losses++;
      }
      for (const pid of teamB) {
        const s = stats[pid];
        if (!s) continue;
        s.totalPoints += scoreB;
        s.pointsFor += scoreB;
        s.pointsAgainst += scoreA;
        s.matchesPlayed++;
        if (scoreB > scoreA) s.wins++;
        else if (scoreA === scoreB) s.draws++;
        else s.losses++;
      }
    }
  }

  return Object.values(stats).sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
    if (b.wins !== a.wins) return b.wins - a.wins;
    const diffA = a.pointsFor - a.pointsAgainst;
    const diffB = b.pointsFor - b.pointsAgainst;
    return diffB - diffA;
  });
}
