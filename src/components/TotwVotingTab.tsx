import React, { useState, useMemo, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../context/AuthContext';
import { useGroup } from '../context/GroupContext';
import { isGroupOwner, isGroupAdmin } from '../utils/groupPermissions';
import { TotwLineup, calculateOVR, TotwHistoryRecord } from '../types';
import { TOTW_FORMATIONS, getTotwFormation, TotwFormationDef, isPlayerEligibleForTotwRole } from '../data/totwFormations';
import { TotwPitch1222 } from './TotwPitch1222';
import { parseMatchDateToTimestamp, formatMatchDateLabel } from '../lib/periodStats';
import {
  Trophy,
  Award,
  Sparkles,
  CheckCircle2,
  Users,
  Shield,
  Star,
  RotateCcw,
  History,
  Layers,
  ChevronLeft,
  ChevronRight,
  Trash2,
  X,
  ArrowRight
} from 'lucide-react';

interface TotwVotingTabProps {
  onOpenCard?: (userId: string) => void;
  onOpenCardEditor?: (userId: string) => void;
}

export const TotwVotingTab: React.FC<TotwVotingTabProps> = ({ onOpenCard, onOpenCardEditor }) => {
  const {
    currentGroup,
    groupMembers,
    groupCards,
    setTotwFormation,
    publishTotwRound,
    resetTotwRound,
    setTotwRound,
    recoverAndSyncTotsCycle,
    syncTotwEditionToDashboard,
    deleteTotwRound,
    matches
  } = useGroup();
  const { firebaseUser } = useAuth();

  const [publishing, setPublishing] = useState(false);
  const [resettingVote, setResettingVote] = useState(false);
  const [syncingCycle, setSyncingCycle] = useState(false);
  const [syncingDashboard, setSyncingDashboard] = useState(false);
  const [dashboardSyncMessage, setDashboardSyncMessage] = useState<string | null>(null);
  const [adjustingRound, setAdjustingRound] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [showResetConfirmModal, setShowResetConfirmModal] = useState(false);
  const [roundToReset, setRoundToReset] = useState<number | null>(null);
  const [roundToDelete, setRoundToDelete] = useState<number | null>(null);
  const [isDeletingRound, setIsDeletingRound] = useState(false);
  const [deleteRoundMessage, setDeleteRoundMessage] = useState<string | null>(null);
  const [showAdminFinalizeModal, setShowAdminFinalizeModal] = useState(false);
  const [showFormationModal, setShowFormationModal] = useState(false);
  const [confirmedFinalize, setConfirmedFinalize] = useState(false);

  // Sub-tabs: 'pitch' (Seleção Oficial da Semana) vs 'history' (Histórico de Rodadas)
  const [activeTab, setActiveTab] = useState<'pitch' | 'history'>('pitch');

  if (!currentGroup || !firebaseUser) return null;

  const isOwner = isGroupOwner(currentGroup, firebaseUser);
  const isMod = isGroupAdmin(currentGroup, firebaseUser);
  const isAdmin = isOwner || isMod;

  const round = currentGroup.totwRound || 1;
  const cycleWeek = ((round - 1) % 4) + 1;

  // Active TOTW Formation
  const activeFormationId = currentGroup.currentTotw?.formation || currentGroup.totwFormation || '1-2-2-2';
  const formationDef: TotwFormationDef = getTotwFormation(
    activeFormationId,
    currentGroup.totwCustomPositions || currentGroup.currentTotw?.lineup?.customPositions
  );

  // Rotating Gk members list
  const rotatingGkList = currentGroup.rotatingGkUserIds || [];

  const isEligibleForRole = (id: string, role: 'GOL' | 'DEF' | 'MEI' | 'ATA') => {
    return isPlayerEligibleForTotwRole(groupCards[id], role, rotatingGkList.includes(id));
  };

  // Only official matches (Futsal and Fut7 - Campo Fut 11 does not participate in TOTW)
  const officialMatches = useMemo(() => {
    return (matches || []).filter((m) => !m.isImprovised && m.matchType !== 'improvised' && m.gameMode !== 'campo');
  }, [matches]);

  const lastMatch = useMemo(() => {
    if (!officialMatches || officialMatches.length === 0) return null;
    const matchForRound = officialMatches.find((m) => m.totwRound === round || m.matchNumber === round);
    if (matchForRound) return matchForRound;

    const sorted = [...officialMatches].sort((a, b) => {
      const timeA = a.createdAt || (a.date ? new Date(a.date).getTime() : 0);
      const timeB = b.createdAt || (b.date ? new Date(b.date).getTime() : 0);
      return timeB - timeA;
    });
    return sorted[0] || null;
  }, [officialMatches, round]);

  const lastMatchParticipants = useMemo(() => {
    if (!lastMatch) {
      return currentGroup.weeklyRsvpIds && currentGroup.weeklyRsvpIds.length > 0
        ? currentGroup.weeklyRsvpIds
        : currentGroup.memberIds || [];
    }
    return Array.from(
      new Set([
        ...(lastMatch.teamA || []),
        ...(lastMatch.teamB || []),
        ...(lastMatch.bench || []),
        ...(lastMatch.events || []).map((e) => e.userId)
      ])
    ).filter(Boolean);
  }, [lastMatch, currentGroup.weeklyRsvpIds, currentGroup.memberIds]);

  const memberIds = lastMatchParticipants.length > 0 ? lastMatchParticipants : (currentGroup.memberIds || []);

  // Compiled TOTW editions (current + historical records + past matches, excluding Fut 11)
  const compiledTotwEditions = useMemo(() => {
    const editionsMap = new Map<string, {
      id: string;
      round: number;
      dateLabel: string;
      publishedAt: number;
      formation: string;
      isLatest: boolean;
      winnersCount: number;
      record: TotwHistoryRecord;
    }>();

    const chronoMatches = matches && Array.isArray(matches)
      ? [...matches]
          .filter((m) => !m.isImprovised && m.matchType !== 'improvised' && m.gameMode !== 'campo')
          .sort((a, b) => {
            const timeA = parseMatchDateToTimestamp(a.date, a.createdAt);
            const timeB = parseMatchDateToTimestamp(b.date, b.createdAt);
            if (timeA !== timeB) return timeA - timeB;
            return a.createdAt - b.createdAt;
          })
      : [];

    const getLinkedMatch = (rNum: number): import('../types').MatchRecord | undefined => {
      let m = chronoMatches.find((item) => item.totwRound === rNum);
      if (m) return m;
      m = chronoMatches.find((item) => item.matchNumber === rNum);
      if (m) return m;
      if (chronoMatches[rNum - 1]) return chronoMatches[rNum - 1];
      return undefined;
    };

    const getRoundDateLabel = (rNum: number, fallbackPubAt?: number, matchRec?: import('../types').MatchRecord): string => {
      if (matchRec?.date) {
        return formatMatchDateLabel(matchRec.date, matchRec.createdAt);
      }
      if (fallbackPubAt) {
        return new Date(fallbackPubAt).toLocaleDateString('pt-BR');
      }
      return 'Data a definir';
    };

    const getRoundTimestamp = (rNum: number, fallbackPubAt?: number, matchRec?: import('../types').MatchRecord): number => {
      if (matchRec) {
        return parseMatchDateToTimestamp(matchRec.date, matchRec.totwAwardedAt || matchRec.createdAt);
      }
      return fallbackPubAt || Date.now();
    };

    // 1. Current TOTW if exists
    if (currentGroup?.currentTotw) {
      const rec = currentGroup.currentTotw;
      const rNum = rec.round || currentGroup.totwRound || 1;
      const key = `round_${rNum}`;
      const linkedMatch = getLinkedMatch(rNum);
      const pubAt = getRoundTimestamp(rNum, rec.publishedAt, linkedMatch);
      const dateLabel = getRoundDateLabel(rNum, pubAt, linkedMatch);
      editionsMap.set(key, {
        id: rec.id || `totw_curr_${rNum}`,
        round: rNum,
        dateLabel,
        publishedAt: pubAt,
        formation: rec.formation || currentGroup.totwFormation || '1-2-2-2',
        isLatest: false,
        winnersCount: rec.winners?.length || Object.keys(rec.lineup?.slots || {}).length || 7,
        record: rec
      });
    }

    // 2. Saved totwHistory array from group
    if (currentGroup?.totwHistory && Array.isArray(currentGroup.totwHistory)) {
      currentGroup.totwHistory.forEach((hist) => {
        const rNum = hist.round;
        const key = `round_${rNum}`;
        const linkedMatch = getLinkedMatch(rNum);
        const pubAt = getRoundTimestamp(rNum, hist.publishedAt, linkedMatch);
        const dateLabel = getRoundDateLabel(rNum, pubAt, linkedMatch);
        if (!editionsMap.has(key)) {
          editionsMap.set(key, {
            id: hist.id || `totw_hist_${rNum}`,
            round: rNum,
            dateLabel,
            publishedAt: pubAt,
            formation: hist.formation || '1-2-2-2',
            isLatest: false,
            winnersCount: hist.winners?.length || Object.keys(hist.lineup?.slots || {}).length || 7,
            record: hist
          });
        } else {
          const existing = editionsMap.get(key)!;
          existing.dateLabel = dateLabel;
          existing.publishedAt = pubAt;
          if (hist.lineup?.slots || (hist.publishedAt || 0) >= (existing.publishedAt || 0)) {
            existing.record = hist;
            existing.formation = hist.formation || existing.formation;
            existing.winnersCount = hist.winners?.length || Object.keys(hist.lineup?.slots || {}).length || existing.winnersCount;
          }
        }
      });
    }

    // 3. Past matches with totwWinners
    if (chronoMatches.length > 0) {
      chronoMatches.forEach((m, idx) => {
        if (m.isImprovised || m.matchType === 'improvised') return;
        const mRound = m.totwRound || m.matchNumber || (idx + 1);
        const key = `round_${mRound}`;
        const pubAt = getRoundTimestamp(mRound, m.totwAwardedAt || m.createdAt, m);
        const dateLabel = getRoundDateLabel(mRound, pubAt, m);

        const defaultFormation = '1-2-2-2';
        const defaultFormDef = getTotwFormation(defaultFormation);
        const slots: Record<string, string> = {};

        const winners = m.totwWinners && m.totwWinners.length >= 7 ? m.totwWinners : [];
        if (winners.length < 7) return;

        winners.forEach((wId, wIdx) => {
          if (defaultFormDef.slots[wIdx]) {
            slots[defaultFormDef.slots[wIdx].id] = wId;
          }
        });

        if (!editionsMap.has(key)) {
          const synthRecord: TotwHistoryRecord = {
            id: `match_${m.id}_totw`,
            round: mRound,
            formation: defaultFormation,
            publishedAt: pubAt,
            lineup: {
              formation: defaultFormation,
              slots
            },
            winners,
            votesCount: 7
          };

          editionsMap.set(key, {
            id: synthRecord.id,
            round: mRound,
            dateLabel,
            publishedAt: pubAt,
            formation: defaultFormation,
            isLatest: false,
            winnersCount: winners.length,
            record: synthRecord
          });
        }
      });
    }

    const list = Array.from(editionsMap.values());
    list.sort((a, b) => {
      if (b.round !== a.round) return b.round - a.round;
      return (b.publishedAt || 0) - (a.publishedAt || 0);
    });

    list.forEach((item, index) => {
      item.isLatest = index === 0;
    });

    return list;
  }, [currentGroup?.currentTotw, currentGroup?.totwHistory, currentGroup?.totwFormation, currentGroup?.totwRound, matches]);

  const [selectedEditionId, setSelectedEditionId] = useState<string>('latest');

  const activeEdition = useMemo(() => {
    if (compiledTotwEditions.length === 0) return null;
    if (selectedEditionId === 'latest') return compiledTotwEditions[0];
    return compiledTotwEditions.find((e) => e.id === selectedEditionId) || compiledTotwEditions[0];
  }, [compiledTotwEditions, selectedEditionId]);

  const isViewingPastEdition = Boolean(
    activeEdition && compiledTotwEditions.length > 1 && activeEdition.id !== compiledTotwEditions[0]?.id
  );

  const activeTotwRecord = activeEdition?.record || currentGroup?.currentTotw || null;
  const activeDisplayFormationId = activeTotwRecord?.formation || activeFormationId;
  const activeDisplayFormationDef = getTotwFormation(
    activeDisplayFormationId,
    activeTotwRecord?.lineup?.customPositions || (isViewingPastEdition ? undefined : currentGroup.totwCustomPositions)
  );

  // Lineup for Admin Finalize / Publish
  const getMostVotedLineup = (): TotwLineup => {
    if (currentGroup.currentTotw?.lineup?.slots && Object.keys(currentGroup.currentTotw.lineup.slots).length >= 7) {
      return currentGroup.currentTotw.lineup;
    }

    const adminSlots: Record<string, string> = {};
    const usedUserIds = new Set<string>();

    formationDef.slots.forEach((slot) => {
      const candidates = memberIds
        .filter((id) => !usedUserIds.has(id) && isEligibleForRole(id, slot.role))
        .sort((a, b) => {
          const cardA = groupCards[a];
          const cardB = groupCards[b];
          const ovrA = cardA ? calculateOVR(cardA) : 75;
          const ovrB = cardB ? calculateOVR(cardB) : 75;
          return ovrB - ovrA;
        });

      if (candidates[0]) {
        adminSlots[slot.id] = candidates[0];
        usedUserIds.add(candidates[0]);
      }
    });

    return {
      formation: activeFormationId,
      slots: adminSlots,
      gol: adminSlots['gol'],
      def1: adminSlots['def1'],
      def2: adminSlots['def2'],
      mei1: adminSlots['mei1'],
      mei2: adminSlots['mei2'],
      ata1: adminSlots['ata1'],
      ata2: adminSlots['ata2']
    };
  };

  const [adminLineup, setAdminLineup] = useState<TotwLineup>(getMostVotedLineup);

  const handlePublishTotw = async () => {
    setPublishing(true);
    try {
      await publishTotwRound(adminLineup, activeFormationId);
      setShowAdminFinalizeModal(false);
      setSelectedEditionId('latest');
      setActiveTab('pitch');
      setSyncMessage('Seleção da Rodada publicada e sincronizada com sucesso no histórico e no painel!');
      setTimeout(() => setSyncMessage(null), 4500);
    } catch (err: any) {
      console.error('Erro ao publicar TOTW:', err);
      setSyncMessage(err?.message || 'Erro ao publicar Seleção da Rodada.');
      setTimeout(() => setSyncMessage(null), 4000);
    } finally {
      setPublishing(false);
    }
  };

  const handleAdjustRound = async (delta: number) => {
    if (adjustingRound) return;
    setAdjustingRound(true);
    setSyncMessage(null);
    try {
      const targetRound = Math.max(1, round + delta);
      await setTotwRound(targetRound);
      const newWeek = ((targetRound - 1) % 4) + 1;
      setSyncMessage(`Rodada alterada: Futebol #${targetRound} (Semana ${newWeek} de 4)`);
      setTimeout(() => setSyncMessage(null), 3500);
    } catch (e) {
      console.error('Erro ao alterar semana/rodada:', e);
      setSyncMessage('Erro ao alterar rodada.');
      setTimeout(() => setSyncMessage(null), 3000);
    } finally {
      setAdjustingRound(false);
    }
  };

  const handleSyncToDashboard = async (targetRound: number) => {
    if (!isAdmin || syncingDashboard) return;
    setSyncingDashboard(true);
    setDashboardSyncMessage(null);
    try {
      await syncTotwEditionToDashboard(targetRound);
      setDashboardSyncMessage(`A Seleção da Rodada #${targetRound} agora está em exibição no Painel!`);
      setTimeout(() => setDashboardSyncMessage(null), 4000);
    } catch (e) {
      setDashboardSyncMessage('Erro ao sincronizar escalação com o painel.');
      setTimeout(() => setDashboardSyncMessage(null), 3000);
    } finally {
      setSyncingDashboard(false);
    }
  };

  const handleDeleteTotwRound = async () => {
    if (!roundToDelete || !isOwner || isDeletingRound) return;
    setIsDeletingRound(true);
    setDeleteRoundMessage(null);
    try {
      const res = await deleteTotwRound(roundToDelete);
      if (res.success) {
        setDeleteRoundMessage(res.message);
        if (activeEdition?.round === roundToDelete) {
          setSelectedEditionId('latest');
        }
        setTimeout(() => {
          setRoundToDelete(null);
          setDeleteRoundMessage(null);
        }, 1200);
      } else {
        setDeleteRoundMessage(res.message);
      }
    } catch (e: any) {
      setDeleteRoundMessage(e?.message || 'Erro ao excluir rodada.');
    } finally {
      setIsDeletingRound(false);
    }
  };

  const handleSyncAndLinkHistory = async () => {
    if (!isAdmin || syncingCycle) return;
    setSyncingCycle(true);
    setSyncMessage(null);
    try {
      await recoverAndSyncTotsCycle({ targetRound: Math.max(round, 3), forceUpdateCards: false });
      setSyncMessage('Histórico vinculado com sucesso aos jogos registrados!');
      setTimeout(() => setSyncMessage(null), 5000);
    } catch (e) {
      setSyncMessage('Erro ao sincronizar com o histórico.');
      setTimeout(() => setSyncMessage(null), 3000);
    } finally {
      setSyncingCycle(false);
    }
  };

  const handleResetTotw = async () => {
    setResettingVote(true);
    try {
      const target = roundToReset || round;
      await resetTotwRound(target);
      setShowResetConfirmModal(false);
      setRoundToReset(null);
      setSyncMessage(`Rodada #${target} reiniciada!`);
      setTimeout(() => setSyncMessage(null), 4000);
    } finally {
      setResettingVote(false);
    }
  };

  return (
    <div className="w-full max-w-7xl mx-auto space-y-6 animate-fadeIn pb-16">
      {/* 1. COMPACT HEADER BANNER (DIMINUÍDO CONFORME SOLICITADO PELO USUÁRIO) */}
      <div className="bg-gradient-to-r from-amber-950/80 via-stone-950 to-stone-900 border border-amber-500/30 rounded-3xl p-4 sm:p-5 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 relative z-10">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs font-black uppercase tracking-wider">
                <Trophy className="w-3.5 h-3.5 text-amber-400" />
                SELEÇÃO DA SEMANA • TOTW
              </span>

              <span className="px-3 py-0.5 rounded-full bg-stone-900 border border-amber-400/30 text-amber-300 text-xs font-mono font-bold uppercase">
                {activeDisplayFormationId} ({activeDisplayFormationDef.name})
              </span>

              {isAdmin && (
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-mono font-bold uppercase">
                  Gestão ADM
                </span>
              )}
            </div>

            <h1 className="font-display text-xl sm:text-3xl font-black uppercase tracking-wide bg-gradient-to-r from-amber-100 via-amber-300 to-amber-500 bg-clip-text text-transparent">
              OS 7 CRAQUES DA RODADA
            </h1>

            <p className="text-xs text-stone-300 max-w-xl">
              Exibição dos 7 melhores da semana com Cartas TOTW Douradas. Escalação montada e oficializada pela administração.
            </p>
          </div>

          {/* Right Controls: Round Navigator & Admin Buttons */}
          <div className="flex items-center gap-2.5 flex-wrap self-stretch lg:self-auto justify-end">
            {/* Round / Week Box */}
            <div className="flex items-center gap-1 bg-stone-950/90 px-2 py-1 rounded-2xl border border-amber-500/30 shadow-inner">
              {isAdmin && (
                <button
                  type="button"
                  disabled={round <= 1 || adjustingRound}
                  onClick={() => handleAdjustRound(-1)}
                  title="Diminuir rodada (correção)"
                  className="w-7 h-7 rounded-xl flex items-center justify-center bg-stone-800 hover:bg-amber-500/30 text-stone-300 hover:text-amber-300 border border-white/10 transition-colors disabled:opacity-25 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              )}
              <div className="px-2 py-0.5 text-center">
                <span className="text-xs font-black text-white tracking-wide block">
                  Futebol #{round}
                </span>
                <span className="text-[10px] text-amber-400 font-bold block">
                  Semana {cycleWeek} de 4
                </span>
              </div>
              {isAdmin && (
                <button
                  type="button"
                  disabled={adjustingRound}
                  onClick={() => handleAdjustRound(1)}
                  title="Avançar rodada"
                  className="w-7 h-7 rounded-xl flex items-center justify-center bg-stone-800 hover:bg-amber-500/30 text-stone-300 hover:text-amber-300 border border-white/10 transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>

            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => setShowFormationModal(true)}
                  className="px-3.5 py-2 rounded-2xl bg-stone-900 hover:bg-stone-800 border border-amber-400/40 text-amber-300 font-bold text-xs uppercase flex items-center gap-1.5 transition-all cursor-pointer shadow-md"
                  title="Alterar formação tática"
                >
                  <Layers className="w-3.5 h-3.5 text-amber-400" />
                  <span>Mudar Formação</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAdminLineup(getMostVotedLineup());
                    setConfirmedFinalize(false);
                    setShowAdminFinalizeModal(true);
                  }}
                  className="px-4 py-2 rounded-2xl bg-gradient-to-r from-amber-400 to-amber-500 hover:brightness-110 text-stone-950 font-black text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-lg shadow-amber-500/20 active:scale-95 transition-all cursor-pointer"
                  title="Publicar Seleção da Semana"
                >
                  <Trophy className="w-4 h-4" />
                  <span>Publicar TOTW #{round}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {syncMessage && (
          <div className="mt-3 p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-bold flex items-center gap-2 animate-fadeIn">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{syncMessage}</span>
          </div>
        )}
      </div>

      {/* SUB-TABS NAVIGATION: Seleção Atual vs Histórico de Rodadas */}
      <div className="flex items-center gap-2 p-1.5 rounded-2xl bg-stone-900/80 border border-white/10">
        <button
          type="button"
          onClick={() => setActiveTab('pitch')}
          className={`flex-1 py-2.5 px-4 rounded-xl font-display text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer ${
            activeTab === 'pitch'
              ? 'bg-amber-400 text-stone-950 shadow-md shadow-amber-400/20'
              : 'text-stone-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <Trophy className="w-3.5 h-3.5" />
          <span>Seleção Oficial no Campo</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`flex-1 py-2.5 px-4 rounded-xl font-display text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer ${
            activeTab === 'history'
              ? 'bg-amber-400 text-stone-950 shadow-md shadow-amber-400/20'
              : 'text-stone-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          <span>Histórico de Rodadas ({compiledTotwEditions.length})</span>
        </button>
      </div>

      {/* VIEW 1: SELEÇÃO NO CAMPO (SHOWCASE COM CARTAS TOTW COMPLETAS) */}
      {activeTab === 'pitch' && (
        <div className="space-y-6 animate-fadeIn">
          {/* Admin Tips Strip */}
          {isAdmin && (
            <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-200">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-amber-400 shrink-0" />
                <span>
                  <strong>Painel do Administrador / Criador:</strong> Toque no botão de troca sobre qualquer carta para substituir o jogador ou inverter posições.
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowFormationModal(true)}
                  className="px-3 py-1 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 text-amber-300 border border-amber-400/40 font-bold text-xs"
                >
                  Formação: {activeDisplayFormationId}
                </button>
              </div>
            </div>
          )}

          {/* Full Tactical Pitch Display with complete FIFA cards */}
          <TotwPitch1222
            key={`pitch_${activeTotwRecord?.id || 'current'}_${activeDisplayFormationId}_${activeTotwRecord?.round || round}`}
            onCardClick={onOpenCard}
            totwRecord={activeTotwRecord}
            isHistorical={false}
          />

          {/* Lineup Roster Summary Cards */}
          <div className="p-5 sm:p-6 rounded-3xl bg-stone-950 border border-amber-500/30 space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-400/20 border border-amber-400/40 text-amber-400 flex items-center justify-center font-black">
                  <Star className="w-4 h-4 fill-amber-400" />
                </div>
                <div>
                  <h3 className="font-display text-sm sm:text-base font-black text-white uppercase tracking-wider">
                    Titulares Eleitos • Rodada #{activeTotwRecord?.round || round}
                  </h3>
                  <span className="text-[11px] text-amber-300 font-bold">
                    Formação Tática: {activeDisplayFormationId} ({activeDisplayFormationDef.name})
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
              {activeDisplayFormationDef.slots.slice(0, 7).map((slot, sIdx) => {
                const assignedUserId =
                  activeTotwRecord?.lineup?.slots?.[slot.id] ||
                  (activeTotwRecord as any)?.[slot.id] ||
                  '';
                const member = assignedUserId ? groupMembers[assignedUserId] : null;
                const card = assignedUserId ? groupCards[assignedUserId] : null;
                const ovr = card ? calculateOVR(card) : 75;
                const name = member?.nick || member?.name || 'Vago';
                const photo = card?.photo || member?.photo;

                return (
                  <div
                    key={slot.id + sIdx}
                    onClick={() => assignedUserId && onOpenCard && onOpenCard(assignedUserId)}
                    className={`p-3 rounded-2xl border flex items-center gap-3 transition-all ${
                      assignedUserId
                        ? 'bg-stone-900/80 border-amber-500/30 hover:border-amber-400/60 cursor-pointer group'
                        : 'bg-stone-900/30 border-dashed border-white/10 cursor-default'
                    }`}
                  >
                    <div className="w-11 h-11 rounded-xl overflow-hidden bg-stone-800 border border-amber-400/50 flex items-center justify-center shrink-0">
                      {photo ? (
                        <img src={photo} alt={name} className="w-full h-full object-cover" />
                      ) : (
                        <span className="font-bold text-amber-300 text-xs">{name.slice(0, 2).toUpperCase()}</span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 justify-between">
                        <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider">{slot.label}</span>
                        <span className="text-[9px] font-bold text-amber-400/80">{slot.role}</span>
                      </div>
                      <div className="font-bold text-sm text-white truncate group-hover:text-amber-300 transition-colors">
                        {name}
                      </div>
                      <div className="text-[11px] text-stone-400 font-semibold">
                        OVR <strong className="text-amber-400">{assignedUserId ? ovr : '--'}</strong> • TOTW Dourada
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2: HISTÓRICO DE RODADAS (MANTIDO CONFORME SOLICITADO) */}
      {activeTab === 'history' && (
        <div className="space-y-6 animate-fadeIn">
          {/* Historical Editions Selector */}
          {compiledTotwEditions.length > 0 ? (
            <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-b from-stone-950 via-stone-900 to-stone-950 border border-amber-500/30 shadow-xl space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-amber-400/20 border border-amber-400/40 flex items-center justify-center text-amber-400 shrink-0">
                    <History className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="font-display text-sm font-black uppercase text-amber-200 tracking-wider">
                      Histórico Oficial de Rodadas
                    </h4>
                    <p className="text-[11px] text-stone-400">
                      Navegue por qualquer rodada passada para carregar a escalação e as cartas consagradas no campo.
                    </p>
                  </div>
                </div>

                {isAdmin && (
                  <button
                    type="button"
                    disabled={syncingCycle}
                    onClick={handleSyncAndLinkHistory}
                    className="px-3 py-1.5 rounded-xl bg-amber-400/10 hover:bg-amber-400/20 text-amber-300 text-xs font-bold border border-amber-400/30 flex items-center gap-1.5 transition-all self-start sm:self-auto cursor-pointer"
                  >
                    <RotateCcw className={`w-3.5 h-3.5 ${syncingCycle ? 'animate-spin' : ''}`} />
                    <span>Sincronizar Histórico</span>
                  </button>
                )}
              </div>

              {/* Grid of rounds */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
                {compiledTotwEditions.map((edition) => {
                  const isSelected = activeEdition?.id === edition.id;
                  return (
                    <button
                      key={edition.id}
                      type="button"
                      onClick={() => {
                        setSelectedEditionId(edition.id);
                      }}
                      className={`p-3 rounded-2xl border text-left transition-all flex flex-col justify-between gap-1.5 cursor-pointer ${
                        isSelected
                          ? 'bg-amber-400 text-stone-950 border-amber-400 ring-2 ring-amber-400/50 shadow-lg'
                          : 'bg-stone-900/60 border-white/10 text-stone-300 hover:border-amber-400/40 hover:bg-stone-900'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`text-[10px] font-mono font-bold uppercase ${isSelected ? 'text-stone-950' : 'text-amber-400'}`}>
                          Futebol #{edition.round}
                        </span>
                        {edition.isLatest && (
                          <span className={`text-[8px] font-black uppercase px-1.5 py-0.2 rounded ${isSelected ? 'bg-stone-950 text-amber-300' : 'bg-amber-400/20 text-amber-300'}`}>
                            Mais Recente
                          </span>
                        )}
                      </div>
                      <div className={`font-display font-black text-sm ${isSelected ? 'text-stone-950' : 'text-white'}`}>
                        {edition.dateLabel}
                      </div>
                      <div className={`text-[10px] font-mono ${isSelected ? 'text-stone-900' : 'text-stone-400'}`}>
                        {edition.winnersCount} Craques • {edition.formation}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="p-8 text-center rounded-3xl bg-stone-900/50 border border-white/10 text-stone-400 text-xs">
              Nenhuma rodada histórica registrada ainda.
            </div>
          )}

          {/* Historical Pitch Display */}
          {activeTotwRecord && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
                  <div className="text-xs text-amber-200">
                    <strong>Visualizando Edição Histórica:</strong> Rodada #{activeTotwRecord.round || round} na formação <strong>{activeDisplayFormationId}</strong>.
                  </div>
                </div>

                <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
                  {isAdmin && (
                    <button
                      type="button"
                      disabled={syncingDashboard}
                      onClick={() => handleSyncToDashboard(activeTotwRecord.round || round)}
                      className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:brightness-110 text-stone-950 font-black text-xs uppercase flex items-center gap-1.5 transition-all shadow-md active:scale-95 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{syncingDashboard ? 'Atualizando...' : '🔄 Exibir no Painel'}</span>
                    </button>
                  )}
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => setRoundToDelete(activeTotwRecord.round || round)}
                      className="px-3 py-1.5 rounded-xl bg-rose-950/80 hover:bg-rose-900 border border-rose-500/50 text-rose-300 font-bold text-xs uppercase flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Excluir</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedEditionId('latest');
                      setActiveTab('pitch');
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-amber-400 text-stone-950 font-black text-xs uppercase flex items-center gap-1.5 shadow"
                  >
                    <span>Ir para Rodada Atual</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {dashboardSyncMessage && (
                <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{dashboardSyncMessage}</span>
                </div>
              )}

              <TotwPitch1222
                key={`hist_pitch_${activeTotwRecord.id || activeEdition?.id}_${activeDisplayFormationId}_${activeTotwRecord.round}`}
                onCardClick={onOpenCard}
                totwRecord={activeTotwRecord}
                isHistorical={true}
              />
            </div>
          )}
        </div>
      )}

      {/* FORMATION SWITCHER MODAL */}
      {showFormationModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-stone-950 border-2 border-amber-500/50 rounded-3xl p-6 max-w-xl w-full space-y-4 shadow-2xl animate-scaleUp">
            <div className="flex items-center justify-between pb-3 border-b border-amber-500/20">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center">
                  <Layers className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-base font-black text-white uppercase tracking-wider">
                    Trocar Formação Tática do TOTW
                  </h3>
                  <span className="text-xs text-amber-300 font-bold">
                    Selecione o esquema tático para a Rodada #{round}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowFormationModal(false)}
                className="w-8 h-8 rounded-full bg-stone-900 hover:bg-stone-800 text-stone-400 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-96 overflow-y-auto pr-1">
              {Object.values(TOTW_FORMATIONS).map((form) => {
                const isSelected = form.id === activeFormationId;
                return (
                  <button
                    key={form.id}
                    type="button"
                    onClick={async () => {
                      await setTotwFormation(form.id, round);
                      setShowFormationModal(false);
                      setSyncMessage(`Formação atualizada para ${form.id}!`);
                      setTimeout(() => setSyncMessage(null), 3500);
                    }}
                    className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                      isSelected
                        ? 'bg-amber-400 text-stone-950 border-amber-400 ring-2 ring-amber-400/60 shadow-lg'
                        : 'bg-stone-900/80 border-white/10 hover:border-amber-400/50 text-stone-200'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display font-black text-base">{form.id}</span>
                      <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${isSelected ? 'bg-stone-950/20 text-stone-950' : 'bg-black/40 text-amber-400'}`}>
                        {form.counts.DEF}D-{form.counts.MEI}M-{form.counts.ATA}A
                      </span>
                    </div>
                    <span className="text-xs font-bold truncate block">{form.name}</span>
                    <span className={`text-[11px] line-clamp-2 ${isSelected ? 'text-stone-900' : 'text-stone-400'}`}>
                      {form.shortDesc}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ADMIN FINALIZE & PUBLISH MODAL */}
      {showAdminFinalizeModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-stone-950 border-2 border-amber-500/60 rounded-3xl p-6 max-w-lg w-full space-y-5 shadow-2xl animate-scaleUp">
            <div className="flex items-center justify-between pb-3 border-b border-amber-500/20">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-400/20 border border-amber-400/40 text-amber-400 flex items-center justify-center">
                  <Trophy className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-base font-black text-white uppercase tracking-wider">
                    Publicar TOTW #{round}
                  </h3>
                  <span className="text-xs text-amber-300 font-bold">
                    Semana {cycleWeek} de 4 • Formação {activeFormationId}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAdminFinalizeModal(false)}
                className="w-8 h-8 rounded-full bg-stone-900 hover:bg-stone-800 text-stone-400 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-stone-300 leading-relaxed">
              Ao publicar a <strong>Seleção da Rodada #{round}</strong>, os 7 atletas escalados no campo receberão automaticamente a <strong>Carta TOTW Dourada</strong> em seus perfis, a escalação será salva no histórico oficial de rodadas e sincronizada com o painel do clube.
            </p>

            <label className="flex items-start gap-2.5 p-3 rounded-2xl bg-stone-900/90 border border-amber-400/30 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmedFinalize}
                onChange={(e) => setConfirmedFinalize(e.target.checked)}
                className="mt-0.5 rounded border-stone-700 text-amber-400 focus:ring-amber-400"
              />
              <span className="text-xs text-stone-200 font-bold leading-snug">
                Confirmo a publicação da Seleção da Semana oficial para a Rodada #{round}.
              </span>
            </label>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAdminFinalizeModal(false)}
                className="px-4 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-stone-400 hover:text-white text-xs font-bold uppercase transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!confirmedFinalize || publishing}
                onClick={handlePublishTotw}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:brightness-110 text-stone-950 font-black text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-lg shadow-amber-500/20 active:scale-95 transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <Trophy className="w-4 h-4" />
                <span>{publishing ? 'Publicando...' : `Confirmar e Publicar TOTW #${round}`}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CONFIRM MODAL (CREATOR EXCLUSIVE) */}
      {roundToDelete && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-stone-950 border-2 border-rose-500/60 rounded-3xl p-6 max-w-md w-full space-y-4 shadow-2xl animate-scaleUp">
            <h3 className="font-display text-base font-black text-rose-300 uppercase">
              Excluir Rodada #{roundToDelete}?
            </h3>
            <p className="text-xs text-stone-300 leading-relaxed">
              Esta ação excluirá permanentemente os registros desta rodada do histórico de seleções.
            </p>
            {deleteRoundMessage && (
              <div className="p-3 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-200 text-xs font-bold">
                {deleteRoundMessage}
              </div>
            )}
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRoundToDelete(null)}
                className="px-4 py-2 rounded-xl bg-stone-900 text-stone-400 hover:text-white text-xs font-bold uppercase"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeletingRound}
                onClick={handleDeleteTotwRound}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs uppercase flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isDeletingRound ? 'Excluindo...' : 'Confirmar Exclusão'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RESET CONFIRM MODAL */}
      {showResetConfirmModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-stone-950 border-2 border-red-500/60 rounded-3xl p-6 max-w-md w-full space-y-4 shadow-2xl animate-scaleUp">
            <h3 className="font-display text-base font-black text-red-300 uppercase">
              Reiniciar Rodada #{roundToReset || round}?
            </h3>
            <p className="text-xs text-stone-300 leading-relaxed">
              Ao reiniciar, a seleção atual desta rodada será limpa para uma nova montagem.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowResetConfirmModal(false)}
                className="px-4 py-2 rounded-xl bg-stone-900 text-stone-400 hover:text-white text-xs font-bold uppercase"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={resettingVote}
                onClick={handleResetTotw}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black text-xs uppercase"
              >
                {resettingVote ? 'Reiniciando...' : 'Confirmar Reinício'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
