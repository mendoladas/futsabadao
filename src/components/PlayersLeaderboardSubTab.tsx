import React, { useState, useMemo } from 'react';
import { useGroup } from '../context/GroupContext';
import { calculateOVR, PlayerCard } from '../types';
import {
  Flame,
  Crown,
  Trophy,
  Target,
  Sparkles,
  Search,
  Users,
  Activity,
  Award,
  ArrowRight,
  TrendingUp,
  Medal,
  Calendar
} from 'lucide-react';
import { PeriodSelector } from './PeriodSelector';
import {
  SelectedPeriod,
  getAvailableMonthPeriods,
  resolveTargetPeriod,
  filterMatchesByPeriod,
  computePeriodStats
} from '../lib/periodStats';

interface PlayersLeaderboardSubTabProps {
  onOpenCard?: (userId: string) => void;
  selectedPeriod?: SelectedPeriod;
  onPeriodChange?: (period: SelectedPeriod) => void;
}

export type LeaderboardCategory = 'ga' | 'goals' | 'assists' | 'all';

interface PlayerRankedItem {
  userId: string;
  name: string;
  photo?: string;
  card?: PlayerCard;
  ovr: number;
  pos: string;
  goals: number;
  assists: number;
  totalGa: number;
  matches: number;
  gaPerMatch: number;
  goalsPerMatch: number;
  assistsPerMatch: number;
}

export const PlayersLeaderboardSubTab: React.FC<PlayersLeaderboardSubTabProps> = ({
  onOpenCard,
  selectedPeriod: externalPeriod,
  onPeriodChange: externalOnPeriodChange
}) => {
  const { currentGroup, groupMembers, groupCards, stats, matches } = useGroup();
  const [activeCategory, setActiveCategory] = useState<LeaderboardCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [internalPeriod, setInternalPeriod] = useState<SelectedPeriod>({ mode: 'all' });

  const activePeriod = externalPeriod ?? internalPeriod;
  const handlePeriodChange = (p: SelectedPeriod) => {
    if (externalOnPeriodChange) {
      externalOnPeriodChange(p);
    }
    setInternalPeriod(p);
  };

  // Available months with matches
  const availableMonths = useMemo(() => getAvailableMonthPeriods(matches || []), [matches]);

  // Resolved target period info
  const targetPeriod = useMemo(() => resolveTargetPeriod(activePeriod), [activePeriod]);

  // Filtered matches for the period
  const filteredMatches = useMemo(
    () => filterMatchesByPeriod(matches || [], targetPeriod),
    [matches, targetPeriod]
  );

  // Process and compute stats for all members in the chosen period
  const allPlayers = useMemo(() => {
    if (!currentGroup) return [];

    const allUserIds = Array.from(
      new Set([
        ...(currentGroup.memberIds || []),
        ...Object.keys(stats || {}),
        ...(filteredMatches || []).flatMap((m) => [
          ...(m.teamA || []),
          ...(m.teamB || []),
          ...(m.bench || []),
          ...(m.events || []).map((e) => e.userId)
        ])
      ])
    ).filter(
      (id) => Boolean(id && (groupMembers[id] || groupCards[id] || stats[id])) && id !== 'kA2OxOfjfnZp7eWzAI679cxyCZS2'
    );

    const periodStatsMap = computePeriodStats(
      filteredMatches,
      allUserIds,
      stats,
      targetPeriod.isAll
    );

    const list: PlayerRankedItem[] = allUserIds.map((uId) => {
      const member = groupMembers[uId];
      const card = groupCards[uId];
      const userStats = (stats[uId] || {}) as any;
      const pStats = periodStatsMap[uId] || {
        goals: 0,
        assists: 0,
        matches: 0,
        totalGa: 0,
        gaPerMatch: 0,
        goalsPerMatch: 0,
        assistsPerMatch: 0
      };

      const ovr = card ? calculateOVR(card, userStats) : 70;
      const pos = card?.position || (card?.isGK ? 'GOL' : 'MEI');
      const name = member?.nick || member?.name || 'Craque';
      const photo = card?.photo || member?.photo;

      return {
        userId: uId,
        name,
        photo,
        card,
        ovr,
        pos,
        goals: pStats.goals,
        assists: pStats.assists,
        totalGa: pStats.totalGa,
        matches: pStats.matches,
        gaPerMatch: pStats.gaPerMatch,
        goalsPerMatch: pStats.goalsPerMatch,
        assistsPerMatch: pStats.assistsPerMatch
      };
    });

    return list;
  }, [currentGroup, groupMembers, groupCards, stats, filteredMatches, targetPeriod]);

  // Totals for summary banner
  const groupTotals = useMemo(() => {
    const totalGoals = allPlayers.reduce((acc, p) => acc + p.goals, 0);
    const totalAssists = allPlayers.reduce((acc, p) => acc + p.assists, 0);
    const totalGa = totalGoals + totalAssists;
    return { totalGoals, totalAssists, totalGa };
  }, [allPlayers]);

  // Filtered by search if provided
  const filteredPlayers = useMemo(() => {
    if (!searchQuery.trim()) return allPlayers;
    const q = searchQuery.toLowerCase();
    return allPlayers.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.pos.toLowerCase().includes(q)
    );
  }, [allPlayers, searchQuery]);

  // Rankings sorted by G/A
  const rankedByGa = useMemo(() => {
    return [...filteredPlayers].sort((a, b) => {
      if (b.totalGa !== a.totalGa) return b.totalGa - a.totalGa;
      if (b.goals !== a.goals) return b.goals - a.goals;
      return b.ovr - a.ovr;
    });
  }, [filteredPlayers]);

  // Rankings sorted by Goals (Artilharia)
  const rankedByGoals = useMemo(() => {
    return [...filteredPlayers].sort((a, b) => {
      if (b.goals !== a.goals) return b.goals - a.goals;
      if (b.totalGa !== a.totalGa) return b.totalGa - a.totalGa;
      return b.ovr - a.ovr;
    });
  }, [filteredPlayers]);

  // Rankings sorted by Assists (Garçons)
  const rankedByAssists = useMemo(() => {
    return [...filteredPlayers].sort((a, b) => {
      if (b.assists !== a.assists) return b.assists - a.assists;
      if (b.totalGa !== a.totalGa) return b.totalGa - a.totalGa;
      return b.ovr - a.ovr;
    });
  }, [filteredPlayers]);

  const topGaLeader = rankedByGa[0];
  const isTopGaLeaderActive = Boolean(topGaLeader && topGaLeader.totalGa > 0);

  // Helper for medal colors
  const getRankBadge = (rank: number) => {
    if (rank === 1) {
      return (
        <span className="w-6 h-6 rounded-full bg-gradient-to-br from-amber-300 to-amber-500 text-stone-950 font-black text-xs flex items-center justify-center shadow-md shadow-amber-500/30">
          1º
        </span>
      );
    }
    if (rank === 2) {
      return (
        <span className="w-6 h-6 rounded-full bg-gradient-to-br from-slate-200 to-slate-400 text-stone-950 font-black text-xs flex items-center justify-center shadow-md">
          2º
        </span>
      );
    }
    if (rank === 3) {
      return (
        <span className="w-6 h-6 rounded-full bg-gradient-to-br from-amber-700 to-amber-900 text-amber-100 font-black text-xs flex items-center justify-center shadow-md">
          3º
        </span>
      );
    }
    return (
      <span className="w-6 h-6 rounded-full bg-white/5 text-stone-400 font-bold text-xs flex items-center justify-center">
        {rank}º
      </span>
    );
  };

  // Render Podium for top 3
  const renderPodium = (
    items: PlayerRankedItem[],
    categoryType: 'ga' | 'goals' | 'assists'
  ) => {
    const top3 = items.slice(0, 3);
    if (top3.length === 0) return null;

    // Display order on podium: 2nd place (left), 1st place (center/elevated), 3rd place (right)
    const first = top3[0];
    const second = top3[1];
    const third = top3[2];

    const getPrimaryMetric = (p: PlayerRankedItem) => {
      if (categoryType === 'goals') return `${p.goals} Gols`;
      if (categoryType === 'assists') return `${p.assists} Assists`;
      return `${p.totalGa} G/A`;
    };

    const getSecondaryMetric = (p: PlayerRankedItem) => {
      if (categoryType === 'goals') return `${p.matches} jogos • ${p.goalsPerMatch}/j`;
      if (categoryType === 'assists') return `${p.matches} jogos • ${p.assistsPerMatch}/j`;
      return `${p.goals}G + ${p.assists}A • ${p.gaPerMatch}/j`;
    };

    return (
      <div className="grid grid-cols-3 gap-2 sm:gap-4 items-end pt-5 pb-3">
        {/* 2nd Place */}
        {second ? (
          <div
            onClick={() => onOpenCard && onOpenCard(second.userId)}
            className="flex flex-col items-center cursor-pointer group transition-transform hover:-translate-y-1"
          >
            <div className="relative mb-2">
              <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl overflow-hidden border-2 border-slate-400/80 bg-stone-900 shadow-lg shadow-slate-400/20">
                {second.photo ? (
                  <img
                    src={second.photo}
                    alt={second.name}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center font-black text-slate-300 text-sm">
                    {second.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
              </div>
              <span className="absolute -bottom-2 -right-1 px-1.5 py-0.5 rounded-md bg-slate-300 text-stone-950 font-black text-[10px] shadow">
                2º
              </span>
            </div>
            <div className="w-full p-2.5 sm:p-3 rounded-2xl bg-gradient-to-t from-slate-500/20 via-stone-900/90 to-stone-900/60 border border-slate-400/30 text-center">
              <span className="text-[10px] sm:text-xs font-bold text-white block truncate">
                {second.name}
              </span>
              <span className="text-xs sm:text-sm font-black text-slate-300 block mt-0.5">
                {getPrimaryMetric(second)}
              </span>
              <span className="text-[9px] text-stone-400 block truncate mt-0.5">
                {getSecondaryMetric(second)}
              </span>
            </div>
          </div>
        ) : (
          <div />
        )}

        {/* 1st Place (Center / Taller) */}
        {first && (
          <div
            onClick={() => onOpenCard && onOpenCard(first.userId)}
            className="flex flex-col items-center cursor-pointer group transition-transform hover:-translate-y-1.5 -mt-3"
          >
            <div className="relative mb-2">
              <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 text-amber-400 animate-bounce">
                <Crown className="w-5 h-5 fill-amber-400" />
              </div>
              <div className="w-14 h-14 sm:w-20 sm:h-20 rounded-2xl overflow-hidden border-2 border-amber-400 bg-stone-900 shadow-xl shadow-amber-500/30 ring-2 ring-amber-400/30">
                {first.photo ? (
                  <img
                    src={first.photo}
                    alt={first.name}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center font-black text-amber-300 text-base">
                    {first.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
              </div>
              <span className="absolute -bottom-2 -right-1 px-2 py-0.5 rounded-md bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 font-black text-[11px] shadow-lg">
                1º
              </span>
            </div>
            <div className="w-full p-3 sm:p-4 rounded-2xl bg-gradient-to-t from-amber-500/25 via-stone-900/95 to-stone-900/70 border-2 border-amber-400/50 text-center shadow-lg shadow-amber-500/10">
              <span className="text-xs sm:text-sm font-black text-white block truncate">
                {first.name}
              </span>
              <span className="text-sm sm:text-base font-black text-amber-300 block mt-0.5">
                {getPrimaryMetric(first)}
              </span>
              <span className="text-[10px] text-amber-200/80 block truncate mt-0.5">
                {getSecondaryMetric(first)}
              </span>
              {first.totalGa > 0 && (
                <div className="flex items-center justify-center mt-1.5">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-400 to-orange-400 text-stone-950 font-black text-[9px] shadow">
                    <Flame className="w-2.5 h-2.5 fill-stone-950 text-stone-950" />
                    {targetPeriod.isAll ? 'Líder Histórico' : 'Em Melhor Fase'}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 3rd Place */}
        {third ? (
          <div
            onClick={() => onOpenCard && onOpenCard(third.userId)}
            className="flex flex-col items-center cursor-pointer group transition-transform hover:-translate-y-1"
          >
            <div className="relative mb-2">
              <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl overflow-hidden border-2 border-amber-800/80 bg-stone-900 shadow-lg shadow-amber-900/20">
                {third.photo ? (
                  <img
                    src={third.photo}
                    alt={third.name}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center font-black text-amber-600 text-sm">
                    {third.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
              </div>
              <span className="absolute -bottom-2 -right-1 px-1.5 py-0.5 rounded-md bg-amber-800 text-amber-100 font-black text-[10px] shadow">
                3º
              </span>
            </div>
            <div className="w-full p-2.5 sm:p-3 rounded-2xl bg-gradient-to-t from-amber-900/20 via-stone-900/90 to-stone-900/60 border border-amber-800/30 text-center">
              <span className="text-[10px] sm:text-xs font-bold text-white block truncate">
                {third.name}
              </span>
              <span className="text-xs sm:text-sm font-black text-amber-500 block mt-0.5">
                {getPrimaryMetric(third)}
              </span>
              <span className="text-[9px] text-stone-400 block truncate mt-0.5">
                {getSecondaryMetric(third)}
              </span>
            </div>
          </div>
        ) : (
          <div />
        )}
      </div>
    );
  };

  // Render a detailed ranking list / table
  const renderRankingTable = (
    items: PlayerRankedItem[],
    categoryType: 'ga' | 'goals' | 'assists'
  ) => {
    return (
      <div className="space-y-2">
        {items.map((player, idx) => {
          const rank = idx + 1;
          const isTop3 = rank <= 3;

          return (
            <div
              key={player.userId}
              onClick={() => onOpenCard && onOpenCard(player.userId)}
              className={`p-3 sm:p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 cursor-pointer group ${
                rank === 1
                  ? 'bg-gradient-to-r from-amber-500/15 via-stone-900/80 to-stone-900/50 border-amber-400/40 hover:border-amber-400'
                  : rank === 2
                  ? 'bg-gradient-to-r from-slate-400/10 via-stone-900/80 to-stone-900/50 border-slate-400/30 hover:border-slate-400/60'
                  : rank === 3
                  ? 'bg-gradient-to-r from-amber-900/15 via-stone-900/80 to-stone-900/50 border-amber-800/30 hover:border-amber-800/60'
                  : 'bg-stone-900/40 hover:bg-stone-900/80 border-white/5 hover:border-white/15'
              }`}
            >
              {/* Left: Rank + Avatar + Name */}
              <div className="flex items-center gap-3 min-w-0">
                <div className="shrink-0">{getRankBadge(rank)}</div>

                <div className="relative shrink-0">
                  <div className="w-10 h-10 rounded-xl overflow-hidden bg-stone-800 border border-white/10 group-hover:scale-105 transition-transform">
                    {player.photo ? (
                      <img
                        src={player.photo}
                        alt={player.name}
                        className="w-full h-full object-cover object-top"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center font-bold text-xs text-stone-400">
                        {player.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <span className="absolute -bottom-1 -right-1 px-1 py-0.2 rounded bg-black/80 border border-white/10 text-[9px] font-black text-amber-300">
                    {player.ovr}
                  </span>
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-bold text-xs sm:text-sm text-white truncate group-hover:text-amber-300 transition-colors">
                      {player.name}
                    </span>
                    {player.userId === topGaLeader?.userId && isTopGaLeaderActive && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-full bg-gradient-to-r from-amber-500/20 to-orange-500/20 border border-amber-500/40 text-[9px] font-black text-amber-300 shrink-0">
                        <Flame className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                        Melhor Fase
                      </span>
                    )}
                    <span className="px-1.5 py-0.2 rounded bg-white/5 border border-white/10 text-[9px] font-black text-stone-400 uppercase">
                      {player.pos}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-stone-400 mt-0.5">
                    <span>{player.matches} {player.matches === 1 ? 'partida' : 'partidas'}</span>
                    <span>•</span>
                    <span>{player.gaPerMatch} G/A por jogo</span>
                  </div>
                </div>
              </div>

              {/* Right: Scores / Badges */}
              <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                {/* Secondary breakdown on desktop */}
                <div className="hidden sm:flex items-center gap-3 text-right">
                  <div className="text-center">
                    <span className="text-[10px] text-stone-500 uppercase block font-bold">Gols</span>
                    <span className="text-xs font-black text-stone-200">{player.goals}</span>
                  </div>
                  <div className="text-center">
                    <span className="text-[10px] text-stone-500 uppercase block font-bold">Assist</span>
                    <span className="text-xs font-black text-stone-200">{player.assists}</span>
                  </div>
                </div>

                {/* Primary Category Highlight Badge */}
                <div
                  className={`px-3 py-1.5 rounded-xl font-display font-black text-xs sm:text-sm flex items-center gap-1.5 shadow-sm ${
                    categoryType === 'goals'
                      ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 shadow-amber-500/20'
                      : categoryType === 'assists'
                      ? 'bg-gradient-to-r from-cyan-400 to-blue-500 text-stone-950 shadow-cyan-500/20'
                      : 'bg-gradient-to-r from-amber-400 via-amber-500 to-yellow-400 text-stone-950 shadow-amber-500/20'
                  }`}
                >
                  {categoryType === 'goals' && <Target className="w-3.5 h-3.5" />}
                  {categoryType === 'assists' && <Sparkles className="w-3.5 h-3.5" />}
                  {categoryType === 'ga' && <Flame className="w-3.5 h-3.5 fill-stone-950" />}

                  <span>
                    {categoryType === 'goals'
                      ? `${player.goals} G`
                      : categoryType === 'assists'
                      ? `${player.assists} A`
                      : `${player.totalGa} G/A`}
                  </span>
                </div>

                <div className="p-1 text-stone-500 group-hover:text-amber-300 transition-colors">
                  <ArrowRight className="w-4 h-4" />
                </div>
              </div>
            </div>
          );
        })}

        {items.length === 0 && (
          <div className="p-8 text-center bg-stone-900/30 rounded-2xl border border-white/5 text-stone-400 text-xs">
            Nenhum atleta encontrado com os filtros atuais.
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      {/* 0. Period Selector (Month/Year / All) */}
      <PeriodSelector
        selectedPeriod={activePeriod}
        onSelectPeriod={handlePeriodChange}
        availableMonths={availableMonths}
        totalMatchesInPeriod={filteredMatches.length}
      />

      {/* Spotlight: Player in best form (Em Melhor Fase) */}
      {isTopGaLeaderActive && (
        <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-amber-500/20 via-orange-500/10 to-stone-900/90 border border-amber-500/40 shadow-xl flex items-center justify-between gap-4 flex-wrap sm:flex-nowrap">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="relative shrink-0">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl overflow-hidden border-2 border-amber-400 bg-stone-900 shadow-lg shadow-amber-500/20">
                {topGaLeader.photo ? (
                  <img
                    src={topGaLeader.photo}
                    alt={topGaLeader.name}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center font-black text-amber-300 text-lg">
                    {topGaLeader.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
              </div>
              <div className="absolute -bottom-1 -right-1 p-1 rounded-full bg-amber-400 text-stone-950 shadow-md">
                <Flame className="w-3.5 h-3.5 fill-stone-950 text-stone-950" />
              </div>
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-amber-400 to-orange-400 text-stone-950 font-black text-[10px] uppercase tracking-wider flex items-center gap-1 shadow-sm">
                  <Flame className="w-3 h-3 fill-stone-950 text-stone-950" />
                  {targetPeriod.isAll
                    ? 'Maior Participação em Gols (Histórico)'
                    : `Em Melhor Fase • ${targetPeriod.shortLabel}`}
                </span>
              </div>
              <h3 className="font-display text-base sm:text-lg font-black text-white mt-1 truncate">
                {topGaLeader.name}
              </h3>
              <p className="text-xs text-stone-300 mt-0.5">
                <strong className="text-amber-300 font-black">{topGaLeader.totalGa} G/A</strong> (
                {topGaLeader.goals} {topGaLeader.goals === 1 ? 'gol' : 'gols'} +{' '}
                {topGaLeader.assists} {topGaLeader.assists === 1 ? 'assistência' : 'assistências'})
                {topGaLeader.matches > 0 && (
                  <span className="text-stone-400">
                    {' '}
                    • {topGaLeader.matches} {topGaLeader.matches === 1 ? 'jogo' : 'jogos'} (
                    {topGaLeader.gaPerMatch} G/A por jogo)
                  </span>
                )}
              </p>
            </div>
          </div>

          {onOpenCard && (
            <button
              type="button"
              onClick={() => onOpenCard(topGaLeader.userId)}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:brightness-110 text-stone-950 font-black text-xs transition-all shadow-md shadow-amber-500/20 flex items-center gap-1.5 shrink-0 whitespace-nowrap"
            >
              <span>Ver Carta FIFA</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Empty State when specific month has no matches */}
      {filteredMatches.length === 0 && !targetPeriod.isAll && (
        <div className="p-6 rounded-3xl bg-white/5 border border-amber-500/20 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-400/10 text-amber-400 flex items-center justify-center shrink-0 border border-amber-400/20">
              <Calendar className="w-6 h-6" />
            </div>
            <div>
              <h4 className="font-display font-black text-sm text-stone-200">
                Nenhuma partida registrada em {targetPeriod.label}
              </h4>
              <p className="text-xs text-stone-400">
                Não foram encontrados jogos salvos para esta data. Alterne o período acima ou
                consulte o histórico completo.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handlePeriodChange({ mode: 'all' })}
            className="px-4 py-2 rounded-xl bg-amber-400 text-stone-950 font-black text-xs hover:brightness-110 transition-all shrink-0"
          >
            Ver Todo o Histórico
          </button>
        </div>
      )}

      {/* 1. Header & Summary Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* Total G/A Card */}
        <div className="p-4 rounded-3xl bg-gradient-to-br from-amber-500/15 via-stone-900/90 to-stone-950 border border-amber-500/30 shadow-lg shadow-amber-500/5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-amber-400">
              {targetPeriod.isAll ? 'Total do Grupo' : `G/A em ${targetPeriod.shortLabel}`}
            </span>
            <div className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center">
              <Flame className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-2xl sm:text-3xl font-black text-white">
              {groupTotals.totalGa}
            </span>
            <span className="text-xs font-bold text-amber-300 uppercase">
              {targetPeriod.isAll ? 'G/A Acumulado' : 'G/A no Período'}
            </span>
          </div>
          <p className="text-[10px] text-stone-400 mt-1">
            {targetPeriod.isAll
              ? 'Soma de todos os gols e assistências de todas as partidas'
              : `${filteredMatches.length} ${
                  filteredMatches.length === 1 ? 'partida computada' : 'partidas computadas'
                } no período`}
          </p>
        </div>

        {/* Total Goals (Artilharia) */}
        <div className="p-4 rounded-3xl bg-gradient-to-br from-yellow-500/10 via-stone-900/90 to-stone-950 border border-yellow-500/30 shadow-lg shadow-yellow-500/5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-yellow-400">
              {targetPeriod.isAll ? 'Artilharia Geral' : `Gols em ${targetPeriod.shortLabel}`}
            </span>
            <div className="w-7 h-7 rounded-lg bg-yellow-500/20 text-yellow-400 flex items-center justify-center">
              <Target className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-2xl sm:text-3xl font-black text-white">
              {groupTotals.totalGoals}
            </span>
            <span className="text-xs font-bold text-yellow-300 uppercase">
              {targetPeriod.isAll ? 'Gols Marcados' : 'Gols no Período'}
            </span>
          </div>
          <p className="text-[10px] text-stone-400 mt-1">
            Artilheiro líder:{' '}
            <strong className="text-stone-200 font-bold">
              {rankedByGoals[0] ? `${rankedByGoals[0].name} (${rankedByGoals[0].goals})` : '-'}
            </strong>
          </p>
        </div>

        {/* Total Assists (Garçons) */}
        <div className="p-4 rounded-3xl bg-gradient-to-br from-cyan-500/10 via-stone-900/90 to-stone-950 border border-cyan-500/30 shadow-lg shadow-cyan-500/5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-cyan-400">
              {targetPeriod.isAll ? 'Garçons Gerais' : `Passes em ${targetPeriod.shortLabel}`}
            </span>
            <div className="w-7 h-7 rounded-lg bg-cyan-500/20 text-cyan-400 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-2xl sm:text-3xl font-black text-white">
              {groupTotals.totalAssists}
            </span>
            <span className="text-xs font-bold text-cyan-300 uppercase">
              {targetPeriod.isAll ? 'Passes p/ Gol' : 'Passes no Período'}
            </span>
          </div>
          <p className="text-[10px] text-stone-400 mt-1">
            Garçom líder:{' '}
            <strong className="text-stone-200 font-bold">
              {rankedByAssists[0] ? `${rankedByAssists[0].name} (${rankedByAssists[0].assists})` : '-'}
            </strong>
          </p>
        </div>
      </div>

      {/* 2. Sub-Category Tabs & Search Controls */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-sm">
        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          <button
            type="button"
            onClick={() => setActiveCategory('all')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${
              activeCategory === 'all'
                ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 font-black shadow-md'
                : 'bg-white/5 text-stone-300 hover:bg-white/10 border border-white/10'
            }`}
          >
            <Award className="w-3.5 h-3.5" /> Visão Completa (3 Pódios)
          </button>

          <button
            type="button"
            onClick={() => setActiveCategory('ga')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${
              activeCategory === 'ga'
                ? 'bg-amber-400 text-stone-950 font-black shadow-md'
                : 'bg-white/5 text-stone-300 hover:bg-white/10 border border-white/10'
            }`}
          >
            <Flame className="w-3.5 h-3.5" /> Mais G/A ({allPlayers.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveCategory('goals')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${
              activeCategory === 'goals'
                ? 'bg-amber-400 text-stone-950 font-black shadow-md'
                : 'bg-white/5 text-stone-300 hover:bg-white/10 border border-white/10'
            }`}
          >
            <Target className="w-3.5 h-3.5" /> Artilharia (Gols)
          </button>

          <button
            type="button"
            onClick={() => setActiveCategory('assists')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${
              activeCategory === 'assists'
                ? 'bg-amber-400 text-stone-950 font-black shadow-md'
                : 'bg-white/5 text-stone-300 hover:bg-white/10 border border-white/10'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" /> Garçons (Assistências)
          </button>
        </div>

        {/* Search */}
        <div className="relative min-w-[200px]">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Buscar atleta no ranking..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-black/40 border border-white/10 text-xs text-stone-200 placeholder-stone-500 focus:outline-none focus:border-amber-400 transition-colors"
          />
        </div>
      </div>

      {/* 3. Main Views */}

      {/* VIEW A: VISÃO COMPLETA (3 COLUMNS: MAIS G/A, ARTILHARIA, GARÇONS) */}
      {activeCategory === 'all' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Column 1: Mais G/A */}
          <div className="flex flex-col gap-3 p-4 rounded-3xl bg-stone-950/70 border border-amber-500/20">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-amber-400 text-stone-950 flex items-center justify-center font-black">
                  <Flame className="w-4 h-4 fill-stone-950" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-black text-white uppercase tracking-wider">
                    Mais G/A
                  </h3>
                  <span className="text-[10px] text-stone-400">Gols + Assistências</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveCategory('ga')}
                className="text-[10px] font-bold text-amber-300 hover:underline"
              >
                Ver tudo
              </button>
            </div>

            {/* Podium */}
            {renderPodium(rankedByGa, 'ga')}

            {/* Top 5 list */}
            <div className="mt-2 space-y-1.5">
              {rankedByGa.slice(0, 7).map((p, idx) => (
                <div
                  key={p.userId}
                  onClick={() => onOpenCard && onOpenCard(p.userId)}
                  className="p-2 sm:p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/5 transition-all flex items-center justify-between gap-2 cursor-pointer group"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-black text-stone-400 w-5 text-center">
                      #{idx + 1}
                    </span>
                    <span className="text-xs font-bold text-white truncate group-hover:text-amber-300">
                      {p.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[10px] text-stone-400">{p.goals}G / {p.assists}A</span>
                    <span className="px-2 py-0.5 rounded-md bg-amber-400 text-stone-950 font-black text-xs">
                      {p.totalGa} G/A
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Column 2: Artilharia (Gols) */}
          <div className="flex flex-col gap-3 p-4 rounded-3xl bg-stone-950/70 border border-yellow-500/20">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-yellow-400 text-stone-950 flex items-center justify-center font-black">
                  <Target className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-black text-white uppercase tracking-wider">
                    Artilharia
                  </h3>
                  <span className="text-[10px] text-stone-400">Gols marcados</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveCategory('goals')}
                className="text-[10px] font-bold text-yellow-300 hover:underline"
              >
                Ver tudo
              </button>
            </div>

            {/* Podium */}
            {renderPodium(rankedByGoals, 'goals')}

            {/* Top 5 list */}
            <div className="mt-2 space-y-1.5">
              {rankedByGoals.slice(0, 7).map((p, idx) => (
                <div
                  key={p.userId}
                  onClick={() => onOpenCard && onOpenCard(p.userId)}
                  className="p-2 sm:p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/5 transition-all flex items-center justify-between gap-2 cursor-pointer group"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-black text-stone-400 w-5 text-center">
                      #{idx + 1}
                    </span>
                    <span className="text-xs font-bold text-white truncate group-hover:text-yellow-300">
                      {p.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[10px] text-stone-400">{p.matches} jogos</span>
                    <span className="px-2 py-0.5 rounded-md bg-yellow-400 text-stone-950 font-black text-xs">
                      {p.goals} Gols
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Column 3: Garçons (Assistências) */}
          <div className="flex flex-col gap-3 p-4 rounded-3xl bg-stone-950/70 border border-cyan-500/20">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-cyan-400 text-stone-950 flex items-center justify-center font-black">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-black text-white uppercase tracking-wider">
                    Garçons
                  </h3>
                  <span className="text-[10px] text-stone-400">Passes para gol</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveCategory('assists')}
                className="text-[10px] font-bold text-cyan-300 hover:underline"
              >
                Ver tudo
              </button>
            </div>

            {/* Podium */}
            {renderPodium(rankedByAssists, 'assists')}

            {/* Top 5 list */}
            <div className="mt-2 space-y-1.5">
              {rankedByAssists.slice(0, 7).map((p, idx) => (
                <div
                  key={p.userId}
                  onClick={() => onOpenCard && onOpenCard(p.userId)}
                  className="p-2 sm:p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/5 transition-all flex items-center justify-between gap-2 cursor-pointer group"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-black text-stone-400 w-5 text-center">
                      #{idx + 1}
                    </span>
                    <span className="text-xs font-bold text-white truncate group-hover:text-cyan-300">
                      {p.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[10px] text-stone-400">{p.matches} jogos</span>
                    <span className="px-2 py-0.5 rounded-md bg-cyan-400 text-stone-950 font-black text-xs">
                      {p.assists} Assists
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* VIEW B: MAIS G/A (DETAILED) */}
      {activeCategory === 'ga' && (
        <div className="flex flex-col gap-4">
          <div className="p-4 rounded-3xl bg-gradient-to-br from-amber-500/10 via-stone-950 to-stone-950 border border-amber-500/30">
            <h3 className="font-display text-base font-black text-amber-300 uppercase tracking-wide mb-1">
              Pódio de Participações em Gol (G/A)
            </h3>
            <p className="text-xs text-stone-400">
              Líderes absolutos na criação e finalização de jogadas do grupo.
            </p>
            {renderPodium(rankedByGa, 'ga')}
          </div>

          <div>
            <h4 className="font-display text-xs font-black text-stone-300 uppercase tracking-wider mb-2">
              Classificação Geral de G/A ({rankedByGa.length} atletas)
            </h4>
            {renderRankingTable(rankedByGa, 'ga')}
          </div>
        </div>
      )}

      {/* VIEW C: ARTILHARIA (DETAILED) */}
      {activeCategory === 'goals' && (
        <div className="flex flex-col gap-4">
          <div className="p-4 rounded-3xl bg-gradient-to-br from-yellow-500/10 via-stone-950 to-stone-950 border border-yellow-500/30">
            <h3 className="font-display text-base font-black text-yellow-300 uppercase tracking-wide mb-1">
              Chuteira de Ouro • Artilharia da Temporada
            </h3>
            <p className="text-xs text-stone-400">
              Os maiores goleadores e finalizadores do elenco.
            </p>
            {renderPodium(rankedByGoals, 'goals')}
          </div>

          <div>
            <h4 className="font-display text-xs font-black text-stone-300 uppercase tracking-wider mb-2">
              Tabela de Artilheiros ({rankedByGoals.length} atletas)
            </h4>
            {renderRankingTable(rankedByGoals, 'goals')}
          </div>
        </div>
      )}

      {/* VIEW D: GARÇONS (DETAILED) */}
      {activeCategory === 'assists' && (
        <div className="flex flex-col gap-4">
          <div className="p-4 rounded-3xl bg-gradient-to-br from-cyan-500/10 via-stone-950 to-stone-950 border border-cyan-500/30">
            <h3 className="font-display text-base font-black text-cyan-300 uppercase tracking-wide mb-1">
              Maestros do Passe • Garçons da Temporada
            </h3>
            <p className="text-xs text-stone-400">
              Quem mais distribuiu passes decisivos e assistências para os companheiros.
            </p>
            {renderPodium(rankedByAssists, 'assists')}
          </div>

          <div>
            <h4 className="font-display text-xs font-black text-stone-300 uppercase tracking-wider mb-2">
              Tabela de Garçons ({rankedByAssists.length} atletas)
            </h4>
            {renderRankingTable(rankedByAssists, 'assists')}
          </div>
        </div>
      )}
    </div>
  );
};
