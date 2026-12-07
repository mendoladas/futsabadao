import React, { useState, useMemo } from 'react';
import { useGroup } from '../context/GroupContext';
import { calculateOVR, PlayerCard } from '../types';
import {
  Flame,
  Crown,
  Trophy,
  ArrowRight,
  TrendingUp,
  Activity,
  Target,
  Sparkles
} from 'lucide-react';

interface Top3GaWidgetProps {
  onOpenCard?: (userId: string) => void;
  onViewAll?: () => void;
}

export type StatFilterType = 'ga' | 'goals' | 'assists';

interface PlayerGaItem {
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
}

export const Top3GaWidget: React.FC<Top3GaWidgetProps> = ({ onOpenCard, onViewAll }) => {
  const { currentGroup, groupMembers, groupCards, stats } = useGroup();
  const [filter, setFilter] = useState<StatFilterType>('ga');

  // Compute G/A ranking for all members in the group
  const rankedPlayers = useMemo(() => {
    if (!currentGroup) return [];

    // Collect all candidate user IDs: group members + anyone with recorded stats
    const allUserIds = Array.from(
      new Set([
        ...(currentGroup.memberIds || []),
        ...Object.keys(stats || {})
      ])
    ).filter((id) => Boolean(id && (groupMembers[id] || groupCards[id] || stats[id])));

    const list: PlayerGaItem[] = allUserIds.map((uId) => {
      const member = groupMembers[uId];
      const card = groupCards[uId];
      const userStats = (stats[uId] || {}) as any;

      const goals = Number(userStats.goals || 0);
      const assists = Number(userStats.assists || 0);
      const totalGa = goals + assists;
      const matches = Number(userStats.matchesPlayed || userStats.matches || 0);
      const gaPerMatch = matches > 0 ? totalGa / matches : totalGa;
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
        goals,
        assists,
        totalGa,
        matches,
        gaPerMatch
      };
    });

    // Sort depending on active filter
    list.sort((a, b) => {
      if (filter === 'goals') {
        if (b.goals !== a.goals) return b.goals - a.goals;
        if (b.assists !== a.assists) return b.assists - a.assists;
      } else if (filter === 'assists') {
        if (b.assists !== a.assists) return b.assists - a.assists;
        if (b.goals !== a.goals) return b.goals - a.goals;
      } else {
        // Default G/A (Goals + Assists)
        if (b.totalGa !== a.totalGa) return b.totalGa - a.totalGa;
        if (b.goals !== a.goals) return b.goals - a.goals;
      }

      // Secondary tiebreakers: higher efficiency (G/A per match), then higher OVR
      if (b.gaPerMatch !== a.gaPerMatch) return b.gaPerMatch - a.gaPerMatch;
      return b.ovr - a.ovr;
    });

    return list;
  }, [currentGroup, groupMembers, groupCards, stats, filter]);

  // Check if any player has at least 1 G/A recorded
  const hasAnyStat = useMemo(() => {
    return rankedPlayers.some((p) => p.totalGa > 0);
  }, [rankedPlayers]);

  const top3 = useMemo(() => {
    return rankedPlayers.slice(0, 3);
  }, [rankedPlayers]);

  if (!currentGroup) return null;

  return (
    <div className="bg-stone-950/85 backdrop-blur-xl border border-amber-500/30 rounded-3xl p-4 sm:p-5 shadow-2xl shadow-black/60 relative overflow-hidden space-y-4">
      {/* Ambient background glow */}
      <div className="absolute top-0 right-1/4 w-44 h-44 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 relative z-10">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-400 via-amber-500 to-amber-600 flex items-center justify-center text-stone-950 shadow-md shadow-amber-500/20 shrink-0">
            <Flame className="w-4 h-4 fill-stone-950 text-stone-950" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-display text-sm sm:text-base font-black uppercase tracking-wider text-amber-300">
                Top 3 G/A • Participações em Gols
              </h3>
              <span className="hidden sm:inline-flex items-center px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-500/15 border border-amber-500/30 text-amber-300 uppercase tracking-wider">
                Ao Vivo
              </span>
            </div>
            <p className="text-[11px] text-stone-400">
              Gols marcados + passes para gol computados nas partidas do grupo
            </p>
          </div>
        </div>

        {/* Filter Pills & View All */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="inline-flex items-center p-0.5 rounded-xl bg-stone-900/90 border border-white/10 text-[10px] font-bold">
            <button
              type="button"
              onClick={() => setFilter('ga')}
              className={`px-2 py-1 rounded-lg transition-all ${
                filter === 'ga'
                  ? 'bg-amber-400 text-stone-950 shadow font-black'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
              title="Gols + Assistências"
            >
              G/A
            </button>
            <button
              type="button"
              onClick={() => setFilter('goals')}
              className={`px-2 py-1 rounded-lg transition-all ${
                filter === 'goals'
                  ? 'bg-amber-400 text-stone-950 shadow font-black'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
              title="Apenas Gols"
            >
              ⚽ Gols
            </button>
            <button
              type="button"
              onClick={() => setFilter('assists')}
              className={`px-2 py-1 rounded-lg transition-all ${
                filter === 'assists'
                  ? 'bg-amber-400 text-stone-950 shadow font-black'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
              title="Apenas Assistências"
            >
              👟 Assists
            </button>
          </div>

          {onViewAll && (
            <button
              type="button"
              onClick={onViewAll}
              className="p-1.5 rounded-xl bg-stone-900/80 hover:bg-stone-800 border border-white/10 text-stone-400 hover:text-amber-300 transition-all text-[11px] font-bold flex items-center gap-1 active:scale-95"
              title="Ver tabela completa de jogadores"
            >
              <ArrowRight className="w-3.5 h-3.5 text-amber-400" />
            </button>
          )}
        </div>
      </div>

      {/* Content: 3 Cards Podium or Empty State */}
      {!hasAnyStat ? (
        <div className="py-8 px-4 text-center bg-stone-900/40 rounded-2xl border border-dashed border-stone-800 space-y-2 relative z-10">
          <div className="w-10 h-10 rounded-full bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mx-auto text-amber-400">
            <Activity className="w-5 h-5 text-amber-400/80 animate-pulse" />
          </div>
          <div className="space-y-0.5">
            <p className="text-xs font-bold text-stone-300">
              Nenhuma participação em gol registrada ainda
            </p>
            <p className="text-[11px] text-stone-500 max-w-md mx-auto">
              Assim que os gols e assistências forem lançados na súmula pós-jogo, o Top 3 G/A será atualizado automaticamente aqui.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 relative z-10">
          {top3.map((player, idx) => {
            const isGold = idx === 0;
            const isSilver = idx === 1;
            const isBronze = idx === 2;

            // Highlight primary metric based on filter
            const primaryValue =
              filter === 'goals'
                ? player.goals
                : filter === 'assists'
                ? player.assists
                : player.totalGa;

            const primaryLabel =
              filter === 'goals'
                ? 'GOLS'
                : filter === 'assists'
                ? 'ASSISTS'
                : 'G/A TOTAL';

            return (
              <div
                key={player.userId}
                onClick={() => onOpenCard?.(player.userId)}
                className={`group relative p-3 rounded-2xl border flex flex-col items-center text-center transition-all duration-200 cursor-pointer select-none active:scale-[0.98] ${
                  isGold
                    ? 'bg-gradient-to-b from-amber-500/20 via-stone-900/90 to-stone-950 border-amber-400/60 hover:border-amber-300 hover:shadow-xl hover:shadow-amber-500/20'
                    : isSilver
                    ? 'bg-gradient-to-b from-slate-400/15 via-stone-900/90 to-stone-950 border-slate-400/40 hover:border-slate-300 hover:shadow-lg hover:shadow-slate-400/20'
                    : 'bg-gradient-to-b from-amber-700/15 via-stone-900/90 to-stone-950 border-amber-700/40 hover:border-amber-600 hover:shadow-lg hover:shadow-amber-700/20'
                }`}
              >
                {/* Rank Badge */}
                <div className="mb-2 flex items-center justify-center">
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                      isGold
                        ? 'bg-amber-400 text-stone-950 shadow-md shadow-amber-400/40 ring-1 ring-amber-300'
                        : isSilver
                        ? 'bg-slate-300 text-stone-950 shadow-sm'
                        : 'bg-amber-700 text-amber-100 shadow-sm'
                    }`}
                  >
                    {isGold ? (
                      <>
                        <Crown className="w-3 h-3 text-stone-950 fill-stone-950" />
                        <span>1º LUGAR</span>
                      </>
                    ) : isSilver ? (
                      <span>🥈 2º LUGAR</span>
                    ) : (
                      <span>🥉 3º LUGAR</span>
                    )}
                  </span>
                </div>

                {/* Avatar Photo */}
                <div className="relative mb-2">
                  <div
                    className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full overflow-hidden border-2 transition-transform duration-200 group-hover:scale-105 ${
                      isGold
                        ? 'border-amber-400 shadow-[0_0_16px_rgba(251,191,36,0.45)] ring-2 ring-amber-400/30'
                        : isSilver
                        ? 'border-slate-300 shadow-[0_0_12px_rgba(203,213,225,0.35)]'
                        : 'border-amber-600 shadow-[0_0_10px_rgba(180,83,9,0.35)]'
                    }`}
                  >
                    {player.photo ? (
                      <img
                        src={player.photo}
                        alt={player.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-stone-800 flex items-center justify-center font-bold text-sm text-amber-300">
                        {player.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                  </div>

                  {/* Position & OVR badge overlay */}
                  <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 px-1.5 py-0.2 rounded-md bg-stone-950/95 border border-white/20 text-[9px] font-black tracking-tight flex items-center gap-1 shadow">
                    <span className="text-stone-400">{player.pos}</span>
                    <span className="text-amber-400">{player.ovr}</span>
                  </div>
                </div>

                {/* Player Name */}
                <div className="w-full pt-1">
                  <span className="text-xs sm:text-sm font-black text-stone-100 truncate block group-hover:text-amber-300 transition-colors">
                    {player.name}
                  </span>
                </div>

                {/* Main Metric Spotlight (G/A) */}
                <div className="my-2 py-1.5 px-3 rounded-xl bg-black/60 border border-white/5 w-full flex flex-col items-center justify-center">
                  <div className="flex items-baseline gap-1">
                    <span
                      className={`font-display text-2xl sm:text-3xl font-black ${
                        isGold ? 'text-amber-300' : isSilver ? 'text-slate-200' : 'text-amber-400'
                      }`}
                    >
                      {primaryValue}
                    </span>
                    <span className="text-[10px] font-black uppercase tracking-wider text-stone-400">
                      {primaryLabel}
                    </span>
                  </div>

                  {/* Sub-pills: Goals & Assists Breakdown */}
                  <div className="flex items-center gap-2 mt-1 text-[10px] font-bold text-stone-300">
                    <span className="inline-flex items-center gap-0.5 text-emerald-400">
                      ⚽ {player.goals} {player.goals === 1 ? 'gol' : 'gols'}
                    </span>
                    <span className="text-stone-600">•</span>
                    <span className="inline-flex items-center gap-0.5 text-sky-400">
                      👟 {player.assists} {player.assists === 1 ? 'assist' : 'assists'}
                    </span>
                  </div>
                </div>

                {/* Efficiency / Games played */}
                <div className="text-[10px] text-stone-400 flex items-center justify-between w-full px-1">
                  <span>
                    {player.matches} {player.matches === 1 ? 'partida' : 'partidas'}
                  </span>
                  {player.matches > 0 && (
                    <span className="font-semibold text-amber-400/90">
                      {player.gaPerMatch.toFixed(1)} G/A p/ jogo
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
