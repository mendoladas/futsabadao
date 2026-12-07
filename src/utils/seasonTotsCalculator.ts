import {
  UserProfile,
  PlayerCard,
  PlayerStats,
  SeasonTotsConfig,
  SeasonTotsCandidate,
  SeasonTotsSelectionResult,
  calculateOVR
} from '../types';

/**
 * Default configuration for Season TOTS (Team of the Season)
 * - 3 slots for top G/A (Goals + Assists) accumulated across the season
 * - Remaining slots (4 slots out of 7) for top TOTW winners
 */
export const DEFAULT_SEASON_TOTS_CONFIG: SeasonTotsConfig = {
  enabled: false, // Inactive by default until the user / admin enables it
  seasonName: 'Temporada Oficial',
  gaSlotsCount: 3,
  totalSlotsCount: 7,
  minMatchesRequired: 1
};

export interface CalculateSeasonTotsParams {
  members: Record<string, UserProfile>;
  cards: Record<string, PlayerCard>;
  stats: Record<string, PlayerStats>;
  config?: Partial<SeasonTotsConfig>;
}

/**
 * Calculates the Season TOTS (Team of the Season) lineup:
 * 1. Evaluates all valid members in the group with stats and cards.
 * 2. Ranks players by accumulated G/A (Gols + Assistências) and awards the top 3 slots.
 * 3. Ranks the remaining players by accumulated TOTWs (Seleções da Semana) and awards the remaining slots (4 slots).
 * 4. Applies precise, fair tie-breakers (Gols > Assistências > OVR > Partidas).
 */
export function calculateSeasonTotsLineup(
  params: CalculateSeasonTotsParams
): SeasonTotsSelectionResult {
  const { members, cards, stats, config: customConfig } = params;
  const config: SeasonTotsConfig = {
    ...DEFAULT_SEASON_TOTS_CONFIG,
    ...(customConfig || {})
  };

  const gaSlots = Math.max(1, config.gaSlotsCount || 3);
  const totalSlots = Math.max(gaSlots + 1, config.totalSlotsCount || 7);
  const totwSlots = Math.max(1, totalSlots - gaSlots);

  // 1. Compile candidate records
  const userIds = Object.keys(members);
  const pool: SeasonTotsCandidate[] = [];

  for (const userId of userIds) {
    const member = members[userId];
    if (!member) continue;

    const card = cards[userId];
    const userStats = (stats[userId] || {}) as any;
    const matchesPlayed = userStats.matchesPlayed || userStats.matches || 0;

    if (config.minMatchesRequired && matchesPlayed < config.minMatchesRequired) {
      continue;
    }

    const goals = userStats.goals || 0;
    const assists = userStats.assists || 0;
    const gaTotal = goals + assists;
    const totwCount = Math.max(card?.totwCount || 0, userStats.totwCount || 0, card?.special === 'totw' ? 1 : 0);
    const mvpCount = Math.max(card?.mvpCount || 0, userStats.mvpCount || 0);
    const ovr = card ? calculateOVR(card, userStats) : 70;
    const name = member.nick || member.name || 'Jogador';
    const photo = card?.photo || member.photo;
    const position = card?.position || 'MEI';

    pool.push({
      userId,
      name,
      photo,
      position,
      ovr,
      goals,
      assists,
      gaTotal,
      totwCount,
      mvpCount,
      matchesPlayed,
      selectionReason: 'top_ga',
      selectionRank: 0
    });
  }

  // 2. Select Top G/A Winners (Default: 3 slots)
  // Tiebreak: gaTotal DESC -> goals DESC -> assists DESC -> ovr DESC -> matchesPlayed DESC
  const gaSorted = [...pool].sort((a, b) => {
    if (b.gaTotal !== a.gaTotal) return b.gaTotal - a.gaTotal;
    if (b.goals !== a.goals) return b.goals - a.goals;
    if (b.assists !== a.assists) return b.assists - a.assists;
    if (b.ovr !== a.ovr) return b.ovr - a.ovr;
    return b.matchesPlayed - a.matchesPlayed;
  });

  const gaWinners: SeasonTotsCandidate[] = gaSorted
    .slice(0, gaSlots)
    .map((c, index) => ({
      ...c,
      selectionReason: 'top_ga',
      selectionRank: index + 1
    }));

  const gaWinnerIds = new Set(gaWinners.map((w) => w.userId));

  // 3. Select Remaining Slots from Top TOTW Winners (Default: 4 slots)
  // Players already awarded via G/A cannot double-dip in TOTW slots
  const remainingPool = pool.filter((c) => !gaWinnerIds.has(c.userId));

  // Tiebreak: totwCount DESC -> mvpCount DESC -> gaTotal (Gols + Assistências) DESC -> goals DESC -> assists DESC -> ovr DESC
  const totwSorted = [...remainingPool].sort((a, b) => {
    if (b.totwCount !== a.totwCount) return b.totwCount - a.totwCount;
    if (b.mvpCount !== a.mvpCount) return b.mvpCount - a.mvpCount;
    if (b.gaTotal !== a.gaTotal) return b.gaTotal - a.gaTotal;
    if (b.goals !== a.goals) return b.goals - a.goals;
    if (b.assists !== a.assists) return b.assists - a.assists;
    return b.ovr - a.ovr;
  });

  const totwWinners: SeasonTotsCandidate[] = totwSorted
    .slice(0, totwSlots)
    .map((c, index) => ({
      ...c,
      selectionReason: 'top_totw',
      selectionRank: gaSlots + index + 1
    }));

  // 4. Combine all selected
  const allSelected = [...gaWinners, ...totwWinners];

  return {
    gaWinners,
    totwWinners,
    allSelected,
    isReady: allSelected.length >= totalSlots,
    totalCandidatesEvaluated: pool.length,
    calculatedAt: Date.now()
  };
}
