import { MatchRecord, PlayerCard, calculateOVR, getEffectivePlayerCard, TacticalSlot } from '../types';

export interface PlayerPairSynergy {
  score: number; // 0 to 100
  matchesTogether: number;
  winsTogether: number;
  goalsAssistedBetween: number;
  adminAdjusted?: boolean;
}

export interface TacticalProximityLink {
  id: string;
  from: string;
  to: string;
  type: 'green' | 'yellow' | 'red';
}

/**
 * Generates authentic FIFA Ultimate Team proximity-based tactical chemistry links for any Fut7 formation:
 * 1. Intra-row connections (na mesma linha horizontal):
 *    - In every outfield row, each player connects to their immediate adjacent neighbor(s) (e.g. ATA1 <-> ATA2, MEI1 <-> MEI2 <-> MEI3, ZAG1 <-> ZAG2 <-> ZAG3).
 * 2. Inter-row vertical & diagonal connections between adjacent tactical lines:
 *    - Single central player (e.g. 1 MEI or 1 ATA) connects to all players in the adjacent line.
 *    - 2 vs 2: Direct vertical channels (left <-> left, right <-> right).
 *    - 2 vs 3 / 3 vs 2: Flanks connect vertically and central player connects to both adjacent players.
 * 3. Goalkeeper connections:
 *    - GK connects to all central/defensive line players directly in front.
 */
export function generateTacticalProximityLinks(slots: TacticalSlot[]): TacticalProximityLink[] {
  const links: TacticalProximityLink[] = [];

  const addLink = (fromId: string, toId: string, type: 'green' | 'yellow' | 'red' = 'green') => {
    if (!fromId || !toId || fromId === toId) return;
    const sorted = [fromId, toId].sort();
    const id = `${sorted[0]}-${sorted[1]}`;
    if (!links.some((l) => l.id === id)) {
      links.push({ id, from: sorted[0], to: sorted[1], type });
    }
  };

  // Group slots by their Y line on pitch (from top/attack to bottom/goalkeeper)
  const yMap = new Map<number, TacticalSlot[]>();
  slots.forEach((s) => {
    const roundedY = Math.round(s.y);
    if (!yMap.has(roundedY)) yMap.set(roundedY, []);
    yMap.get(roundedY)!.push(s);
  });

  // Sort distinct Y levels ascending (top of pitch y=16 down to goalkeeper y=88)
  const sortedYLevels = Array.from(yMap.keys()).sort((a, b) => a - b);

  // Sort slots in each row horizontally from left to right (by X ascending)
  const rows: TacticalSlot[][] = sortedYLevels.map((y) => {
    const rowSlots = yMap.get(y)!;
    return [...rowSlots].sort((a, b) => a.x - b.x);
  });

  // 1. Intra-row connections (lateral neighbors in the same line: "ao lado")
  // In every outfield line, connect adjacent neighbors
  rows.forEach((row) => {
    if (row.length > 1 && row[0].pos !== 'GOL') {
      for (let i = 0; i < row.length - 1; i++) {
        addLink(row[i].id, row[i + 1].id, 'green');
      }
    }
  });

  // 2. Inter-row connections between adjacent tactical lines (Row k and Row k+1)
  for (let r = 0; r < rows.length - 1; r++) {
    const topRow = rows[r];
    const bottomRow = rows[r + 1];

    const isBottomGk = bottomRow.some((s) => s.pos === 'GOL');

    if (isBottomGk) {
      // Goalkeeper connects to all defenders in front
      const gk = bottomRow[0];
      if (topRow.length <= 3) {
        topRow.forEach((defSlot) => {
          addLink(gk.id, defSlot.id, 'green');
        });
      } else {
        // In 4 defenders, connect to central defenders or all
        topRow.forEach((defSlot) => {
          addLink(gk.id, defSlot.id, 'green');
        });
      }
    } else {
      // Outfield row to outfield row:
      // Case A: 1 player on top line -> connects to all players in bottom line
      if (topRow.length === 1) {
        bottomRow.forEach((slotB) => {
          addLink(topRow[0].id, slotB.id, 'green');
        });
      }
      // Case B: 1 player on bottom line -> connects to all players in top line
      else if (bottomRow.length === 1) {
        topRow.forEach((slotT) => {
          addLink(slotT.id, bottomRow[0].id, 'green');
        });
      }
      // Case C: Same number of players in both lines (e.g. 2 vs 2, 3 vs 3)
      else if (topRow.length === bottomRow.length) {
        for (let i = 0; i < topRow.length; i++) {
          addLink(topRow[i].id, bottomRow[i].id, 'green');
        }
      }
      // Case D: 2 players on top, 3 players on bottom
      else if (topRow.length === 2 && bottomRow.length === 3) {
        addLink(topRow[0].id, bottomRow[0].id, 'green'); // left to left
        addLink(topRow[0].id, bottomRow[1].id, 'green'); // left to center
        addLink(topRow[1].id, bottomRow[1].id, 'green'); // right to center
        addLink(topRow[1].id, bottomRow[2].id, 'green'); // right to right
      }
      // Case E: 3 players on top, 2 players on bottom
      else if (topRow.length === 3 && bottomRow.length === 2) {
        addLink(topRow[0].id, bottomRow[0].id, 'green'); // left to left
        addLink(topRow[1].id, bottomRow[0].id, 'green'); // center to left
        addLink(topRow[1].id, bottomRow[1].id, 'green'); // center to right
        addLink(topRow[2].id, bottomRow[1].id, 'green'); // right to right
      }
      // Fallback for any other custom combinations: connect each player to closest 1 or 2 neighbors
      else {
        topRow.forEach((st) => {
          const sorted = [...bottomRow].sort(
            (a, b) => Math.hypot(st.x - a.x, st.y - a.y) - Math.hypot(st.x - b.x, st.y - b.y)
          );
          if (sorted[0]) addLink(st.id, sorted[0].id, 'green');
          if (sorted[1] && Math.abs(st.x - sorted[1].x) <= 45) addLink(st.id, sorted[1].id, 'green');
        });
        bottomRow.forEach((sb) => {
          const sorted = [...topRow].sort(
            (a, b) => Math.hypot(sb.x - a.x, sb.y - a.y) - Math.hypot(sb.x - b.x, sb.y - b.y)
          );
          if (sorted[0]) addLink(sb.id, sorted[0].id, 'green');
          if (sorted[1] && Math.abs(sb.x - sorted[1].x) <= 45) addLink(sb.id, sorted[1].id, 'green');
        });
      }
    }
  }

  return links;
}

/**
 * Calculates historical chemistry / synergy between two players based on match history and admin adjustments.
 */
export function calculatePairSynergy(
  id1: string,
  id2: string,
  matches: MatchRecord[] = [],
  customMatrix: Record<string, Record<string, number>> = {}
): number {
  if (!id1 || !id2 || id1 === id2) return 100;

  // 1. Check if admin has explicitly set a custom synergy for this pair
  if (customMatrix[id1]?.[id2] !== undefined) {
    return customMatrix[id1][id2];
  }
  if (customMatrix[id2]?.[id1] !== undefined) {
    return customMatrix[id2][id1];
  }

  // 2. Compute from match history
  let matchesTogether = 0;
  let winsTogether = 0;
  let directConnections = 0; // goal + assist between them in the same match

  matches.forEach((m) => {
    const onTeamA = (m.teamA || []).includes(id1) && (m.teamA || []).includes(id2);
    const onTeamB = (m.teamB || []).includes(id1) && (m.teamB || []).includes(id2);

    if (onTeamA || onTeamB) {
      matchesTogether++;
      const isTeamA = onTeamA;
      if (isTeamA && m.scoreA > m.scoreB) winsTogether++;
      else if (!isTeamA && m.scoreB > m.scoreA) winsTogether++;
      else if (m.scoreA === m.scoreB && (m.scoreA > 0 || m.scoreB > 0)) winsTogether += 0.5;

      // Check assists between each other
      const events = m.events || [];
      for (let i = 0; i < events.length; i++) {
        const ev = events[i];
        if (ev.type === 'goal' && (ev.userId === id1 || ev.userId === id2)) {
          // Look for adjacent assist by the other
          const assistEv = events.find(
            (other, idx) =>
              other.type === 'assist' &&
              Math.abs(idx - i) <= 1 &&
              ((ev.userId === id1 && other.userId === id2) || (ev.userId === id2 && other.userId === id1))
          );
          if (assistEv) directConnections++;
        }
      }
    }
  });

  // Base starting synergy: 65 (medium/good baseline)
  let synergy = 65;

  // Match experience together bonus (up to +20)
  if (matchesTogether > 0) {
    const winRate = winsTogether / matchesTogether;
    const expBonus = Math.min(15, matchesTogether * 3);
    const winBonus = Math.round((winRate - 0.5) * 15);
    synergy += expBonus + winBonus;
  }

  // Direct assist-to-goal combo bonus (up to +15)
  if (directConnections > 0) {
    synergy += Math.min(15, directConnections * 5);
  }

  return Math.min(100, Math.max(20, Math.round(synergy)));
}

/**
 * Maps a numerical synergy score (0-100) to FIFA link type ('green' | 'yellow' | 'red').
 */
export function synergyToLinkType(synergyScore: number): 'green' | 'yellow' | 'red' {
  if (synergyScore >= 75) return 'green';
  if (synergyScore >= 50) return 'yellow';
  return 'red';
}

/**
 * Calculates overall team chemistry score (0-100) for a given list of player IDs
 * based on pairwise synergy and tactical links.
 */
export function calculateTeamChemistry(
  playerIds: string[],
  matches: MatchRecord[] = [],
  customMatrix: Record<string, Record<string, number>> = {}
): number {
  if (playerIds.length < 2) return 100;
  let totalSynergy = 0;
  let pairCount = 0;

  for (let i = 0; i < playerIds.length; i++) {
    for (let j = i + 1; j < playerIds.length; j++) {
      const syn = calculatePairSynergy(playerIds[i], playerIds[j], matches, customMatrix);
      totalSynergy += syn;
      pairCount++;
    }
  }

  if (pairCount === 0) return 100;
  return Math.round(totalSynergy / pairCount);
}

/**
 * Smart Draft Algorithm:
 * Takes into account both OVR balance and Pairwise Synergy / Chemistry Balance
 * so that both teams are competitively even in skill AND chemistry!
 */
export function smartDraftBalancedTeams(
  presentIds: string[],
  groupCards: Record<string, PlayerCard>,
  matches: MatchRecord[] = [],
  customMatrix: Record<string, Record<string, number>> = {},
  playerRoles: Record<string, 'GOL' | 'LINHA'> = {},
  startersPerTeam?: number
) {
  if (presentIds.length < 2) {
    return { teamA: [], teamB: [], benchA: [], benchB: [], bench: [], avgA: 0, avgB: 0, chemA: 0, chemB: 0 };
  }

  const players = presentIds.map((id) => {
    const rawCard = groupCards[id];
    const role = playerRoles[id];
    const effCard = rawCard ? getEffectivePlayerCard(rawCard, role) : null;
    return {
      id,
      ovr: effCard ? calculateOVR(effCard) : (rawCard ? calculateOVR(rawCard) : 65),
      isGK: effCard ? (effCard.position === 'GOL' || effCard.isGK) : (rawCard?.isGK || false)
    };
  });

  const gks = players.filter((p) => p.isGK).sort((a, b) => b.ovr - a.ovr);
  const outs = players.filter((p) => !p.isGK).sort((a, b) => b.ovr - a.ovr);
  const total = players.length;
  const defaultStarters = total >= 14 ? 7 : Math.max(1, Math.floor(total / 2));
  const perTeam = startersPerTeam && startersPerTeam > 0
    ? Math.max(1, Math.min(startersPerTeam, Math.floor(total / 2)))
    : defaultStarters;

  // We test multiple distribution permutations (greedy + synergy simulated annealing/search)
  // to find the optimal split minimizing |avgA - avgB| and |chemA - chemB|.
  let bestSplit: {
    teamA: string[];
    teamB: string[];
    benchA: string[];
    benchB: string[];
    avgA: number;
    avgB: number;
    chemA: number;
    chemB: number;
    cost: number;
  } | null = null;

  // Run combinatorial search over top candidate groupings
  const iterations = Math.min(200, Math.max(30, outs.length * 8));

  for (let iter = 0; iter < iterations; iter++) {
    const candA: string[] = [];
    const candB: string[] = [];

    // Distribute goalkeepers first
    if (gks.length >= 2) {
      if (iter % 2 === 0) {
        candA.push(gks[0].id);
        candB.push(gks[1].id);
      } else {
        candA.push(gks[1].id);
        candB.push(gks[0].id);
      }
      for (let i = 2; i < gks.length; i++) {
        if (candA.length <= candB.length) candA.push(gks[i].id);
        else candB.push(gks[i].id);
      }
    } else if (gks.length === 1) {
      if (iter % 2 === 0) candA.push(gks[0].id);
      else candB.push(gks[0].id);
    }

    // Shuffle outfielders slightly on iterations > 0 to explore combinatorial space
    let remainingOuts = [...outs];
    if (iter > 0) {
      // Perturb order slightly
      remainingOuts = remainingOuts
        .map((val) => ({ val, sort: Math.random() }))
        .sort((a, b) => a.sort - b.sort)
        .map((v) => v.val);
    }

    remainingOuts.forEach((p) => {
      const curOvrA = candA.reduce((sum, id) => {
        const rawCard = groupCards[id];
        const role = playerRoles[id];
        const effCard = rawCard ? getEffectivePlayerCard(rawCard, role) : null;
        return sum + (effCard ? calculateOVR(effCard) : 65);
      }, 0);
      const curOvrB = candB.reduce((sum, id) => {
        const rawCard = groupCards[id];
        const role = playerRoles[id];
        const effCard = rawCard ? getEffectivePlayerCard(rawCard, role) : null;
        return sum + (effCard ? calculateOVR(effCard) : 65);
      }, 0);

      const curChemA = calculateTeamChemistry([...candA, p.id], matches, customMatrix);
      const curChemB = calculateTeamChemistry([...candB, p.id], matches, customMatrix);

      // Score cost of putting in A vs B
      if (candA.length < candB.length) {
        candA.push(p.id);
      } else if (candB.length < candA.length) {
        candB.push(p.id);
      } else {
        // Evaluate combined delta
        const deltaOvrIfA = Math.abs(curOvrA + p.ovr - curOvrB);
        const deltaOvrIfB = Math.abs(curOvrB + p.ovr - curOvrA);

        const deltaChemIfA = Math.abs(curChemA - calculateTeamChemistry(candB, matches, customMatrix));
        const deltaChemIfB = Math.abs(curChemB - calculateTeamChemistry(candA, matches, customMatrix));

        // 70% weight on OVR balance, 30% on chemistry balance
        const scoreIfA = deltaOvrIfA * 1.0 + deltaChemIfA * 0.35;
        const scoreIfB = deltaOvrIfB * 1.0 + deltaChemIfB * 0.35;

        if (scoreIfA <= scoreIfB) candA.push(p.id);
        else candB.push(p.id);
      }
    });

    // In each candidate squad, choose starters (1 GK + top outfielders) and bench
    const getSortedSquad = (ids: string[]) => {
      const gksInSquad = ids.filter((id) => {
        const rawCard = groupCards[id];
        const role = playerRoles[id];
        const effCard = rawCard ? getEffectivePlayerCard(rawCard, role) : null;
        return effCard ? (effCard.position === 'GOL' || effCard.isGK) : (rawCard?.isGK || false);
      }).sort((a, b) => {
        const rawA = groupCards[a];
        const rawB = groupCards[b];
        const effA = rawA ? getEffectivePlayerCard(rawA, playerRoles[a]) : null;
        const effB = rawB ? getEffectivePlayerCard(rawB, playerRoles[b]) : null;
        const ovrA = effA ? calculateOVR(effA) : 65;
        const ovrB = effB ? calculateOVR(effB) : 65;
        return ovrB - ovrA;
      });

      const outsInSquad = ids.filter((id) => !gksInSquad.includes(id)).sort((a, b) => {
        const rawA = groupCards[a];
        const rawB = groupCards[b];
        const effA = rawA ? getEffectivePlayerCard(rawA, playerRoles[a]) : null;
        const effB = rawB ? getEffectivePlayerCard(rawB, playerRoles[b]) : null;
        const ovrA = effA ? calculateOVR(effA) : 65;
        const ovrB = effB ? calculateOVR(effB) : 65;
        return ovrB - ovrA;
      });

      // 1 GK starts (if available), then best outfielders fill remaining starter slots
      const starters: string[] = [];
      const bench: string[] = [];

      if (gksInSquad.length > 0) {
        starters.push(gksInSquad[0]);
        for (let i = 1; i < gksInSquad.length; i++) {
          bench.push(gksInSquad[i]);
        }
      }

      const neededOutfieldStarters = perTeam - starters.length;
      outsInSquad.forEach((id, idx) => {
        if (idx < neededOutfieldStarters) {
          starters.push(id);
        } else {
          bench.push(id);
        }
      });

      return { starters, bench };
    };

    const squadA = getSortedSquad(candA);
    const squadB = getSortedSquad(candB);

    const startersA = squadA.starters;
    const benchA = squadA.bench;
    const startersB = squadB.starters;
    const benchB = squadB.bench;

    const calcIdsAvgExact = (ids: string[]) => {
      if (!ids.length) return 0;
      const sum = ids.reduce((s, id) => {
        const rawCard = groupCards[id];
        const role = playerRoles[id];
        const effCard = rawCard ? getEffectivePlayerCard(rawCard, role) : null;
        return s + (effCard ? calculateOVR(effCard) : 65);
      }, 0);
      return sum / ids.length;
    };

    // Full Squad Average (Titulares + Reservas)
    const totalAvgExactA = calcIdsAvgExact(candA);
    const totalAvgExactB = calcIdsAvgExact(candB);

    // Starters Average
    const startersAvgExactA = calcIdsAvgExact(startersA);
    const startersAvgExactB = calcIdsAvgExact(startersB);

    // Bench Average
    const benchAvgExactA = benchA.length ? calcIdsAvgExact(benchA) : 0;
    const benchAvgExactB = benchB.length ? calcIdsAvgExact(benchB) : 0;

    const avgA = Math.round(totalAvgExactA);
    const avgB = Math.round(totalAvgExactB);

    const chemA = calculateTeamChemistry(startersA, matches, customMatrix);
    const chemB = calculateTeamChemistry(startersB, matches, customMatrix);

    const totalOvrDiff = Math.abs(totalAvgExactA - totalAvgExactB);
    const startersOvrDiff = Math.abs(startersAvgExactA - startersAvgExactB);
    const benchOvrDiff = (benchA.length > 0 && benchB.length > 0) ? Math.abs(benchAvgExactA - benchAvgExactB) : 0;
    const chemDiff = Math.abs(chemA - chemB);

    // Weighted cost: prioriza o equilíbrio total do elenco (titulares + reservas), mantendo titulares e reservas nivelados
    const cost = totalOvrDiff * 3.5 + startersOvrDiff * 2.0 + benchOvrDiff * 1.5 + chemDiff * 0.4;

    if (!bestSplit || cost < bestSplit.cost) {
      bestSplit = {
        teamA: startersA,
        teamB: startersB,
        benchA,
        benchB,
        avgA,
        avgB,
        chemA,
        chemB,
        cost
      };
    }
  }

  return {
    teamA: bestSplit!.teamA,
    teamB: bestSplit!.teamB,
    benchA: bestSplit!.benchA,
    benchB: bestSplit!.benchB,
    bench: [...bestSplit!.benchA, ...bestSplit!.benchB],
    avgA: bestSplit!.avgA,
    avgB: bestSplit!.avgB,
    chemA: bestSplit!.chemA,
    chemB: bestSplit!.chemB
  };
}
