import { PlayerCard, MatchRecord, PlayerMatchEvaluation, calculateOVR } from '../types';

export interface EvolutionResult {
  userId: string;
  updatedCard: PlayerCard;
  ovrBefore: number;
  ovrAfter: number;
  changesSummary: string[];
  statDeltas: Record<string, number>;
}

/**
 * Calculates attribute evolution based on objective match statistics (Goals, Assists)
 * and star evaluations (Dribbles, Tackles/Defense) following the exact rules:
 * - Goal -> +1 SHO (or KIC if GK)
 * - Assist -> +1 PAS
 * - 3 matches dry streak for Midfielder/Attacker without G/A -> -1 PAS or SHO
 * - Stars (1-5):
 *   * 1 star: -1 stat immediately, resets accumulations
 *   * 2 stars: Accumulate. 2nd 2-star note -> -1 stat, resets counter
 *   * 3 stars: 0 change. Resets negative accumulations
 *   * 4 stars: Accumulate. 2nd 4-star note -> +1 stat, resets counter
 *   * 5 stars: +1 stat immediately, resets accumulations
 */
export function calculatePlayerStatEvolution(
  currentCard: PlayerCard,
  match: MatchRecord,
  evaluation: PlayerMatchEvaluation
): EvolutionResult {
  const ovrBefore = calculateOVR(currentCard);
  const card: PlayerCard = JSON.parse(JSON.stringify(currentCard));
  const changesSummary: string[] = [];
  const statDeltas: Record<string, number> = {};

  const clamp = (val: number) => Math.max(1, Math.min(99, val));

  // 1. Match G/A Stats
  const playerGoals = (match.events || []).filter(
    (e) => e.userId === card.userId && e.type === 'goal'
  ).length;

  const playerAssists = (match.events || []).filter(
    (e) => e.userId === card.userId && e.type === 'assist'
  ).length;

  // Goals -> Shoot (+1 per goal)
  if (playerGoals > 0) {
    if (card.isGK) {
      card.gkAttrs.KIC = clamp(card.gkAttrs.KIC + playerGoals);
      statDeltas['KIC'] = (statDeltas['KIC'] || 0) + playerGoals;
      changesSummary.push(`+${playerGoals} Chute (Gols)`);
    } else {
      card.attrs.SHO = clamp(card.attrs.SHO + playerGoals);
      statDeltas['SHO'] = (statDeltas['SHO'] || 0) + playerGoals;
      changesSummary.push(`+${playerGoals} Finalização (${playerGoals === 1 ? '1 Gol' : `${playerGoals} Gols`})`);
    }
  }

  // Assists -> Pass (+1 per assist)
  if (playerAssists > 0) {
    if (card.isGK) {
      card.gkAttrs.POS = clamp(card.gkAttrs.POS + playerAssists);
      statDeltas['POS'] = (statDeltas['POS'] || 0) + playerAssists;
      changesSummary.push(`+${playerAssists} Posicionamento (Assistências)`);
    } else {
      card.attrs.PAS = clamp(card.attrs.PAS + playerAssists);
      statDeltas['PAS'] = (statDeltas['PAS'] || 0) + playerAssists;
      changesSummary.push(`+${playerAssists} Passe (${playerAssists === 1 ? '1 Assistência' : `${playerAssists} Assistências`})`);
    }
  }

  // Dry Streak Rule: Midfielders and Attackers (MEI, ATA) without G/A
  const isOffensivePlayer = !card.isGK && (card.position === 'MEI' || card.position === 'ATA' || card.position === 'VOL');
  if (isOffensivePlayer) {
    if (playerGoals === 0 && playerAssists === 0) {
      const currentStreak = (card.consecutiveMatchesWithoutGA || 0) + 1;
      if (currentStreak >= 3) {
        // Drop 1 point randomly between PAS or SHO
        const targetStat: 'PAS' | 'SHO' = Math.random() < 0.5 ? 'PAS' : 'SHO';
        card.attrs[targetStat] = clamp(card.attrs[targetStat] - 1);
        statDeltas[targetStat] = (statDeltas[targetStat] || 0) - 1;
        card.consecutiveMatchesWithoutGA = 0;
        changesSummary.push(`-1 ${targetStat === 'PAS' ? 'Passe' : 'Finalização'} (Seca de 3 jogos sem Gol/Assistência)`);
      } else {
        card.consecutiveMatchesWithoutGA = currentStreak;
        changesSummary.push(`Seca G/A: ${currentStreak}/3 jogos`);
      }
    } else {
      card.consecutiveMatchesWithoutGA = 0;
    }
  }

  // Helper for star rating accumulation logic
  const evaluateStarCategory = (
    stars: number,
    accumState: { count4: number; count2: number } = { count4: 0, count2: 0 },
    categoryName: string
  ): { delta: number; newAccum: { count4: number; count2: number }; noteSummary?: string } => {
    let delta = 0;
    let count4 = accumState.count4 || 0;
    let count2 = accumState.count2 || 0;
    let noteSummary: string | undefined;

    if (stars === 1) {
      delta = -1;
      count4 = 0;
      count2 = 0;
      noteSummary = `-1 ${categoryName} (Nota 1 ⭐)`;
    } else if (stars === 2) {
      count2 += 1;
      count4 = 0;
      if (count2 >= 2) {
        delta = -1;
        count2 = 0;
        noteSummary = `-1 ${categoryName} (2x Nota 2 ⭐⭐ acumuladas)`;
      } else {
        noteSummary = `${categoryName}: Nota 2 ⭐⭐ (Acúmulo: 1/2)`;
      }
    } else if (stars === 3) {
      delta = 0;
      // Resets negative accumulations if was pending
      count2 = 0;
      count4 = 0;
    } else if (stars === 4) {
      count4 += 1;
      count2 = 0;
      if (count4 >= 2) {
        delta = +1;
        count4 = 0;
        noteSummary = `+1 ${categoryName} (2x Nota 4 ⭐⭐⭐⭐ acumuladas)`;
      } else {
        noteSummary = `${categoryName}: Nota 4 ⭐⭐⭐⭐ (Acúmulo: 1/2)`;
      }
    } else if (stars === 5) {
      delta = +1;
      count4 = 0;
      count2 = 0;
      noteSummary = `+1 ${categoryName} (Nota 5 ⭐⭐⭐⭐⭐)`;
    }

    return { delta, newAccum: { count4, count2 }, noteSummary };
  };

  // 2. Dribble / Conduction Star Evaluation -> impacts CON (and legacy DRI)
  if (evaluation.dribbleStars) {
    const prevDribbleAccum = card.dribbleAccum || { count4: 0, count2: 0 };
    const dribbleEval = evaluateStarCategory(evaluation.dribbleStars, prevDribbleAccum, 'Condução');
    card.dribbleAccum = dribbleEval.newAccum;

    if (dribbleEval.delta !== 0) {
      if (card.isGK) {
        card.gkAttrs.HAN = clamp(card.gkAttrs.HAN + dribbleEval.delta);
        statDeltas['HAN'] = (statDeltas['HAN'] || 0) + dribbleEval.delta;
      } else {
        const curCon = card.attrs.CON ?? card.attrs.DRI ?? 60;
        card.attrs.CON = clamp(curCon + dribbleEval.delta);
        card.attrs.DRI = card.attrs.CON;
        statDeltas['CON'] = (statDeltas['CON'] || 0) + dribbleEval.delta;
      }
    }
    if (dribbleEval.noteSummary) {
      changesSummary.push(dribbleEval.noteSummary);
    }
  }

  // 3. Defense / Tackles Star Evaluation -> impacts DEF & PHY (or DIV/REF for GK)
  if (evaluation.defenseStars) {
    const prevDefAccum = card.defenseAccum || { count4: 0, count2: 0 };
    const defEval = evaluateStarCategory(evaluation.defenseStars, prevDefAccum, 'Defesa');
    card.defenseAccum = defEval.newAccum;

    if (defEval.delta !== 0) {
      if (card.isGK) {
        card.gkAttrs.DIV = clamp(card.gkAttrs.DIV + defEval.delta);
        card.gkAttrs.REF = clamp(card.gkAttrs.REF + defEval.delta);
        statDeltas['DIV'] = (statDeltas['DIV'] || 0) + defEval.delta;
        statDeltas['REF'] = (statDeltas['REF'] || 0) + defEval.delta;
      } else {
        card.attrs.DEF = clamp(card.attrs.DEF + defEval.delta);
        card.attrs.PHY = clamp(card.attrs.PHY + defEval.delta);
        statDeltas['DEF'] = (statDeltas['DEF'] || 0) + defEval.delta;
        statDeltas['PHY'] = (statDeltas['PHY'] || 0) + defEval.delta;
      }
    }
    if (defEval.noteSummary) {
      changesSummary.push(defEval.noteSummary);
    }
  }

  card.updatedAt = Date.now();
  const ovrAfter = calculateOVR(card);

  // Add to player evolution history log
  const logEntry = {
    matchId: match.id,
    date: match.date,
    summary: changesSummary.length > 0 ? changesSummary.join(', ') : 'Desempenho neutro (sem alterações)',
    ovrBefore,
    ovrAfter,
    ts: Date.now()
  };

  card.evolutionHistory = [logEntry, ...(card.evolutionHistory || []).slice(0, 19)];

  return {
    userId: card.userId,
    updatedCard: card,
    ovrBefore,
    ovrAfter,
    changesSummary,
    statDeltas
  };
}
