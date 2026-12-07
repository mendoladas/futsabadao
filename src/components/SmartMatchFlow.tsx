import React, { useState, useEffect, useRef } from 'react';
import { useGroup } from '../context/GroupContext';
import { useAuth } from '../context/AuthContext';
import { isGroupOwner, isGroupAdmin } from '../utils/groupPermissions';
import { calculateOVR, MatchEvent, MatchRecord, ActiveMatchDraft, getEffectivePlayerCard } from '../types';
import { FIFAcard } from './FIFAcard';
import { MatchResultsModal } from './MatchResultsModal';
import { MatchMvpVotingView } from './MatchMvpVotingView';
import { AddGuestModal } from './AddGuestModal';
import {
  Calendar,
  Clock,
  Users,
  Dices,
  Play,
  CheckCircle,
  ChevronLeft,
  Plus,
  Minus,
  Trophy,
  Sparkles,
  ArrowLeftRight,
  XCircle,
  AlertTriangle,
  Trash2,
  RotateCcw,
  UserPlus,
  Search,
  X,
  Zap,
  LayoutGrid,
  Layers,
  Shield
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { smartDraftBalancedTeams } from '../lib/chemistry';
import {
  GameModality,
  MODALITY_INFO,
  DEFAULT_FORMATIONS_BY_MODALITY,
  getMatchFormation,
  getFormationsForModality,
  mapPlayersToTacticalSlots
} from '../data/matchFormations';
import { TeamPitchLineup } from './TeamPitchLineup';

export const SmartMatchFlow: React.FC = () => {
  const {
    currentGroup,
    groupMembers,
    groupCards,
    matches,
    activeMatchDraft,
    saveActiveMatchDraft,
    cancelActiveMatchDraft,
    saveCompletedMatch,
    setWeeklyRsvpRole,
    stats
  } = useGroup();
  const { firebaseUser } = useAuth();

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [matchDate, setMatchDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [matchTime, setMatchTime] = useState<string>('19:00');
  const [presentIds, setPresentIds] = useState<string[]>([]);
  const [teamAName, setTeamAName] = useState<string>('Time Vinho');
  const [teamBName, setTeamBName] = useState<string>('Time Azul Claro');
  const [drawResult, setDrawResult] = useState<{
    teamA: string[];
    teamB: string[];
    bench: string[];
    benchA?: string[];
    benchB?: string[];
    avgA: number;
    avgB: number;
  } | null>(null);

  // Live scoreboard state
  const [scoreA, setScoreA] = useState<number>(0);
  const [scoreB, setScoreB] = useState<number>(0);
  const [events, setEvents] = useState<MatchEvent[]>([]);
  const [selectedTeamView, setSelectedTeamView] = useState<'A' | 'B' | null>(null);
  const [evaluatingMatch, setEvaluatingMatch] = useState<MatchRecord | null>(null);
  const [showResultsMatch, setShowResultsMatch] = useState<MatchRecord | null>(null);
  const [activeVotingMatch, setActiveVotingMatch] = useState<MatchRecord | null>(null);
  const [dismissedVoteMatchId, setDismissedVoteMatchId] = useState<string | null>(null);
  const [showCancelModal, setShowCancelModal] = useState<boolean>(false);
  const [cancelReason, setCancelReason] = useState<string>('');
  const [isCancelling, setIsCancelling] = useState<boolean>(false);
  const [isFinishing, setIsFinishing] = useState<boolean>(false);
  const isFinishingRef = useRef<boolean>(false);

  // Improvised match state (partida avulsa sem MVP e sem TOTW)
  const [isImprovised, setIsImprovised] = useState<boolean>(false);
  const [showImprovisedModal, setShowImprovisedModal] = useState<boolean>(false);
  const [showAddGuestModal, setShowAddGuestModal] = useState<boolean>(false);
  const [improvisedPlayerIds, setImprovisedPlayerIds] = useState<string[]>([]);
  const [improvisedSearch, setImprovisedSearch] = useState<string>('');
  const [improvisedTeamAName, setImprovisedTeamAName] = useState<string>('Time Vinho');
  const [improvisedTeamBName, setImprovisedTeamBName] = useState<string>('Time Azul Claro');

  // Modality & Formations (Futsal, Fut7, Campo)
  const [gameMode, setGameMode] = useState<GameModality>(() => {
    return (localStorage.getItem('futsabadao_preferred_modality') as GameModality) || 'campo';
  });
  const [formationA, setFormationA] = useState<string>('fut7-1-2-3-1');
  const [formationB, setFormationB] = useState<string>('fut7-1-2-3-1');
  const [slotsA, setSlotsA] = useState<Record<string, string>>({});
  const [slotsB, setSlotsB] = useState<Record<string, string>>({});
  const [attackTacticA, setAttackTacticA] = useState<string>('contra_ataque');
  const [defenseTacticA, setDefenseTacticA] = useState<string>('bloco_medio');
  const [attackTacticB, setAttackTacticB] = useState<string>('posse_paciente');
  const [defenseTacticB, setDefenseTacticB] = useState<string>('bloco_medio');
  const [showModalityModal, setShowModalityModal] = useState<boolean>(false);
  const [matchViewMode, setMatchViewMode] = useState<'pitch' | 'grid'>('pitch');

  // Hydrate from activeMatchDraft when present (guarantees persistence across refresh)
  useEffect(() => {
    if (activeMatchDraft) {
      setIsImprovised(Boolean(activeMatchDraft.isImprovised || activeMatchDraft.matchType === 'improvised'));
      setStep(activeMatchDraft.step);
      setMatchDate(activeMatchDraft.date || new Date().toISOString().split('T')[0]);
      setMatchTime(activeMatchDraft.time || '19:00');
      setPresentIds(activeMatchDraft.presentIds || []);
      setTeamAName(activeMatchDraft.teamAName || 'Time Vinho');
      setTeamBName(
        !activeMatchDraft.teamBName || activeMatchDraft.teamBName === 'Time Ouro' || activeMatchDraft.teamBName === 'Time Azul Mais Claro'
          ? 'Time Azul Claro'
          : activeMatchDraft.teamBName
      );

      const resolvedMode = (activeMatchDraft.gameMode as GameModality) || 'fut7';
      setGameMode(resolvedMode);
      setFormationA(activeMatchDraft.formationA || DEFAULT_FORMATIONS_BY_MODALITY[resolvedMode] || 'fut7-1-2-3-1');
      setFormationB(activeMatchDraft.formationB || DEFAULT_FORMATIONS_BY_MODALITY[resolvedMode] || 'fut7-1-2-3-1');
      setSlotsA(activeMatchDraft.slotsA || {});
      setSlotsB(activeMatchDraft.slotsB || {});
      setAttackTacticA(activeMatchDraft.attackTacticA || 'contra_ataque');
      setDefenseTacticA(activeMatchDraft.defenseTacticA || 'bloco_medio');
      setAttackTacticB(activeMatchDraft.attackTacticB || 'posse_paciente');
      setDefenseTacticB(activeMatchDraft.defenseTacticB || 'bloco_medio');

      const rawBench = activeMatchDraft.bench || [];
      const resolvedBenchA =
        activeMatchDraft.benchA && activeMatchDraft.benchA.length > 0
          ? activeMatchDraft.benchA
          : rawBench.filter((_, idx) => idx % 2 === 0);
      const resolvedBenchB =
        activeMatchDraft.benchB && activeMatchDraft.benchB.length > 0
          ? activeMatchDraft.benchB
          : rawBench.filter((_, idx) => idx % 2 === 1);

      setDrawResult({
        teamA: activeMatchDraft.teamA || [],
        teamB: activeMatchDraft.teamB || [],
        bench: rawBench,
        benchA: resolvedBenchA,
        benchB: resolvedBenchB,
        avgA: activeMatchDraft.avgA || 70,
        avgB: activeMatchDraft.avgB || 70
      });
      setScoreA(activeMatchDraft.scoreA || 0);
      setScoreB(activeMatchDraft.scoreB || 0);
      setEvents(activeMatchDraft.events || []);
    } else {
      // Quando activeMatchDraft for removido (partida finalizada ou cancelada), reseta o fluxo para o Passo 1
      setIsImprovised(false);
      setStep(1);
      setDrawResult(null);
      setPresentIds([]);
      setScoreA(0);
      setScoreB(0);
      setEvents([]);
      setSelectedTeamView(null);
      setSlotsA({});
      setSlotsB({});
      setAttackTacticA('contra_ataque');
      setDefenseTacticA('bloco_medio');
      setAttackTacticB('posse_paciente');
      setDefenseTacticB('bloco_medio');
    }
  }, [activeMatchDraft]);

  if (!currentGroup) return null;

  const isOwner = isGroupOwner(currentGroup, firebaseUser);
  const isCreator = isOwner;
  const isAdmin = isGroupAdmin(currentGroup, firebaseUser);

  // Add Player after draw modal state
  const [showAddPlayerModal, setShowAddPlayerModal] = useState<boolean>(false);
  const [addPlayerSearch, setAddPlayerSearch] = useState<string>('');
  const [selectedAddPlayerId, setSelectedAddPlayerId] = useState<string>('');
  const [targetTeamToAdd, setTargetTeamToAdd] = useState<'teamA' | 'teamB' | 'benchA' | 'benchB'>('teamA');
  const [selectedRoleToAdd, setSelectedRoleToAdd] = useState<'GOL' | 'LINHA'>('LINHA');

  // Interactive Swap state: click player 1, then click player 2 to swap!
  const [swapSelected, setSwapSelected] = useState<{
    id: string;
    slot: 'teamA' | 'teamB' | 'benchA' | 'benchB';
  } | null>(null);
  const [swapFeedback, setSwapFeedback] = useState<string | null>(null);

  // Team Events Modal quick add player state
  const [showModalAddPlayer, setShowModalAddPlayer] = useState<boolean>(false);
  const [modalAddSearch, setModalAddSearch] = useState<string>('');
  const [modalAddPlayerId, setModalAddPlayerId] = useState<string>('');
  const [modalAddRole, setModalAddRole] = useState<'titular' | 'reserva'>('reserva');

  // Total players in the match
  const totalMatchPlayers =
    (drawResult?.teamA?.length || 0) +
    (drawResult?.teamB?.length || 0) +
    (drawResult?.benchA?.length || 0) +
    (drawResult?.benchB?.length || 0);

  const canAddMorePlayers = totalMatchPlayers < 18 || isCreator;

  // Check if current user needs to vote for MVP of the most recently finished match
  const latestMatch = matches && matches.length > 0 ? matches[0] : null;
  const userNeedsToVote =
    !activeMatchDraft &&
    latestMatch &&
    !latestMatch.isImprovised &&
    latestMatch.matchType !== 'improvised' &&
    latestMatch.id !== dismissedVoteMatchId &&
    firebaseUser &&
    ((latestMatch.teamA || []).includes(firebaseUser.uid) ||
      (latestMatch.teamB || []).includes(firebaseUser.uid) ||
      (latestMatch.bench || []).includes(firebaseUser.uid)) &&
    !latestMatch.mvpVotes?.[firebaseUser.uid];

  if (userNeedsToVote && latestMatch) {
    return (
      <MatchMvpVotingView
        match={latestMatch}
        onFinishedVoting={() => setDismissedVoteMatchId(latestMatch.id)}
      />
    );
  }

  // Step 2: Toggle player presence (Only Creator can exceed 18)
  const togglePlayerPresence = (id: string) => {
    setPresentIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((pId) => pId !== id);
      }
      if (prev.length >= 18 && !isCreator) {
        setSwapFeedback('Limite de 18 jogadores atingido! Apenas o Criador pode exceder 18.');
        setTimeout(() => setSwapFeedback(null), 4000);
        return prev;
      }
      return [...prev, id];
    });
  };

  const selectAllMembers = () => {
    const all = [...(currentGroup.memberIds || [])];
    if (!isCreator && all.length > 18) {
      setPresentIds(all.slice(0, 18));
      setSwapFeedback('Apenas 18 selecionados (limite do racha). Apenas o Criador pode exceder 18.');
      setTimeout(() => setSwapFeedback(null), 4000);
    } else {
      setPresentIds(all);
    }
  };

  const clearSelection = () => {
    setPresentIds([]);
  };

  // Add player directly to one of the teams after the draw
  const handleAddPlayerToTeam = async () => {
    if (!drawResult || !selectedAddPlayerId) return;

    if (totalMatchPlayers >= 18 && !isCreator) {
      alert('Apenas o Criador do grupo tem permissão para exceder o limite de 18 jogadores na partida.');
      return;
    }

    const curTeamA = [...(drawResult.teamA || [])];
    const curTeamB = [...(drawResult.teamB || [])];
    const curBenchA = [...(drawResult.benchA || activeMatchDraft?.benchA || [])];
    const curBenchB = [...(drawResult.benchB || activeMatchDraft?.benchB || [])];
    const curPresent = [...presentIds];

    const pId = selectedAddPlayerId;
    const cleanTeamA = curTeamA.filter((id) => id !== pId);
    const cleanTeamB = curTeamB.filter((id) => id !== pId);
    const cleanBenchA = curBenchA.filter((id) => id !== pId);
    const cleanBenchB = curBenchB.filter((id) => id !== pId);

    if (targetTeamToAdd === 'teamA') cleanTeamA.push(pId);
    else if (targetTeamToAdd === 'teamB') cleanTeamB.push(pId);
    else if (targetTeamToAdd === 'benchA') cleanBenchA.push(pId);
    else if (targetTeamToAdd === 'benchB') cleanBenchB.push(pId);

    if (!curPresent.includes(pId)) {
      curPresent.push(pId);
    }

    if (selectedRoleToAdd) {
      setWeeklyRsvpRole(pId, selectedRoleToAdd);
    }

    const calcTeamAvg = (ids: string[]) => {
      if (ids.length === 0) return 70;
      const sum = ids.reduce((acc, id) => {
        const c = groupCards[id];
        const r = id === pId ? selectedRoleToAdd : (currentGroup.weeklyRsvpRoles?.[id] || (c?.position === 'GOL' ? 'GOL' : 'LINHA'));
        return acc + (c ? calculateOVR(c, stats, r) : 70);
      }, 0);
      return Math.round(sum / ids.length);
    };

    const newAvgA = calcTeamAvg([...cleanTeamA, ...cleanBenchA]);
    const newAvgB = calcTeamAvg([...cleanTeamB, ...cleanBenchB]);

    const updatedDraft: ActiveMatchDraft = {
      step: step === 5 ? 4 : (step as 3 | 4),
      date: matchDate,
      time: matchTime,
      presentIds: curPresent,
      teamAName,
      teamBName,
      teamA: cleanTeamA,
      teamB: cleanTeamB,
      bench: [...cleanBenchA, ...cleanBenchB],
      benchA: cleanBenchA,
      benchB: cleanBenchB,
      avgA: newAvgA,
      avgB: newAvgB,
      scoreA,
      scoreB,
      events,
      isImprovised,
      matchType: isImprovised ? 'improvised' : 'official'
    };

    setDrawResult({
      teamA: cleanTeamA,
      teamB: cleanTeamB,
      bench: [...cleanBenchA, ...cleanBenchB],
      benchA: cleanBenchA,
      benchB: cleanBenchB,
      avgA: newAvgA,
      avgB: newAvgB
    });
    setPresentIds(curPresent);

    await saveActiveMatchDraft(updatedDraft);

    const memberName = groupMembers[pId]?.nick || groupMembers[pId]?.name || 'Jogador';
    const targetLabel =
      targetTeamToAdd === 'teamA'
        ? teamAName
        : targetTeamToAdd === 'teamB'
        ? teamBName
        : targetTeamToAdd === 'benchA'
        ? `Reserva ${teamAName}`
        : `Reserva ${teamBName}`;

    setSwapFeedback(`${memberName} adicionado ao ${targetLabel}!`);
    setTimeout(() => setSwapFeedback(null), 4000);

    setShowAddPlayerModal(false);
    setSelectedAddPlayerId('');
    confetti({ particleCount: 40, spread: 60, origin: { y: 0.7 } });
  };

  // Helper to compute complete roster (titulares + reservas) for a given team
  const getTeamRoster = (teamKey: 'A' | 'B') => {
    const isA = teamKey === 'A';
    const draftTeam = isA ? activeMatchDraft?.teamA : activeMatchDraft?.teamB;
    const drawTeam = isA ? drawResult?.teamA : drawResult?.teamB;
    const baseTitulars = [...(draftTeam && draftTeam.length > 0 ? draftTeam : drawTeam || [])];

    // Check pitch slots assigned in draft
    const draftSlots = isA ? activeMatchDraft?.slotsA : activeMatchDraft?.slotsB;
    if (draftSlots) {
      Object.values(draftSlots).forEach((pId) => {
        if (pId && !baseTitulars.includes(pId)) {
          baseTitulars.push(pId);
        }
      });
    }

    // Resolving reserves
    const rawBench = activeMatchDraft?.bench && activeMatchDraft.bench.length > 0
      ? activeMatchDraft.bench
      : drawResult?.bench || [];
    const directBench = isA
      ? (activeMatchDraft?.benchA && activeMatchDraft.benchA.length > 0
          ? activeMatchDraft.benchA
          : drawResult?.benchA && drawResult.benchA.length > 0
          ? drawResult.benchA
          : undefined)
      : (activeMatchDraft?.benchB && activeMatchDraft.benchB.length > 0
          ? activeMatchDraft.benchB
          : drawResult?.benchB && drawResult.benchB.length > 0
          ? drawResult.benchB
          : undefined);

    let baseReserves: string[] = [];
    if (directBench && directBench.length > 0) {
      baseReserves = [...directBench];
    } else {
      // Fallback distribution from general bench
      baseReserves = rawBench.filter((_, idx) => isA ? idx % 2 === 0 : idx % 2 === 1);
    }

    // Include any bench player who registered events for this team
    rawBench.forEach((id) => {
      const hasEventsForThisTeam = events.some((e) => e.userId === id && e.team === teamKey);
      if (hasEventsForThisTeam && !baseTitulars.includes(id) && !baseReserves.includes(id)) {
        baseReserves.push(id);
      }
    });

    const cleanTitulars = Array.from(new Set(baseTitulars));
    const cleanReserves = Array.from(new Set(baseReserves)).filter((id) => !cleanTitulars.includes(id));

    return {
      titularIds: cleanTitulars,
      reserveIds: cleanReserves,
      allIds: [...cleanTitulars, ...cleanReserves]
    };
  };

  // Quick add / relate player to a team directly from Team Events modal or match view
  const handleQuickAddPlayerToTeam = async (
    playerId: string,
    teamKey: 'A' | 'B',
    asReserve: boolean
  ) => {
    if (!playerId) return;
    const curTeamA = [...(activeMatchDraft?.teamA && activeMatchDraft.teamA.length > 0 ? activeMatchDraft.teamA : drawResult?.teamA || [])];
    const curTeamB = [...(activeMatchDraft?.teamB && activeMatchDraft.teamB.length > 0 ? activeMatchDraft.teamB : drawResult?.teamB || [])];
    const rawBench = activeMatchDraft?.bench || drawResult?.bench || [];
    const curBenchA = [
      ...(activeMatchDraft?.benchA && activeMatchDraft.benchA.length > 0
        ? activeMatchDraft.benchA
        : drawResult?.benchA && drawResult.benchA.length > 0
        ? drawResult.benchA
        : rawBench.filter((_, idx) => idx % 2 === 0))
    ];
    const curBenchB = [
      ...(activeMatchDraft?.benchB && activeMatchDraft.benchB.length > 0
        ? activeMatchDraft.benchB
        : drawResult?.benchB && drawResult.benchB.length > 0
        ? drawResult.benchB
        : rawBench.filter((_, idx) => idx % 2 === 1))
    ];

    const cleanTeamA = curTeamA.filter((id) => id !== playerId);
    const cleanTeamB = curTeamB.filter((id) => id !== playerId);
    const cleanBenchA = curBenchA.filter((id) => id !== playerId);
    const cleanBenchB = curBenchB.filter((id) => id !== playerId);

    if (teamKey === 'A') {
      if (asReserve) cleanBenchA.push(playerId);
      else cleanTeamA.push(playerId);
    } else {
      if (asReserve) cleanBenchB.push(playerId);
      else cleanTeamB.push(playerId);
    }

    const curPresent = Array.from(new Set([...presentIds, playerId]));

    const calcTeamAvg = (ids: string[]) => {
      if (ids.length === 0) return 70;
      const sum = ids.reduce((acc, id) => {
        const c = groupCards[id];
        const r = currentGroup.weeklyRsvpRoles?.[id] || (c?.position === 'GOL' ? 'GOL' : 'LINHA');
        return acc + (c ? calculateOVR(c, stats, r) : 70);
      }, 0);
      return Math.round(sum / ids.length);
    };

    const newAvgA = calcTeamAvg([...cleanTeamA, ...cleanBenchA]);
    const newAvgB = calcTeamAvg([...cleanTeamB, ...cleanBenchB]);

    const updatedDraft: ActiveMatchDraft = {
      step: step === 5 ? 4 : (step as 3 | 4),
      date: matchDate,
      time: matchTime,
      presentIds: curPresent,
      teamAName,
      teamBName,
      teamA: cleanTeamA,
      teamB: cleanTeamB,
      bench: [...cleanBenchA, ...cleanBenchB],
      benchA: cleanBenchA,
      benchB: cleanBenchB,
      avgA: newAvgA,
      avgB: newAvgB,
      scoreA,
      scoreB,
      events,
      slotsA: activeMatchDraft?.slotsA,
      slotsB: activeMatchDraft?.slotsB,
      isImprovised,
      matchType: isImprovised ? 'improvised' : 'official'
    };

    setDrawResult({
      teamA: cleanTeamA,
      teamB: cleanTeamB,
      bench: [...cleanBenchA, ...cleanBenchB],
      benchA: cleanBenchA,
      benchB: cleanBenchB,
      avgA: newAvgA,
      avgB: newAvgB
    });
    setPresentIds(curPresent);

    await saveActiveMatchDraft(updatedDraft);

    const memberName = groupMembers[playerId]?.nick || groupMembers[playerId]?.name || 'Jogador';
    const tName = teamKey === 'A' ? teamAName : teamBName;
    setSwapFeedback(`${memberName} adicionado ao ${tName} (${asReserve ? 'Reserva' : 'Titular'})!`);
    setTimeout(() => setSwapFeedback(null), 4000);
    setShowModalAddPlayer(false);
    setModalAddPlayerId('');
    setModalAddSearch('');
  };

  // Interactive Swap: click on one player, then click on another to swap!
  const handlePlayerCardClick = (id: string, slot: 'teamA' | 'teamB' | 'benchA' | 'benchB') => {
    if (!isAdmin && !isCreator) return;

    if (!swapSelected) {
      setSwapSelected({ id, slot });
      return;
    }

    if (swapSelected.id === id) {
      // Unselect if clicked same player
      setSwapSelected(null);
      return;
    }

    // Execute swap between swapSelected and clicked player
    executePlayerSwap(swapSelected, { id, slot });
  };

  const executePlayerSwap = async (
    p1: { id: string; slot: 'teamA' | 'teamB' | 'benchA' | 'benchB' },
    p2: { id: string; slot: 'teamA' | 'teamB' | 'benchA' | 'benchB' }
  ) => {
    if (!drawResult) return;

    const lists: Record<'teamA' | 'teamB' | 'benchA' | 'benchB', string[]> = {
      teamA: [...drawResult.teamA],
      teamB: [...drawResult.teamB],
      benchA: [...(drawResult.benchA || activeMatchDraft?.benchA || [])],
      benchB: [...(drawResult.benchB || activeMatchDraft?.benchB || [])]
    };

    const idx1 = lists[p1.slot].indexOf(p1.id);
    const idx2 = lists[p2.slot].indexOf(p2.id);

    if (idx1 !== -1 && idx2 !== -1) {
      lists[p1.slot][idx1] = p2.id;
      lists[p2.slot][idx2] = p1.id;
    } else {
      lists[p1.slot] = lists[p1.slot].filter((x) => x !== p1.id);
      lists[p2.slot] = lists[p2.slot].filter((x) => x !== p2.id);
      lists[p1.slot].push(p2.id);
      lists[p2.slot].push(p1.id);
    }

    const calcTeamAvg = (ids: string[]) => {
      if (ids.length === 0) return 70;
      const sum = ids.reduce((acc, x) => {
        const c = groupCards[x];
        const r = currentGroup.weeklyRsvpRoles?.[x] || (c?.position === 'GOL' ? 'GOL' : 'LINHA');
        return acc + (c ? calculateOVR(c, stats, r) : 70);
      }, 0);
      return Math.round(sum / ids.length);
    };

    const newAvgA = calcTeamAvg([...lists.teamA, ...lists.benchA]);
    const newAvgB = calcTeamAvg([...lists.teamB, ...lists.benchB]);

    const updatedDraw = {
      teamA: lists.teamA,
      teamB: lists.teamB,
      bench: [...lists.benchA, ...lists.benchB],
      benchA: lists.benchA,
      benchB: lists.benchB,
      avgA: newAvgA,
      avgB: newAvgB
    };

    const updatedSlotsA = { ...slotsA };
    const updatedSlotsB = { ...slotsB };
    for (const [k, v] of Object.entries(updatedSlotsA)) {
      if (v === p1.id) updatedSlotsA[k] = p2.id;
      else if (v === p2.id) updatedSlotsA[k] = p1.id;
    }
    for (const [k, v] of Object.entries(updatedSlotsB)) {
      if (v === p1.id) updatedSlotsB[k] = p2.id;
      else if (v === p2.id) updatedSlotsB[k] = p1.id;
    }
    setSlotsA(updatedSlotsA);
    setSlotsB(updatedSlotsB);

    setDrawResult(updatedDraw);
    setSwapSelected(null);

    await saveActiveMatchDraft({
      step: step === 5 ? 4 : (step as 3 | 4),
      date: matchDate,
      time: matchTime,
      presentIds,
      teamAName,
      teamBName,
      teamA: lists.teamA,
      teamB: lists.teamB,
      bench: [...lists.benchA, ...lists.benchB],
      benchA: lists.benchA,
      benchB: lists.benchB,
      slotsA: updatedSlotsA,
      slotsB: updatedSlotsB,
      formationA,
      formationB,
      gameMode,
      avgA: newAvgA,
      avgB: newAvgB,
      scoreA,
      scoreB,
      events,
      isImprovised,
      matchType: isImprovised ? 'improvised' : 'official'
    });

    const name1 = groupMembers[p1.id]?.nick || groupMembers[p1.id]?.name || 'Jogador';
    const name2 = groupMembers[p2.id]?.nick || groupMembers[p2.id]?.name || 'Jogador';
    setSwapFeedback(`Troca realizada: ${name1} ⇄ ${name2}!`);
    setTimeout(() => setSwapFeedback(null), 4000);
    confetti({ particleCount: 30, spread: 50, origin: { y: 0.7 } });
  };

  const handleMovePlayerDirectly = async (
    player: { id: string; slot: 'teamA' | 'teamB' | 'benchA' | 'benchB' },
    targetSlot: 'teamA' | 'teamB' | 'benchA' | 'benchB'
  ) => {
    if (!drawResult || player.slot === targetSlot) return;

    const lists: Record<'teamA' | 'teamB' | 'benchA' | 'benchB', string[]> = {
      teamA: [...drawResult.teamA],
      teamB: [...drawResult.teamB],
      benchA: [...(drawResult.benchA || activeMatchDraft?.benchA || [])],
      benchB: [...(drawResult.benchB || activeMatchDraft?.benchB || [])]
    };

    lists[player.slot] = lists[player.slot].filter((x) => x !== player.id);
    if (!lists[targetSlot].includes(player.id)) {
      lists[targetSlot].push(player.id);
    }

    const calcTeamAvg = (ids: string[]) => {
      if (ids.length === 0) return 70;
      const sum = ids.reduce((acc, x) => {
        const c = groupCards[x];
        const r = currentGroup.weeklyRsvpRoles?.[x] || (c?.position === 'GOL' ? 'GOL' : 'LINHA');
        return acc + (c ? calculateOVR(c, stats, r) : 70);
      }, 0);
      return Math.round(sum / ids.length);
    };

    const newAvgA = calcTeamAvg([...lists.teamA, ...lists.benchA]);
    const newAvgB = calcTeamAvg([...lists.teamB, ...lists.benchB]);

    const updatedDraw = {
      teamA: lists.teamA,
      teamB: lists.teamB,
      bench: [...lists.benchA, ...lists.benchB],
      benchA: lists.benchA,
      benchB: lists.benchB,
      avgA: newAvgA,
      avgB: newAvgB
    };

    setDrawResult(updatedDraw);
    setSwapSelected(null);

    await saveActiveMatchDraft({
      step: step === 5 ? 4 : (step as 3 | 4),
      date: matchDate,
      time: matchTime,
      presentIds,
      teamAName,
      teamBName,
      teamA: lists.teamA,
      teamB: lists.teamB,
      bench: [...lists.benchA, ...lists.benchB],
      benchA: lists.benchA,
      benchB: lists.benchB,
      avgA: newAvgA,
      avgB: newAvgB,
      scoreA,
      scoreB,
      events,
      isImprovised,
      matchType: isImprovised ? 'improvised' : 'official'
    });

    const name = groupMembers[player.id]?.nick || groupMembers[player.id]?.name || 'Jogador';
    const targetLabel =
      targetSlot === 'teamA'
        ? teamAName
        : targetSlot === 'teamB'
        ? teamBName
        : targetSlot === 'benchA'
        ? `Reserva ${teamAName}`
        : `Reserva ${teamBName}`;
    setSwapFeedback(`${name} movido para ${targetLabel}!`);
    setTimeout(() => setSwapFeedback(null), 4000);
  };

  const handleChangeFormationA = async (newFormationId: string) => {
    setFormationA(newFormationId);
    const formDef = getMatchFormation(newFormationId, gameMode);
    const newSlots = mapPlayersToTacticalSlots(drawResult?.teamA || [], formDef, groupCards);
    setSlotsA(newSlots);
    if (activeMatchDraft) {
      await saveActiveMatchDraft({
        ...activeMatchDraft,
        formationA: newFormationId,
        slotsA: newSlots
      });
    }
  };

  const handleChangeFormationB = async (newFormationId: string) => {
    setFormationB(newFormationId);
    const formDef = getMatchFormation(newFormationId, gameMode);
    const newSlots = mapPlayersToTacticalSlots(drawResult?.teamB || [], formDef, groupCards);
    setSlotsB(newSlots);
    if (activeMatchDraft) {
      await saveActiveMatchDraft({
        ...activeMatchDraft,
        formationB: newFormationId,
        slotsB: newSlots
      });
    }
  };

  const handleChangeAttackTacticA = async (tacticId: string) => {
    setAttackTacticA(tacticId);
    if (activeMatchDraft) {
      await saveActiveMatchDraft({
        ...activeMatchDraft,
        attackTacticA: tacticId
      });
    }
  };

  const handleChangeDefenseTacticA = async (tacticId: string) => {
    setDefenseTacticA(tacticId);
    if (activeMatchDraft) {
      await saveActiveMatchDraft({
        ...activeMatchDraft,
        defenseTacticA: tacticId
      });
    }
  };

  const handleChangeAttackTacticB = async (tacticId: string) => {
    setAttackTacticB(tacticId);
    if (activeMatchDraft) {
      await saveActiveMatchDraft({
        ...activeMatchDraft,
        attackTacticB: tacticId
      });
    }
  };

  const handleChangeDefenseTacticB = async (tacticId: string) => {
    setDefenseTacticB(tacticId);
    if (activeMatchDraft) {
      await saveActiveMatchDraft({
        ...activeMatchDraft,
        defenseTacticB: tacticId
      });
    }
  };

  const handleSwitchModality = async (newMode: GameModality) => {
    setGameMode(newMode);
    localStorage.setItem('futsabadao_preferred_modality', newMode);
    const defaultForm = DEFAULT_FORMATIONS_BY_MODALITY[newMode];
    setFormationA(defaultForm);
    setFormationB(defaultForm);

    const targetStarters = MODALITY_INFO[newMode].startersPerTeam;
    const allA = [...(drawResult?.teamA || []), ...(drawResult?.benchA || [])];
    const allB = [...(drawResult?.teamB || []), ...(drawResult?.benchB || [])];

    const newTeamA = allA.slice(0, targetStarters);
    const newBenchA = allA.slice(targetStarters);
    const newTeamB = allB.slice(0, targetStarters);
    const newBenchB = allB.slice(targetStarters);

    const formDef = getMatchFormation(defaultForm, newMode);
    const newSlotsA = mapPlayersToTacticalSlots(newTeamA, formDef, groupCards);
    const newSlotsB = mapPlayersToTacticalSlots(newTeamB, formDef, groupCards);

    setSlotsA(newSlotsA);
    setSlotsB(newSlotsB);

    const updatedDraw = {
      teamA: newTeamA,
      teamB: newTeamB,
      bench: [...newBenchA, ...newBenchB],
      benchA: newBenchA,
      benchB: newBenchB,
      avgA: drawResult?.avgA || 70,
      avgB: drawResult?.avgB || 70
    };
    setDrawResult(updatedDraw);

    if (activeMatchDraft) {
      await saveActiveMatchDraft({
        ...activeMatchDraft,
        teamA: newTeamA,
        teamB: newTeamB,
        bench: [...newBenchA, ...newBenchB],
        benchA: newBenchA,
        benchB: newBenchB,
        formationA: defaultForm,
        formationB: defaultForm,
        slotsA: newSlotsA,
        slotsB: newSlotsB,
        gameMode: newMode
      });
    }
  };

  // Step 3: Smart Balance Draft Algorithm (OVR + Historical Chemistry Synergy Balanced)
  const executeSmartDraw = () => {
    if (presentIds.length < 2) return;

    const targetStarters = MODALITY_INFO[gameMode].startersPerTeam;
    const currentFormA = formationA || DEFAULT_FORMATIONS_BY_MODALITY[gameMode];
    const currentFormB = formationB || DEFAULT_FORMATIONS_BY_MODALITY[gameMode];

    // Use intelligent machine-learning draft balancer with match history and synergy
    const draftOutcome = smartDraftBalancedTeams(
      presentIds,
      groupCards,
      matches,
      currentGroup.synergyMatrix,
      currentGroup.weeklyRsvpRoles || {},
      targetStarters
    );

    const formDefA = getMatchFormation(currentFormA, gameMode);
    const formDefB = getMatchFormation(currentFormB, gameMode);
    const initialSlotsA = mapPlayersToTacticalSlots(draftOutcome.teamA, formDefA, groupCards);
    const initialSlotsB = mapPlayersToTacticalSlots(draftOutcome.teamB, formDefB, groupCards);
    setSlotsA(initialSlotsA);
    setSlotsB(initialSlotsB);

    const draftData: ActiveMatchDraft = {
      step: 3,
      date: matchDate,
      time: matchTime,
      presentIds,
      teamAName: teamAName || 'Time Vinho',
      teamBName: teamBName || 'Time Azul Claro',
      teamA: draftOutcome.teamA,
      teamB: draftOutcome.teamB,
      bench: [...draftOutcome.benchA, ...draftOutcome.benchB],
      benchA: draftOutcome.benchA,
      benchB: draftOutcome.benchB,
      slotsA: initialSlotsA,
      slotsB: initialSlotsB,
      formationA: currentFormA,
      formationB: currentFormB,
      attackTacticA: attackTacticA || 'contra_ataque',
      defenseTacticA: defenseTacticA || 'bloco_medio',
      attackTacticB: attackTacticB || 'posse_paciente',
      defenseTacticB: defenseTacticB || 'bloco_medio',
      gameMode,
      avgA: draftOutcome.avgA,
      avgB: draftOutcome.avgB,
      scoreA: 0,
      scoreB: 0,
      events: [],
      isImprovised,
      matchType: isImprovised ? 'improvised' : 'official',
      startedAt: Date.now()
    };

    setDrawResult({
      teamA: draftData.teamA,
      teamB: draftData.teamB,
      bench: draftData.bench || [],
      benchA: draftOutcome.benchA,
      benchB: draftOutcome.benchB,
      avgA: draftOutcome.avgA,
      avgB: draftOutcome.avgB
    });

    setScoreA(0);
    setScoreB(0);
    setEvents([]);
    setStep(3);
    saveActiveMatchDraft(draftData);
  };

  // Instant Schedule & Draw with Confirmed Presence (Partida Oficial)
  const handleScheduleAndInstantDraw = (selectedMode: GameModality = gameMode) => {
    setIsImprovised(false);
    const candidateIds = (currentGroup.weeklyRsvpIds && currentGroup.weeklyRsvpIds.length > 0)
      ? currentGroup.weeklyRsvpIds
      : currentGroup.memberIds || [];

    if (candidateIds.length < 2) {
      setPresentIds(candidateIds);
      setStep(2);
      return;
    }

    setGameMode(selectedMode);
    const targetStarters = MODALITY_INFO[selectedMode].startersPerTeam;
    const defaultForm = DEFAULT_FORMATIONS_BY_MODALITY[selectedMode];
    setFormationA(defaultForm);
    setFormationB(defaultForm);

    setPresentIds(candidateIds);
    const draftOutcome = smartDraftBalancedTeams(
      candidateIds,
      groupCards,
      matches,
      currentGroup.synergyMatrix,
      currentGroup.weeklyRsvpRoles || {},
      targetStarters
    );

    const formDef = getMatchFormation(defaultForm, selectedMode);
    const initialSlotsA = mapPlayersToTacticalSlots(draftOutcome.teamA, formDef, groupCards);
    const initialSlotsB = mapPlayersToTacticalSlots(draftOutcome.teamB, formDef, groupCards);
    setSlotsA(initialSlotsA);
    setSlotsB(initialSlotsB);

    const draftData: ActiveMatchDraft = {
      step: 3,
      date: matchDate,
      time: matchTime,
      presentIds: candidateIds,
      teamAName: teamAName || 'Time Vinho',
      teamBName: teamBName || 'Time Azul Claro',
      teamA: draftOutcome.teamA,
      teamB: draftOutcome.teamB,
      bench: [...draftOutcome.benchA, ...draftOutcome.benchB],
      benchA: draftOutcome.benchA,
      benchB: draftOutcome.benchB,
      slotsA: initialSlotsA,
      slotsB: initialSlotsB,
      formationA: defaultForm,
      formationB: defaultForm,
      attackTacticA: attackTacticA || 'contra_ataque',
      defenseTacticA: defenseTacticA || 'bloco_medio',
      attackTacticB: attackTacticB || 'posse_paciente',
      defenseTacticB: defenseTacticB || 'bloco_medio',
      gameMode: selectedMode,
      avgA: draftOutcome.avgA,
      avgB: draftOutcome.avgB,
      scoreA: 0,
      scoreB: 0,
      events: [],
      isImprovised: false,
      matchType: 'official',
      startedAt: Date.now()
    };

    setDrawResult({
      teamA: draftData.teamA,
      teamB: draftData.teamB,
      bench: draftData.bench || [],
      benchA: draftOutcome.benchA,
      benchB: draftOutcome.benchB,
      avgA: draftOutcome.avgA,
      avgB: draftOutcome.avgB
    });

    setScoreA(0);
    setScoreB(0);
    setEvents([]);
    setStep(3);
    saveActiveMatchDraft(draftData);
    confetti({ particleCount: 60, spread: 70, origin: { y: 0.6 } });
    setShowModalityModal(false);
  };

  // Iniciar Partida Improvisada (Sem votação de MVP nem TOTW)
  const handleStartImprovisedMatch = (destination: 'step3' | 'step4' = 'step3') => {
    const candidateIds =
      improvisedPlayerIds.length >= 2
        ? improvisedPlayerIds
        : (currentGroup.weeklyRsvpIds && currentGroup.weeklyRsvpIds.length >= 2)
        ? currentGroup.weeklyRsvpIds
        : currentGroup.memberIds || [];

    if (candidateIds.length < 2) {
      alert('Selecione pelo menos 2 atletas para iniciar a partida improvisada.');
      return;
    }

    setIsImprovised(true);
    setPresentIds(candidateIds);
    const chosenTeamA = improvisedTeamAName.trim() || 'Time Vinho';
    const chosenTeamB = improvisedTeamBName.trim() || 'Time Azul Claro';
    setTeamAName(chosenTeamA);
    setTeamBName(chosenTeamB);

    const draftOutcome = smartDraftBalancedTeams(
      candidateIds,
      groupCards,
      matches,
      currentGroup.synergyMatrix
    );

    const draftData: ActiveMatchDraft = {
      step: destination === 'step4' ? 4 : 3,
      date: matchDate,
      time: matchTime,
      presentIds: candidateIds,
      teamAName: chosenTeamA,
      teamBName: chosenTeamB,
      teamA: draftOutcome.teamA,
      teamB: draftOutcome.teamB,
      bench: [...draftOutcome.benchA, ...draftOutcome.benchB],
      benchA: draftOutcome.benchA,
      benchB: draftOutcome.benchB,
      avgA: draftOutcome.avgA,
      avgB: draftOutcome.avgB,
      scoreA: 0,
      scoreB: 0,
      events: [],
      isImprovised: true,
      matchType: 'improvised',
      startedAt: Date.now()
    };

    setDrawResult({
      teamA: draftData.teamA,
      teamB: draftData.teamB,
      bench: draftData.bench || [],
      benchA: draftOutcome.benchA,
      benchB: draftOutcome.benchB,
      avgA: draftOutcome.avgA,
      avgB: draftOutcome.avgB
    });

    setScoreA(0);
    setScoreB(0);
    setEvents([]);
    setStep(destination === 'step4' ? 4 : 3);
    saveActiveMatchDraft(draftData);
    setShowImprovisedModal(false);
    confetti({ particleCount: 75, spread: 80, origin: { y: 0.6 } });
  };

  const handleStartLiveMatch = () => {
    setStep(4);
    if (drawResult) {
      saveActiveMatchDraft({
        step: 4,
        date: matchDate,
        time: matchTime,
        presentIds,
        teamAName,
        teamBName,
        teamA: drawResult.teamA,
        teamB: drawResult.teamB,
        bench: drawResult.bench,
        benchA: drawResult.benchA || activeMatchDraft?.benchA,
        benchB: drawResult.benchB || activeMatchDraft?.benchB,
        avgA: drawResult.avgA,
        avgB: drawResult.avgB,
        scoreA,
        scoreB,
        events,
        isImprovised,
        matchType: isImprovised ? 'improvised' : 'official'
      });
    }
  };

  // Live Match event adjustments
  const adjustStat = (userId: string, type: 'goal' | 'assist', delta: number, team: 'A' | 'B') => {
    if (isFinishingRef.current) return;
    let nextEvents = [...events];
    let nextScoreA = scoreA;
    let nextScoreB = scoreB;

    if (delta > 0) {
      nextEvents.push({ userId, type, team });
    } else {
      const idx = [...nextEvents]
        .reverse()
        .findIndex((e) => e.userId === userId && e.type === type && e.team === team);
      if (idx !== -1) {
        const actualIdx = nextEvents.length - 1 - idx;
        nextEvents.splice(actualIdx, 1);
      }
    }

    if (type === 'goal') {
      if (team === 'A') nextScoreA = Math.max(0, scoreA + delta);
      if (team === 'B') nextScoreB = Math.max(0, scoreB + delta);
    }

    setEvents(nextEvents);
    setScoreA(nextScoreA);
    setScoreB(nextScoreB);

    if (drawResult && !isFinishingRef.current) {
      saveActiveMatchDraft({
        step: step === 5 ? 4 : (step as 3 | 4),
        date: matchDate,
        time: matchTime,
        presentIds,
        teamAName,
        teamBName,
        teamA: drawResult.teamA,
        teamB: drawResult.teamB,
        bench: drawResult.bench,
        benchA: drawResult.benchA || activeMatchDraft?.benchA,
        benchB: drawResult.benchB || activeMatchDraft?.benchB,
        avgA: drawResult.avgA,
        avgB: drawResult.avgB,
        scoreA: nextScoreA,
        scoreB: nextScoreB,
        events: nextEvents,
        isImprovised,
        matchType: isImprovised ? 'improvised' : 'official'
      });
    }
  };

  const handleFinishMatch = async () => {
    if (!drawResult || isFinishingRef.current) return;
    isFinishingRef.current = true;
    setIsFinishing(true);
    try {
      const isImprov = Boolean(isImprovised || activeMatchDraft?.isImprovised || activeMatchDraft?.matchType === 'improvised');
      const matchData: Omit<MatchRecord, 'id' | 'createdAt'> = {
        groupId: currentGroup.id,
        date: matchDate,
        time: matchTime,
        teamAName,
        teamBName,
        teamA: drawResult.teamA || [],
        teamB: drawResult.teamB || [],
        bench: drawResult.bench || [],
        benchA: drawResult.benchA || [],
        benchB: drawResult.benchB || [],
        formationA: formationA || activeMatchDraft?.formationA,
        formationB: formationB || activeMatchDraft?.formationB,
        attackTacticA: attackTacticA || activeMatchDraft?.attackTacticA,
        defenseTacticA: defenseTacticA || activeMatchDraft?.defenseTacticA,
        attackTacticB: attackTacticB || activeMatchDraft?.attackTacticB,
        defenseTacticB: defenseTacticB || activeMatchDraft?.defenseTacticB,
        gameMode: gameMode || activeMatchDraft?.gameMode,
        scoreA,
        scoreB,
        events,
        isImprovised: isImprov,
        matchType: isImprov ? 'improvised' : 'official'
      };

      const saved = await saveCompletedMatch(matchData);
      await saveActiveMatchDraft(null);

      try {
        confetti({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.6 }
        });
      } catch (confettiErr) {
        console.warn('Confetti error:', confettiErr);
      }

      setDrawResult(null);
      setPresentIds([]);
      setIsImprovised(false);
      setScoreA(0);
      setScoreB(0);
      setEvents([]);
      setSelectedTeamView(null);

      setStep(1);
      if (saved) {
        setShowResultsMatch(saved);
      }
    } catch (err) {
      console.error('Erro ao finalizar partida:', err);
    } finally {
      setIsFinishing(false);
      isFinishingRef.current = false;
    }
  };

  const handleConfirmCancelMatch = async () => {
    setIsCancelling(true);
    try {
      await cancelActiveMatchDraft(cancelReason.trim() || undefined);
      setStep(1);
      setDrawResult(null);
      setScoreA(0);
      setScoreB(0);
      setEvents([]);
      setSelectedTeamView(null);
      setIsImprovised(false);
      const fallbackPresence =
        currentGroup.weeklyRsvpIds && currentGroup.weeklyRsvpIds.length > 0
          ? currentGroup.weeklyRsvpIds
          : [];
      setPresentIds(fallbackPresence);
      setShowCancelModal(false);
      setCancelReason('');
    } catch (err) {
      console.error('Error cancelling match draft:', err);
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Top Controls & Navigation Bar (ADM Cancel Option) */}
      {(step > 1 || activeMatchDraft) && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-stone-900/90 border border-white/10 backdrop-blur-md shadow-lg">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-black uppercase tracking-wider px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/30">
              {step === 2 && 'Passo 2: Lista de Presença'}
              {step === 3 && 'Passo 3: Sorteio & Equilíbrio'}
              {step === 4 && 'Passo 4: Partida Ao Vivo'}
              {step === 5 && 'Passo 5: Revisão Final'}
            </span>
            <span className="text-xs text-stone-400">
              {matchDate} {matchTime ? `• ${matchTime}` : ''}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowCancelModal(true)}
                className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 transition-all flex items-center gap-1.5 shadow-sm active:scale-95"
                title="Cancelar partida em andamento para fazer novos ajustes"
              >
                <XCircle className="w-3.5 h-3.5 text-rose-400" />
                <span>Cancelar Partida (Ajustes)</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* STEP 1: Date & Time */}
      {step === 1 && (
        <div className="flex flex-col gap-6 max-w-lg mx-auto w-full">
          <div>
            <h2 className="font-display text-2xl font-black text-amber-300">Próxima Partida</h2>
            <p className="text-xs text-stone-400">Passo 1 de 4 — Defina a data e o horário do racha</p>
          </div>

          <div className="p-6 rounded-3xl bg-white/5 border border-amber-500/20 flex flex-col gap-4">
            <div>
              <label className="text-xs uppercase font-bold text-stone-400 block mb-1.5 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-amber-400" /> Data do Jogo
              </label>
              <input
                type="date"
                value={matchDate}
                onChange={(e) => setMatchDate(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-white/15 bg-white/5 text-white font-bold focus:outline-none focus:border-amber-400"
              />
            </div>

            <div>
              <label className="text-xs uppercase font-bold text-stone-400 block mb-1.5 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-amber-400" /> Horário
              </label>
              <input
                type="time"
                value={matchTime}
                onChange={(e) => setMatchTime(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-white/15 bg-white/5 text-white font-bold focus:outline-none focus:border-amber-400"
              />
            </div>

            {/* Modalidade do Jogo (FUTSAL, FUT7, FUTEBOL CAMPO) */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs uppercase font-bold text-stone-300 flex items-center gap-1.5">
                  <Shield className="w-4 h-4 text-amber-400" /> Formato do Racha
                </label>
                <span className="text-[10px] text-amber-400 font-bold px-2 py-0.5 rounded-full bg-amber-400/10 border border-amber-400/30">
                  {MODALITY_INFO[gameMode].badge}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(['futsal', 'fut7', 'campo'] as GameModality[]).map((mode) => {
                  const info = MODALITY_INFO[mode];
                  const isSelected = gameMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => {
                        setGameMode(mode);
                        setFormationA(DEFAULT_FORMATIONS_BY_MODALITY[mode]);
                        setFormationB(DEFAULT_FORMATIONS_BY_MODALITY[mode]);
                      }}
                      className={`p-2.5 sm:p-3 rounded-2xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1 relative ${
                        isSelected
                          ? 'bg-amber-400 text-stone-950 border-amber-400 ring-2 ring-amber-400/50 shadow-lg shadow-amber-500/20 font-black scale-[1.02]'
                          : 'bg-stone-900/80 hover:bg-stone-850 text-stone-300 border-white/10'
                      }`}
                    >
                      <span className="text-xl sm:text-2xl">{info.icon}</span>
                      <span className="font-display text-xs font-black uppercase tracking-wider">{info.name}</span>
                      <span className={`text-[10px] font-bold ${isSelected ? 'text-stone-950' : 'text-amber-400'}`}>
                        {info.badge}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowModalityModal(true)}
              className="mt-2 w-full py-3.5 rounded-xl font-bold bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500 text-stone-950 shadow-xl shadow-amber-500/25 hover:brightness-110 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Dices className="w-4 h-4 text-stone-950" />
              <span>Datar & Sortear com Confirmados ({(currentGroup.weeklyRsvpIds || []).length})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPresentIds((currentGroup.weeklyRsvpIds && currentGroup.weeklyRsvpIds.length > 0) ? currentGroup.weeklyRsvpIds : currentGroup.memberIds || []);
                setStep(2);
              }}
              className="w-full py-2.5 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/15 text-stone-300 transition-all flex items-center justify-center gap-1.5"
            >
              Ajustar Lista de Presença Manualmente <Play className="w-3.5 h-3.5 text-stone-400" />
            </button>

            {/* Separador de Modo */}
            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-white/10"></div>
              <span className="flex-shrink mx-3 text-[10px] uppercase font-bold text-stone-500 tracking-wider">
                ou racha avulso
              </span>
              <div className="flex-grow border-t border-white/10"></div>
            </div>

            {/* Botão de Partida Improvisada */}
            <button
              type="button"
              onClick={() => {
                const initialPlayers =
                  currentGroup.weeklyRsvpIds && currentGroup.weeklyRsvpIds.length >= 2
                    ? currentGroup.weeklyRsvpIds
                    : currentGroup.memberIds || [];
                setImprovisedPlayerIds(initialPlayers);
                setShowImprovisedModal(true);
              }}
              className="w-full py-3.5 px-4 rounded-xl font-display text-sm font-black uppercase tracking-wider bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600 hover:from-orange-400 hover:to-amber-500 text-stone-950 shadow-lg shadow-orange-950/40 hover:brightness-110 active:scale-[0.98] transition-all flex items-center justify-center gap-2.5 group"
            >
              <Zap className="w-4 h-4 fill-stone-950 text-stone-950 group-hover:scale-110 transition-transform" />
              <span>Partida Improvisada</span>
            </button>

            <p className="text-[11px] text-stone-400 text-center leading-relaxed">
              ⚡ Sem votação de MVP nem TOTW ao terminar. A partida vai para o histórico e salva os gols e assistências de todos normalmente.
            </p>
          </div>
        </div>
      )}

      {/* STEP 2: Attendance & Player Selection */}
      {step === 2 && (
        <div className="flex flex-col gap-6">
          <div className="flex justify-between items-start flex-wrap gap-4">
            <div>
              <h2 className="font-display text-2xl font-black text-amber-300">Quem vai jogar?</h2>
              <p className="text-xs text-stone-400">
                Passo 2 de 4 — Selecione os jogadores presentes ({presentIds.length} selecionados)
              </p>
            </div>
            <div className="flex gap-2 items-center flex-wrap">
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setShowAddGuestModal(true)}
                  className="px-3 py-1.5 rounded-lg text-xs font-black bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 hover:brightness-110 shadow flex items-center gap-1.5 active:scale-95 cursor-pointer"
                  title="Cadastrar atleta convidado avulso"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>+ Convidado</span>
                </button>
              )}
              <button
                type="button"
                onClick={selectAllMembers}
                className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-white/10 hover:bg-white/20 text-stone-300 transition-colors"
              >
                Todos
              </button>
              <button
                type="button"
                onClick={clearSelection}
                className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-white/10 hover:bg-white/20 text-stone-300 transition-colors"
              >
                Limpar
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {(currentGroup.memberIds || []).map((mId) => {
              const profile = groupMembers[mId];
              const card = groupCards[mId];
              const isSelected = presentIds.includes(mId);
              const isGK = card?.position === 'GOL' || card?.isGK;
              const isGuest = card?.isGuest || profile?.isGuest;
              const activeRole = currentGroup.weeklyRsvpRoles?.[mId] || (isGK ? 'GOL' : 'LINHA');
              const effectiveCard = getEffectivePlayerCard(card, activeRole);
              const ovr = effectiveCard ? calculateOVR(effectiveCard, stats, activeRole) : 60;
              const gkOvr = card ? calculateOVR(card, stats, 'GOL') : 75;
              const lineOvr = card ? calculateOVR(card, stats, 'LINHA') : 70;
              const secPos = card?.secondaryPosition || 'MEI';

              return (
                <div
                  key={mId}
                  className={`flex flex-col gap-2 p-3 rounded-2xl border transition-all ${
                    isSelected
                      ? 'bg-amber-400/15 border-amber-400/60 shadow-md'
                      : 'bg-white/5 border-white/10 hover:bg-white/10'
                  }`}
                >
                  <label className="flex items-center gap-3 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => togglePlayerPresence(mId)}
                      className="w-5 h-5 rounded text-amber-500 accent-amber-500 focus:ring-0 cursor-pointer"
                    />
                    {card?.photo || profile?.photo ? (
                      <img
                        src={card?.photo || profile?.photo}
                        alt={profile?.nick || ''}
                        className="w-11 h-11 rounded-full object-cover border-2 border-amber-400/50"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-full bg-stone-800 border-2 border-amber-400/50 flex items-center justify-center font-bold text-xs text-amber-300">
                        {(profile?.nick || profile?.name || 'J').slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="font-bold text-sm text-white truncate flex items-center gap-1.5">
                        <span>{profile?.nick || profile?.name}</span>
                        {isGuest && (
                          <span className="text-[9px] font-black uppercase px-1.5 py-0.2 rounded bg-stone-800 text-amber-300 border border-amber-400/40">
                            Convidado
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-stone-400">
                        {isGK ? (
                          <span className={activeRole === 'LINHA' ? 'text-blue-300 font-semibold' : 'text-amber-300 font-semibold'}>
                            {activeRole === 'GOL' ? '🧤 Goleiro' : `⚽ Linha (${secPos})`}
                          </span>
                        ) : (
                          `Posição: ${card?.position || 'MEI'}`
                        )}
                      </div>
                    </div>
                    <div className="font-display text-base text-amber-400 font-bold px-2 py-0.5 rounded bg-black/40">
                      {ovr} OVR
                    </div>
                  </label>

                  {/* Dual Role Selector for GK */}
                  {isGK && isSelected && (
                    <div className="pt-1.5 border-t border-white/10 flex items-center justify-between">
                      <span className="text-[10px] text-stone-400">Função:</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setWeeklyRsvpRole(mId, 'GOL')}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase transition-all ${
                            activeRole === 'GOL'
                              ? 'bg-amber-500 text-stone-950 shadow-sm'
                              : 'bg-stone-800 text-stone-400 hover:text-stone-200'
                          }`}
                        >
                          🧤 Gol ({gkOvr})
                        </button>
                        <button
                          type="button"
                          onClick={() => setWeeklyRsvpRole(mId, 'LINHA')}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase transition-all ${
                            activeRole === 'LINHA'
                              ? 'bg-blue-500 text-white shadow-sm'
                              : 'bg-stone-800 text-stone-400 hover:text-stone-200'
                          }`}
                        >
                          ⚽ Linha ({lineOvr})
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-3 justify-between items-center mt-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-5 py-2.5 rounded-xl text-stone-300 font-bold bg-white/10 hover:bg-white/20 transition-colors text-xs sm:text-sm"
              >
                Voltar
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setShowCancelModal(true)}
                  className="px-3.5 py-2.5 rounded-xl text-rose-300 font-bold bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 transition-colors text-xs flex items-center gap-1.5"
                >
                  <XCircle className="w-4 h-4 text-rose-400" /> Cancelar Sorteio
                </button>
              )}
            </div>
            <button
              type="button"
              disabled={presentIds.length < 2}
              onClick={executeSmartDraw}
              className="px-6 py-2.5 rounded-xl font-bold bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 shadow-lg shadow-amber-500/20 hover:brightness-110 disabled:opacity-50 transition-all flex items-center gap-2 text-xs sm:text-sm"
            >
              <Dices className="w-4 h-4" /> Sortear Times com IA ({presentIds.length})
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: Smart Draw Results */}
      {step === 3 && drawResult && (
        <div className="flex flex-col gap-6">
          {isImprovised && (
            <div className="p-3.5 rounded-2xl bg-gradient-to-r from-orange-500/20 via-amber-500/15 to-orange-500/20 border border-orange-500/40 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5 text-orange-200">
                <Zap className="w-4 h-4 text-orange-400 fill-orange-400 shrink-0" />
                <span>
                  <strong>Partida Improvisada Ativa:</strong> O racha será registrado no histórico salvando gols e assistências normalmente, sem votação de MVP nem TOTW.
                </span>
              </div>
              <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-full bg-orange-500/30 text-orange-300 shrink-0">
                Sem Votação
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-black text-amber-300">Times Sorteados & Equilibrados</h2>
              <p className="text-xs text-stone-400">
                Passo 3 de 4 — {totalMatchPlayers} jogadores • Calibrados por OVR e entrosamento
              </p>
            </div>

            {/* ADICIONAR JOGADOR (Only Creator can exceed 18) */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (totalMatchPlayers >= 18 && !isCreator) {
                    alert('Limite de 18 atingido! Apenas o Criador do grupo tem permissão para exceder 18 jogadores na partida.');
                    return;
                  }
                  setShowAddPlayerModal(true);
                }}
                disabled={totalMatchPlayers >= 18 && !isCreator}
                className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-lg transition-all active:scale-95 ${
                  totalMatchPlayers >= 18 && !isCreator
                    ? 'bg-stone-800 text-stone-500 border border-stone-700 cursor-not-allowed'
                    : totalMatchPlayers >= 18 && isCreator
                    ? 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:brightness-110 text-white border border-purple-400/50 shadow-purple-900/30'
                    : 'bg-gradient-to-r from-amber-400 to-amber-500 hover:brightness-110 text-stone-950 shadow-amber-500/20'
                }`}
                title={totalMatchPlayers >= 18 && !isCreator ? 'Apenas o Criador pode ultrapassar 18 jogadores' : 'Adicionar jogador a um dos times'}
              >
                <UserPlus className="w-4 h-4" />
                <span>{totalMatchPlayers >= 18 && isCreator ? 'Adicionar Jogador (Criador) 👑' : 'Adicionar Jogador'}</span>
              </button>
            </div>
          </div>

          {/* Dica de troca de times */}
          <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-400/25 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-amber-200">
              <ArrowLeftRight className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                <strong>Troca Rápida de Time:</strong> Clique em um jogador e depois em outro para inverter os times instantaneamente.
              </span>
            </div>
            {swapSelected && (
              <span className="text-[11px] font-bold text-amber-400 bg-amber-500/20 px-2.5 py-1 rounded-full border border-amber-400/30 animate-pulse">
                1 Selecionado!
              </span>
            )}
          </div>

          {/* Feedback Toast */}
          {swapFeedback && (
            <div className="p-3 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-bold flex items-center gap-2 animate-fadeIn">
              <CheckCircle className="w-4 h-4 text-emerald-400" />
              <span>{swapFeedback}</span>
            </div>
          )}

          {/* MODALITY SWITCHER & VIEW TOGGLE TOOLBAR */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-2xl bg-stone-900/90 border border-white/10 shadow-lg">
            {/* Modality Tabs */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider mr-1">
                Modalidade:
              </span>
              {(['futsal', 'fut7', 'campo'] as GameModality[]).map((mode) => {
                const info = MODALITY_INFO[mode];
                const isSelected = gameMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => handleSwitchModality(mode)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                      isSelected
                        ? 'bg-amber-400 text-stone-950 font-black shadow-md'
                        : 'bg-white/5 hover:bg-white/10 text-stone-300'
                    }`}
                  >
                    <span>{info.icon}</span>
                    <span>{info.name}</span>
                    <span className={`text-[10px] font-mono px-1 py-0.2 rounded ${isSelected ? 'bg-stone-950/20 text-stone-950' : 'text-amber-400'}`}>
                      {info.badge}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* View Mode Toggle: Campinho Tático vs Grade */}
            <div className="flex items-center gap-1 bg-stone-950 p-1 rounded-xl border border-white/10">
              <button
                type="button"
                onClick={() => setMatchViewMode('pitch')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  matchViewMode === 'pitch'
                    ? 'bg-amber-400 text-stone-950 font-black shadow-md'
                    : 'text-stone-400 hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Campinho Tático (Formação)</span>
              </button>
              <button
                type="button"
                onClick={() => setMatchViewMode('grid')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  matchViewMode === 'grid'
                    ? 'bg-amber-400 text-stone-950 font-black shadow-md'
                    : 'text-stone-400 hover:text-white'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Grade de Cartas</span>
              </button>
            </div>
          </div>

          {/* VIEW 1: TACTICAL PITCH LINEUPS WITH FORMATION (CAMPINHO TÁTICO) */}
          {matchViewMode === 'pitch' ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-fadeIn">
              {/* Team A Pitch Lineup */}
              <TeamPitchLineup
                teamKey="A"
                teamName={teamAName}
                onRenameTeam={(newName) => setTeamAName(newName)}
                teamColor="rose"
                playerIds={drawResult.teamA}
                benchIds={drawResult.benchA || activeMatchDraft?.benchA || []}
                modality={gameMode}
                formationId={formationA}
                onChangeFormation={handleChangeFormationA}
                slots={slotsA}
                onUpdateSlots={(newSlots) => setSlotsA(newSlots)}
                attackTactic={attackTacticA}
                defenseTactic={defenseTacticA}
                onChangeAttackTactic={handleChangeAttackTacticA}
                onChangeDefenseTactic={handleChangeDefenseTacticA}
                groupMembers={groupMembers}
                groupCards={groupCards}
                stats={stats}
                avgOVR={drawResult.avgA}
                swapSelected={swapSelected}
                onPlayerCardClick={handlePlayerCardClick}
                isAdmin={Boolean(isAdmin || isCreator)}
              />

              {/* Team B Pitch Lineup */}
              <TeamPitchLineup
                teamKey="B"
                teamName={teamBName}
                onRenameTeam={(newName) => setTeamBName(newName)}
                teamColor="sky"
                playerIds={drawResult.teamB}
                benchIds={drawResult.benchB || activeMatchDraft?.benchB || []}
                modality={gameMode}
                formationId={formationB}
                onChangeFormation={handleChangeFormationB}
                slots={slotsB}
                onUpdateSlots={(newSlots) => setSlotsB(newSlots)}
                attackTactic={attackTacticB}
                defenseTactic={defenseTacticB}
                onChangeAttackTactic={handleChangeAttackTacticB}
                onChangeDefenseTactic={handleChangeDefenseTacticB}
                groupMembers={groupMembers}
                groupCards={groupCards}
                stats={stats}
                avgOVR={drawResult.avgB}
                swapSelected={swapSelected}
                onPlayerCardClick={handlePlayerCardClick}
                isAdmin={Boolean(isAdmin || isCreator)}
              />
            </div>
          ) : (
            /* VIEW 2: TRADITIONAL CARDS GRID VIEW */
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-fadeIn">
              {/* Team A (Vinho) */}
              <div className="p-4 sm:p-6 rounded-3xl bg-gradient-to-br from-[#3a0f1e]/80 to-[#14050b]/90 border border-rose-500/30 flex flex-col gap-4">
                <div className="flex justify-between items-center pb-2 border-b border-rose-500/20">
                  <input
                    type="text"
                    value={teamAName}
                    onChange={(e) => setTeamAName(e.target.value)}
                    className="font-display text-lg sm:text-xl font-black text-rose-300 bg-transparent border-b border-rose-400/40 focus:outline-none focus:border-rose-400 pb-1"
                  />
                  <span className="font-display text-xs sm:text-sm font-bold bg-rose-500/20 text-rose-300 px-3 py-1 rounded-full border border-rose-400/30">
                    OVR Geral: {drawResult.avgA}
                  </span>
                </div>

                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-rose-400/80 mb-3 block">
                    Elenco Titular ({drawResult.teamA.length})
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 justify-items-center">
                    {drawResult.teamA.map((id) => {
                      const isSelectedForSwap = swapSelected?.id === id;
                      return (
                        <div
                          key={id}
                          onClick={() => handlePlayerCardClick(id, 'teamA')}
                          className={`flex flex-col items-center w-full cursor-pointer rounded-2xl p-1 transition-all relative ${
                            isSelectedForSwap
                              ? 'ring-4 ring-amber-400 bg-amber-400/20 scale-105 shadow-2xl shadow-amber-500/50 z-20'
                              : swapSelected
                              ? 'hover:ring-2 hover:ring-amber-300/60 hover:bg-white/5 hover:scale-[1.02]'
                              : 'hover:scale-[1.02]'
                          }`}
                        >
                          {isSelectedForSwap && (
                            <span className="absolute -top-2 bg-amber-400 text-stone-950 font-black text-[9px] uppercase px-2 py-0.5 rounded-full shadow-md z-30 animate-pulse">
                              1º Selecionado
                            </span>
                          )}
                          <FIFAcard card={groupCards[id]} user={groupMembers[id]} stats={stats[id]} className="w-full pointer-events-none" />
                          <span className="font-bold text-xs text-rose-200 mt-1 truncate max-w-[120px]">
                            {groupMembers[id]?.nick || groupMembers[id]?.name || 'Jogador'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Bench Players for Team A */}
                {(() => {
                  const benchAIds = drawResult.benchA || activeMatchDraft?.benchA || [];
                  if (benchAIds.length === 0) return null;
                  return (
                    <div className="mt-3 pt-3 border-t border-rose-500/20">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-rose-300/70 mb-2 flex items-center gap-1.5">
                        <span>🪑</span> Reservas {teamAName} ({benchAIds.length})
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 justify-items-center">
                        {benchAIds.map((id) => {
                          const isSelectedForSwap = swapSelected?.id === id;
                          return (
                            <div
                              key={id}
                              onClick={() => handlePlayerCardClick(id, 'benchA')}
                              className={`flex flex-col items-center w-full cursor-pointer rounded-2xl p-1 transition-all relative ${
                                isSelectedForSwap
                                  ? 'ring-4 ring-amber-400 bg-amber-400/20 scale-105 shadow-2xl shadow-amber-500/50 z-20'
                                  : swapSelected
                                  ? 'hover:ring-2 hover:ring-amber-300/60 hover:bg-white/5 hover:scale-[1.02]'
                                  : 'hover:scale-[1.02]'
                              }`}
                            >
                              {isSelectedForSwap && (
                                <span className="absolute -top-2 bg-amber-400 text-stone-950 font-black text-[9px] uppercase px-2 py-0.5 rounded-full shadow-md z-30 animate-pulse">
                                  1º Selecionado
                                </span>
                              )}
                              <FIFAcard card={groupCards[id]} user={groupMembers[id]} stats={stats[id]} className="w-full pointer-events-none" />
                              <span className="font-bold text-[11px] text-rose-300 mt-1 truncate max-w-[110px]">
                                {groupMembers[id]?.nick || groupMembers[id]?.name} (Reserva)
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Team B (Azul Claro) */}
              <div className="p-4 sm:p-6 rounded-3xl bg-gradient-to-br from-[#0c314d]/80 to-[#031c30]/90 border border-sky-500/30 flex flex-col gap-4">
                <div className="flex justify-between items-center pb-2 border-b border-sky-500/20">
                  <input
                    type="text"
                    value={teamBName}
                    onChange={(e) => setTeamBName(e.target.value)}
                    className="font-display text-lg sm:text-xl font-black text-sky-300 bg-transparent border-b border-sky-400/40 focus:outline-none focus:border-sky-400 pb-1"
                  />
                  <span className="font-display text-xs sm:text-sm font-bold bg-sky-500/20 text-sky-300 px-3 py-1 rounded-full border border-sky-400/30">
                    OVR Geral: {drawResult.avgB}
                  </span>
                </div>

                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-sky-400/80 mb-3 block">
                    Elenco Titular ({drawResult.teamB.length})
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 justify-items-center">
                    {drawResult.teamB.map((id) => {
                      const isSelectedForSwap = swapSelected?.id === id;
                      return (
                        <div
                          key={id}
                          onClick={() => handlePlayerCardClick(id, 'teamB')}
                          className={`flex flex-col items-center w-full cursor-pointer rounded-2xl p-1 transition-all relative ${
                            isSelectedForSwap
                              ? 'ring-4 ring-amber-400 bg-amber-400/20 scale-105 shadow-2xl shadow-amber-500/50 z-20'
                              : swapSelected
                              ? 'hover:ring-2 hover:ring-amber-300/60 hover:bg-white/5 hover:scale-[1.02]'
                              : 'hover:scale-[1.02]'
                          }`}
                        >
                          {isSelectedForSwap && (
                            <span className="absolute -top-2 bg-amber-400 text-stone-950 font-black text-[9px] uppercase px-2 py-0.5 rounded-full shadow-md z-30 animate-pulse">
                              1º Selecionado
                            </span>
                          )}
                          <FIFAcard card={groupCards[id]} user={groupMembers[id]} stats={stats[id]} className="w-full pointer-events-none" />
                          <span className="font-bold text-xs text-sky-200 mt-1 truncate max-w-[120px]">
                            {groupMembers[id]?.nick || groupMembers[id]?.name || 'Jogador'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Bench Players for Team B */}
                {(() => {
                  const benchBIds = drawResult.benchB || activeMatchDraft?.benchB || [];
                  if (benchBIds.length === 0) return null;
                  return (
                    <div className="mt-3 pt-3 border-t border-sky-500/20">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-sky-300/70 mb-2 flex items-center gap-1.5">
                        <span>🪑</span> Reservas {teamBName} ({benchBIds.length})
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 justify-items-center">
                        {benchBIds.map((id) => {
                          const isSelectedForSwap = swapSelected?.id === id;
                          return (
                            <div
                              key={id}
                              onClick={() => handlePlayerCardClick(id, 'benchB')}
                              className={`flex flex-col items-center w-full cursor-pointer rounded-2xl p-1 transition-all relative ${
                                isSelectedForSwap
                                  ? 'ring-4 ring-amber-400 bg-amber-400/20 scale-105 shadow-2xl shadow-amber-500/50 z-20'
                                  : swapSelected
                                  ? 'hover:ring-2 hover:ring-amber-300/60 hover:bg-white/5 hover:scale-[1.02]'
                                  : 'hover:scale-[1.02]'
                              }`}
                            >
                              {isSelectedForSwap && (
                                <span className="absolute -top-2 bg-amber-400 text-stone-950 font-black text-[9px] uppercase px-2 py-0.5 rounded-full shadow-md z-30 animate-pulse">
                                  1º Selecionado
                                </span>
                              )}
                              <FIFAcard card={groupCards[id]} user={groupMembers[id]} stats={stats[id]} className="w-full pointer-events-none" />
                              <span className="font-bold text-[11px] text-sky-300 mt-1 truncate max-w-[110px]">
                                {groupMembers[id]?.nick || groupMembers[id]?.name} (Reserva)
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-3 justify-between items-center mt-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={executeSmartDraw}
                className="px-5 py-2.5 rounded-xl text-stone-300 font-bold bg-white/10 hover:bg-white/20 transition-colors flex items-center gap-1.5 text-xs sm:text-sm"
              >
                <Dices className="w-4 h-4" /> Sortear Novamente
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setShowCancelModal(true)}
                  className="px-3.5 py-2.5 rounded-xl text-rose-300 font-bold bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 transition-colors text-xs flex items-center gap-1.5"
                >
                  <XCircle className="w-4 h-4 text-rose-400" /> Cancelar Partida
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={handleStartLiveMatch}
              className="px-6 py-2.5 rounded-xl font-bold bg-gradient-to-r from-emerald-500 to-emerald-600 text-white shadow-lg shadow-emerald-500/20 hover:brightness-110 transition-all flex items-center gap-2 text-xs sm:text-sm"
            >
              <Play className="w-4 h-4" /> Iniciar Partida Ao Vivo
            </button>
          </div>
        </div>
      )}

      {/* STEP 4: Live Scoreboard */}
      {step === 4 && drawResult && (
        <div className="flex flex-col gap-6 max-w-2xl mx-auto w-full">
          {isImprovised && (
            <div className="p-3.5 rounded-2xl bg-gradient-to-r from-orange-500/20 via-amber-500/15 to-orange-500/20 border border-orange-500/40 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5 text-orange-200">
                <Zap className="w-4 h-4 text-orange-400 fill-orange-400 shrink-0" />
                <span>
                  <strong>Partida Improvisada em Andamento:</strong> Gols e assistências contam para as estatísticas individuais. Sem votação de MVP nem TOTW após o jogo.
                </span>
              </div>
              <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-full bg-orange-500/30 text-orange-300 shrink-0">
                Sem Votação
              </span>
            </div>
          )}

          <div>
            <h2 className="font-display text-2xl font-black text-amber-300">Partida Ao Vivo</h2>
            <p className="text-xs text-stone-400">
              Passo 4 de 4 — Toque no time para registrar gols e assistências em tempo real
            </p>
          </div>

          {/* Giant Scoreboard */}
          <div className="p-8 rounded-3xl bg-gradient-to-b from-[#2a0a16] to-[#0b0710] border-2 border-amber-400/40 shadow-2xl flex items-center justify-around text-center">
            {/* Team A Button (Vinho) */}
            <button
              type="button"
              onClick={() => setSelectedTeamView('A')}
              className="flex-1 p-4 rounded-2xl hover:bg-rose-500/10 transition-colors flex flex-col items-center"
            >
              <h3 className="font-display text-lg sm:text-xl font-black text-rose-400 truncate max-w-[140px]">
                {teamAName}
              </h3>
              <span className="font-display text-6xl sm:text-7xl font-black text-white my-2">{scoreA}</span>
              <span className="text-xs font-bold text-stone-400 bg-black/40 px-3 py-1 rounded-full">
                Toque p/ registrar
              </span>
            </button>

            <span className="font-display text-3xl text-amber-400 font-bold px-2">X</span>

            {/* Team B Button (Azul Mais Claro) */}
            <button
              type="button"
              onClick={() => setSelectedTeamView('B')}
              className="flex-1 p-4 rounded-2xl hover:bg-sky-500/10 transition-colors flex flex-col items-center"
            >
              <h3 className="font-display text-lg sm:text-xl font-black text-sky-400 truncate max-w-[140px]">
                {teamBName}
              </h3>
              <span className="font-display text-6xl sm:text-7xl font-black text-white my-2">{scoreB}</span>
              <span className="text-xs font-bold text-stone-400 bg-black/40 px-3 py-1 rounded-full">
                Toque p/ registrar
              </span>
            </button>
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            {/* Adicionar Jogador Button (Only Creator can exceed 18) */}
            <button
              type="button"
              onClick={() => {
                if (totalMatchPlayers >= 18 && !isCreator) {
                  alert('Limite de 18 atingido! Apenas o Criador do grupo tem permissão para exceder 18 jogadores na partida.');
                  return;
                }
                setShowAddPlayerModal(true);
              }}
              disabled={totalMatchPlayers >= 18 && !isCreator}
              className={`px-5 py-3 rounded-2xl font-bold text-xs border transition-all flex items-center gap-2 active:scale-95 shadow-md ${
                totalMatchPlayers >= 18 && !isCreator
                  ? 'bg-stone-800 text-stone-500 border-stone-700 cursor-not-allowed'
                  : totalMatchPlayers >= 18 && isCreator
                  ? 'bg-purple-600/30 hover:bg-purple-600/40 border-purple-500/50 text-purple-200'
                  : 'bg-amber-500/20 hover:bg-amber-500/30 border-amber-500/40 text-amber-300'
              }`}
              title={totalMatchPlayers >= 18 && !isCreator ? 'Apenas o Criador pode exceder 18' : 'Adicionar jogador à partida'}
            >
              <UserPlus className="w-4 h-4 text-amber-400" />
              <span>{totalMatchPlayers >= 18 && isCreator ? 'Adicionar Jogador (Criador) 👑' : 'Adicionar Jogador'}</span>
            </button>

            {gameMode === 'campo' && !isImprovised && (
              <div className="w-full p-3.5 rounded-2xl bg-emerald-950/40 border border-emerald-500/40 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2.5 text-emerald-200">
                  <span className="text-base">🌿</span>
                  <span>
                    <strong>Partida Fut 11 (Campo):</strong> Ao finalizar, a súmula será salva no Histórico Oficial e a votação dos Craques da Partida será liberada aos participantes (sem participação no TOTW).
                  </span>
                </div>
                <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shrink-0">
                  Votação de Craques
                </span>
              </div>
            )}

            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowCancelModal(true)}
                className="px-5 py-3 rounded-2xl font-bold text-xs bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 transition-all flex items-center gap-2 active:scale-95"
              >
                <XCircle className="w-4 h-4 text-rose-400" /> Cancelar / Reiniciar (ADM)
              </button>
            )}

            {isImprovised ? (
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setStep(5)}
                  className="px-5 py-3 rounded-2xl font-display text-xs tracking-wider font-bold bg-white/10 hover:bg-white/20 text-stone-200 border border-white/10 transition-all flex items-center gap-2"
                >
                  Revisar Súmula (Passo 5)
                </button>
                <button
                  type="button"
                  disabled={isFinishing}
                  onClick={handleFinishMatch}
                  className="px-7 py-3 rounded-2xl font-display text-xs sm:text-sm tracking-wider font-black bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600 hover:brightness-110 text-stone-950 shadow-xl shadow-orange-950/40 transition-all flex items-center gap-2 disabled:opacity-50 active:scale-95"
                >
                  <Zap className="w-4 h-4 fill-stone-950" />
                  <span>{isFinishing ? 'Finalizando...' : 'FINALIZAR PARTIDA IMPROVISADA'}</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (isAdmin) setStep(5);
                  else handleFinishMatch();
                }}
                className="px-8 py-3.5 rounded-2xl font-display text-base tracking-wider font-bold bg-gradient-to-r from-red-500 to-rose-600 text-white shadow-xl shadow-red-500/30 hover:brightness-110 transition-all flex items-center gap-2"
              >
                <Trophy className="w-5 h-5" /> FIM DE JOGO
              </button>
            )}
          </div>

          {/* Escalações & Troca de Jogadores Durante o Jogo */}
          <div className="p-4 rounded-3xl bg-stone-900/60 border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                <ArrowLeftRight className="w-3.5 h-3.5 text-amber-400" /> Escalações & Troca Rápida
              </span>
              <span className="text-[11px] text-stone-400">
                Toque em um jogador e depois em outro para trocar de time
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Team A Roster */}
              {(() => {
                const rosterA = getTeamRoster('A');
                return (
                  <div className="p-3 rounded-2xl bg-rose-950/20 border border-rose-500/20 space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-rose-300">
                      <span>{teamAName} ({rosterA.allIds.length})</span>
                      <span className="text-[10px] text-rose-400/70">OVR {drawResult.avgA}</span>
                    </div>
                    <div className="space-y-1">
                      {rosterA.titularIds.map((id) => {
                        const isSelected = swapSelected?.id === id;
                        const u = groupMembers[id];
                        const c = groupCards[id];
                        return (
                          <div
                            key={id}
                            onClick={() => handlePlayerCardClick(id, 'teamA')}
                            className={`flex items-center justify-between p-2 rounded-xl cursor-pointer text-xs transition-all ${
                              isSelected
                                ? 'bg-amber-400/20 border border-amber-400 text-white font-bold ring-2 ring-amber-400/50'
                                : 'bg-white/5 hover:bg-white/10 text-stone-300'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-[10px] text-rose-300 font-bold">{c?.position || 'LIN'}</span>
                              <span className="truncate">{u?.nick || u?.name}</span>
                            </div>
                            {isSelected && (
                              <span className="text-[10px] bg-amber-400 text-stone-950 font-bold px-1.5 py-0.5 rounded">
                                Trocar
                              </span>
                            )}
                          </div>
                        );
                      })}
                      {rosterA.reserveIds.map((id) => {
                        const isSelected = swapSelected?.id === id;
                        const u = groupMembers[id];
                        const c = groupCards[id];
                        return (
                          <div
                            key={id}
                            onClick={() => handlePlayerCardClick(id, 'benchA')}
                            className={`flex items-center justify-between p-2 rounded-xl cursor-pointer text-xs transition-all border border-sky-500/20 ${
                              isSelected
                                ? 'bg-amber-400/20 border-amber-400 text-white font-bold ring-2 ring-amber-400/50'
                                : 'bg-sky-950/20 hover:bg-sky-900/30 text-stone-300'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-[9px] font-mono bg-sky-500/20 text-sky-300 px-1 py-0.2 rounded font-bold">RES</span>
                              <span className="text-[10px] text-stone-400">{c?.position || 'LIN'}</span>
                              <span className="truncate">{u?.nick || u?.name}</span>
                            </div>
                            {isSelected && (
                              <span className="text-[10px] bg-amber-400 text-stone-950 font-bold px-1.5 py-0.5 rounded">
                                Trocar
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* Team B Roster */}
              {(() => {
                const rosterB = getTeamRoster('B');
                return (
                  <div className="p-3 rounded-2xl bg-sky-950/20 border border-sky-500/20 space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-sky-300">
                      <span>{teamBName} ({rosterB.allIds.length})</span>
                      <span className="text-[10px] text-sky-400/70">OVR {drawResult.avgB}</span>
                    </div>
                    <div className="space-y-1">
                      {rosterB.titularIds.map((id) => {
                        const isSelected = swapSelected?.id === id;
                        const u = groupMembers[id];
                        const c = groupCards[id];
                        return (
                          <div
                            key={id}
                            onClick={() => handlePlayerCardClick(id, 'teamB')}
                            className={`flex items-center justify-between p-2 rounded-xl cursor-pointer text-xs transition-all ${
                              isSelected
                                ? 'bg-amber-400/20 border border-amber-400 text-white font-bold ring-2 ring-amber-400/50'
                                : 'bg-white/5 hover:bg-white/10 text-stone-300'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-[10px] text-sky-300 font-bold">{c?.position || 'LIN'}</span>
                              <span className="truncate">{u?.nick || u?.name}</span>
                            </div>
                            {isSelected && (
                              <span className="text-[10px] bg-amber-400 text-stone-950 font-bold px-1.5 py-0.5 rounded">
                                Trocar
                              </span>
                            )}
                          </div>
                        );
                      })}
                      {rosterB.reserveIds.map((id) => {
                        const isSelected = swapSelected?.id === id;
                        const u = groupMembers[id];
                        const c = groupCards[id];
                        return (
                          <div
                            key={id}
                            onClick={() => handlePlayerCardClick(id, 'benchB')}
                            className={`flex items-center justify-between p-2 rounded-xl cursor-pointer text-xs transition-all border border-sky-500/20 ${
                              isSelected
                                ? 'bg-amber-400/20 border-amber-400 text-white font-bold ring-2 ring-amber-400/50'
                                : 'bg-sky-950/20 hover:bg-sky-900/30 text-stone-300'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-[9px] font-mono bg-sky-500/20 text-sky-300 px-1 py-0.2 rounded font-bold">RES</span>
                              <span className="text-[10px] text-stone-400">{c?.position || 'LIN'}</span>
                              <span className="truncate">{u?.nick || u?.name}</span>
                            </div>
                            {isSelected && (
                              <span className="text-[10px] bg-amber-400 text-stone-950 font-bold px-1.5 py-0.5 rounded">
                                Trocar
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Team Events Modal */}
          {selectedTeamView && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
              <div className="relative w-full max-w-md bg-gradient-to-br from-[#2a0a16] to-[#0b0710] border border-amber-500/30 rounded-3xl p-6 shadow-2xl">
                <div className="flex justify-between items-center mb-4">
                  <div>
                    <h3 className="font-display text-xl font-black text-amber-300">
                      {selectedTeamView === 'A' ? teamAName : teamBName}
                    </h3>
                    <p className="text-[11px] text-stone-400">
                      Gols e assistências de todos os jogadores (titulares e reservas)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTeamView(null);
                      setShowModalAddPlayer(false);
                    }}
                    className="p-1.5 rounded-lg text-stone-400 hover:text-white"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                </div>

                <div className="flex flex-col gap-3 max-h-[65vh] overflow-y-auto pr-1">
                  {(() => {
                    const { titularIds, reserveIds, allIds } = getTeamRoster(selectedTeamView);

                    const renderRow = (pId: string, isReserve: boolean) => {
                      const u = groupMembers[pId];
                      const c = groupCards[pId];
                      const goalsCount = events.filter(
                        (e) => e.userId === pId && e.type === 'goal' && e.team === selectedTeamView
                      ).length;
                      const assistsCount = events.filter(
                        (e) => e.userId === pId && e.type === 'assist' && e.team === selectedTeamView
                      ).length;

                      return (
                        <div
                          key={pId}
                          className={`flex items-center justify-between p-2.5 sm:p-3 rounded-2xl border transition-all ${
                            isReserve
                              ? 'bg-sky-950/20 border-sky-500/30'
                              : 'bg-white/5 border-white/10'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="relative shrink-0">
                              {c?.photo || u?.photo ? (
                                <img
                                  src={c?.photo || u?.photo}
                                  alt={u?.nick || ''}
                                  className="w-10 h-10 rounded-full object-cover border border-amber-400/40"
                                />
                              ) : (
                                <div className="w-10 h-10 rounded-full bg-stone-800 border border-amber-400/40 flex items-center justify-center font-bold text-xs text-amber-300">
                                  {(u?.nick || u?.name || 'J').slice(0, 2).toUpperCase()}
                                </div>
                              )}
                              {isReserve && (
                                <span className="absolute -bottom-1 -right-1 px-1 py-0.2 text-[8px] font-black uppercase rounded bg-sky-500 text-stone-950 shadow font-mono">
                                  RES
                                </span>
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-bold text-sm text-white truncate max-w-[120px] sm:max-w-[160px]">
                                  {u?.nick || u?.name}
                                </span>
                                {isReserve && (
                                  <span className="text-[9px] font-bold text-sky-300 bg-sky-950/80 px-1.5 py-0.5 rounded border border-sky-400/30 shrink-0">
                                    Reserva
                                  </span>
                                )}
                              </div>
                              <span className="text-[10px] text-stone-400">
                                {c?.position || (c?.isGK ? 'GOL' : 'LIN')} • OVR {c ? calculateOVR(c, stats) : 75}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {/* Goals Counter */}
                            <div className="flex items-center gap-1 bg-black/50 px-2 py-1 rounded-xl border border-white/10">
                              <span className="text-xs">⚽</span>
                              <button
                                type="button"
                                onClick={() => adjustStat(pId, 'goal', -1, selectedTeamView)}
                                className="w-5 h-5 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-xs font-bold active:scale-95"
                              >
                                -
                              </button>
                              <span className="font-display text-sm text-amber-400 font-bold min-w-4 text-center">
                                {goalsCount}
                              </span>
                              <button
                                type="button"
                                onClick={() => adjustStat(pId, 'goal', 1, selectedTeamView)}
                                className="w-5 h-5 rounded-full bg-amber-400 hover:bg-amber-300 text-stone-950 flex items-center justify-center text-xs font-bold active:scale-95"
                              >
                                +
                              </button>
                            </div>

                            {/* Assists Counter */}
                            <div className="flex items-center gap-1 bg-black/50 px-2 py-1 rounded-xl border border-white/10">
                              <span className="text-xs">👟</span>
                              <button
                                type="button"
                                onClick={() => adjustStat(pId, 'assist', -1, selectedTeamView)}
                                className="w-5 h-5 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-xs font-bold active:scale-95"
                              >
                                -
                              </button>
                              <span className="font-display text-sm text-amber-400 font-bold min-w-4 text-center">
                                {assistsCount}
                              </span>
                              <button
                                type="button"
                                onClick={() => adjustStat(pId, 'assist', 1, selectedTeamView)}
                                className="w-5 h-5 rounded-full bg-amber-400 hover:bg-amber-300 text-stone-950 flex items-center justify-center text-xs font-bold active:scale-95"
                              >
                                +
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    };

                    return (
                      <>
                        <div className="space-y-2">
                          <div className="flex items-center justify-between px-1">
                            <span className="text-[11px] font-black uppercase tracking-wider text-amber-300 flex items-center gap-1">
                              ⭐ Titulares em Campo ({titularIds.length})
                            </span>
                          </div>
                          {titularIds.length > 0 ? (
                            titularIds.map((pId) => renderRow(pId, false))
                          ) : (
                            <div className="p-3 text-center text-xs text-stone-400 rounded-xl bg-white/5">
                              Nenhum titular registrado.
                            </div>
                          )}
                        </div>

                        <div className="space-y-2 pt-3 border-t border-white/10">
                          <div className="flex items-center justify-between px-1">
                            <span className="text-[11px] font-black uppercase tracking-wider text-sky-300 flex items-center gap-1">
                              🪑 Banco de Reservas ({reserveIds.length})
                            </span>
                            <span className="text-[10px] text-stone-400 font-medium">
                              Pontua normalmente
                            </span>
                          </div>
                          {reserveIds.length > 0 ? (
                            reserveIds.map((pId) => renderRow(pId, true))
                          ) : (
                            <div className="p-3 text-center text-xs text-stone-400 rounded-xl bg-sky-950/20 border border-sky-500/20">
                              Nenhum reserva relacionado a este time ainda.
                            </div>
                          )}
                        </div>

                        {/* Quick Add Player to this team directly inside modal */}
                        <div className="pt-2 border-t border-white/10">
                          {showModalAddPlayer ? (
                            <div className="p-3 rounded-2xl bg-stone-900/90 border border-amber-500/30 space-y-2.5">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                                  <UserPlus className="w-3.5 h-3.5 text-amber-400" /> Relacionar ao {selectedTeamView === 'A' ? teamAName : teamBName}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setShowModalAddPlayer(false);
                                    setModalAddPlayerId('');
                                  }}
                                  className="text-stone-400 hover:text-white p-1"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>

                              <div className="flex items-center gap-2">
                                <div className="relative flex-1">
                                  <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-2.5" />
                                  <input
                                    type="text"
                                    placeholder="Buscar membro..."
                                    value={modalAddSearch}
                                    onChange={(e) => setModalAddSearch(e.target.value)}
                                    className="w-full pl-8 pr-2.5 py-1.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder-stone-500 focus:outline-none focus:border-amber-400"
                                  />
                                </div>
                                <div className="flex rounded-xl bg-black/40 p-0.5 border border-white/10 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => setModalAddRole('titular')}
                                    className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all ${
                                      modalAddRole === 'titular'
                                        ? 'bg-amber-400 text-stone-950 shadow'
                                        : 'text-stone-400 hover:text-white'
                                    }`}
                                  >
                                    Titular
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setModalAddRole('reserva')}
                                    className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all ${
                                      modalAddRole === 'reserva'
                                        ? 'bg-sky-400 text-stone-950 shadow'
                                        : 'text-stone-400 hover:text-white'
                                    }`}
                                  >
                                    Reserva
                                  </button>
                                </div>
                              </div>

                              {(() => {
                                const candidateIds = (currentGroup.memberIds || []).filter((mId) => {
                                  if (allIds.includes(mId)) return false;
                                  if (!modalAddSearch.trim()) return true;
                                  const u = groupMembers[mId];
                                  const query = modalAddSearch.toLowerCase();
                                  return (
                                    u?.nick?.toLowerCase().includes(query) ||
                                    u?.name?.toLowerCase().includes(query)
                                  );
                                });

                                if (candidateIds.length === 0) {
                                  return (
                                    <div className="p-2 text-center text-xs text-stone-400">
                                      Nenhum outro jogador disponível.
                                    </div>
                                  );
                                }

                                return (
                                  <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                                    {candidateIds.slice(0, 8).map((mId) => {
                                      const u = groupMembers[mId];
                                      const c = groupCards[mId];
                                      return (
                                        <div
                                          key={mId}
                                          onClick={() => handleQuickAddPlayerToTeam(mId, selectedTeamView, modalAddRole === 'reserva')}
                                          className="flex items-center justify-between p-2 rounded-xl bg-white/5 hover:bg-amber-400/20 border border-white/5 hover:border-amber-400/40 cursor-pointer transition-all"
                                        >
                                          <div className="flex items-center gap-2 min-w-0">
                                            <span className="text-[10px] font-bold text-amber-300">
                                              {c?.position || 'LIN'}
                                            </span>
                                            <span className="text-xs text-white truncate font-medium">
                                              {u?.nick || u?.name}
                                            </span>
                                          </div>
                                          <span className="text-[10px] font-bold text-amber-400 flex items-center gap-0.5">
                                            <Plus className="w-3 h-3" /> Relacionar
                                          </span>
                                        </div>
                                      );
                                    })}
                                  </div>
                                );
                              })()}
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setShowModalAddPlayer(true)}
                              className="w-full py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-amber-300 flex items-center justify-center gap-1.5 transition-all"
                            >
                              <UserPlus className="w-3.5 h-3.5 text-amber-400" /> Relacionar Outro Jogador a este Time
                            </button>
                          )}
                        </div>
                      </>
                    );
                  })()}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedTeamView(null);
                    setShowModalAddPlayer(false);
                  }}
                  className="mt-4 w-full py-2.5 rounded-xl font-bold bg-amber-400 text-stone-950 hover:bg-amber-300 transition-colors"
                >
                  Confirmar e Voltar
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* STEP 5: Admin Review & Correction */}
      {step === 5 && drawResult && (
        <div className="flex flex-col gap-6 max-w-2xl mx-auto w-full">
          {isImprovised && (
            <div className="p-3.5 rounded-2xl bg-gradient-to-r from-orange-500/20 via-amber-500/15 to-orange-500/20 border border-orange-500/40 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5 text-orange-200">
                <Zap className="w-4 h-4 text-orange-400 fill-orange-400 shrink-0" />
                <span>
                  <strong>Revisão de Partida Improvisada:</strong> Revise os gols e assistências abaixo. Ao salvar, as estatísticas de cada atleta serão computadas normalmente e a partida irá para o Histórico, sem votação pós-jogo.
                </span>
              </div>
              <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-full bg-orange-500/30 text-orange-300 shrink-0">
                Sem Votação
              </span>
            </div>
          )}

          {gameMode === 'campo' && !isImprovised && (
            <div className="p-3.5 rounded-2xl bg-emerald-950/40 border border-emerald-500/40 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5 text-emerald-200">
                <span className="text-base">🌿</span>
                <span>
                  <strong>Revisão de Partida Fut 11 (Campo):</strong> Ao salvar no Histórico, a votação dos Craques da Partida (1º, 2º e 3º Lugar e Surpresa) será liberada para os atletas participantes. Partidas de campo não participam do TOTW.
                </span>
              </div>
              <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shrink-0">
                Histórico + Craques
              </span>
            </div>
          )}

          <div>
            <h2 className="font-display text-2xl font-black text-amber-300">Revisão do Administrador</h2>
            <p className="text-xs text-stone-400">
              Confira e faça as correções necessárias de gols e assistências antes de registrar no histórico.
            </p>
          </div>

          <div className="p-6 rounded-3xl bg-white/5 border border-amber-500/20 flex flex-col gap-4">
            {/* Formato do Racha na Revisão */}
            <div className="flex items-center justify-between p-3 rounded-2xl bg-black/40 border border-white/10 flex-wrap gap-2">
              <span className="text-xs font-bold text-stone-300 uppercase flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-amber-400" /> Modalidade Oficial:
              </span>
              <div className="flex rounded-xl bg-stone-900 p-0.5 border border-white/10">
                {(['futsal', 'fut7', 'campo'] as GameModality[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      setGameMode(mode);
                      localStorage.setItem('futsabadao_preferred_modality', mode);
                      if (activeMatchDraft) {
                        saveActiveMatchDraft({ ...activeMatchDraft, gameMode: mode });
                      }
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      gameMode === mode
                        ? 'bg-amber-400 text-stone-950 font-black shadow'
                        : 'text-stone-400 hover:text-white'
                    }`}
                  >
                    {mode === 'futsal' && '⚡ Futsal'}
                    {mode === 'fut7' && '🏆 Fut 7'}
                    {mode === 'campo' && '🌿 Fut 11 (Campo)'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-around items-center p-4 bg-black/40 rounded-2xl border border-white/10">
              <div className="text-center">
                <h4 className="font-display text-lg text-rose-400">{teamAName}</h4>
                <span className="font-display text-4xl text-white">{scoreA}</span>
              </div>
              <span className="font-display text-xl text-amber-400 font-bold">X</span>
              <div className="text-center">
                <h4 className="font-display text-lg text-sky-400">{teamBName}</h4>
                <span className="font-display text-4xl text-white">{scoreB}</span>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              {(() => {
                const rosterA = getTeamRoster('A');
                const rosterB = getTeamRoster('B');
                const list: Array<{ id: string; team: 'A' | 'B'; isReserve: boolean }> = [];
                // Team A Titulares
                rosterA.titularIds.forEach((id) => list.push({ id, team: 'A', isReserve: false }));
                // Team A Bench / Reservas
                rosterA.reserveIds.forEach((id) => {
                  if (!list.some((p) => p.id === id)) list.push({ id, team: 'A', isReserve: true });
                });
                // Team B Titulares
                rosterB.titularIds.forEach((id) => list.push({ id, team: 'B', isReserve: false }));
                // Team B Bench / Reservas
                rosterB.reserveIds.forEach((id) => {
                  if (!list.some((p) => p.id === id)) list.push({ id, team: 'B', isReserve: true });
                });
                // Any other bench player or participant with events
                const rawBench = activeMatchDraft?.bench || drawResult.bench || [];
                rawBench.forEach((id) => {
                  if (!list.some((p) => p.id === id)) {
                    const hasTeamA = events.some((e) => e.userId === id && e.team === 'A');
                    list.push({ id, team: hasTeamA ? 'A' : 'B', isReserve: true });
                  }
                });

                return list.map(({ id: pId, team, isReserve }) => {
                  const u = groupMembers[pId];
                  const c = groupCards[pId];
                  const goalsCount = events.filter((e) => e.userId === pId && e.type === 'goal').length;
                  const assistsCount = events.filter((e) => e.userId === pId && e.type === 'assist').length;

                  return (
                    <div
                      key={`${team}-${pId}`}
                      className="flex items-center justify-between p-3 rounded-xl bg-black/30 border border-white/5"
                    >
                      <div className="flex items-center gap-3">
                        <div className="relative">
                          {c?.photo || u?.photo ? (
                            <img
                              src={c?.photo || u?.photo}
                              alt={u?.nick || ''}
                              className="w-9 h-9 rounded-full object-cover border border-amber-400/30"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-stone-800 flex items-center justify-center font-bold text-xs text-amber-300 border border-amber-400/30">
                              {(u?.nick || u?.name || 'J').slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          {isReserve && (
                            <span className="absolute -bottom-1 -right-1 px-1 py-0.2 text-[7px] font-black uppercase rounded bg-sky-500 text-stone-950 font-mono">
                              RES
                            </span>
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-sm text-white">{u?.nick || u?.name}</span>
                            {isReserve && (
                              <span className="text-[9px] font-bold text-sky-300 bg-sky-950/80 px-1 py-0.2 rounded border border-sky-400/30">
                                Reserva
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-stone-400">
                            {team === 'A' ? teamAName : teamBName}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-1">
                          <span className="text-xs">⚽</span>
                          <button
                            type="button"
                            onClick={() => adjustStat(pId, 'goal', -1, team)}
                            className="w-5 h-5 rounded-full bg-white/10 text-white text-xs font-bold active:scale-95"
                          >
                            -
                          </button>
                          <span className="font-display text-sm text-amber-400 min-w-4 text-center">
                            {goalsCount}
                          </span>
                          <button
                            type="button"
                            onClick={() => adjustStat(pId, 'goal', 1, team)}
                            className="w-5 h-5 rounded-full bg-amber-400 text-stone-950 text-xs font-bold active:scale-95"
                          >
                            +
                          </button>
                        </div>

                        <div className="flex items-center gap-1">
                          <span className="text-xs">👟</span>
                          <button
                            type="button"
                            onClick={() => adjustStat(pId, 'assist', -1, team)}
                            className="w-5 h-5 rounded-full bg-white/10 text-white text-xs font-bold active:scale-95"
                          >
                            -
                          </button>
                          <span className="font-display text-sm text-amber-400 min-w-4 text-center">
                            {assistsCount}
                          </span>
                          <button
                            type="button"
                            onClick={() => adjustStat(pId, 'assist', 1, team)}
                            className="w-5 h-5 rounded-full bg-amber-400 text-stone-950 text-xs font-bold active:scale-95"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                });
              })()}
            </div>

            <div className="flex flex-wrap gap-3 mt-4">
              <button
                type="button"
                onClick={() => setStep(4)}
                className="flex-1 min-w-[120px] py-3 rounded-xl font-bold bg-white/10 hover:bg-white/20 text-stone-300 transition-colors text-xs sm:text-sm"
              >
                Voltar à Partida
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setShowCancelModal(true)}
                  className="py-3 px-4 rounded-xl font-bold bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30 transition-colors text-xs flex items-center justify-center gap-1.5"
                >
                  <XCircle className="w-4 h-4 text-rose-400" /> Cancelar Partida
                </button>
              )}
              <button
                type="button"
                disabled={isFinishing}
                onClick={handleFinishMatch}
                className="flex-2 min-w-[160px] py-3 rounded-xl font-bold bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 hover:brightness-110 shadow-lg shadow-amber-500/20 transition-all flex items-center justify-center gap-2 text-xs sm:text-sm disabled:opacity-50"
              >
                <CheckCircle className="w-4 h-4" />
                <span>{isFinishing ? 'Salvando...' : 'Salvar no Histórico'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Match Results & MVP Celebration Modal */}
      {showResultsMatch && (
        <MatchResultsModal
          match={showResultsMatch}
          onClose={() => setShowResultsMatch(null)}
          onOpenVoting={() => setActiveVotingMatch(showResultsMatch)}
        />
      )}

      {/* Match MVP / Craques Voting Modal directly from results */}
      {activeVotingMatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md overflow-y-auto">
          <div className="relative w-full max-w-4xl max-h-[92vh] overflow-y-auto my-auto">
            <button
              type="button"
              onClick={() => setActiveVotingMatch(null)}
              className="absolute top-4 right-4 z-50 p-2 rounded-xl bg-stone-900/90 border border-white/10 text-stone-400 hover:text-white transition-all shadow-lg"
              title="Fechar"
            >
              <X className="w-5 h-5" />
            </button>
            <MatchMvpVotingView
              match={activeVotingMatch}
              onFinishedVoting={() => setActiveVotingMatch(null)}
            />
          </div>
        </div>
      )}

      {/* Confirmation Modal to Cancel Match for Adjustments */}
      {showCancelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
          <div className="relative w-full max-w-lg bg-stone-900 border-2 border-rose-500/40 rounded-3xl p-6 shadow-2xl space-y-5">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-rose-500/20 border border-rose-500/40 text-rose-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-display text-xl font-black text-white">
                  Cancelar Partida para Ajustes?
                </h3>
                <p className="text-xs text-stone-400 mt-1">
                  Função exclusiva de administradores para redefinir o sorteio e permitir novos ajustes.
                </p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-rose-950/30 border border-rose-500/20 space-y-2 text-xs text-stone-300">
              <div className="flex items-start gap-2">
                <span className="text-rose-400 font-bold">•</span>
                <span>
                  O sorteio atual, o placar ({scoreA} x {scoreB}) e os eventos registrados em tempo real serão <strong>descartados</strong> sem salvar no histórico.
                </span>
              </div>
              <div className="flex items-start gap-2">
                <span className="text-amber-400 font-bold">•</span>
                <span>
                  A aba <strong>Próxima Partida</strong> retornará ao início, permitindo que você altere a lista de confirmados, adicione ou remova atletas, altere posições (Gol/Linha) e refaça o sorteio.
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
                Motivo do cancelamento (opcional):
              </label>
              <input
                type="text"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Ex: Mudança de horário / Ajuste de lista / Faltou jogador"
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/10 text-xs text-white placeholder-stone-500 focus:outline-none focus:border-rose-400"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={isCancelling}
                onClick={() => {
                  setShowCancelModal(false);
                  setCancelReason('');
                }}
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 text-stone-300 transition-colors disabled:opacity-50"
              >
                Não, Continuar Partida
              </button>

              <button
                type="button"
                disabled={isCancelling}
                onClick={handleConfirmCancelMatch}
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white shadow-lg shadow-rose-600/30 transition-all flex items-center gap-2 active:scale-95 disabled:opacity-50"
              >
                {isCancelling ? (
                  <span className="inline-block w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
                <span>Sim, Cancelar e Ajustar</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Bottom Swap Action Bar */}
      {swapSelected && (
        <div className="fixed bottom-6 inset-x-4 max-w-xl mx-auto z-50 bg-stone-950/95 border-2 border-amber-400 rounded-2xl p-3.5 shadow-2xl backdrop-blur-md flex items-center justify-between gap-3 text-white animate-fadeIn">
          <div className="flex items-center gap-2.5 min-w-0">
            <ArrowLeftRight className="w-5 h-5 text-amber-400 shrink-0 animate-pulse" />
            <div className="min-w-0">
              <p className="text-xs font-black text-amber-300 truncate">
                Trocando: {groupMembers[swapSelected.id]?.nick || groupMembers[swapSelected.id]?.name || 'Jogador'} (
                {swapSelected.slot.startsWith('teamA') || swapSelected.slot === 'benchA' ? teamAName : teamBName}
                )
              </p>
              <p className="text-[11px] text-stone-300 truncate">
                Toque em outro jogador para inverter os times.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                const isTeamA = swapSelected.slot === 'teamA' || swapSelected.slot === 'benchA';
                handleMovePlayerDirectly(swapSelected, isTeamA ? 'teamB' : 'teamA');
              }}
              className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-black text-xs shadow-sm transition-all"
            >
              Mover p/ {swapSelected.slot === 'teamA' || swapSelected.slot === 'benchA' ? teamBName : teamAName}
            </button>
            <button
              type="button"
              onClick={() => setSwapSelected(null)}
              className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-stone-400 hover:text-white"
              title="Cancelar troca"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Modal: Adicionar Jogador à Partida (Only Creator can exceed 18) */}
      {showAddPlayerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
          <div className="relative w-full max-w-lg bg-stone-900 border-2 border-amber-500/40 rounded-3xl p-6 shadow-2xl space-y-5">
            <div className="flex justify-between items-start">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-black text-white">Adicionar Jogador à Partida</h3>
                  <p className="text-xs text-stone-400">
                    Acrescente um atleta aos times sorteados ({totalMatchPlayers} atuais)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowAddPlayerModal(false);
                  setSelectedAddPlayerId('');
                }}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-stone-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {totalMatchPlayers >= 18 && (
              <div className="p-3 rounded-2xl bg-purple-500/15 border border-purple-500/30 text-purple-200 text-xs flex items-center gap-2">
                <span className="text-base">👑</span>
                <span>
                  <strong>Excedendo os 18 (Criador):</strong> Você é o Criador do grupo e pode adicionar mais atletas além dos 18 oficiais.
                </span>
              </div>
            )}

            {/* Target Team Selection */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
                Adicionar em qual time?
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTargetTeamToAdd('teamA')}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    targetTeamToAdd === 'teamA'
                      ? 'bg-rose-500/25 border-rose-400 text-white font-bold ring-2 ring-rose-400/40'
                      : 'bg-white/5 border-white/10 text-stone-400 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                    <span className="text-xs font-black truncate">{teamAName}</span>
                  </div>
                  <span className="text-[10px] text-rose-300 mt-1 block">Titular ({drawResult?.teamA.length || 0})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTargetTeamToAdd('teamB')}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    targetTeamToAdd === 'teamB'
                      ? 'bg-sky-500/25 border-sky-400 text-white font-bold ring-2 ring-sky-400/40'
                      : 'bg-white/5 border-white/10 text-stone-400 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-sky-400" />
                    <span className="text-xs font-black truncate">{teamBName}</span>
                  </div>
                  <span className="text-[10px] text-sky-300 mt-1 block">Titular ({drawResult?.teamB.length || 0})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTargetTeamToAdd('benchA')}
                  className={`p-2.5 rounded-xl border text-left transition-all ${
                    targetTeamToAdd === 'benchA'
                      ? 'bg-rose-900/40 border-rose-400 text-white font-bold ring-2 ring-rose-400/40'
                      : 'bg-white/5 border-white/10 text-stone-400 hover:text-white'
                  }`}
                >
                  <span className="text-xs font-bold text-rose-300">🪑 Reserva {teamAName}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTargetTeamToAdd('benchB')}
                  className={`p-2.5 rounded-xl border text-left transition-all ${
                    targetTeamToAdd === 'benchB'
                      ? 'bg-sky-900/40 border-sky-400 text-white font-bold ring-2 ring-sky-400/40'
                      : 'bg-white/5 border-white/10 text-stone-400 hover:text-white'
                  }`}
                >
                  <span className="text-xs font-bold text-sky-300">🪑 Reserva {teamBName}</span>
                </button>
              </div>
            </div>

            {/* Role Selection */}
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-black/40 border border-white/10">
              <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400">Posição em campo:</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedRoleToAdd('LINHA')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                    selectedRoleToAdd === 'LINHA'
                      ? 'bg-blue-500 text-white shadow-sm'
                      : 'bg-stone-800 text-stone-400 hover:text-white'
                  }`}
                >
                  ⚽ Linha
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedRoleToAdd('GOL')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                    selectedRoleToAdd === 'GOL'
                      ? 'bg-amber-500 text-stone-950 shadow-sm'
                      : 'bg-stone-800 text-stone-400 hover:text-white'
                  }`}
                >
                  🧤 Goleiro
                </button>
              </div>
            </div>

            {/* Member List */}
            {(() => {
              const currentMatchPlayerIds = [
                ...(drawResult?.teamA || []),
                ...(drawResult?.teamB || []),
                ...(drawResult?.benchA || activeMatchDraft?.benchA || []),
                ...(drawResult?.benchB || activeMatchDraft?.benchB || [])
              ];
              const availableMembers = (currentGroup.memberIds || []).filter(
                (mId) => !currentMatchPlayerIds.includes(mId)
              );

              return (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
                      Selecione o Membro:
                    </label>
                    <span className="text-[10px] text-stone-500">
                      {availableMembers.length} disponíveis fora da partida
                    </span>
                  </div>

                  <div className="relative">
                    <Search className="w-4 h-4 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={addPlayerSearch}
                      onChange={(e) => setAddPlayerSearch(e.target.value)}
                      placeholder="Buscar por nome ou apelido..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl bg-black/50 border border-white/10 text-xs text-white placeholder-stone-500 focus:outline-none focus:border-amber-400"
                    />
                  </div>

                  <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1">
                    {availableMembers.length === 0 ? (
                      <div className="p-4 text-center text-xs text-stone-500">
                        Nenhum outro membro disponível fora da partida.
                      </div>
                    ) : (
                      availableMembers
                        .filter((mId) => {
                          if (!addPlayerSearch.trim()) return true;
                          const u = groupMembers[mId];
                          const q = addPlayerSearch.toLowerCase();
                          return (
                            (u?.name || '').toLowerCase().includes(q) ||
                            (u?.nick || '').toLowerCase().includes(q)
                          );
                        })
                        .map((mId) => {
                          const u = groupMembers[mId];
                          const c = groupCards[mId];
                          const isSelected = selectedAddPlayerId === mId;
                          const isGK = c?.position === 'GOL' || c?.isGK;
                          const ovr = c ? calculateOVR(c, stats, selectedRoleToAdd) : 70;

                          return (
                            <div
                              key={mId}
                              onClick={() => {
                                setSelectedAddPlayerId(mId);
                                if (isGK) setSelectedRoleToAdd('GOL');
                              }}
                              className={`flex items-center justify-between p-2.5 rounded-xl border cursor-pointer transition-all ${
                                isSelected
                                  ? 'bg-amber-400/20 border-amber-400 text-white shadow-md'
                                  : 'bg-white/5 border-white/5 hover:bg-white/10 text-stone-300'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-8 h-8 rounded-full overflow-hidden bg-stone-800 border border-amber-400/30 shrink-0 flex items-center justify-center">
                                  {c?.photo || u?.photo ? (
                                    <img src={c?.photo || u?.photo} alt="" className="w-full h-full object-cover" />
                                  ) : (
                                    <span className="text-[10px] font-bold text-amber-300">
                                      {(u?.nick || u?.name || 'J').slice(0, 2).toUpperCase()}
                                    </span>
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <span className="text-xs font-bold block truncate">{u?.nick || u?.name}</span>
                                  <span className="text-[10px] text-stone-400">
                                    {c?.position || 'MEI'} • OVR {ovr}
                                  </span>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                  isSelected ? 'bg-amber-400 text-stone-950' : 'bg-stone-800 text-stone-400'
                                }`}>
                                  {isSelected ? 'Selecionado' : 'Escolher'}
                                </span>
                              </div>
                            </div>
                          );
                        })
                    )}
                  </div>
                </div>
              );
            })()}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowAddPlayerModal(false);
                  setSelectedAddPlayerId('');
                }}
                className="px-4 py-2.5 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 text-stone-300 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!selectedAddPlayerId}
                onClick={handleAddPlayerToTeam}
                className="px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider bg-gradient-to-r from-amber-400 to-amber-500 hover:brightness-110 text-stone-950 shadow-lg shadow-amber-500/20 disabled:opacity-40 transition-all flex items-center gap-1.5"
              >
                <CheckCircle className="w-4 h-4" />
                <span>Confirmar & Adicionar</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Partida Improvisada (Sem Votação de MVP nem TOTW) */}
      {showImprovisedModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-sm animate-fadeIn">
          <div className="relative w-full max-w-xl bg-stone-900 border-2 border-orange-500/40 rounded-3xl p-5 sm:p-6 shadow-2xl flex flex-col max-h-[92vh] overflow-hidden space-y-4">
            {/* Header */}
            <div className="flex items-start justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-orange-500/20 border border-orange-500/40 text-orange-400 flex items-center justify-center shadow-md shrink-0">
                  <Zap className="w-6 h-6 fill-orange-400" />
                </div>
                <div>
                  <h3 className="font-display text-lg sm:text-xl font-black text-white flex items-center gap-2">
                    Partida Improvisada
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-500/20 text-orange-300 border border-orange-500/30">
                      Modo Avulso
                    </span>
                  </h3>
                  <p className="text-xs text-stone-400">
                    Sem votação de MVP nem TOTW. Gols e assistências vão para o histórico e artilharia.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowImprovisedModal(false)}
                className="p-1.5 rounded-xl text-stone-400 hover:text-white hover:bg-white/10 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Configuration */}
            <div className="flex-1 overflow-y-auto space-y-4 pr-1 custom-scrollbar">
              {/* Info Banner */}
              <div className="p-3.5 rounded-2xl bg-orange-500/10 border border-orange-500/25 flex items-start gap-2.5 text-xs text-orange-200 leading-relaxed">
                <Zap className="w-4 h-4 text-orange-400 fill-orange-400 shrink-0 mt-0.5" />
                <div>
                  <strong>Como funciona:</strong> Ao finalizar este racha, a partida é registrada diretamente no histórico e contabiliza as estatísticas individuais de gols e assistências dos atletas. Votações de MVP e premiações de Seleção da Rodada (TOTW) não serão abertas.
                </div>
              </div>

              {/* Data & Horário */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-stone-400 block mb-1 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-amber-400" /> Data
                  </label>
                  <input
                    type="date"
                    value={matchDate}
                    onChange={(e) => setMatchDate(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-black/50 border border-white/15 text-white text-xs font-bold focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-stone-400 block mb-1 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-amber-400" /> Horário
                  </label>
                  <input
                    type="time"
                    value={matchTime}
                    onChange={(e) => setMatchTime(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-black/50 border border-white/15 text-white text-xs font-bold focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              {/* Nomes dos Times */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-stone-400 block mb-1">
                    Nome do Time A
                  </label>
                  <input
                    type="text"
                    value={improvisedTeamAName}
                    onChange={(e) => setImprovisedTeamAName(e.target.value)}
                    placeholder="Time Vinho"
                    className="w-full px-3.5 py-2 rounded-xl bg-black/50 border border-rose-500/30 text-rose-300 text-xs font-bold focus:outline-none focus:border-rose-400"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-stone-400 block mb-1">
                    Nome do Time B
                  </label>
                  <input
                    type="text"
                    value={improvisedTeamBName}
                    onChange={(e) => setImprovisedTeamBName(e.target.value)}
                    placeholder="Time Azul Claro"
                    className="w-full px-3.5 py-2 rounded-xl bg-black/50 border border-sky-500/30 text-sky-300 text-xs font-bold focus:outline-none focus:border-sky-400"
                  />
                </div>
              </div>

              {/* Jogadores Participantes */}
              <div className="space-y-2 pt-2 border-t border-white/10">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-stone-400 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-amber-400" />
                    Quem vai jogar? ({improvisedPlayerIds.length} selecionados)
                  </label>
                  <div className="flex items-center gap-1.5">
                    {currentGroup.weeklyRsvpIds && currentGroup.weeklyRsvpIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setImprovisedPlayerIds(currentGroup.weeklyRsvpIds || [])}
                        className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30 transition-all"
                      >
                        Confirmados ({currentGroup.weeklyRsvpIds.length})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setImprovisedPlayerIds(currentGroup.memberIds || [])}
                      className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-white/10 hover:bg-white/15 text-stone-300 transition-all"
                    >
                      Todos ({currentGroup.memberIds?.length || 0})
                    </button>
                    <button
                      type="button"
                      onClick={() => setImprovisedPlayerIds([])}
                      className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-white/10 hover:bg-white/15 text-stone-400 transition-all"
                    >
                      Limpar
                    </button>
                  </div>
                </div>

                {/* Busca de Jogadores */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={improvisedSearch}
                    onChange={(e) => setImprovisedSearch(e.target.value)}
                    placeholder="Filtrar por nome ou apelido..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-black/50 border border-white/10 text-xs text-white placeholder-stone-500 focus:outline-none focus:border-amber-400"
                  />
                </div>

                {/* Grid/Lista de Atletas */}
                <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                  {(currentGroup.memberIds || [])
                    .filter((mId) => {
                      if (!improvisedSearch.trim()) return true;
                      const u = groupMembers[mId];
                      const q = improvisedSearch.toLowerCase();
                      return (
                        (u?.name || '').toLowerCase().includes(q) ||
                        (u?.nick || '').toLowerCase().includes(q)
                      );
                    })
                    .map((mId) => {
                      const u = groupMembers[mId];
                      const c = groupCards[mId];
                      const isSelected = improvisedPlayerIds.includes(mId);
                      const isGK = c?.position === 'GOL' || c?.isGK;
                      const ovr = c ? calculateOVR(c, stats, isGK ? 'GOL' : 'LINHA') : 70;

                      return (
                        <div
                          key={mId}
                          onClick={() => {
                            setImprovisedPlayerIds((prev) =>
                              prev.includes(mId)
                                ? prev.filter((id) => id !== mId)
                                : [...prev, mId]
                            );
                          }}
                          className={`flex items-center justify-between p-2 rounded-xl border cursor-pointer transition-all ${
                            isSelected
                              ? 'bg-orange-500/20 border-orange-500/60 text-white shadow-sm'
                              : 'bg-white/5 border-white/5 hover:bg-white/10 text-stone-400'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-7 h-7 rounded-full overflow-hidden bg-stone-800 border border-amber-400/30 shrink-0 flex items-center justify-center">
                              {c?.photo || u?.photo ? (
                                <img src={c?.photo || u?.photo} alt="" className="w-full h-full object-cover" />
                              ) : (
                                <span className="text-[10px] font-bold text-amber-300">
                                  {(u?.nick || u?.name || 'J').slice(0, 2).toUpperCase()}
                                </span>
                              )}
                            </div>
                            <div className="min-w-0">
                              <span className="text-xs font-bold block truncate text-stone-200">
                                {u?.nick || u?.name}
                              </span>
                              <span className="text-[10px] text-stone-400">
                                {c?.position || 'MEI'} • OVR {ovr}
                              </span>
                            </div>
                          </div>

                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full transition-colors ${
                              isSelected
                                ? 'bg-orange-500 text-stone-950 font-black'
                                : 'bg-stone-800 text-stone-500'
                            }`}
                          >
                            {isSelected ? '✓ Presente' : '+ Adicionar'}
                          </span>
                        </div>
                      );
                    })}
                </div>
              </div>
            </div>

            {/* Footer Buttons */}
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-white/10 shrink-0">
              <button
                type="button"
                onClick={() => setShowImprovisedModal(false)}
                className="px-4 py-2.5 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 text-stone-300 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => handleStartImprovisedMatch('step3')}
                disabled={improvisedPlayerIds.length < 2 && (currentGroup.memberIds || []).length < 2}
                className="px-4 py-2.5 rounded-xl text-xs font-bold bg-white/15 hover:bg-white/25 text-amber-300 border border-amber-500/30 transition-all disabled:opacity-40"
                title="Montar e conferir times no campo tático"
              >
                Montar no Campinho
              </button>
              <button
                type="button"
                onClick={() => handleStartImprovisedMatch('step4')}
                disabled={improvisedPlayerIds.length < 2 && (currentGroup.memberIds || []).length < 2}
                className="px-5 py-2.5 rounded-xl font-display text-xs font-black uppercase tracking-wider bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600 hover:brightness-110 text-stone-950 shadow-lg shadow-orange-950/40 transition-all flex items-center gap-1.5 active:scale-95 disabled:opacity-40"
              >
                <Zap className="w-3.5 h-3.5 fill-stone-950" />
                <span>Sortear & Iniciar Ao Vivo</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE SELEÇÃO DE MODALIDADE (FUTSAL, FUT7, FUTEBOL CAMPO) */}
      {showModalityModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-stone-950 border-2 border-amber-500/60 rounded-3xl p-5 sm:p-7 max-w-lg w-full space-y-5 shadow-2xl animate-scaleUp">
            <div className="flex items-center justify-between pb-3 border-b border-amber-500/20">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-400/20 border border-amber-400/40 text-amber-400 flex items-center justify-center shadow-md">
                  <Dices className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-base sm:text-lg font-black text-white uppercase tracking-wider">
                    Modalidade do Racha
                  </h3>
                  <span className="text-xs text-amber-300 font-bold">
                    Datar & Sortear • {matchDate.split('-').reverse().join('/')} às {matchTime}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowModalityModal(false)}
                className="w-8 h-8 rounded-full bg-stone-900 hover:bg-stone-800 text-stone-400 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-stone-300 leading-relaxed">
              Escolha se a partida será <strong>FUTSAL</strong>, <strong>FUT7</strong> ou <strong>FUTEBOL DE CAMPO</strong>. O algoritmo montará os elencos equilibrados e configurará o campinho tático com as melhores opções de formação:
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(['futsal', 'fut7', 'campo'] as GameModality[]).map((mode) => {
                const info = MODALITY_INFO[mode];
                const isSelected = gameMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setGameMode(mode)}
                    className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-3 relative overflow-hidden ${
                      isSelected
                        ? 'bg-amber-400 text-stone-950 border-amber-400 ring-2 ring-amber-400/70 shadow-xl shadow-amber-500/25 scale-[1.02]'
                        : 'bg-stone-900/90 hover:bg-stone-850 text-stone-200 border-white/10 hover:border-amber-400/40'
                    }`}
                  >
                    {isSelected && (
                      <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-stone-950 text-amber-400 flex items-center justify-center text-[10px] font-black">
                        ✓
                      </span>
                    )}
                    <span className="text-2xl">{info.icon}</span>
                    <div>
                      <span className="font-display font-black text-sm block uppercase tracking-wide">
                        {info.name}
                      </span>
                      <span className={`text-[11px] font-bold block mt-0.5 ${isSelected ? 'text-stone-950' : 'text-amber-400'}`}>
                        {info.badge}
                      </span>
                      <span className={`text-[10px] block mt-1 leading-snug ${isSelected ? 'text-stone-900' : 'text-stone-400'}`}>
                        {info.description}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="pt-2 flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowModalityModal(false)}
                className="w-1/3 py-3 rounded-xl bg-stone-900 hover:bg-stone-800 text-stone-300 text-xs font-bold transition-all cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => handleScheduleAndInstantDraw(gameMode)}
                className="w-2/3 py-3 rounded-xl bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500 hover:brightness-110 text-stone-950 text-xs font-black uppercase tracking-wider shadow-lg shadow-amber-500/25 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Dices className="w-4 h-4 text-stone-950" />
                <span>Sortear em {MODALITY_INFO[gameMode].name.toUpperCase()} 🚀</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal para Adicionar Convidado */}
      <AddGuestModal
        isOpen={showAddGuestModal}
        onClose={() => setShowAddGuestModal(false)}
      />
    </div>
  );
};
