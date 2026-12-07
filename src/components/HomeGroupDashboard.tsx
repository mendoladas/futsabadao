import React, { useState, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { useGroup } from '../context/GroupContext';
import { isGroupOwner, isGroupAdmin } from '../utils/groupPermissions';
import { CLUB_LOGO_DEFAULT, calculateOVR, getEffectivePlayerCard } from '../types';
import { TotwPitch1222 } from './TotwPitch1222';
import { MatchNotificationsSection } from './MatchNotificationsSection';
import {
  UserCheck,
  UserX,
  RotateCcw,
  Users,
  Trophy,
  Play,
  Share2,
  CheckCircle2,
  Flame,
  Shield,
  Clock,
  Sparkles,
  ArrowRight,
  Plus,
  ArrowLeftRight,
  Crown
} from 'lucide-react';

interface HomeGroupDashboardProps {
  onNavigateTab: (tab: 'painel' | 'jogadores' | 'escalacao' | 'totw' | 'adms' | 'times_hoje' | 'proxima' | 'historico' | 'grupo') => void;
  onOpenCard?: (userId: string) => void;
  onOpenVotingReminder?: () => void;
  pendingVotesNotice?: { hasPendingMvp: boolean; hasPendingTotw: boolean } | null;
}

export const HomeGroupDashboard: React.FC<HomeGroupDashboardProps> = ({
  onNavigateTab,
  onOpenCard,
  onOpenVotingReminder,
  pendingVotesNotice
}) => {
  const { firebaseUser, userProfile } = useAuth();
  const {
    currentGroup,
    groupMembers,
    groupCards,
    toggleWeeklyRsvp,
    setWeeklyRsvpRole,
    clearWeeklyRsvps,
    matches,
    stats
  } = useGroup();

  const [copiedCode, setCopiedCode] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showAddMemberModal, setShowAddMemberModal] = useState(false);
  const [showRoleSelectUserId, setShowRoleSelectUserId] = useState<string | null>(null);

  if (!currentGroup) return null;

  const weeklyRsvpIds = currentGroup.weeklyRsvpIds || [];
  const weeklyRsvpRoles = currentGroup.weeklyRsvpRoles || {};
  const isCurrentUserRsvpd = firebaseUser ? weeklyRsvpIds.includes(firebaseUser.uid) : false;

  const isOwner = isGroupOwner(currentGroup, firebaseUser);
  const isMod = isGroupAdmin(currentGroup, firebaseUser);
  const canManageList = isOwner || isMod;

  const handleCopyCode = () => {
    if (!currentGroup.code) return;
    navigator.clipboard.writeText(currentGroup.code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleToggleMyRsvp = () => {
    if (!firebaseUser) return;
    const myCard = groupCards[firebaseUser.uid];
    const isGK = myCard?.position === 'GOL' || myCard?.isGK;

    if (!isCurrentUserRsvpd && isGK) {
      // Prompt role selection for GK
      setShowRoleSelectUserId(firebaseUser.uid);
      return;
    }

    toggleWeeklyRsvp(firebaseUser.uid);
  };

  const handleConfirmWithRole = (userId: string, role: 'GOL' | 'LINHA') => {
    toggleWeeklyRsvp(userId, role);
    setShowRoleSelectUserId(null);
  };

  const handleClearList = async () => {
    await clearWeeklyRsvps();
    setShowClearConfirm(false);
  };

  // Group stats calculations
  const totalMatches = matches.length;
  const totalMembers = currentGroup.memberIds?.length || 0;
  const lastMatch = matches[0];

  const latestFinalizedMatch = useMemo(() => {
    return (matches || []).find((m) => Boolean(m.mvpFinalized || m.mvpVotingClosed) && m.motmWinners && m.motmWinners.length > 0) || null;
  }, [matches]);

  const isLatestMatchVotingOpen = useMemo(() => {
    if (!lastMatch) return false;
    if (lastMatch.isImprovised || lastMatch.matchType === 'improvised') return false;
    return !lastMatch.mvpFinalized && !lastMatch.mvpVotingClosed;
  }, [lastMatch]);

  // Compute Top 3 of the week (Craques da Partida) - STRICTLY FINALIZED
  const top3WeekCraques = useMemo(() => {
    // Se a última partida ainda está com votação em andamento, NÃO revela nem antecipa os 3 Melhores
    if (isLatestMatchVotingOpen) {
      return [];
    }

    const matchToUse = latestFinalizedMatch;
    if (!matchToUse || !matchToUse.motmWinners || matchToUse.motmWinners.length === 0) {
      return [];
    }

    const candidates: Array<{ userId: string; points: number }> = [];
    matchToUse.motmWinners.slice(0, 3).forEach((id, idx) => {
      candidates.push({ userId: id, points: idx === 0 ? 5 : idx === 1 ? 3 : 1 });
    });

    return candidates;
  }, [isLatestMatchVotingOpen, latestFinalizedMatch]);

  // Compute Surprise Winner for the week - STRICTLY FINALIZED
  const weekSurpriseWinner = useMemo(() => {
    if (isLatestMatchVotingOpen) {
      return null;
    }
    const matchToUse = latestFinalizedMatch;
    if (matchToUse?.surpriseWinner) {
      return matchToUse.surpriseWinner;
    }
    if (matchToUse?.surpriseRewardedUserId) {
      return matchToUse.surpriseRewardedUserId;
    }
    return null;
  }, [isLatestMatchVotingOpen, latestFinalizedMatch]);

  const weekSurprisePlayer = useMemo(() => {
    if (!weekSurpriseWinner || weekSurpriseWinner === 'none') return null;
    const profile = groupMembers[weekSurpriseWinner];
    const card = groupCards[weekSurpriseWinner];
    if (!profile && !card) return null;
    return {
      userId: weekSurpriseWinner,
      name: profile?.nick || profile?.name || 'Craque Surpresa',
      profile,
      card,
      ovr: card ? calculateOVR(card, stats) : 78,
      pos: card?.position || (card?.isGK ? 'GOL' : 'MEI')
    };
  }, [weekSurpriseWinner, groupMembers, groupCards, stats]);

  // Seleção TOTW ativa para o Painel: sempre alinhada com a mais recente publicada ou atualizada
  const dashboardTotwRecord = useMemo(() => {
    const candidates = [
      ...(currentGroup?.totwHistory || []),
      ...(currentGroup?.currentTotw ? [currentGroup.currentTotw] : [])
    ].filter(
      (h) =>
        (h.winners && h.winners.length > 0) ||
        (h.lineup?.slots && Object.values(h.lineup.slots).some(Boolean))
    );

    if (candidates.length === 0) return currentGroup?.currentTotw || null;

    // Ordena decrescente para que a rodada mais alta e recente seja sempre a exibida
    const sorted = [...candidates].sort((a, b) => {
      const rA = a.round || 0;
      const rB = b.round || 0;
      if (rB !== rA) return rB - rA;
      return (b.publishedAt || 0) - (a.publishedAt || 0);
    });

    return sorted[0];
  }, [currentGroup?.currentTotw, currentGroup?.totwHistory]);

  return (
    <div className="flex-1 w-full max-w-7xl mx-auto space-y-6 animate-fadeIn pb-12">
      {/* 1. TOP HEADER: BIG HIGHLIGHTED GROUP NAME & CODE */}
      <div className="text-center pt-1 pb-2 space-y-1.5">
        <div className="inline-flex items-center gap-2 px-3 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/25 text-amber-300 text-[11px] font-bold uppercase tracking-wider">
          <Shield className="w-3 h-3 text-amber-400" />
          Clube Oficial Futsabadão • PAINEL
        </div>

        <h1 className="font-display text-3xl sm:text-5xl md:text-6xl font-black uppercase tracking-wider bg-gradient-to-r from-amber-100 via-amber-300 to-amber-500 bg-clip-text text-transparent drop-shadow-[0_4px_25px_rgba(217,178,76,0.35)]">
          {currentGroup.name}
        </h1>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-0.5">
          <button
            type="button"
            onClick={handleCopyCode}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-stone-900/90 hover:bg-stone-800 border border-amber-500/30 text-[11px] font-mono font-bold text-amber-200 transition-all active:scale-95 shadow-sm"
            title="Clique para copiar código de convite"
          >
            <Share2 className="w-3 h-3 text-amber-400" />
            CÓDIGO: <span className="text-white tracking-widest">{currentGroup.code}</span>
            {copiedCode && <span className="text-emerald-400 text-[10px] ml-1 font-sans font-semibold">Copiado!</span>}
          </button>

          <span className="text-stone-500 text-xs">•</span>
          <span className="text-stone-400 text-xs font-semibold flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-stone-400" /> {totalMembers} Atletas Cadastrados
          </span>
        </div>
      </div>

      {/* PENDING VOTES NOTIFICATION BANNER (DIA DE RACHA) */}
      {pendingVotesNotice && (pendingVotesNotice.hasPendingMvp || pendingVotesNotice.hasPendingTotw) && (
        <div className="p-3.5 sm:p-4 rounded-3xl bg-gradient-to-r from-amber-500/20 via-stone-900/95 to-stone-950 border-2 border-amber-400/50 shadow-xl shadow-amber-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 relative overflow-hidden">
          <div className="flex items-center gap-3 relative z-10">
            <div className="w-10 h-10 rounded-2xl bg-amber-400 text-stone-950 flex items-center justify-center font-black shrink-0 shadow-md shadow-amber-400/30">
              <Flame className="w-5 h-5 fill-stone-950" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-400 text-stone-950 tracking-wider">
                  Dia de Racha
                </span>
                <span className="text-xs font-black text-amber-300 uppercase tracking-wide">
                  Votação Pendente
                </span>
              </div>
              <p className="text-xs text-stone-300 mt-0.5">
                Você ainda não registrou seus votos de{' '}
                {pendingVotesNotice.hasPendingMvp && pendingVotesNotice.hasPendingTotw
                  ? 'Melhores da Partida e Seleção da Semana (TOTW)'
                  : pendingVotesNotice.hasPendingMvp
                  ? 'Melhores da Partida (MVP)'
                  : 'Seleção da Semana (TOTW)'}
                . Seu voto consagra os craques da rodada!
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenVotingReminder}
            className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-display text-xs font-black uppercase tracking-wider transition-all shadow-md shadow-amber-400/25 flex items-center justify-center gap-1.5 shrink-0 self-start sm:self-auto active:scale-95 relative z-10"
          >
            <span>Votar Agora</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 2. MAIN GRID: LEFT (COMPACT FUT DA SEMANA BOX) + RIGHT (LARGE TOTW 1-2-2-2 FORMATION PITCH) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        
        {/* === LEFT COLUMN: COMPACT FUT DA SEMANA BOX === */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-stone-950/85 backdrop-blur-xl border border-amber-500/30 rounded-3xl p-4 sm:p-5 shadow-2xl shadow-black/60 relative overflow-hidden">
            {/* Ambient gold glow */}
            <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

            {/* Header of Candidacy Box with Title and Side-by-Side Smaller Clear Box */}
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5">
                  <Flame className="w-4 h-4 text-amber-400 animate-pulse" />
                  <h2 className="font-display text-lg sm:text-xl font-black uppercase tracking-wide text-white">
                    FUT DA SEMANA
                  </h2>
                </div>
                <p className="text-[11px] text-stone-400">
                  Confirme sua presença para a próxima rodada
                </p>
              </div>

              {/* Compact Box / Button to CLEAR the list manually */}
              {canManageList && (
                <button
                  type="button"
                  onClick={() => setShowClearConfirm(true)}
                  className="group relative flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-950/40 hover:bg-red-900/60 border border-red-500/30 text-red-300 text-[10px] font-bold transition-all active:scale-95 shadow-sm shrink-0"
                  title="Limpar lista de confirmados"
                >
                  <RotateCcw className="w-3 h-3 text-red-400 group-hover:-rotate-90 transition-transform duration-300" />
                  <span>ZERAR</span>
                </button>
              )}
            </div>

            {/* Attendance Status Bar & Count - Limit 18 */}
            <div className="my-3 p-2.5 rounded-xl bg-stone-900/80 border border-white/5 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block">
                  Presença no Racha {weeklyRsvpIds.length > 18 ? `(Excedido pelo Criador)` : `(Máx. 18)`}
                </span>
                <div className="flex items-baseline gap-1.5">
                  <span className="font-display text-2xl font-black text-amber-400">
                    {weeklyRsvpIds.length}
                  </span>
                  <span className="text-xs text-stone-400 font-bold">
                    / 18 confirmados
                  </span>
                </div>
              </div>

              <div className="text-right flex flex-col items-end gap-1">
                <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                  weeklyRsvpIds.length > 18
                    ? 'bg-purple-500/20 border border-purple-500/40 text-purple-300'
                    : weeklyRsvpIds.length === 18
                    ? 'bg-red-500/20 border border-red-500/40 text-red-300'
                    : weeklyRsvpIds.length >= 12
                    ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-300'
                    : 'bg-amber-500/15 border border-amber-500/30 text-amber-300'
                }`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${
                    weeklyRsvpIds.length > 18
                      ? 'bg-purple-400 animate-pulse'
                      : weeklyRsvpIds.length === 18
                      ? 'bg-red-400'
                      : weeklyRsvpIds.length >= 12
                      ? 'bg-emerald-400 animate-ping'
                      : 'bg-amber-400'
                  }`} />
                  {weeklyRsvpIds.length > 18
                    ? `Lista Estendida (${weeklyRsvpIds.length} - Criador)`
                    : weeklyRsvpIds.length === 18
                    ? 'Lista Lotada (18/18)'
                    : weeklyRsvpIds.length >= 12
                    ? 'Quórum Completo'
                    : `${18 - weeklyRsvpIds.length} vagas restantes`}
                </span>

                <button
                  type="button"
                  onClick={() => onNavigateTab('proxima')}
                  className="text-[10px] font-black text-amber-400 hover:text-amber-300 flex items-center gap-1 uppercase tracking-wider mt-0.5"
                >
                  Ir p/ Próxima Partida ➔
                </button>
              </div>
            </div>

            {/* CANDIDATE / RSVP MAIN TOGGLE BUTTON FOR LOGGED USER */}
            {firebaseUser && (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    handleToggleMyRsvp();
                  }}
                  disabled={!isCurrentUserRsvpd && weeklyRsvpIds.length >= 18 && !isOwner}
                  className={`w-full py-3 px-4 rounded-xl font-display text-sm font-black uppercase tracking-wider transition-all duration-200 flex items-center justify-center gap-2 shadow-lg active:scale-[0.98] ${
                    isCurrentUserRsvpd
                      ? 'bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 text-white border border-emerald-400/40 shadow-emerald-950/50'
                      : weeklyRsvpIds.length >= 18 && !isOwner
                      ? 'bg-stone-800 text-stone-500 border border-stone-700 cursor-not-allowed'
                      : weeklyRsvpIds.length >= 18 && isOwner
                      ? 'bg-gradient-to-r from-purple-600 via-indigo-600 to-amber-600 hover:brightness-110 text-white border border-purple-400/50 shadow-purple-500/20'
                      : 'bg-gradient-to-r from-amber-400 via-amber-500 to-amber-600 hover:brightness-110 text-stone-950 border border-amber-300/50 shadow-amber-500/20'
                  }`}
                >
                  {isCurrentUserRsvpd ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-200" />
                      <span>PRESENÇA CONFIRMADA! (Sair)</span>
                    </>
                  ) : weeklyRsvpIds.length >= 18 && !isOwner ? (
                    <>
                      <Users className="w-4 h-4" />
                      <span>LISTA LOTADA (18/18)</span>
                    </>
                  ) : weeklyRsvpIds.length >= 18 && isOwner ? (
                    <>
                      <UserCheck className="w-4 h-4" />
                      <span>ENTRAR ALÉM DOS 18 (CRIADOR) 👑</span>
                    </>
                  ) : (
                    <>
                      <UserCheck className="w-4 h-4" />
                      <span>QUERO JOGAR NO PRÓXIMO FUT ⚽</span>
                    </>
                  )}
                </button>

                {/* Quick GK Role Switcher for Current User if RSVP'd and is GK */}
                {isCurrentUserRsvpd && (() => {
                  const myCard = groupCards[firebaseUser.uid];
                  const isGK = myCard?.position === 'GOL' || myCard?.isGK;
                  if (!isGK) return null;
                  const currentRole = weeklyRsvpRoles[firebaseUser.uid] || 'GOL';
                  const gkOvr = myCard ? calculateOVR(myCard, stats, 'GOL') : 75;
                  const lineOvr = myCard ? calculateOVR(myCard, stats, 'LINHA') : 70;
                  const secPos = myCard?.secondaryPosition || 'MEI';

                  return (
                    <div className="p-2.5 rounded-xl bg-stone-900/90 border border-amber-500/30 flex items-center justify-between text-xs animate-fadeIn">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-stone-400">Sua função nesta partida:</span>
                        <span className={`px-2 py-0.5 rounded-full font-bold text-[11px] ${
                          currentRole === 'GOL' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40' : 'bg-blue-500/20 text-blue-300 border border-blue-500/40'
                        }`}>
                          {currentRole === 'GOL' ? `🧤 Gol (OVR ${gkOvr})` : `⚽ Linha - ${secPos} (OVR ${lineOvr})`}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setWeeklyRsvpRole(firebaseUser.uid, currentRole === 'GOL' ? 'LINHA' : 'GOL')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 hover:text-amber-300 text-[10px] font-bold transition-all border border-white/5 active:scale-95"
                      >
                        <ArrowLeftRight className="w-3 h-3 text-amber-400" />
                        Alternar
                      </button>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* CONFIRMED PLAYERS LIST - COMPACT */}
            <div className="mt-4 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-stone-400 px-1">
                <span>Lista de Presença ({weeklyRsvpIds.length} / 18)</span>
                {(weeklyRsvpIds.length < 18 || isOwner) && (
                  <button
                    type="button"
                    onClick={() => setShowAddMemberModal(true)}
                    className="text-amber-400 hover:text-amber-300 flex items-center gap-1 font-semibold normal-case text-[11px] transition-colors"
                  >
                    <Plus className="w-3 h-3" /> {isOwner && weeklyRsvpIds.length >= 18 ? 'Adicionar (Criador)' : 'Adicionar colega'}
                  </button>
                )}
              </div>

              {weeklyRsvpIds.length === 0 ? (
                <div className="py-6 text-center bg-stone-900/40 rounded-xl border border-dashed border-stone-800 text-stone-500 text-xs">
                  <Users className="w-6 h-6 mx-auto mb-1 text-stone-600" />
                  Nenhum jogador confirmou ainda.
                  <br />
                  <span className="text-amber-400/80 font-semibold text-[11px]">Seja o primeiro a se candidatar!</span>
                </div>
              ) : (
                <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1 custom-scrollbar">
                  {weeklyRsvpIds.map((uId, idx) => {
                    const profile = groupMembers[uId];
                    const card = groupCards[uId];
                    const isGK = card?.position === 'GOL' || card?.isGK;
                    const activeRole = weeklyRsvpRoles[uId] || (isGK ? 'GOL' : 'LINHA');
                    const effectiveCard = getEffectivePlayerCard(card, activeRole);
                    const ovr = effectiveCard ? calculateOVR(effectiveCard, stats, activeRole) : 75;
                    const pos = effectiveCard?.position || (isGK && activeRole === 'LINHA' ? (card?.secondaryPosition || 'MEI') : 'MEI');
                    const name = profile?.name || profile?.nick || `Jogador #${idx + 1}`;
                    const isSelf = firebaseUser?.uid === uId;

                    return (
                      <div
                        key={uId}
                        className={`flex items-center justify-between p-2 rounded-xl border transition-all ${
                          isSelf
                            ? 'bg-amber-500/10 border-amber-500/40'
                            : 'bg-stone-900/60 hover:bg-stone-900 border-white/5'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[10px] font-mono font-bold text-stone-500 w-4 text-right">
                            {idx + 1}.
                          </span>

                          <div className="w-6 h-6 rounded-full overflow-hidden border border-amber-400/40 bg-stone-800 flex items-center justify-center shrink-0">
                            {card?.photo || profile?.photo ? (
                              <img
                                src={card?.photo || profile?.photo}
                                alt={name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span className="text-[10px] font-bold text-amber-300">
                                {name.slice(0, 2).toUpperCase()}
                              </span>
                            )}
                          </div>

                          <div className="min-w-0">
                            <div className="flex items-center gap-1">
                              <span className="text-xs font-bold text-stone-200 truncate">
                                {name}
                              </span>
                              {isSelf && (
                                <span className="text-[9px] font-bold uppercase tracking-wider text-amber-400 bg-amber-400/10 px-1 py-0.2 rounded">
                                  Você
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 text-[10px] text-stone-400">
                              <span className={isGK && activeRole === 'LINHA' ? 'text-blue-300 font-semibold' : ''}>
                                {pos} • OVR {ovr}
                              </span>
                              {isGK && (
                                <span className={`px-1 py-0.2 rounded text-[9px] font-bold ${
                                  activeRole === 'GOL' ? 'bg-amber-500/20 text-amber-300' : 'bg-blue-500/20 text-blue-300'
                                }`}>
                                  {activeRole === 'GOL' ? '🧤 Gol' : '⚽ Linha'}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {/* Switch GK role button for self or admin */}
                          {isGK && (isSelf || canManageList) && (
                            <button
                              type="button"
                              onClick={() => setWeeklyRsvpRole(uId, activeRole === 'GOL' ? 'LINHA' : 'GOL')}
                              className="p-1 rounded-lg text-stone-400 hover:text-amber-300 hover:bg-stone-800 transition-all text-[10px] font-bold flex items-center gap-0.5"
                              title={`Alternar para ${activeRole === 'GOL' ? 'Linha' : 'Gol'}`}
                            >
                              <ArrowLeftRight className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {/* Remove from list button (for self or mods) */}
                          {(isSelf || canManageList) && (
                            <button
                              type="button"
                              onClick={() => toggleWeeklyRsvp(uId)}
                              className="p-1 rounded-lg text-stone-500 hover:text-red-400 hover:bg-red-500/10 transition-all"
                              title="Remover da lista"
                            >
                              <UserX className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Quick Action: Send confirmed to Match Draft */}
            {weeklyRsvpIds.length >= 4 && (
              <button
                type="button"
                onClick={() => onNavigateTab('proxima')}
                className="mt-3 w-full py-2 px-3 rounded-xl bg-stone-900 hover:bg-stone-800 border border-amber-500/30 text-amber-300 text-[11px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all"
              >
                <span>Montar Times com os {weeklyRsvpIds.length} Confirmados</span>
                <ArrowRight className="w-3 h-3 text-amber-400" />
              </button>
            )}
          </div>

          {/* === NOTIFICAÇÕES DE PARTIDA (LEMBRETES PUSH MOCK) === */}
          <MatchNotificationsSection
            onOpenVotingReminder={onOpenVotingReminder}
            pendingVotesNotice={pendingVotesNotice}
          />

          {/* === BOX 1 (RED RECTANGLE): 3 MELHORES DESSA SEMANA (TOTW) === */}
          <div className="bg-stone-950/85 backdrop-blur-xl border border-amber-500/30 rounded-3xl p-4 sm:p-5 shadow-2xl shadow-black/60 relative overflow-hidden space-y-3.5">
            {/* Ambient gold glow */}
            <div className="absolute -top-12 -right-12 w-36 h-36 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center text-stone-950 shadow-md shadow-amber-500/20">
                  <Trophy className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-black uppercase tracking-wider text-amber-300">
                    3 Melhores da Semana (TOTW)
                  </h3>
                  <p className="text-[10px] text-stone-400">
                    Pódio oficial eleito pela galera
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onNavigateTab('totw')}
                className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-[10px] font-bold uppercase tracking-wider transition-all flex items-center gap-1 active:scale-95"
              >
                <span>Votação</span>
                <ArrowRight className="w-3 h-3 text-amber-400" />
              </button>
            </div>

            {isLatestMatchVotingOpen ? (
              <div className="py-6 px-4 text-center bg-stone-900/40 rounded-2xl border border-dashed border-amber-500/30 space-y-1.5">
                <Clock className="w-6 h-6 text-amber-400 mx-auto animate-pulse mb-1" />
                <p className="text-xs font-bold text-amber-200 uppercase tracking-wide">
                  Votação em Andamento
                </p>
                <p className="text-[11px] text-stone-400 max-w-sm mx-auto">
                  Os 3 Melhores da Partida serão revelados e consagrados após o encerramento da apuração.
                </p>
              </div>
            ) : top3WeekCraques.length === 0 ? (
              <div className="py-6 text-center bg-stone-900/40 rounded-2xl border border-dashed border-stone-800 text-stone-400 text-xs">
                Aguardando finalização da votação da rodada
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2 sm:gap-2.5 pt-0.5">
                {top3WeekCraques.map((item, idx) => {
                  const u = groupMembers[item.userId];
                  const c = groupCards[item.userId];
                  const ovr = c ? calculateOVR(c, stats) : 75;
                  const pos = c?.position || (c?.isGK ? 'GOL' : 'MEI');
                  const name = u?.nick || u?.name || `Craque #${idx + 1}`;
                  const isGold = idx === 0;
                  const isSilver = idx === 1;
                  const isBronze = idx === 2;

                  return (
                    <div
                      key={item.userId}
                      onClick={() => onOpenCard && onOpenCard(item.userId)}
                      className={`group relative p-2.5 rounded-2xl border flex flex-col items-center text-center transition-all cursor-pointer select-none active:scale-95 ${
                        isGold
                          ? 'bg-gradient-to-b from-amber-500/15 to-stone-900/90 border-amber-400/50 hover:border-amber-300 hover:shadow-lg hover:shadow-amber-500/20'
                          : isSilver
                          ? 'bg-gradient-to-b from-slate-400/10 to-stone-900/90 border-slate-400/40 hover:border-slate-300 hover:shadow-lg hover:shadow-slate-400/20'
                          : 'bg-gradient-to-b from-amber-700/10 to-stone-900/90 border-amber-700/40 hover:border-amber-600 hover:shadow-lg hover:shadow-amber-700/20'
                      }`}
                    >
                      {/* Rank Medal Badge */}
                      <div className="mb-1.5 flex items-center justify-center">
                        <span
                          className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                            isGold
                              ? 'bg-amber-400 text-stone-950 shadow-sm shadow-amber-400/50 ring-1 ring-amber-300'
                              : isSilver
                              ? 'bg-slate-300 text-stone-950 shadow-sm'
                              : 'bg-amber-700 text-amber-100 shadow-sm'
                          }`}
                        >
                          {isGold ? '🥇 1º' : isSilver ? '🥈 2º' : '🥉 3º'}
                        </span>
                      </div>

                      {/* Photo Avatar */}
                      <div className="relative mb-1.5">
                        <div
                          className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full overflow-hidden border-2 transition-transform group-hover:scale-105 ${
                            isGold
                              ? 'border-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.5)]'
                              : isSilver
                              ? 'border-slate-300 shadow-[0_0_10px_rgba(203,213,225,0.4)]'
                              : 'border-amber-600 shadow-[0_0_10px_rgba(180,83,9,0.4)]'
                          }`}
                        >
                          {c?.photo || u?.photo ? (
                            <img
                              src={c?.photo || u?.photo}
                              alt={name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full bg-stone-800 flex items-center justify-center font-bold text-xs text-amber-300">
                              {name.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                        </div>
                        {isGold && (
                          <div className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-amber-400 text-stone-950 flex items-center justify-center shadow">
                            <Crown className="w-3 h-3 text-stone-950" />
                          </div>
                        )}
                      </div>

                      {/* Player Name */}
                      <span className="text-xs font-black text-stone-100 truncate w-full group-hover:text-amber-300 transition-colors">
                        {name}
                      </span>

                      {/* Position & OVR */}
                      <div className="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-black/50 border border-white/5 text-[9px] font-bold">
                        <span className="text-stone-300">{pos}</span>
                        <span className="text-amber-400 font-extrabold">{ovr}</span>
                      </div>

                      {/* Points / MVP Votes */}
                      {item.points > 0 && (
                        <span className="mt-1 text-[9px] font-semibold text-stone-400">
                          {item.points} {item.points === 1 ? 'pt' : 'pts'}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* === BOX 2 (PURPLE RECTANGLE BELOW): A SURPRESA DO JOGO === */}
          <div className="bg-gradient-to-br from-[#1b072e]/90 via-[#0e031c]/95 to-black border border-fuchsia-500/40 rounded-3xl p-4 sm:p-5 shadow-2xl shadow-fuchsia-950/40 relative overflow-hidden space-y-3">
            {/* Cosmic ambient light */}
            <div className="absolute -bottom-10 -right-10 w-32 h-32 bg-fuchsia-500/15 rounded-full blur-3xl pointer-events-none" />

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-fuchsia-500 to-purple-700 flex items-center justify-center text-white shadow-md shadow-fuchsia-500/25">
                  <Sparkles className="w-4 h-4 text-fuchsia-100 animate-pulse" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-black uppercase tracking-wider text-fuchsia-200">
                    A Surpresa do Jogo
                  </h3>
                  <p className="text-[10px] text-fuchsia-400/80">
                    Carta Especial • Ametista Cósmica
                  </p>
                </div>
              </div>

              <span className="text-[9px] font-black uppercase tracking-widest text-fuchsia-300 bg-fuchsia-950/80 px-2 py-0.5 rounded-full border border-fuchsia-500/30">
                Especial
              </span>
            </div>

            {weekSurpriseWinner === 'none' ? (
              <div className="p-3.5 rounded-2xl bg-purple-950/30 border border-fuchsia-500/20 text-center">
                <p className="text-xs font-bold text-fuchsia-200">Sem Surpresas Nesta Rodada</p>
                <p className="text-[10px] text-stone-400 mt-0.5">
                  A votação concluiu que a rodada correu no padrão habitual
                </p>
              </div>
            ) : weekSurprisePlayer ? (
              <div
                onClick={() => onOpenCard && onOpenCard(weekSurprisePlayer.userId)}
                className="group p-3 rounded-2xl bg-gradient-to-r from-fuchsia-950/50 via-[#18032d]/60 to-purple-950/50 border border-fuchsia-500/35 hover:border-fuchsia-400/70 transition-all cursor-pointer flex items-center justify-between shadow-lg active:scale-95"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative">
                    <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-fuchsia-400 shadow-[0_0_15px_rgba(217,70,239,0.6)] group-hover:scale-105 transition-transform">
                      {weekSurprisePlayer.card?.photo || weekSurprisePlayer.profile?.photo ? (
                        <img
                          src={weekSurprisePlayer.card?.photo || weekSurprisePlayer.profile?.photo}
                          alt={weekSurprisePlayer.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full bg-purple-950 flex items-center justify-center font-bold text-xs text-fuchsia-200">
                          {weekSurprisePlayer.name.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                    </div>
                    <div className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-fuchsia-500 text-stone-950 flex items-center justify-center shadow text-[9px]">
                      ✨
                    </div>
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-display text-sm font-black text-white group-hover:text-fuchsia-300 transition-colors truncate">
                        {weekSurprisePlayer.name}
                      </span>
                      <span className="text-[9px] font-bold text-amber-300 bg-amber-500/15 px-1.5 py-0.2 rounded border border-amber-500/30 shrink-0">
                        SURPRESA
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] text-fuchsia-300/80 mt-0.5">
                      <span>{weekSurprisePlayer.pos} • OVR {weekSurprisePlayer.ovr}</span>
                      <span>•</span>
                      <span className="text-stone-400">Toque p/ ver carta</span>
                    </div>
                  </div>
                </div>

                <div className="pl-2 shrink-0">
                  <div className="w-8 h-8 rounded-xl bg-fuchsia-900/60 border border-fuchsia-500/40 flex items-center justify-center text-fuchsia-300 group-hover:bg-fuchsia-800 transition-colors">
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-2xl bg-purple-950/30 border border-fuchsia-500/20 flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-fuchsia-200">Votação da Surpresa em Aberto</p>
                  <p className="text-[10px] text-stone-400">Vote no craque que surpreendeu na rodada</p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('totw')}
                  className="px-2.5 py-1 rounded-lg bg-fuchsia-500/20 hover:bg-fuchsia-500/30 border border-fuchsia-400/40 text-fuchsia-200 text-[10px] font-bold uppercase transition-all"
                >
                  Votar
                </button>
              </div>
            )}
          </div>
        </div>

        {/* === RIGHT COLUMN: LARGE TOTW 1-2-2-2 TACTICAL PITCH === */}
        <div className="lg:col-span-7 space-y-4">
          {/* 1-2-2-2 FORMATION TACTICAL PITCH */}
          <TotwPitch1222
            key={`dashboard_totw_${dashboardTotwRecord?.id || 'curr'}_${dashboardTotwRecord?.round || currentGroup.totwRound || 1}_${dashboardTotwRecord?.formation || currentGroup.totwFormation || '1-2-2-2'}_${dashboardTotwRecord?.publishedAt || 0}_${JSON.stringify(dashboardTotwRecord?.lineup?.slots || {})}_${currentGroup.updatedAt || 0}`}
            totwRecord={dashboardTotwRecord}
            onCardClick={(uId) => {
              if (onOpenCard) onOpenCard(uId);
            }}
            onGoToVoting={() => onNavigateTab('totw')}
          />

          {/* COMPACT FUNCTION BUTTONS (Smaller, Slick) */}
          <div className="grid grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => onNavigateTab('jogadores')}
              className="p-2.5 rounded-xl bg-stone-900/90 hover:bg-amber-500/15 border border-white/10 hover:border-amber-500/40 text-left transition-all group shadow-sm"
            >
              <Users className="w-4 h-4 text-amber-400 mb-0.5 group-hover:scale-110 transition-transform" />
              <span className="text-[11px] font-bold text-white block truncate">Jogadores & Cartas</span>
              <span className="text-[9px] text-stone-400 block truncate">{totalMembers} cartas</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('proxima')}
              className="p-2.5 rounded-xl bg-stone-900/90 hover:bg-amber-500/15 border border-white/10 hover:border-amber-500/40 text-left transition-all group shadow-sm"
            >
              <Play className="w-4 h-4 text-emerald-400 mb-0.5 group-hover:scale-110 transition-transform" />
              <span className="text-[11px] font-bold text-white block truncate">Próxima Partida</span>
              <span className="text-[9px] text-stone-400 block truncate">Sorteio equilibrado</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('totw')}
              className="p-2.5 rounded-xl bg-stone-900/90 hover:bg-amber-500/15 border border-white/10 hover:border-amber-500/40 text-left transition-all group shadow-sm"
            >
              <Sparkles className="w-4 h-4 text-amber-300 mb-0.5 group-hover:scale-110 transition-transform" />
              <span className="text-[11px] font-bold text-white block truncate">Votação TOTW</span>
              <span className="text-[9px] text-stone-400 block truncate">7 da semana</span>
            </button>
          </div>

          {/* RECENT MATCH SUMMARY */}
          {lastMatch && (
            <div className="bg-stone-950/70 border border-white/10 rounded-2xl p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400">
                  <Trophy className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[9px] font-bold uppercase tracking-wider text-stone-400 block">
                    Última Partida Realizada
                  </span>
                  <span className="text-xs font-bold text-white">
                    {lastMatch.teamAName} {lastMatch.scoreA} x {lastMatch.scoreB} {lastMatch.teamBName}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onNavigateTab('historico')}
                className="px-2.5 py-1 rounded-lg bg-stone-900 hover:bg-stone-800 border border-white/10 text-[11px] font-bold text-amber-300 transition-all shrink-0"
              >
                Histórico
              </button>
            </div>
          )}
        </div>
      </div>

      {/* CONFIRMATION MODAL TO CLEAR LIST */}
      {showClearConfirm && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-stone-950 border border-red-500/40 rounded-3xl p-6 max-w-sm w-full space-y-4 shadow-2xl animate-scaleUp text-center">
            <div className="w-12 h-12 rounded-full bg-red-950/80 border border-red-500/40 flex items-center justify-center mx-auto text-red-400">
              <RotateCcw className="w-6 h-6" />
            </div>

            <div className="space-y-1">
              <h3 className="font-display text-xl font-black uppercase text-white">
                Zerar Lista de Confirmados?
              </h3>
              <p className="text-xs text-stone-400">
                Esta ação vai limpar todos os {weeklyRsvpIds.length} nomes da lista do fut da próxima semana.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowClearConfirm(false)}
                className="py-2.5 px-4 rounded-xl bg-stone-900 hover:bg-stone-800 text-stone-300 text-xs font-bold uppercase transition-all"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleClearList}
                className="py-2.5 px-4 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold uppercase transition-all shadow-lg shadow-red-950"
              >
                Sim, Zerar Lista
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL TO ADD OTHER MEMBERS TO WEEKLY LIST */}
      {showAddMemberModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-stone-950 border border-amber-500/30 rounded-3xl p-6 max-w-md w-full space-y-4 shadow-2xl animate-scaleUp">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h3 className="font-display text-lg font-black uppercase text-white">
                Confirmar Colegas no Fut
              </h3>
              <button
                type="button"
                onClick={() => setShowAddMemberModal(false)}
                className="text-stone-400 hover:text-white text-xs font-bold"
              >
                Fechar
              </button>
            </div>

            <p className="text-xs text-stone-400">
              Selecione os atletas cadastrados no grupo que confirmaram presença:
            </p>

            <div className="max-h-64 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
              {(currentGroup.memberIds || []).map((mId) => {
                const profile = groupMembers[mId];
                const card = groupCards[mId];
                const name = profile?.name || profile?.nick || `Jogador #${mId.slice(0, 4)}`;
                const isConfirmed = weeklyRsvpIds.includes(mId);
                const isGK = card?.position === 'GOL' || card?.isGK;
                const activeRole = weeklyRsvpRoles[mId] || (isGK ? 'GOL' : 'LINHA');
                const gkOvr = card ? calculateOVR(card, stats, 'GOL') : 75;
                const lineOvr = card ? calculateOVR(card, stats, 'LINHA') : 70;
                const secPos = card?.secondaryPosition || 'MEI';

                return (
                  <div
                    key={mId}
                    className={`flex items-center justify-between p-2.5 rounded-xl border transition-all ${
                      isConfirmed
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                        : 'bg-stone-900/60 hover:bg-stone-900 border-white/5 text-stone-300'
                    }`}
                  >
                    <div
                      onClick={() => {
                        if (!isConfirmed && isGK) {
                          setShowRoleSelectUserId(mId);
                        } else {
                          toggleWeeklyRsvp(mId);
                        }
                      }}
                      className="flex items-center gap-2.5 min-w-0 cursor-pointer flex-1"
                    >
                      <div className="w-8 h-8 rounded-full overflow-hidden bg-stone-800 flex items-center justify-center border border-amber-400/30 shrink-0">
                        {card?.photo || profile?.photo ? (
                          <img
                            src={card?.photo || profile?.photo}
                            alt={name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-xs font-bold text-amber-300">
                            {name.slice(0, 2).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <span className="text-xs font-bold truncate block">{name}</span>
                        {isGK ? (
                          <span className="text-[10px] text-amber-400/90 font-mono">
                            🧤 Gol: {gkOvr} | ⚽ Linha ({secPos}): {lineOvr}
                          </span>
                        ) : (
                          <span className="text-[10px] text-stone-400 font-mono">
                            {card?.position || 'MEI'} • OVR {card ? calculateOVR(card, stats) : 75}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 ml-2">
                      {isConfirmed && isGK ? (
                        <button
                          type="button"
                          onClick={() => setWeeklyRsvpRole(mId, activeRole === 'GOL' ? 'LINHA' : 'GOL')}
                          className={`text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-lg border transition-all flex items-center gap-1 ${
                            activeRole === 'GOL'
                              ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 hover:bg-amber-500/30'
                              : 'bg-blue-500/20 text-blue-300 border-blue-500/40 hover:bg-blue-500/30'
                          }`}
                          title="Clique para alternar entre Gol e Linha"
                        >
                          <ArrowLeftRight className="w-2.5 h-2.5" />
                          {activeRole === 'GOL' ? '🧤 Gol' : '⚽ Linha'}
                        </button>
                      ) : null}

                      <button
                        type="button"
                        onClick={() => {
                          if (!isConfirmed && isGK) {
                            setShowRoleSelectUserId(mId);
                          } else {
                            toggleWeeklyRsvp(mId);
                          }
                        }}
                        className={`text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded transition-all ${
                          isConfirmed ? 'bg-emerald-500/30 text-emerald-300 hover:bg-red-500/20 hover:text-red-300' : 'bg-stone-800 hover:bg-amber-500/20 text-stone-400 hover:text-amber-300'
                        }`}
                      >
                        {isConfirmed ? 'Confirmado' : '+ Adicionar'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setShowAddMemberModal(false)}
              className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold uppercase tracking-wider transition-all"
            >
              Concluído
            </button>
          </div>
        </div>
      )}

      {/* MODAL TO CHOOSE GK ROLE (GOL OR LINHA) */}
      {showRoleSelectUserId && (() => {
        const targetUserId = showRoleSelectUserId;
        const targetCard = groupCards[targetUserId];
        const targetProfile = groupMembers[targetUserId];
        const targetName = targetProfile?.nick || targetProfile?.name || 'Goleiro';
        const gkOvr = targetCard ? calculateOVR(targetCard, stats, 'GOL') : 75;
        const lineOvr = targetCard ? calculateOVR(targetCard, stats, 'LINHA') : 70;
        const secPos = targetCard?.secondaryPosition || 'MEI';

        return (
          <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn">
            <div className="bg-stone-950 border border-amber-500/40 rounded-3xl p-6 max-w-md w-full space-y-5 shadow-2xl animate-scaleUp">
              <div className="text-center space-y-1">
                <div className="w-12 h-12 rounded-full bg-amber-500/20 border border-amber-500/50 flex items-center justify-center mx-auto text-amber-300 text-2xl shadow-lg">
                  🧤
                </div>
                <h3 className="font-display text-xl font-black uppercase text-white tracking-wide">
                  Função no Próximo Jogo
                </h3>
                <p className="text-xs text-stone-400">
                  Como <strong className="text-amber-300">{targetName}</strong> vai jogar nesta partida?
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* OPTION 1: NO GOL */}
                <button
                  type="button"
                  onClick={() => handleConfirmWithRole(targetUserId, 'GOL')}
                  className="p-4 rounded-2xl bg-stone-900/90 hover:bg-stone-800 border-2 border-amber-500/50 hover:border-amber-400 text-left transition-all group active:scale-95 shadow-lg"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-2xl">🧤</span>
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-bold border border-amber-500/40">
                      OVR {gkOvr}
                    </span>
                  </div>
                  <h4 className="font-bold text-sm text-white group-hover:text-amber-300">
                    No Gol (GOL)
                  </h4>
                  <p className="text-[11px] text-stone-400 mt-1">
                    Joga como goleiro com a Carta e Stats principais de GOL.
                  </p>
                </button>

                {/* OPTION 2: NA LINHA */}
                <button
                  type="button"
                  onClick={() => handleConfirmWithRole(targetUserId, 'LINHA')}
                  className="p-4 rounded-2xl bg-stone-900/90 hover:bg-stone-800 border-2 border-blue-500/40 hover:border-blue-400 text-left transition-all group active:scale-95 shadow-lg"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-2xl">⚽</span>
                    <span className="px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 text-[10px] font-bold border border-blue-500/40">
                      OVR {lineOvr}
                    </span>
                  </div>
                  <h4 className="font-bold text-sm text-white group-hover:text-blue-300">
                    Na Linha ({secPos})
                  </h4>
                  <p className="text-[11px] text-stone-400 mt-1">
                    Joga na linha com a Carta e Stats provisórios de {secPos}.
                  </p>
                </button>
              </div>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setShowRoleSelectUserId(null)}
                  className="w-full py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-stone-400 hover:text-white text-xs font-bold uppercase tracking-wider transition-all"
                >
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};

