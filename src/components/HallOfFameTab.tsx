import React, { useState, useMemo, useEffect } from 'react';
import { motion } from 'motion/react';
import { useGroup } from '../context/GroupContext';
import { useAuth } from '../context/AuthContext';
import { FIFAcard } from './FIFAcard';
import { calculateOVR, TotwLineup, MatchRecord, MatchMvpVote } from '../types';
import { isGroupOwner, isGroupAdmin } from '../utils/groupPermissions';
import { RevoteMvpModal } from './RevoteMvpModal';
import {
  Trophy,
  Award,
  Crown,
  Sparkles,
  Flame,
  Star,
  ShieldCheck,
  Medal,
  Users,
  Calendar,
  Lock,
  CheckCircle2,
  HelpCircle,
  Eye,
  Scale,
  Check,
  AlertTriangle,
  ChevronDown,
  ArrowRight,
  ShieldAlert,
  Clock,
  UserCheck,
  SlidersHorizontal,
  Edit3,
  X,
  Save,
  RotateCcw,
  Zap
} from 'lucide-react';

interface HallOfFameTabProps {
  onSelectPlayer?: (userId: string) => void;
}

export const HallOfFameTab: React.FC<HallOfFameTabProps> = ({ onSelectPlayer }) => {
  const {
    currentGroup,
    groupMembers,
    groupCards,
    stats,
    matches,
    resolveMatchMvpTieBreak,
    adminSetMatchPodium,
    setMatchSurpriseWinner,
    finalizeMatchMvpVoting,
    realignTotmCardsWithTiebreak
  } = useGroup();
  const { firebaseUser } = useAuth();
  const [activeCategory, setActiveCategory] = useState<'all' | 'totw' | 'totm'>('all');
  const [activeSubTab, setActiveSubTab] = useState<'podium' | 'transparency' | 'tiebreak'>('podium');

  const [finalizingVoting, setFinalizingVoting] = useState<boolean>(false);
  const [votingFeedbackMsg, setVotingFeedbackMsg] = useState<string | null>(null);
  const [realigningTotm, setRealigningTotm] = useState<boolean>(false);
  const [realignSuccessMsg, setRealignSuccessMsg] = useState<string | null>(null);

  // Single-use revote modal state (1x permitida)
  const [showRevoteModal, setShowRevoteModal] = useState<boolean>(false);
  const [revoteSuccessMsg, setRevoteSuccessMsg] = useState<string | null>(null);

  // Match selector for transparency & tiebreak
  const [selectedMatchId, setSelectedMatchId] = useState<string>('');

  // Admin tie break local selection state: { top1: string, top2: string, top3: string }
  const [tieBreakOrder, setTieBreakOrder] = useState<{ top1: string; top2: string; top3: string }>({
    top1: '',
    top2: '',
    top3: ''
  });
  const [savingTieBreak, setSavingTieBreak] = useState(false);
  const [tieBreakError, setTieBreakError] = useState<string | null>(null);

  // Creator manual surprise assignment state
  const [creatorTargetMatchId, setCreatorTargetMatchId] = useState<string>('');
  const [creatorChosenPlayerId, setCreatorChosenPlayerId] = useState<string>('');
  const [creatorGrantCard, setCreatorGrantCard] = useState<boolean>(true);
  const [creatorGrantPoint, setCreatorGrantPoint] = useState<boolean>(true);
  const [savingCreatorSurprise, setSavingCreatorSurprise] = useState<boolean>(false);
  const [creatorFeedbackMsg, setCreatorFeedbackMsg] = useState<string | null>(null);

  // Admin Podium Override Modal State
  const [isEditPodiumModalOpen, setIsEditPodiumModalOpen] = useState<boolean>(false);
  const [editTargetMatchId, setEditTargetMatchId] = useState<string>('');
  const [editTop1, setEditTop1] = useState<string>('');
  const [editTop2, setEditTop2] = useState<string>('');
  const [editTop3, setEditTop3] = useState<string>('');
  const [editSurprise, setEditSurprise] = useState<string>('');
  const [savingPodiumEdit, setSavingPodiumEdit] = useState<boolean>(false);
  const [editPodiumError, setEditPodiumError] = useState<string | null>(null);
  const [editPodiumSuccess, setEditPodiumSuccess] = useState<string | null>(null);

  if (!currentGroup) return null;

  const isOwner = isGroupOwner(currentGroup, firebaseUser);
  const isMod = isGroupAdmin(currentGroup, firebaseUser);
  const isAdmin = isOwner || isMod;
  const isCreator = isOwner || isAdmin;

  // Garantir que a transparência de votos seja visível exclusivamente para o Criador do grupo
  useEffect(() => {
    if (!isOwner && activeSubTab === 'transparency') {
      setActiveSubTab('podium');
    }
  }, [isOwner, activeSubTab]);

  const memberIds = currentGroup.memberIds || [];

  // All matches list
  const allMatchesList = useMemo(() => matches || [], [matches]);

  // Matches with MVP votes or explicit awards
  const matchesWithVotes = useMemo(() => {
    return (matches || []).filter(
      (m) =>
        (m.motmWinners && m.motmWinners.length > 0) ||
        (m.mvpVotes && Object.keys(m.mvpVotes).length > 0) ||
        Boolean(m.surpriseWinner || m.surpriseRewardedUserId)
    );
  }, [matches]);

  const activeMatch = useMemo(() => {
    const targetId = creatorTargetMatchId || selectedMatchId;
    if (targetId) {
      const found = allMatchesList.find((m) => m.id === targetId);
      if (found) return found;
    }
    return matchesWithVotes[0] || allMatchesList[0] || null;
  }, [allMatchesList, matchesWithVotes, selectedMatchId, creatorTargetMatchId]);

  // Target match for manual surprise assignment (always defaults to activeMatch or latest match)
  const targetMatchForSurprise = useMemo(() => {
    const targetId = creatorTargetMatchId || selectedMatchId || activeMatch?.id;
    return allMatchesList.find((m) => m.id === targetId) || activeMatch || allMatchesList[0] || null;
  }, [allMatchesList, creatorTargetMatchId, selectedMatchId, activeMatch]);

  const currentMatchToInspect = targetMatchForSurprise || activeMatch || allMatchesList[0] || null;

  const participantIdsForCurrentMatch = useMemo(() => {
    if (!currentMatchToInspect) return [];
    return Array.from(
      new Set([
        ...(currentMatchToInspect.teamA || []),
        ...(currentMatchToInspect.teamB || []),
        ...(currentMatchToInspect.bench || [])
      ])
    ).filter(Boolean);
  }, [currentMatchToInspect]);

  const isCurrentUserParticipantInCurrentMatch = useMemo(() => {
    if (!firebaseUser) return false;
    return participantIdsForCurrentMatch.includes(firebaseUser.uid);
  }, [participantIdsForCurrentMatch, firebaseUser]);

  const currentUserVoteInCurrentMatch = useMemo(() => {
    if (!currentMatchToInspect || !firebaseUser) return null;
    return currentMatchToInspect.mvpVotes?.[firebaseUser.uid] || null;
  }, [currentMatchToInspect, firebaseUser]);

  const hasCurrentUserAlreadyRevoted = useMemo(() => {
    if (!currentMatchToInspect || !firebaseUser) return false;
    return Boolean(
      currentUserVoteInCurrentMatch?.hasRevoted ||
      currentMatchToInspect.revotedVoterIds?.includes(firebaseUser.uid)
    );
  }, [currentMatchToInspect, currentUserVoteInCurrentMatch, firebaseUser]);

  const isCurrentMatchVotingFinalized = useMemo(() => {
    if (!currentMatchToInspect) return false;
    return Boolean(currentMatchToInspect.mvpFinalized || currentMatchToInspect.mvpVotingClosed);
  }, [currentMatchToInspect]);

  // Sync creatorTargetMatchId when activeMatch is ready
  useEffect(() => {
    if (!creatorTargetMatchId && targetMatchForSurprise?.id) {
      setCreatorTargetMatchId(targetMatchForSurprise.id);
    }
  }, [targetMatchForSurprise?.id, creatorTargetMatchId]);

  // Whenever targetMatchForSurprise changes, immediately sync creatorChosenPlayerId with that match's surprise!
  useEffect(() => {
    if (targetMatchForSurprise) {
      if (targetMatchForSurprise.surpriseWinner) {
        setCreatorChosenPlayerId(targetMatchForSurprise.surpriseWinner);
      } else if (targetMatchForSurprise.surpriseRewardedUserId) {
        setCreatorChosenPlayerId(targetMatchForSurprise.surpriseRewardedUserId);
      } else {
        setCreatorChosenPlayerId('');
      }
    }
  }, [targetMatchForSurprise?.id, targetMatchForSurprise?.surpriseWinner, targetMatchForSurprise?.surpriseRewardedUserId]);

  const handleSelectReferenceMatch = (newMatchId: string) => {
    setCreatorTargetMatchId(newMatchId);
    setSelectedMatchId(newMatchId);
    const m = allMatchesList.find((match) => match.id === newMatchId);
    if (m?.surpriseWinner) {
      setCreatorChosenPlayerId(m.surpriseWinner);
    } else if (m?.surpriseRewardedUserId) {
      setCreatorChosenPlayerId(m.surpriseRewardedUserId);
    } else {
      setCreatorChosenPlayerId('');
    }
    setCreatorFeedbackMsg(null);
  };

  // Identify athletes who played in this reference match
  const matchParticipantIds = useMemo(() => {
    if (!targetMatchForSurprise) return [];
    const set = new Set<string>();
    (targetMatchForSurprise.teamA || []).forEach((id) => id && set.add(id));
    (targetMatchForSurprise.teamB || []).forEach((id) => id && set.add(id));
    (targetMatchForSurprise.bench || []).forEach((id) => id && set.add(id));
    return Array.from(set);
  }, [targetMatchForSurprise]);

  const nonParticipantMemberIds = useMemo(() => {
    const participantSet = new Set(matchParticipantIds);
    return memberIds.filter((id) => !participantSet.has(id));
  }, [memberIds, matchParticipantIds]);

  const handleConfirmCreatorSurprise = async () => {
    if (!creatorChosenPlayerId) {
      setCreatorFeedbackMsg('Por favor, selecione um atleta ou a opção "Sem Surpresas".');
      return;
    }
    const targetMatchId = creatorTargetMatchId || targetMatchForSurprise?.id;
    if (!targetMatchId || targetMatchId === 'direct') {
      setCreatorFeedbackMsg('Selecione uma partida de referência válida.');
      return;
    }

    setSavingCreatorSurprise(true);
    setCreatorFeedbackMsg(null);
    try {
      await setMatchSurpriseWinner(targetMatchId, creatorChosenPlayerId, {
        awardAttributePoint: creatorGrantPoint,
        grantSurpriseCard: creatorGrantCard
      });
      const chosenUser = groupMembers[creatorChosenPlayerId];
      const name =
        creatorChosenPlayerId === 'none' ? 'Sem Surpresas' : (chosenUser?.nick || chosenUser?.name || 'Jogador');
      const targetMatchObj = allMatchesList.find((m) => m.id === targetMatchId);
      const dateLabel = targetMatchObj?.date ? ` (Partida de ${targetMatchObj.date})` : '';

      setCreatorFeedbackMsg(
        creatorChosenPlayerId === 'none'
          ? `A partida${dateLabel} foi definida como Sem Surpresas!`
          : `✨ ${name} consagrado como A Surpresa do Jogo${dateLabel}!`
      );
      setTimeout(() => setCreatorFeedbackMsg(null), 5000);
    } catch (err: any) {
      console.error(err);
      setCreatorFeedbackMsg('Erro ao salvar Surpresa do Jogo. Tente novamente.');
      setTimeout(() => setCreatorFeedbackMsg(null), 5000);
    } finally {
      setSavingCreatorSurprise(false);
    }
  };

  const handleResetOrClearSurprise = async () => {
    const targetMatchId = creatorTargetMatchId || targetMatchForSurprise?.id;
    if (!targetMatchId) return;

    setSavingCreatorSurprise(true);
    setCreatorFeedbackMsg(null);
    try {
      await setMatchSurpriseWinner(targetMatchId, 'none', {
        awardAttributePoint: false,
        grantSurpriseCard: false
      });
      setCreatorChosenPlayerId('none');
      const targetMatchObj = allMatchesList.find((m) => m.id === targetMatchId);
      const dateLabel = targetMatchObj?.date ? ` de ${targetMatchObj.date}` : '';
      setCreatorFeedbackMsg(`A partida${dateLabel} foi marcada como Sem Surpresas.`);
      setTimeout(() => setCreatorFeedbackMsg(null), 4500);
    } catch (err: any) {
      console.error(err);
      setCreatorFeedbackMsg('Erro ao atualizar partida. Tente novamente.');
      setTimeout(() => setCreatorFeedbackMsg(null), 4500);
    } finally {
      setSavingCreatorSurprise(false);
    }
  };

  // 1. Calculate total votes in cycle from ballots
  const voteCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    const ballots = Object.values(currentGroup.totwVotes || {});
    ballots.forEach((ballot) => {
      if (ballot && ballot.slots) {
        Object.values(ballot.slots).forEach((userId) => {
          if (userId) {
            counts[userId] = (counts[userId] || 0) + 1;
          }
        });
      }
    });
    return counts;
  }, [currentGroup.totwVotes]);

  // 2. Calculate player records across the group
  const playerRecords = useMemo(() => {
    return memberIds.map((uId) => {
      const member = groupMembers[uId];
      const card = groupCards[uId];
      const userStats = (stats[uId] || {}) as any;
      const ovr = card ? calculateOVR(card, userStats) : 70;

      // Authoritative awards: respect values configured in Boardroom Panel (AdmsManagementTab) or real stats
      const totwCount = Math.max(card?.totwCount || 0, userStats.totwCount || 0, (card?.special === 'totw' || card?.special === 'totm') ? 1 : 0);
      const totmCount = Math.max(card?.totmCount || 0, card?.special === 'totm' ? 1 : 0);
      const totsCount = 0;
      const mvpCount = Math.max(card?.mvpCount || 0, userStats.mvpCount || 0);
      const surpriseCount = Math.max(card?.surpriseCount || 0, userStats.surpriseCount || 0, card?.special === 'surprise' ? 1 : 0);
      const goals = userStats.goals || 0;
      const assists = userStats.assists || 0;
      const matchesPlayed = userStats.matchesPlayed || 0;
      const totalVotesInCycle = voteCounts[uId] || 0;

      return {
        userId: uId,
        name: member?.nick || member?.name || 'Jogador',
        photo: card?.photo || member?.photo,
        card,
        ovr,
        totwCount,
        totmCount,
        totsCount,
        mvpCount,
        surpriseCount,
        totalVotesInCycle,
        goals,
        assists,
        matchesPlayed,
        totalTrophies: totwCount * 2 + totmCount * 5 + mvpCount + surpriseCount
      };
    });
  }, [memberIds, groupMembers, groupCards, stats, voteCounts]);

  // 3. Helper to compute 5/3/1 points from match votes
  const computeMatchScoreData = (m: MatchRecord | null) => {
    if (!m) {
      return {
        scores: {} as Record<string, number>,
        top1Counts: {} as Record<string, number>,
        top2Counts: {} as Record<string, number>,
        top3Counts: {} as Record<string, number>,
        sortedCandidates: [] as Array<{ userId: string; points: number; top1: number; top2: number; top3: number }>,
        hasTie: false,
        isDecidedByAdmin: false,
        top3Winners: [] as string[]
      };
    }

    const scores: Record<string, number> = {};
    const top1Counts: Record<string, number> = {};
    const top2Counts: Record<string, number> = {};
    const top3Counts: Record<string, number> = {};

    if (m.mvpVotes) {
      Object.values(m.mvpVotes).forEach((v) => {
        if (v?.top1) {
          scores[v.top1] = (scores[v.top1] || 0) + 5;
          top1Counts[v.top1] = (top1Counts[v.top1] || 0) + 1;
        }
        if (v?.top2) {
          scores[v.top2] = (scores[v.top2] || 0) + 3;
          top2Counts[v.top2] = (top2Counts[v.top2] || 0) + 1;
        }
        if (v?.top3) {
          scores[v.top3] = (scores[v.top3] || 0) + 1;
          top3Counts[v.top3] = (top3Counts[v.top3] || 0) + 1;
        }
      });
    }

    const sortedCandidates = Object.entries(scores)
      .map(([userId, points]) => ({
        userId,
        points,
        top1: top1Counts[userId] || 0,
        top2: top2Counts[userId] || 0,
        top3: top3Counts[userId] || 0
      }))
      .sort((a, b) => {
        if (b.points !== a.points) return b.points - a.points;
        if (b.top1 !== a.top1) return b.top1 - a.top1;
        if (b.top2 !== a.top2) return b.top2 - a.top2;
        return b.top3 - a.top3;
      });

    // Check tie condition among top candidates
    let hasTie = false;
    if (sortedCandidates.length >= 2) {
      // Tie for 1st place
      if (sortedCandidates[0]?.points === sortedCandidates[1]?.points) {
        hasTie = true;
      }
      // Tie for 2nd / 3rd place
      if (sortedCandidates.length >= 3) {
        if (sortedCandidates[1]?.points === sortedCandidates[2]?.points) {
          hasTie = true;
        }
        if (sortedCandidates.length >= 4 && sortedCandidates[2]?.points === sortedCandidates[3]?.points) {
          hasTie = true;
        }
      }
    }

    const isDecidedByAdmin = Boolean(m.tieBreakDecision?.locked);
    let top3Winners: string[] = [];

    if (isDecidedByAdmin && m.tieBreakDecision?.orderedWinnerIds && m.tieBreakDecision.orderedWinnerIds.length > 0) {
      top3Winners = m.tieBreakDecision.orderedWinnerIds.slice(0, 3);
    } else if (m.motmWinners && m.motmWinners.length > 0) {
      top3Winners = m.motmWinners.slice(0, 3);
    } else if (sortedCandidates.length > 0) {
      top3Winners = sortedCandidates.slice(0, 3).map((c) => c.userId);
    }

    return {
      scores,
      top1Counts,
      top2Counts,
      top3Counts,
      sortedCandidates,
      hasTie,
      isDecidedByAdmin,
      top3Winners
    };
  };

  const activeMatchScoreData = useMemo(() => {
    return computeMatchScoreData(activeMatch);
  }, [activeMatch]);

  // Check if any match in the group has an active, unresolved tie
  const matchesWithUnresolvedTie = useMemo(() => {
    return (matches || []).filter((m) => {
      if (!m.mvpVotes || Object.keys(m.mvpVotes).length === 0) return false;
      const data = computeMatchScoreData(m);
      return data.hasTie && !data.isDecidedByAdmin;
    });
  }, [matches]);

  const hasAnyTieToResolve = matchesWithUnresolvedTie.length > 0;

  // Podium Craques: 1st, 2nd, 3rd from active match or general ranking
  const podiumCraques = useMemo(() => {
    const isFinalized = Boolean(activeMatch?.mvpFinalized || activeMatch?.mvpVotingClosed);

    // If an active match is still open/not finalized, do NOT reveal premature podium winners
    if (activeMatch && !isFinalized) {
      return {
        first: null,
        second: null,
        third: null,
        match: activeMatch,
        isPendingVoting: true
      };
    }

    const winners = isFinalized
      ? (activeMatch?.motmWinners && activeMatch.motmWinners.length > 0
          ? activeMatch.motmWinners.slice(0, 3)
          : activeMatchScoreData.top3Winners.slice(0, 3))
      : [];

    if (winners.length > 0) {
      return {
        first: playerRecords.find((p) => p.userId === winners[0]) || (winners[0] ? { userId: winners[0], name: groupMembers[winners[0]]?.nick || groupMembers[winners[0]]?.name || '1º Lugar', ovr: 80, mvpCount: 1, totwCount: 1, totsCount: 0, goals: 0, assists: 0, photo: groupCards[winners[0]]?.photo, card: groupCards[winners[0]] } : null),
        second: playerRecords.find((p) => p.userId === winners[1]) || (winners[1] ? { userId: winners[1], name: groupMembers[winners[1]]?.nick || groupMembers[winners[1]]?.name || '2º Lugar', ovr: 78, mvpCount: 0, totwCount: 1, totsCount: 0, goals: 0, assists: 0, photo: groupCards[winners[1]]?.photo, card: groupCards[winners[1]] } : null),
        third: playerRecords.find((p) => p.userId === winners[2]) || (winners[2] ? { userId: winners[2], name: groupMembers[winners[2]]?.nick || groupMembers[winners[2]]?.name || '3º Lugar', ovr: 76, mvpCount: 0, totwCount: 1, totsCount: 0, goals: 0, assists: 0, photo: groupCards[winners[2]]?.photo, card: groupCards[winners[2]] } : null),
        match: activeMatch,
        isPendingVoting: false
      };
    }

    // Fallback: If no match or no winners, use all-time ranking top 3 only if not pending voting
    const sorted = [...playerRecords].sort((a, b) => {
      if (b.mvpCount !== a.mvpCount) return b.mvpCount - a.mvpCount;
      if (b.totwCount !== a.totwCount) return b.totwCount - a.totwCount;
      return b.ovr - a.ovr;
    });

    return {
      first: sorted[0] || null,
      second: sorted[1] || null,
      third: sorted[2] || null,
      match: null,
      isPendingVoting: false
    };
  }, [activeMatchScoreData, playerRecords, groupMembers, groupCards, activeMatch]);

  // Active Surprise Winner calculation for Hall of Fame (binds directly to selected reference match)
  const activeSurpriseData = useMemo(() => {
    const matchToInspect = targetMatchForSurprise || activeMatch;
    const isFinalized = Boolean(matchToInspect?.mvpFinalized || matchToInspect?.mvpVotingClosed);

    // Se a partida está aberta ou em votação, não antecipa nem revela a Surpresa antes do término
    if (matchToInspect && !isFinalized) {
      return {
        isPendingVoting: true,
        isNone: false,
        userId: null,
        user: null,
        card: null,
        voteCount: 0,
        matchDate: matchToInspect?.date || null
      };
    }

    let winnerId = matchToInspect?.surpriseWinner || matchToInspect?.surpriseRewardedUserId || null;
    let voteCount = (matchToInspect?.surpriseVotes && winnerId && winnerId !== 'none') ? (matchToInspect.surpriseVotes[winnerId] || 0) : 0;

    if (winnerId === 'none') {
      return {
        isPendingVoting: false,
        isNone: true,
        userId: null,
        user: null,
        card: null,
        voteCount,
        matchDate: matchToInspect?.date || null
      };
    }

    if (winnerId) {
      const user = groupMembers[winnerId];
      const card = groupCards[winnerId];
      return {
        isPendingVoting: false,
        isNone: false,
        userId: winnerId,
        user,
        card,
        voteCount,
        matchDate: matchToInspect?.date || null
      };
    }

    // Fallback if no activeMatch surprise: check if any card has special === 'surprise'
    const surpriseCard = Object.values(groupCards).find((c) => c.special === 'surprise');
    if (surpriseCard) {
      return {
        isPendingVoting: false,
        isNone: false,
        userId: surpriseCard.userId,
        user: groupMembers[surpriseCard.userId],
        card: surpriseCard,
        voteCount: 0,
        matchDate: null
      };
    }

    const mostSurprisesCard = Object.values(groupCards)
      .filter((c) => (c.surpriseCount || 0) > 0)
      .sort((a, b) => (b.surpriseCount || 0) - (a.surpriseCount || 0))[0];

    if (mostSurprisesCard) {
      return {
        isPendingVoting: false,
        isNone: false,
        userId: mostSurprisesCard.userId,
        user: groupMembers[mostSurprisesCard.userId],
        card: mostSurprisesCard,
        voteCount: 0,
        matchDate: null
      };
    }

    return null;
  }, [targetMatchForSurprise, activeMatch, groupMembers, groupCards]);

  // 4. TOTW Leaderboard Ranking (Desempate: MVPs > Gols + Assistências > Gols > Assistências > Votos > OVR)
  const sortedByTotw = useMemo(() => {
    return [...playerRecords].sort((a, b) => {
      // 1. Mais Seleções da Semana (TOTW)
      if (b.totwCount !== a.totwCount) return b.totwCount - a.totwCount;
      // 2. Em caso de empate: Mais MVPs (Melhor da Partida)
      if (b.mvpCount !== a.mvpCount) return b.mvpCount - a.mvpCount;
      // 3. Em caso de empate: Mais Participações em Gols (Gols + Assistências)
      const gaA = (a.goals || 0) + (a.assists || 0);
      const gaB = (b.goals || 0) + (b.assists || 0);
      if (gaB !== gaA) return gaB - gaA;
      // 4. Em caso de empate em G/A: Mais Gols
      if ((b.goals || 0) !== (a.goals || 0)) return (b.goals || 0) - (a.goals || 0);
      // 5. Em caso de empate em Gols: Mais Assistências
      if ((b.assists || 0) !== (a.assists || 0)) return (b.assists || 0) - (a.assists || 0);
      // 6. Votos no Ciclo
      if (b.totalVotesInCycle !== a.totalVotesInCycle) return b.totalVotesInCycle - a.totalVotesInCycle;
      // 7. OVR da Carta
      return b.ovr - a.ovr;
    });
  }, [playerRecords]);

  // 5. TOTS Cycle Calculations
  const completedMatchesCount = matches?.length || 0;
  const currentFutebolRound = currentGroup?.totwRound
    ? currentGroup.totwRound
    : (completedMatchesCount > 0 ? (currentGroup?.currentTotw ? completedMatchesCount + 1 : completedMatchesCount) : 1);
  const activeWeekInCycle = ((currentFutebolRound - 1) % 4) + 1;
  const concludedMatchesInCycle = completedMatchesCount % 4 === 0 && completedMatchesCount > 0 ? 4 : (completedMatchesCount % 4);
  const cycleNumber = Math.floor((currentFutebolRound - 1) / 4) + 1;

  // Cycle rounds
  const cycleRounds = [(cycleNumber - 1) * 4 + 1, (cycleNumber - 1) * 4 + 2, (cycleNumber - 1) * 4 + 3, (cycleNumber - 1) * 4 + 4];
  const isAwaitingRevoteInCycle = Boolean(
    currentGroup?.totsAwaitingTotwRound && cycleRounds.includes(currentGroup.totsAwaitingTotwRound)
  );
  const isTotsSuspended = Boolean(
    currentGroup?.totsSuspended ||
    currentGroup?.totsStatus === 'cancelled' ||
    currentGroup?.totsStatus === 'invalid' ||
    isAwaitingRevoteInCycle
  );

  // All 4 rounds of the cycle must be published in totwHistory for the cycle to be finalized
  const hasAllCycleTotw = cycleRounds.every((r) =>
    (currentGroup?.totwHistory || []).some((h) => h.round === r)
  );

  // Cycle is complete only when NOT suspended, all 4 rounds are finalized and totsHistory includes this cycle with non-cancelled status
  const isCycleComplete = !isTotsSuspended && hasAllCycleTotw &&
    Boolean(currentGroup?.totsHistory && currentGroup.totsHistory.some((t) => t.cycle === cycleNumber && t.status !== 'cancelled' && t.status !== 'invalid'));

  const cycleProgress = isCycleComplete ? 4 : Math.max(concludedMatchesInCycle, activeWeekInCycle);

  // Candidatos oficiais ao TOTM com critério de desempate justo dentro do ciclo atual:
  // 1. Mais TOTWs conquistados no Ciclo Atual
  // 2. Mais MVPs
  // 3. Mais Gols + Assistências (G/A)
  // 4. Mais Gols
  // 5. Mais Assistências
  // 6. Votos no Ciclo
  // 7. OVR da Carta
  const currentTotsCandidates = useMemo(() => {
    // Contabiliza apenas os TOTWs das rodadas deste ciclo específico que já foram FINALIZADAS
    const cycleTotwMap: Record<string, number> = {};
    (currentGroup?.totwHistory || []).forEach((h) => {
      if (cycleRounds.includes(h.round)) {
        (h.winners || []).forEach((wId) => {
          cycleTotwMap[wId] = (cycleTotwMap[wId] || 0) + 1;
        });
      }
    });

    return [...playerRecords]
      .map((p) => ({
        ...p,
        cycleTotwCount: cycleTotwMap[p.userId] || 0
      }))
      .sort((a, b) => {
        if (b.cycleTotwCount !== a.cycleTotwCount) return b.cycleTotwCount - a.cycleTotwCount;
        if (b.mvpCount !== a.mvpCount) return b.mvpCount - a.mvpCount;
        const gaA = (a.goals || 0) + (a.assists || 0);
        const gaB = (b.goals || 0) + (b.assists || 0);
        if (gaB !== gaA) return gaB - gaA;
        if ((b.goals || 0) !== (a.goals || 0)) return (b.goals || 0) - (a.goals || 0);
        if ((b.assists || 0) !== (a.assists || 0)) return (b.assists || 0) - (a.assists || 0);
        if (b.totalVotesInCycle !== a.totalVotesInCycle) return b.totalVotesInCycle - a.totalVotesInCycle;
        return b.ovr - a.ovr;
      })
      .slice(0, 7);
  }, [playerRecords, currentGroup?.totwHistory, cycleRounds]);

  // Atuais detentores da Seleção TOTM (expostos até que o segundo ciclo termine)
  const reigningTotmCandidates = useMemo(() => {
    // Snapshot fixo das rodadas do Ciclo 1 (Rodadas 1 a 4)
    const cycle1Rounds = [1, 2, 3, 4];
    const cycle1TotwMap: Record<string, number> = {};
    (currentGroup?.totwHistory || []).forEach((h) => {
      if (cycle1Rounds.includes(h.round)) {
        (h.winners || []).forEach((wId) => {
          cycle1TotwMap[wId] = (cycle1TotwMap[wId] || 0) + 1;
        });
      }
    });

    // 1. Histórico de ciclos TOTS/TOTM concluídos no grupo (ex: Ciclo 1)
    const completedHistory = (currentGroup?.totsHistory || [])
      .filter((t) => (t.status === 'completed' || !t.status) && t.winners && t.winners.length > 0)
      .sort((a, b) => (b.cycle || 0) - (a.cycle || 0));

    if (completedHistory.length > 0 && completedHistory[0].winners?.length > 0) {
      const winnerIds = completedHistory[0].winners;
      const list = winnerIds
        .map((id) => {
          const rec = playerRecords.find((p) => p.userId === id);
          if (!rec) return null;
          return {
            ...rec,
            cycleTotwCount: cycle1TotwMap[id] ?? rec.totwCount
          };
        })
        .filter(Boolean) as (typeof playerRecords[0] & { cycleTotwCount: number })[];
      if (list.length >= 7) return list.slice(0, 7);
    }

    // 2. Atletas que possuem a Carta Cyber Esmeralda TOTM ativa
    const withTotmCard = playerRecords
      .filter((p) => p.card?.special === 'totm' || (p.card?.totmCount || 0) > 0)
      .map((p) => ({
        ...p,
        cycleTotwCount: cycle1TotwMap[p.userId] ?? p.totwCount
      }));

    if (withTotmCard.length >= 7) {
      return [...withTotmCard]
        .sort((a, b) => {
          if (b.cycleTotwCount !== a.cycleTotwCount) return b.cycleTotwCount - a.cycleTotwCount;
          if (b.mvpCount !== a.mvpCount) return b.mvpCount - a.mvpCount;
          const gaA = (a.goals || 0) + (a.assists || 0);
          const gaB = (b.goals || 0) + (b.assists || 0);
          if (gaB !== gaA) return gaB - gaA;
          return b.ovr - a.ovr;
        })
        .slice(0, 7);
    }

    // 3. Fallback: Desempenho no Ciclo 1 (Rodadas 1 a 4)
    return [...playerRecords]
      .filter((p) => (cycle1TotwMap[p.userId] || 0) > 0 || p.card?.special === 'totm')
      .map((p) => ({
        ...p,
        cycleTotwCount: cycle1TotwMap[p.userId] ?? (p.card?.special === 'totm' ? 1 : 0)
      }))
      .sort((a, b) => {
        if (b.cycleTotwCount !== a.cycleTotwCount) return b.cycleTotwCount - a.cycleTotwCount;
        if (b.mvpCount !== a.mvpCount) return b.mvpCount - a.mvpCount;
        const gaA = (a.goals || 0) + (a.assists || 0);
        const gaB = (b.goals || 0) + (b.assists || 0);
        if (gaB !== gaA) return gaB - gaA;
        return b.ovr - a.ovr;
      })
      .slice(0, 7);
  }, [currentGroup?.totsHistory, currentGroup?.totwHistory, playerRecords]);

  // Handle re-aligning TOTM cards and applying tiebreak criteria
  const handleRealignTotm = async () => {
    setRealigningTotm(true);
    setRealignSuccessMsg(null);
    try {
      const res = await realignTotmCardsWithTiebreak();
      if (res.revokedUserIds.length > 0 || res.awardedUserIds.length > 0) {
        setRealignSuccessMsg(
          `Reclassificação concluída! ${res.revokedUserIds.length} carta(s) incorreta(s) revogada(s) e ${res.awardedUserIds.length} nova(s) carta(s) TOTM concedida(s) aos verdadeiros classificados por MVPs e Gols/Assists.`
        );
      } else {
        setRealignSuccessMsg('Cartas TOTM e pódio já estão 100% alinhados com os critérios de desempate (MVPs > Gols + Assistências)!');
      }
      setTimeout(() => setRealignSuccessMsg(null), 6000);
    } catch (e) {
      console.error(e);
      setRealignSuccessMsg('Erro ao sincronizar cartas TOTM. Verifique as permissões.');
    } finally {
      setRealigningTotm(false);
    }
  };

  // Handle saving admin tie break
  const handleConfirmTieBreak = async () => {
    if (!activeMatch) return;
    if (!tieBreakOrder.top1 || !tieBreakOrder.top2 || !tieBreakOrder.top3) {
      setTieBreakError('Por favor, selecione os 3 colocados (1º MVP, 2º Lugar e 3º Lugar).');
      return;
    }

    // Ensure all 3 chosen players are distinct
    const chosenSet = new Set([tieBreakOrder.top1, tieBreakOrder.top2, tieBreakOrder.top3]);
    if (chosenSet.size !== 3) {
      setTieBreakError('Os 3 colocados devem ser jogadores distintos. Não repita o mesmo atleta.');
      return;
    }

    setSavingTieBreak(true);
    setTieBreakError(null);

    try {
      await resolveMatchMvpTieBreak(activeMatch.id, [
        tieBreakOrder.top1,
        tieBreakOrder.top2,
        tieBreakOrder.top3
      ]);
      setActiveSubTab('podium');
    } catch (err: any) {
      console.error('Failed to resolve tie break:', err);
      setTieBreakError('Erro ao registrar decisão de desempate. Tente novamente.');
    } finally {
      setSavingTieBreak(false);
    }
  };

  // Target match and data for Admin Podium Modal
  const editTargetMatch = useMemo(() => {
    return (
      allMatchesList.find((m) => m.id === editTargetMatchId) ||
      activeMatch ||
      allMatchesList[0] ||
      null
    );
  }, [allMatchesList, editTargetMatchId, activeMatch]);

  const editTargetMatchScoreData = useMemo(() => {
    return computeMatchScoreData(editTargetMatch);
  }, [editTargetMatch]);

  const editTargetMatchParticipants = useMemo(() => {
    if (!editTargetMatch) return memberIds;
    const parts = Array.from(
      new Set([
        ...(editTargetMatch.teamA || []),
        ...(editTargetMatch.teamB || []),
        ...(editTargetMatch.bench || [])
      ])
    ).filter(Boolean);
    return parts.length > 0 ? parts : memberIds;
  }, [editTargetMatch, memberIds]);

  const handleOpenEditPodiumModal = (mId?: string) => {
    const targetId = mId || activeMatch?.id || allMatchesList[0]?.id || '';
    setEditTargetMatchId(targetId);
    const targetMatch = allMatchesList.find((m) => m.id === targetId);
    if (targetMatch) {
      const currentPodium =
        targetMatch.motmWinners ||
        targetMatch.tieBreakDecision?.orderedWinnerIds ||
        [];
      setEditTop1(currentPodium[0] || '');
      setEditTop2(currentPodium[1] || '');
      setEditTop3(currentPodium[2] || '');
      setEditSurprise(
        targetMatch.surpriseWinner ||
          targetMatch.surpriseRewardedUserId ||
          ''
      );
    } else {
      setEditTop1('');
      setEditTop2('');
      setEditTop3('');
      setEditSurprise('');
    }
    setEditPodiumError(null);
    setEditPodiumSuccess(null);
    setIsEditPodiumModalOpen(true);
  };

  const handleEditMatchChange = (mId: string) => {
    setEditTargetMatchId(mId);
    const targetMatch = allMatchesList.find((m) => m.id === mId);
    if (targetMatch) {
      const currentPodium =
        targetMatch.motmWinners ||
        targetMatch.tieBreakDecision?.orderedWinnerIds ||
        [];
      setEditTop1(currentPodium[0] || '');
      setEditTop2(currentPodium[1] || '');
      setEditTop3(currentPodium[2] || '');
      setEditSurprise(
        targetMatch.surpriseWinner ||
          targetMatch.surpriseRewardedUserId ||
          ''
      );
    } else {
      setEditTop1('');
      setEditTop2('');
      setEditTop3('');
      setEditSurprise('');
    }
    setEditPodiumError(null);
    setEditPodiumSuccess(null);
  };

  const handleAutoFillFromVotes = () => {
    if (!editTargetMatch) return;
    const scoreData = computeMatchScoreData(editTargetMatch);
    if (scoreData.sortedCandidates && scoreData.sortedCandidates.length > 0) {
      setEditTop1(scoreData.sortedCandidates[0]?.userId || '');
      setEditTop2(scoreData.sortedCandidates[1]?.userId || '');
      setEditTop3(scoreData.sortedCandidates[2]?.userId || '');
    }
  };

  const handleSavePodiumEdit = async () => {
    if (!editTargetMatchId) return;
    if (!editTop1 || !editTop2 || !editTop3) {
      setEditPodiumError('Por favor, selecione os 3 atletas do pódio (1º, 2º e 3º lugar).');
      return;
    }

    const chosenSet = new Set([editTop1, editTop2, editTop3]);
    if (chosenSet.size !== 3) {
      setEditPodiumError('Os 3 atletas do pódio devem ser diferentes. Não repita o mesmo jogador.');
      return;
    }

    setSavingPodiumEdit(true);
    setEditPodiumError(null);
    setEditPodiumSuccess(null);

    try {
      await adminSetMatchPodium(
        editTargetMatchId,
        [editTop1, editTop2, editTop3],
        editSurprise || undefined
      );
      setEditPodiumSuccess('Pódio atualizado e consagrado com sucesso!');
      handleSelectReferenceMatch(editTargetMatchId);
      setTimeout(() => {
        setIsEditPodiumModalOpen(false);
        setEditPodiumSuccess(null);
      }, 1400);
    } catch (err: any) {
      console.error('Error updating podium:', err);
      setEditPodiumError('Erro ao atualizar pódio. Verifique os dados e tente novamente.');
    } finally {
      setSavingPodiumEdit(false);
    }
  };

  return (
    <div className="w-full max-w-7xl mx-auto space-y-8 animate-fadeIn pb-16">
      {/* 1. HERO HEADER WITH DUAL THEME */}
      <div className="relative rounded-3xl p-6 sm:p-8 overflow-hidden border border-amber-500/30 bg-gradient-to-r from-stone-950 via-[#150a1d] to-[#041226] shadow-2xl shadow-black/80">
        <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/3 w-80 h-80 bg-sky-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-amber-500/20 to-amber-500/10 border border-amber-500/40 text-amber-300 text-xs font-black uppercase tracking-wider">
                <Crown className="w-3.5 h-3.5 text-amber-400" />
                GALERIA DOS IMORTAIS
              </span>

              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-black uppercase tracking-wider">
                <Zap className="w-3.5 h-3.5 text-emerald-400" />
                TOTW (OURO) & TOTM (ESMERALDA CYBER)
              </span>

              {hasAnyTieToResolve && isAdmin && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-500/25 border border-red-500/50 text-red-300 text-xs font-black uppercase tracking-wider animate-pulse">
                  <Scale className="w-3.5 h-3.5 text-red-400" />
                  EMPATE PENDENTE DE DECISÃO
                </span>
              )}
            </div>

            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-black uppercase tracking-wide bg-gradient-to-r from-amber-200 via-stone-100 to-sky-300 bg-clip-text text-transparent">
              HALL DA FAMA
            </h1>

            <p className="text-xs sm:text-sm text-stone-300 max-w-2xl leading-relaxed">
              Consagração dos maiores craques do grupo. Pódio oficial com os 3 melhores colocados (1º MVP +3 pts, 2º Lugar +2 pts e 3º Lugar +1 pt), transparência de votos da rodada e classificação histórica.
            </p>
          </div>

          {/* Sub-Tab Navigation Switcher */}
          <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-black/70 border border-white/10 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={() => setActiveSubTab('podium')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeSubTab === 'podium'
                  ? 'bg-amber-400 text-stone-950 font-black shadow-md'
                  : 'text-stone-400 hover:text-white'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>Pódio & Ranking</span>
            </button>

            {isOwner && (
              <button
                type="button"
                onClick={() => setActiveSubTab('transparency')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                  activeSubTab === 'transparency'
                    ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 font-black shadow-md'
                    : 'text-stone-400 hover:text-white'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Transparência de Votos</span>
                <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-amber-400/20 text-amber-300 font-mono font-bold">Criador</span>
              </button>
            )}

            {isAdmin && (
              <button
                type="button"
                onClick={() => setActiveSubTab('tiebreak')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                  activeSubTab === 'tiebreak'
                    ? 'bg-gradient-to-r from-red-500 to-amber-500 text-stone-950 font-black shadow-md'
                    : 'text-stone-400 hover:text-white'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Gestão de Pódio (ADMs)</span>
                {activeMatchScoreData.hasTie && !activeMatchScoreData.isDecidedByAdmin && (
                  <span className="w-2 h-2 rounded-full bg-red-400 animate-ping" />
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* SUB-TAB 1: PODIUM & GENERAL RANKING */}
      {/* ========================================================================= */}
      {activeSubTab === 'podium' && (
        <div className="space-y-8 animate-fadeIn">
          
          {/* PODIUM OF CRAQUES (2º LUGAR À ESQUERDA, 1º MVP NO CENTRO, 3º LUGAR À DIREITA) */}
          <div className="bg-gradient-to-b from-[#140e06] via-stone-950 to-stone-950 border-2 border-amber-500/40 rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-2xl h-48 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pb-6 border-b border-amber-500/20">
              <div className="text-center sm:text-left space-y-1">
                <div className="flex items-center gap-2 justify-center sm:justify-start">
                  <Crown className="w-5 h-5 text-amber-400" />
                  <h2 className="font-display text-xl sm:text-2xl font-black uppercase text-amber-200 tracking-wider">
                    PÓDIO DOS CRAQUES DA RODADA
                  </h2>
                </div>
                <p className="text-xs text-stone-400">
                  {podiumCraques.match ? (
                    <>
                      Partida de {podiumCraques.match.date} • {podiumCraques.match.teamAName} {podiumCraques.match.scoreA} x {podiumCraques.match.scoreB} {podiumCraques.match.teamBName}
                      {activeMatchScoreData.isDecidedByAdmin && (
                        <span className="ml-2 px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/40 text-[10px] font-bold text-amber-300">
                          ⚖️ Desempate Definido pelos ADMs
                        </span>
                      )}
                    </>
                  ) : (
                    'Consagração dos maiores vencedores de votos e atributos'
                  )}
                </p>
              </div>

              {/* Match Selector & Admin Override Controls */}
              <div className="flex items-center gap-2 flex-wrap justify-center sm:justify-end">
                {allMatchesList.length > 0 && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-stone-400 uppercase tracking-wider">Rodada:</span>
                    <select
                      value={targetMatchForSurprise?.id || activeMatch?.id || ''}
                      onChange={(e) => handleSelectReferenceMatch(e.target.value)}
                      className="bg-stone-900 border border-amber-500/40 text-amber-200 text-xs font-bold rounded-xl px-3 py-2 focus:outline-none focus:border-amber-400"
                    >
                      {allMatchesList.map((m, idx) => (
                        <option key={`round-m-${m.id || idx}-${idx}`} value={m.id}>
                          {m.date || 'Data'} - {m.teamAName || 'Time A'} {m.scoreA ?? 0}x{m.scoreB ?? 0} {m.teamBName || 'Time B'} (#{allMatchesList.length - idx})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => handleOpenEditPodiumModal(targetMatchForSurprise?.id || activeMatch?.id)}
                    className="px-3 py-2 rounded-xl bg-gradient-to-r from-amber-500/20 to-amber-600/20 hover:from-amber-500/30 hover:to-amber-600/30 border border-amber-500/50 text-amber-300 hover:text-amber-200 font-bold text-xs flex items-center gap-1.5 transition-all shadow-sm"
                    title="Ajustar o pódio dos 3 craques e a revelação desta rodada"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
                    <span>Mudar Pódio (ADM)</span>
                  </button>
                )}
              </div>
            </div>

            {/* Voter Status & Revote Button (Refazer Votos 1x) */}
            {currentMatchToInspect && (
              <div className="pt-2 pb-1">
                {revoteSuccessMsg && (
                  <div className="p-3 mb-3 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center justify-between gap-2 animate-fadeIn">
                    <span className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      {revoteSuccessMsg}
                    </span>
                    <button
                      type="button"
                      onClick={() => setRevoteSuccessMsg(null)}
                      className="p-1 hover:text-white"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {isCurrentUserParticipantInCurrentMatch && !isCurrentMatchVotingFinalized && (
                  currentUserVoteInCurrentMatch ? (
                    !hasCurrentUserAlreadyRevoted ? (
                      <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/20 via-yellow-500/10 to-stone-900 border-2 border-amber-400/50 flex flex-col sm:flex-row items-center justify-between gap-3.5 shadow-xl">
                        <div className="flex items-center gap-3 text-center sm:text-left">
                          <div className="w-11 h-11 rounded-2xl bg-amber-400/20 border border-amber-400/40 flex items-center justify-center text-amber-400 shrink-0">
                            <RotateCcw className="w-6 h-6 animate-pulse" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2 justify-center sm:justify-start flex-wrap">
                              <span className="font-display text-sm font-black text-amber-300 uppercase tracking-wide">
                                Refazer Meus Votos da Rodada
                              </span>
                              <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-400 text-stone-950 uppercase shadow-sm">
                                1 Chance Restante
                              </span>
                            </div>
                            <p className="text-xs text-stone-300 mt-0.5">
                              Você já votou nesta partida, mas tem o direito de <strong>refazer seus votos 1 única vez</strong> (MVPs 1º, 2º, 3º e a Surpresa).
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowRevoteModal(true)}
                          className="w-full sm:w-auto px-5 py-2.5 rounded-xl font-display text-xs font-black uppercase tracking-wider bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500 hover:brightness-110 text-stone-950 shadow-lg shadow-amber-500/25 flex items-center justify-center gap-2 transition-all active:scale-95 shrink-0 cursor-pointer"
                        >
                          <RotateCcw className="w-4 h-4 text-stone-950" />
                          <span>Refazer Meus Votos</span>
                        </button>
                      </div>
                    ) : (
                      <div className="px-4 py-3 rounded-2xl bg-stone-900/70 border border-white/10 flex items-center justify-between gap-3 text-xs text-stone-300">
                        <div className="flex items-center gap-2.5">
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                          <span>
                            Seus votos para esta partida foram registrados e você já utilizou sua <strong>1 alteração permitida</strong>.
                          </span>
                        </div>
                        <span className="text-[10px] font-mono font-bold text-stone-400 px-2 py-0.5 rounded bg-white/5 border border-white/10 shrink-0">
                          1/1 Alteração Utilizada
                        </span>
                      </div>
                    )
                  ) : (
                    <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/20 via-amber-400/10 to-stone-900 border border-amber-400/50 flex flex-col sm:flex-row items-center justify-between gap-3.5 shadow-xl">
                      <div className="flex items-center gap-3 text-center sm:text-left">
                        <div className="w-11 h-11 rounded-2xl bg-amber-400/20 border border-amber-400/40 flex items-center justify-center text-amber-400 shrink-0">
                          <Trophy className="w-6 h-6 text-amber-400 animate-bounce" />
                        </div>
                        <div>
                          <span className="font-display text-sm font-black text-amber-300 uppercase tracking-wide block">
                            Você jogou nesta partida e ainda não votou!
                          </span>
                          <p className="text-xs text-stone-300 mt-0.5">
                            Vote nos 3 Melhores da Partida e eleja A Surpresa do Jogo.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowRevoteModal(true)}
                        className="w-full sm:w-auto px-5 py-2.5 rounded-xl font-display text-xs font-black uppercase tracking-wider bg-gradient-to-r from-amber-400 to-amber-500 hover:brightness-110 text-stone-950 shadow-lg flex items-center justify-center gap-2 transition-all active:scale-95 shrink-0 cursor-pointer"
                      >
                        <Trophy className="w-4 h-4" />
                        <span>Votar nos Craques</span>
                      </button>
                    </div>
                  )
                )}
              </div>
            )}

            {/* THE PODIUM CONTENT */}
            {podiumCraques.isPendingVoting ? (
              <div className="py-12 px-6 text-center max-w-xl mx-auto space-y-4">
                <div className="w-16 h-16 mx-auto rounded-3xl bg-amber-500/10 border-2 border-amber-500/30 flex items-center justify-center shadow-lg">
                  <Clock className="w-8 h-8 text-amber-400 animate-pulse" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-display text-xl font-black text-amber-300 uppercase tracking-wide">
                    Votação em Andamento
                  </h3>
                  <p className="text-xs text-stone-300 leading-relaxed">
                    A votação pós-jogo para a partida de <strong>{activeMatch?.date}</strong> ({activeMatch?.teamAName} {activeMatch?.scoreA} x {activeMatch?.scoreB} {activeMatch?.teamBName}) ainda está aberta.
                  </p>
                  <p className="text-[11px] text-stone-400">
                    Os 3 Melhores da Partida e a Revelação serão revelados e receberão suas cartas especiais após a finalização da votação.
                  </p>
                </div>

                {/* Participant Quick Action inside pending box */}
                {isCurrentUserParticipantInCurrentMatch && (
                  <div className="pt-2 flex justify-center">
                    {currentUserVoteInCurrentMatch ? (
                      !hasCurrentUserAlreadyRevoted ? (
                        <button
                          type="button"
                          onClick={() => setShowRevoteModal(true)}
                          className="px-5 py-2.5 rounded-xl font-display text-xs font-black uppercase tracking-wider bg-gradient-to-r from-amber-400 to-amber-500 hover:brightness-110 text-stone-950 shadow-lg shadow-amber-500/20 inline-flex items-center gap-2 transition-all active:scale-95 cursor-pointer"
                        >
                          <RotateCcw className="w-4 h-4 text-stone-950" />
                          <span>Refazer Meus Votos (1x Permitida)</span>
                        </button>
                      ) : (
                        <span className="text-xs text-stone-400 font-bold bg-white/5 border border-white/10 px-3.5 py-1.5 rounded-xl flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                          Você já utilizou sua 1 alteração de voto
                        </span>
                      )
                    ) : (
                      <button
                        type="button"
                        onClick={() => setShowRevoteModal(true)}
                        className="px-5 py-2.5 rounded-xl font-display text-xs font-black uppercase tracking-wider bg-gradient-to-r from-amber-400 to-amber-500 hover:brightness-110 text-stone-950 shadow-lg shadow-amber-500/20 inline-flex items-center gap-2 transition-all active:scale-95 cursor-pointer"
                      >
                        <Trophy className="w-4 h-4 text-stone-950" />
                        <span>Votar nos Craques e Revelação</span>
                      </button>
                    )}
                  </div>
                )}

                {isAdmin && activeMatch && (
                  <div className="pt-3 space-y-3">
                    <div className="flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        type="button"
                        disabled={finalizingVoting}
                        onClick={async () => {
                          setFinalizingVoting(true);
                          setVotingFeedbackMsg(null);
                          try {
                            await finalizeMatchMvpVoting(activeMatch.id);
                            setVotingFeedbackMsg('Votação finalizada com sucesso! Os vencedores foram consagrados.');
                            setTimeout(() => setVotingFeedbackMsg(null), 5000);
                          } catch (err) {
                            console.error(err);
                            setVotingFeedbackMsg('Erro ao finalizar votação.');
                            setTimeout(() => setVotingFeedbackMsg(null), 4000);
                          } finally {
                            setFinalizingVoting(false);
                          }
                        }}
                        className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:brightness-110 text-stone-950 font-display text-xs font-black uppercase tracking-wider shadow-lg shadow-amber-500/20 inline-flex items-center gap-2 transition-all disabled:opacity-50"
                      >
                        {finalizingVoting ? (
                          <>
                            <div className="w-3.5 h-3.5 border-2 border-stone-950 border-t-transparent rounded-full animate-spin" />
                            <span>Finalizando Votação...</span>
                          </>
                        ) : (
                          <>
                            <Trophy className="w-4 h-4" />
                            <span>Finalizar Votação Automática</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleOpenEditPodiumModal(activeMatch.id)}
                        className="px-4 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 border border-amber-500/40 text-amber-300 font-bold text-xs uppercase tracking-wider transition-all flex items-center gap-2 shadow-sm"
                      >
                        <SlidersHorizontal className="w-4 h-4 text-amber-400" />
                        <span>Definir / Mudar Pódio Manualmente</span>
                      </button>
                    </div>
                    {votingFeedbackMsg && (
                      <p className="text-xs font-bold text-amber-300">{votingFeedbackMsg}</p>
                    )}
                  </div>
                )}
              </div>
            ) : (
            /* THE PODIUM GRID (3-COLUMNS: 2nd Place Left, 1st Center, 3rd Right) */
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8 items-end justify-items-center pt-8 pb-4">
              
              {/* === 2º LUGAR (ESQUERDA - CARTA MENOR / PRATA) === */}
              <div className="w-full max-w-[280px] flex flex-col items-center order-2 md:order-1 group">
                <div className="mb-2 text-center space-y-1">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-stone-300/20 border border-stone-300/40 text-stone-200 text-xs font-black uppercase tracking-wider shadow">
                    🥈 2º LUGAR (+2 ATRIBUTOS)
                  </span>
                </div>

                {/* Silver Card Display with slight scale down */}
                <div
                  onClick={() => podiumCraques.second?.userId && onSelectPlayer && onSelectPlayer(podiumCraques.second.userId)}
                  className={`w-full flex justify-center transform transition-transform duration-300 group-hover:scale-105 ${podiumCraques.second?.userId ? 'cursor-pointer' : ''}`}
                >
                  {podiumCraques.second?.card ? (
                    <div className="scale-90 sm:scale-95 origin-bottom">
                      <FIFAcard
                        card={{
                          ...podiumCraques.second.card,
                          special: 'motm',
                          motmRank: 2
                        }}
                        user={groupMembers[podiumCraques.second.userId]}
                        stats={stats[podiumCraques.second.userId]}
                      />
                    </div>
                  ) : podiumCraques.second ? (
                    <div className="w-44 h-64 rounded-2xl bg-gradient-to-b from-stone-800 to-stone-950 border-2 border-stone-300/60 p-3 flex flex-col items-center justify-center text-center shadow-xl">
                      <Medal className="w-10 h-10 text-stone-300 mb-2" />
                      <span className="font-display font-black text-sm text-white uppercase">{podiumCraques.second.name}</span>
                      <span className="text-xs text-stone-300 font-bold mt-1">OVR {podiumCraques.second.ovr}</span>
                    </div>
                  ) : (
                    <div className="w-44 h-64 rounded-2xl bg-stone-900/50 border border-dashed border-stone-700 flex flex-col items-center justify-center p-3 text-stone-500 text-xs text-center">
                      <Medal className="w-8 h-8 mb-2 opacity-50" />
                      <span>2º Lugar Vago</span>
                    </div>
                  )}
                </div>

                {/* Silver Pedestal */}
                <div className="w-full mt-3 p-3 rounded-2xl bg-gradient-to-b from-stone-700/50 via-stone-800/80 to-stone-950 border-t-2 border-stone-300 shadow-xl text-center">
                  <div className="font-display text-2xl font-black text-stone-200">2º</div>
                  <span className="font-bold text-xs text-stone-100 block truncate">
                    {podiumCraques.second?.name || 'Vago'}
                  </span>
                  <span className="text-[10px] text-stone-400 font-bold uppercase tracking-wider block mt-0.5">
                    Upgrade: +2 Atributos
                  </span>
                </div>
              </div>

              {/* === 1º LUGAR (CENTRO - MVP OURO / CARTA PRINCIPAL) === */}
              <div className="w-full max-w-[320px] flex flex-col items-center order-1 md:order-2 group z-10 -mt-4">
                <div className="mb-2 text-center space-y-1">
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-amber-400 to-amber-600 text-stone-950 text-xs font-black uppercase tracking-wider shadow-lg shadow-amber-500/30 animate-pulse">
                    👑 1º LUGAR • MVP (+3 ATRIBUTOS)
                  </span>
                </div>

                {/* Golden Prominent MVP Card */}
                <div
                  onClick={() => podiumCraques.first?.userId && onSelectPlayer && onSelectPlayer(podiumCraques.first.userId)}
                  className={`w-full flex justify-center transform transition-transform duration-300 group-hover:scale-105 ${podiumCraques.first?.userId ? 'cursor-pointer' : ''}`}
                >
                  {podiumCraques.first?.card ? (
                    <div className="scale-100 sm:scale-105 origin-bottom relative">
                      <div className="absolute -inset-2 bg-gradient-to-b from-amber-400 to-amber-600 rounded-3xl blur-md opacity-70 group-hover:opacity-100 transition-all pointer-events-none" />
                      <FIFAcard
                        card={{
                          ...podiumCraques.first.card,
                          special: 'motm',
                          motmRank: 1
                        }}
                        user={groupMembers[podiumCraques.first.userId]}
                        stats={stats[podiumCraques.first.userId]}
                        showMvpCelebration={true}
                      />
                    </div>
                  ) : podiumCraques.first ? (
                    <div className="w-52 h-72 rounded-3xl bg-gradient-to-b from-[#291b08] to-stone-950 border-2 border-amber-400 p-4 flex flex-col items-center justify-center text-center shadow-2xl">
                      <Crown className="w-12 h-12 text-amber-400 mb-2" />
                      <span className="font-display font-black text-base text-white uppercase">{podiumCraques.first.name}</span>
                      <span className="text-xs text-amber-300 font-bold mt-1">OVR {podiumCraques.first.ovr}</span>
                    </div>
                  ) : (
                    <div className="w-52 h-72 rounded-3xl bg-stone-900/50 border border-dashed border-amber-500/40 flex flex-col items-center justify-center p-3 text-amber-500/60 text-xs text-center">
                      <Crown className="w-10 h-10 mb-2 opacity-50" />
                      <span>MVP Vago</span>
                    </div>
                  )}
                </div>

                {/* Golden Highest Pedestal */}
                <div className="w-full mt-3 p-4 rounded-2xl bg-gradient-to-b from-amber-500/40 via-amber-600/20 to-stone-950 border-t-2 border-amber-400 shadow-2xl text-center relative overflow-hidden">
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-amber-400/10 to-transparent pointer-events-none" />
                  <div className="font-display text-3xl font-black text-amber-300">1º MVP</div>
                  <span className="font-bold text-sm text-white block truncate">
                    {podiumCraques.first?.name || 'Vago'}
                  </span>
                  <span className="text-[11px] text-amber-400 font-bold uppercase tracking-wider block mt-0.5">
                    Upgrade Máximo: +3 Atributos
                  </span>
                </div>
              </div>

              {/* === 3º LUGAR (DIREITA - CARTA AINDA MENOR / BRONZE) === */}
              <div className="w-full max-w-[260px] flex flex-col items-center order-3 md:order-3 group">
                <div className="mb-2 text-center space-y-1">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-700/25 border border-amber-700/50 text-amber-300 text-xs font-black uppercase tracking-wider shadow">
                    🥉 3º LUGAR (+1 ATRIBUTO)
                  </span>
                </div>

                {/* Bronze Card Display with smaller scale */}
                <div
                  onClick={() => podiumCraques.third?.userId && onSelectPlayer && onSelectPlayer(podiumCraques.third.userId)}
                  className={`w-full flex justify-center transform transition-transform duration-300 group-hover:scale-105 ${podiumCraques.third?.userId ? 'cursor-pointer' : ''}`}
                >
                  {podiumCraques.third?.card ? (
                    <div className="scale-80 sm:scale-85 origin-bottom">
                      <FIFAcard
                        card={{
                          ...podiumCraques.third.card,
                          special: 'motm',
                          motmRank: 3
                        }}
                        user={groupMembers[podiumCraques.third.userId]}
                        stats={stats[podiumCraques.third.userId]}
                      />
                    </div>
                  ) : podiumCraques.third ? (
                    <div className="w-40 h-60 rounded-2xl bg-gradient-to-b from-[#241306] to-stone-950 border-2 border-amber-700/70 p-3 flex flex-col items-center justify-center text-center shadow-xl">
                      <Award className="w-9 h-9 text-amber-600 mb-2" />
                      <span className="font-display font-black text-xs text-white uppercase">{podiumCraques.third.name}</span>
                      <span className="text-[11px] text-amber-500 font-bold mt-1">OVR {podiumCraques.third.ovr}</span>
                    </div>
                  ) : (
                    <div className="w-40 h-60 rounded-2xl bg-stone-900/50 border border-dashed border-stone-800 flex flex-col items-center justify-center p-3 text-stone-600 text-xs text-center">
                      <Award className="w-7 h-7 mb-2 opacity-50" />
                      <span>3º Lugar Vago</span>
                    </div>
                  )}
                </div>

                {/* Bronze Lowest Pedestal */}
                <div className="w-full mt-3 p-2.5 rounded-2xl bg-gradient-to-b from-amber-800/40 via-amber-900/40 to-stone-950 border-t-2 border-amber-700 shadow-xl text-center">
                  <div className="font-display text-xl font-black text-amber-500">3º</div>
                  <span className="font-bold text-xs text-stone-200 block truncate">
                    {podiumCraques.third?.name || 'Vago'}
                  </span>
                  <span className="text-[10px] text-amber-500/90 font-bold uppercase tracking-wider block mt-0.5">
                    Upgrade: +1 Atributo
                  </span>
                </div>
              </div>
            </div>
            )}
          </div>

          {/* ======================================================== */}
          {/* SEÇÃO SEPARADA: A SURPRESA DO JOGO (CARTA DA SURPRESA)   */}
          {/* ======================================================== */}

          {/* PAINEL EXCLUSIVO DO CRIADOR: ADICIONAR / DEFINIR A SURPRESA DO JOGO */}
          {isCreator && (
            <div className="rounded-3xl p-5 sm:p-6 bg-gradient-to-r from-fuchsia-950/90 via-purple-950/75 to-stone-950 border-2 border-fuchsia-500/60 shadow-2xl shadow-fuchsia-950/50 space-y-5">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-fuchsia-500/30 pb-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-fuchsia-500 to-purple-600 flex items-center justify-center text-white shadow-lg shadow-fuchsia-500/30 shrink-0">
                    <Crown className="w-5 h-5 text-amber-300" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-display text-base sm:text-lg font-black text-white uppercase tracking-wide">
                        Definir A Surpresa do Jogo (Por Partida)
                      </h4>
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/40 text-[10px] font-black text-amber-300 uppercase tracking-wider">
                        👑 Painel do Criador
                      </span>
                    </div>
                    <p className="text-xs text-fuchsia-200/80">
                      Defina o atleta revelação especificamente para cada dia de racha. Ao alternar a partida de referência, você pode definir outro jogador para outro dia de forma independente.
                    </p>
                  </div>
                </div>

                {/* Status indicator for selected match */}
                <div className="px-3.5 py-1.5 rounded-xl bg-fuchsia-950/80 border border-fuchsia-500/40 text-left sm:text-right shrink-0">
                  <span className="text-[10px] uppercase font-bold text-fuchsia-300 block">
                    Status do Dia ({targetMatchForSurprise?.date || 'Partida'})
                  </span>
                  <span className="font-display text-xs font-black text-white flex items-center gap-1.5 sm:justify-end">
                    {targetMatchForSurprise?.surpriseWinner === 'none' ? (
                      <span className="text-stone-300">🚫 Sem Surpresas</span>
                    ) : targetMatchForSurprise?.surpriseWinner ? (
                      <span className="text-amber-300 flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5 text-fuchsia-400" />
                        {groupMembers[targetMatchForSurprise.surpriseWinner]?.nick ||
                          groupMembers[targetMatchForSurprise.surpriseWinner]?.name ||
                          'Jogador Definido'}
                      </span>
                    ) : (
                      <span className="text-stone-400 font-normal">⏳ Aguardando Definição</span>
                    )}
                  </span>
                </div>
              </div>

              {/* 3-STEP WORKFLOW CONTROLS */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                
                {/* PASSO 1: PARTIDA DE REFERÊNCIA */}
                <div className="p-4 rounded-2xl bg-black/40 border border-fuchsia-500/30 space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-fuchsia-500 text-stone-950 font-black text-[11px] flex items-center justify-center">
                      1
                    </span>
                    <label className="text-xs uppercase tracking-wider text-fuchsia-300 font-black block">
                      Partida de Referência
                    </label>
                  </div>

                  <select
                    value={targetMatchForSurprise?.id || ''}
                    onChange={(e) => handleSelectReferenceMatch(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-stone-900 border border-fuchsia-500/50 text-stone-100 text-xs font-bold focus:outline-none focus:border-fuchsia-400 transition-all cursor-pointer"
                  >
                    {allMatchesList && allMatchesList.length > 0 ? (
                      allMatchesList.map((m, idx) => {
                        const surpriseTag =
                          m.surpriseWinner === 'none'
                            ? '• [🚫 Sem Surpresas]'
                            : m.surpriseWinner
                            ? `• [✨ ${groupMembers[m.surpriseWinner]?.nick || groupMembers[m.surpriseWinner]?.name || 'Definido'}]`
                            : '• [⏳ Em Aberto]';

                        return (
                          <option key={`surprise-m-${m.id || idx}-${idx}`} value={m.id}>
                            {m.date || 'Data'} - {m.teamAName || 'Time A'} {m.scoreA ?? 0}x{m.scoreB ?? 0} {m.teamBName || 'Time B'} {surpriseTag} (#{allMatchesList.length - idx})
                          </option>
                        );
                      })
                    ) : (
                      <option value="">Nenhuma partida cadastrada</option>
                    )}
                  </select>

                  {targetMatchForSurprise && (
                    <div className="p-2 rounded-xl bg-fuchsia-500/10 border border-fuchsia-500/20 text-[11px] text-fuchsia-200/90">
                      📅 <strong>Dia Selecionado:</strong> {targetMatchForSurprise.date || 'Sem data'} • {targetMatchForSurprise.teamAName || 'Time A'} ({targetMatchForSurprise.scoreA ?? 0}) x ({targetMatchForSurprise.scoreB ?? 0}) {targetMatchForSurprise.teamBName || 'Time B'}
                    </div>
                  )}
                </div>

                {/* PASSO 2: ATLETA ELEITO COMO SURPRESA */}
                <div className="p-4 rounded-2xl bg-black/40 border border-fuchsia-500/30 space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-fuchsia-500 text-stone-950 font-black text-[11px] flex items-center justify-center">
                      2
                    </span>
                    <label className="text-xs uppercase tracking-wider text-fuchsia-300 font-black block">
                      Atleta Revelação deste Dia
                    </label>
                  </div>

                  <select
                    value={creatorChosenPlayerId}
                    onChange={(e) => setCreatorChosenPlayerId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-stone-900 border border-fuchsia-500/50 text-stone-100 text-xs font-bold focus:outline-none focus:border-fuchsia-400 transition-all cursor-pointer"
                  >
                    <option value="">-- Selecione o jogador revelação deste dia --</option>
                    <option value="none">🚫 SEM SURPRESAS (Marcar este dia como sem surpresas)</option>

                    {matchParticipantIds.length > 0 && (
                      <optgroup label={`⚡ Atletas que Jogaram Nesta Partida (${matchParticipantIds.length})`}>
                        {matchParticipantIds.map((mId, idx) => {
                          const m = groupMembers[mId];
                          const c = groupCards[mId];
                          const ovr = c ? calculateOVR(c) : 75;
                          const name = m?.nick || m?.name || 'Atleta';
                          const pos = c?.position || 'LINHA';
                          const isMatchSurprise = targetMatchForSurprise?.surpriseWinner === mId;
                          return (
                            <option key={`part-${mId}-${idx}`} value={mId}>
                              {name} ({pos} • OVR {ovr}) {isMatchSurprise ? '✨ [Surpresa Atual Deste Dia]' : ''}
                            </option>
                          );
                        })}
                      </optgroup>
                    )}

                    <optgroup label={`👥 Demais Atletas do Grupo (${nonParticipantMemberIds.length})`}>
                      {nonParticipantMemberIds.map((mId, idx) => {
                        const m = groupMembers[mId];
                        const c = groupCards[mId];
                        const ovr = c ? calculateOVR(c) : 75;
                        const name = m?.nick || m?.name || 'Atleta';
                        const pos = c?.position || 'LINHA';
                        const isMatchSurprise = targetMatchForSurprise?.surpriseWinner === mId;
                        return (
                          <option key={`nonpart-${mId}-${idx}`} value={mId}>
                            {name} ({pos} • OVR {ovr}) {isMatchSurprise ? '✨ [Surpresa Atual Deste Dia]' : ''}
                          </option>
                        );
                      })}
                    </optgroup>
                  </select>

                  {creatorChosenPlayerId && creatorChosenPlayerId !== 'none' && (
                    <div className="p-2 rounded-xl bg-purple-500/10 border border-purple-500/20 text-[11px] text-purple-200">
                      ⭐ <strong>Atleta Escolhido:</strong> {groupMembers[creatorChosenPlayerId]?.nick || groupMembers[creatorChosenPlayerId]?.name || 'Jogador'}
                    </div>
                  )}
                  {creatorChosenPlayerId === 'none' && (
                    <div className="p-2 rounded-xl bg-stone-800/40 border border-stone-700 text-[11px] text-stone-300">
                      🚫 Esta partida será marcada como <strong>Sem Surpresas</strong>.
                    </div>
                  )}
                </div>

                {/* PASSO 3: SALVAR E BENEFÍCIOS */}
                <div className="p-4 rounded-2xl bg-black/40 border border-fuchsia-500/30 flex flex-col justify-between space-y-3">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-fuchsia-500 text-stone-950 font-black text-[11px] flex items-center justify-center">
                        3
                      </span>
                      <label className="text-xs uppercase tracking-wider text-fuchsia-300 font-black block">
                        Salvar Surpresa do Jogo
                      </label>
                    </div>

                    {/* Checkboxes */}
                    <div className="space-y-1.5 pt-1">
                      <label className="flex items-center gap-2 cursor-pointer text-[11px] text-stone-300 select-none">
                        <input
                          type="checkbox"
                          checked={creatorGrantCard}
                          onChange={(e) => setCreatorGrantCard(e.target.checked)}
                          className="w-3.5 h-3.5 rounded text-fuchsia-600 focus:ring-fuchsia-500 bg-stone-900 border-stone-700"
                        />
                        <span className="flex items-center gap-1 font-medium">
                          <Sparkles className="w-3 h-3 text-fuchsia-400" />
                          Carta Cósmica da Surpresa (+7 dias)
                        </span>
                      </label>

                      <label className="flex items-center gap-2 cursor-pointer text-[11px] text-stone-300 select-none">
                        <input
                          type="checkbox"
                          checked={creatorGrantPoint}
                          onChange={(e) => setCreatorGrantPoint(e.target.checked)}
                          className="w-3.5 h-3.5 rounded text-fuchsia-600 focus:ring-fuchsia-500 bg-stone-900 border-stone-700"
                        />
                        <span className="flex items-center gap-1 font-medium">
                          <Award className="w-3 h-3 text-amber-400" />
                          +1 Ponto Livre de Atributo
                        </span>
                      </label>
                    </div>
                  </div>

                  {/* Submit buttons */}
                  <div className="space-y-2 pt-1">
                    <button
                      type="button"
                      disabled={savingCreatorSurprise || !creatorChosenPlayerId || !targetMatchForSurprise}
                      onClick={handleConfirmCreatorSurprise}
                      className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-fuchsia-600 via-purple-600 to-violet-600 hover:from-fuchsia-500 hover:to-purple-500 text-white font-display text-xs font-black uppercase tracking-wider shadow-lg shadow-fuchsia-600/30 transition-all flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {savingCreatorSurprise ? (
                        <>
                          <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          <span>Salvando...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4" />
                          <span>Salvar Surpresa do Jogo</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={savingCreatorSurprise || !targetMatchForSurprise}
                      onClick={handleResetOrClearSurprise}
                      className="w-full py-1.5 px-3 rounded-xl bg-stone-900 hover:bg-stone-800 border border-white/10 text-stone-400 hover:text-white text-[11px] font-bold transition-all text-center disabled:opacity-40"
                    >
                      Definir "Sem Surpresas" Neste Dia
                    </button>
                  </div>
                </div>

              </div>

              {/* Feedback toast / banner */}
              {creatorFeedbackMsg && (
                <motion.div
                  initial={{ opacity: 0, y: -5 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-xs font-bold text-fuchsia-200 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-fuchsia-950/90 border border-fuchsia-500/50 shadow-lg"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{creatorFeedbackMsg}</span>
                </motion.div>
              )}
            </div>
          )}

          <div className="relative rounded-3xl p-6 sm:p-8 overflow-hidden border-2 border-fuchsia-500/40 bg-gradient-to-br from-stone-950 via-[#1a0b29] to-[#0d0417] shadow-2xl shadow-purple-950/40">
            {/* Ambient Nebula Glow */}
            <div className="absolute top-0 right-1/4 w-96 h-96 bg-fuchsia-600/15 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute bottom-0 right-0 w-80 h-80 bg-purple-600/15 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute top-1/2 left-0 w-72 h-72 bg-violet-600/10 rounded-full blur-3xl pointer-events-none" />

            {/* Header */}
            <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-6 border-b border-fuchsia-500/20">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-gradient-to-r from-fuchsia-500/30 to-purple-600/30 border border-fuchsia-500/50 text-fuchsia-300 text-xs font-black uppercase tracking-wider shadow-lg shadow-fuchsia-500/20">
                    <Sparkles className="w-3.5 h-3.5 text-fuchsia-300 animate-pulse" />
                    CARTA DA SURPRESA • DESTAQUE INESPERADO
                  </span>
                  {activeSurpriseData?.matchDate && (
                    <span className="text-xs text-stone-400 font-mono">
                      Partida de {activeSurpriseData.matchDate}
                    </span>
                  )}
                </div>
                <h3 className="font-display text-2xl sm:text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-fuchsia-200 via-purple-300 to-violet-300 uppercase tracking-wide">
                  A Surpresa do Jogo
                </h3>
                <p className="text-xs sm:text-sm text-stone-300 max-w-xl">
                  O atleta que superou as expectativas e surpreendeu a todos na rodada. O vencedor recebe a exclusiva <strong>Carta da Surpresa</strong> e <strong>+1 ponto de atributo</strong> para aplicar em qualquer estatística!
                </p>
              </div>

              <div className="flex items-center gap-3">
                <div className="px-4 py-2 rounded-2xl bg-black/60 border border-fuchsia-500/40 text-right">
                  <span className="text-[10px] text-fuchsia-400 font-bold uppercase tracking-wider block">
                    Poder Concedido
                  </span>
                  <span className="text-sm font-black font-display text-white">
                    +1 Atributo Livre
                  </span>
                </div>
              </div>
            </div>

            {/* Body: Card Showcase or None/Placeholder */}
            <div className="relative z-10 pt-6">
              {activeSurpriseData?.isPendingVoting ? (
                <div className="py-10 text-center max-w-md mx-auto space-y-3">
                  <div className="w-16 h-16 mx-auto rounded-full bg-fuchsia-950/60 border border-fuchsia-500/40 flex items-center justify-center text-2xl shadow-xl">
                    ⏳
                  </div>
                  <h4 className="font-display text-lg font-black text-fuchsia-200 uppercase tracking-wide">
                    Votação da Revelação em Andamento
                  </h4>
                  <p className="text-xs text-stone-300 leading-relaxed">
                    A votação da <strong>Carta da Surpresa</strong> desta rodada ainda está aberta. O vencedor e seu upgrade livre de atributo serão revelados assim que a votação for finalizada.
                  </p>
                </div>
              ) : activeSurpriseData?.isNone ? (
                <div className="py-10 text-center max-w-md mx-auto space-y-3">
                  <div className="w-16 h-16 mx-auto rounded-full bg-stone-900 border border-stone-700 flex items-center justify-center text-2xl shadow-xl">
                    🚫
                  </div>
                  <h4 className="font-display text-lg font-black text-stone-200 uppercase tracking-wide">
                    Sem Surpresas Nesta Rodada
                  </h4>
                  <p className="text-xs text-stone-400 leading-relaxed">
                    A maioria dos atletas votou na opção <strong>SEM SURPRESAS</strong> na partida selecionada. O jogo seguiu sem reviravoltas individuais fora da curva.
                  </p>
                </div>
              ) : activeSurpriseData?.card ? (
                <div className="flex flex-col lg:flex-row items-center justify-center gap-8 py-2">
                  {/* The FIFA Card rendered with special: 'surprise' */}
                  <div className="relative group shrink-0 flex justify-center">
                    <div className="absolute -inset-3 bg-gradient-to-r from-fuchsia-500 via-purple-600 to-violet-600 rounded-[32px] blur-xl opacity-60 group-hover:opacity-90 transition-all pointer-events-none" />
                    <div
                      onClick={() => activeSurpriseData?.userId && onSelectPlayer && onSelectPlayer(activeSurpriseData.userId)}
                      className={`relative transform transition-transform duration-300 group-hover:scale-105 ${activeSurpriseData?.userId ? 'cursor-pointer' : ''}`}
                    >
                      <FIFAcard
                        card={{
                          ...activeSurpriseData.card,
                          special: 'surprise'
                        }}
                        user={activeSurpriseData.user}
                        stats={stats[activeSurpriseData.userId || '']}
                      />
                    </div>
                  </div>

                  {/* Winner Profile & Stats Spotlight */}
                  <div className="space-y-4 max-w-md text-center lg:text-left">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-fuchsia-500/20 border border-fuchsia-500/40 text-fuchsia-300 text-xs font-black uppercase tracking-wider">
                      <span>✨</span>
                      <span>Eleito a Revelação da Partida</span>
                    </div>

                    <div>
                      <h4 className="font-display text-3xl font-black text-white uppercase tracking-wide">
                        {activeSurpriseData.user?.nick || activeSurpriseData.user?.name || 'Jogador'}
                      </h4>
                      <p className="text-xs text-stone-400 font-medium mt-1">
                        Posição: <strong className="text-fuchsia-300">{activeSurpriseData.card.position || 'LINHA'}</strong> • OVR Atual: <strong className="text-white font-mono">{calculateOVR(activeSurpriseData.card)}</strong>
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-1">
                      <div className="p-3 rounded-2xl bg-black/60 border border-fuchsia-500/30">
                        <span className="text-[10px] text-stone-400 font-bold uppercase tracking-wider block">
                          Edição da Carta
                        </span>
                        <span className="text-sm font-black text-fuchsia-300 flex items-center gap-1.5 mt-0.5 justify-center lg:justify-start">
                          <Sparkles className="w-3.5 h-3.5" />
                          Carta da Surpresa
                        </span>
                      </div>

                      <div className="p-3 rounded-2xl bg-black/60 border border-fuchsia-500/30">
                        <span className="text-[10px] text-stone-400 font-bold uppercase tracking-wider block">
                          Total Conquistado
                        </span>
                        <span className="text-sm font-black text-white flex items-center gap-1.5 mt-0.5 justify-center lg:justify-start">
                          <Trophy className="w-3.5 h-3.5 text-fuchsia-400" />
                          {(activeSurpriseData.card.surpriseCount || 1)}x Surpresa
                        </span>
                      </div>
                    </div>

                    {activeSurpriseData.voteCount > 0 && (
                      <div className="px-4 py-2.5 rounded-xl bg-fuchsia-950/60 border border-fuchsia-500/30 text-xs text-fuchsia-200">
                        ⭐ Recebeu <strong>{activeSurpriseData.voteCount} {activeSurpriseData.voteCount === 1 ? 'voto' : 'votos'}</strong> dos companheiros de racha nesta partida!
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="py-10 text-center max-w-md mx-auto space-y-3">
                  <div className="w-16 h-16 mx-auto rounded-full bg-fuchsia-500/15 border border-fuchsia-500/30 flex items-center justify-center text-fuchsia-400 text-2xl shadow-xl">
                    ✨
                  </div>
                  <h4 className="font-display text-lg font-black text-white uppercase tracking-wide">
                    Nenhuma Carta da Surpresa Ativa
                  </h4>
                  <p className="text-xs text-stone-400 leading-relaxed">
                    A Carta da Surpresa é votada ao final de cada partida junto com o MVP. O jogador mais votado garante o visual cósmico e +1 ponto para evoluir seus atributos!
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* GENERAL RANKING TABLE */}
          <div className="bg-stone-950/80 backdrop-blur-xl border border-white/10 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div>
                <h3 className="font-display text-lg font-black text-white uppercase tracking-wide flex items-center gap-2">
                  <Medal className="w-5 h-5 text-amber-400" />
                  RANKING GERAL DE PREMIAÇÕES
                </h3>
                <p className="text-[11px] text-stone-400">
                  Classificação por acúmulo de MVP, cartas TOTW e votos no ciclo
                </p>
              </div>

              <span className="text-xs font-mono font-bold text-stone-400">
                {playerRecords.length} Atletas
              </span>
            </div>

            <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
              {sortedByTotw.map((player, idx) => {
                const isFirst = idx === 0 && (player.totwCount > 0 || player.mvpCount > 0);
                const isSecond = idx === 1 && (player.totwCount > 0 || player.mvpCount > 0);
                const isThird = idx === 2 && (player.totwCount > 0 || player.mvpCount > 0);

                return (
                  <div
                    key={player.userId}
                    onClick={() => onSelectPlayer && onSelectPlayer(player.userId)}
                    className={`flex items-center justify-between p-3 rounded-2xl border transition-all cursor-pointer hover:border-amber-400/50 hover:bg-white/5 ${
                      isFirst
                        ? 'bg-gradient-to-r from-amber-500/20 via-amber-500/10 to-transparent border-amber-400/50 shadow-md'
                        : isSecond
                        ? 'bg-gradient-to-r from-stone-400/15 to-transparent border-stone-400/30'
                        : isThird
                        ? 'bg-gradient-to-r from-amber-700/15 to-transparent border-amber-700/30'
                        : 'bg-stone-900/60 border-white/5 hover:border-white/15'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-6 text-center shrink-0">
                        {isFirst ? (
                          <span className="text-base">🥇</span>
                        ) : isSecond ? (
                          <span className="text-base">🥈</span>
                        ) : isThird ? (
                          <span className="text-base">🥉</span>
                        ) : (
                          <span className="font-mono text-xs font-bold text-stone-500">#{idx + 1}</span>
                        )}
                      </div>

                      <div className="w-10 h-10 rounded-xl overflow-hidden border border-amber-400/40 bg-stone-800 flex items-center justify-center shrink-0">
                        {player.photo ? (
                          <img src={player.photo} alt={player.name} className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-xs font-bold text-amber-300">
                            {player.name.slice(0, 2).toUpperCase()}
                          </span>
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs sm:text-sm text-stone-100 truncate">
                            {player.name}
                          </span>
                          {player.card?.position && (
                            <span className="text-[10px] font-mono font-bold text-amber-400/90 bg-amber-400/10 px-1.5 py-0.2 rounded">
                              {player.card.position}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-stone-400 font-semibold flex-wrap">
                          <span>OVR {player.ovr}</span>
                          <span>•</span>
                          <span>{player.goals} Gols</span>
                          <span>•</span>
                          <span>{player.assists} Assists</span>
                          {player.totalVotesInCycle > 0 && (
                            <>
                              <span>•</span>
                              <span className="text-amber-400/90">{player.totalVotesInCycle} Votos no Ciclo</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Trophy Badges */}
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="flex flex-col items-end gap-0.5">
                        <div className="flex items-center gap-1.5">
                          {player.mvpCount > 0 && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-purple-500/20 border border-purple-500/40 text-purple-300 text-xs font-black font-mono">
                              👑 {player.mvpCount} MVP
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-400/20 border border-amber-400/40 text-amber-300 text-xs font-black font-mono">
                            🏆 {player.totwCount} TOTW
                          </span>
                          {player.totmCount > 0 && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-400/20 border border-emerald-400/40 text-emerald-300 text-xs font-black font-mono">
                              ⚡ {player.totmCount} TOTM
                            </span>
                          )}
                          {player.surpriseCount > 0 && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-fuchsia-500/20 border border-fuchsia-500/40 text-fuchsia-300 text-xs font-black font-mono">
                              ✨ {player.surpriseCount} Surpresa
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* TOTM SELECTION AREA (CYBER EMERALD / NEON GLITCH THEME) */}
          <div className="rounded-3xl p-6 sm:p-8 border border-emerald-500/30 bg-gradient-to-b from-[#062419]/90 via-[#03150f]/95 to-[#020a07] shadow-2xl relative overflow-hidden space-y-6">
            <div className="absolute top-0 right-0 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-emerald-500/20 pb-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-black uppercase tracking-wider flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-emerald-300" />
                    SELEÇÃO DOS MOMENTOS • TOTM
                  </span>
                  <span className="text-xs font-mono font-bold text-emerald-400 px-2.5 py-0.5 rounded-full bg-emerald-950 border border-emerald-500/30">
                    Ciclo #{cycleNumber} • Futebol #{currentFutebolRound} (Semana {activeWeekInCycle} de 4 • {concludedMatchesInCycle}/4 Concluídas)
                  </span>
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-black uppercase tracking-wide text-emerald-100">
                  OS 7 CRAQUES TOTM DO CICLO #{cycleNumber}
                </h2>
                <p className="text-xs text-emerald-300/80 max-w-2xl">
                  Os 7 atletas com maior rendimento e vitórias no TOTW no período de 4 semanas recebem a <strong>Carta Cyber Esmeralda TOTM</strong>. Em caso de empate em TOTWs, o desempate oficial é: <strong>MVPs ➔ G/A (Gols + Assistências) ➔ Gols ➔ Assistências ➔ OVR</strong>.
                </p>
              </div>

              {/* Botão de Reclassificação e Sincronização Justa de Cartas */}
              <div className="shrink-0 flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleRealignTotm}
                  disabled={realigningTotm}
                  className="px-4 py-2.5 rounded-2xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-400/40 text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all shadow-lg active:scale-95 disabled:opacity-50"
                  title="Aplica o desempate justo: revoga cartas de quem tem menos gols/MVPs e entrega aos verdadeiros classificados"
                >
                  <Sparkles className={`w-4 h-4 ${realigningTotm ? 'animate-spin' : ''}`} />
                  <span>{realigningTotm ? 'Reclassificando...' : 'Reclassificar & Corrigir TOTM'}</span>
                </button>
              </div>
            </div>

            {realignSuccessMsg && (
              <div className="p-4 rounded-2xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-xs flex items-center gap-3 animate-fadeIn shadow-lg">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                <span className="font-semibold">{realignSuccessMsg}</span>
              </div>
            )}

            {/* SELEÇÃO DOS MOMENTOS TOTM: SE O CICLO ATUAL NÃO TERMINOU, EXIBE OS ATUAIS DETENTORES TOTM */}
            {isCycleComplete ? (
              <div className="space-y-4">
                <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 text-xs flex items-center gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                  <div>
                    <strong>Ciclo #{cycleNumber} Consagrado!</strong> As 4 semanas do ciclo foram finalizadas e os 7 Craques TOTM foram oficialmente eleitos e coroados com a Carta TOTM Especial:
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-3 justify-items-center">
                  {currentTotsCandidates.map((cand, idx) => (
                    <div
                      key={cand.userId}
                      onClick={() => cand.userId && onSelectPlayer && onSelectPlayer(cand.userId)}
                      className={`flex flex-col items-center w-full group ${cand.userId ? 'cursor-pointer' : ''}`}
                    >
                      <div className="relative transform group-hover:scale-105 transition-transform duration-300 w-full">
                        {cand.card ? (
                          <FIFAcard
                            card={{
                              ...cand.card,
                              special: 'totm',
                              totmExpiresAt: undefined
                            }}
                            user={groupMembers[cand.userId]}
                            stats={stats[cand.userId]}
                            className="w-full"
                          />
                        ) : (
                          <div className="w-full aspect-[2/3] rounded-2xl bg-emerald-950/60 border border-emerald-400/40 flex flex-col items-center justify-center p-3 text-center">
                            <Zap className="w-8 h-8 text-emerald-400 mb-2" />
                            <span className="text-xs font-bold text-white">{cand.name}</span>
                            <span className="text-[10px] text-emerald-300">OVR {cand.ovr}</span>
                          </div>
                        )}
                      </div>
                      <div className="mt-2 text-center space-y-0.5">
                        <span className="text-xs font-bold text-emerald-200 block truncate max-w-[120px]">
                          {cand.name}
                        </span>
                        <span className="text-[10px] font-mono font-black text-emerald-300 block">
                          🏆 {cand.totwCount} TOTW • #{idx + 1}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-8 animate-fadeIn">
                {/* 1. SELEÇÃO DOS ATUAIS TOTM (VIGENTES) EXPOSTOS PERMANENTEMENTE */}
                <div className="space-y-4">
                  <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-emerald-950/90 via-emerald-900/30 to-stone-950 border border-emerald-400/40 text-emerald-200 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xl">
                    <div className="flex items-center gap-3.5">
                      <div className="w-11 h-11 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center shrink-0 text-amber-300 shadow-md">
                        <Crown className="w-6 h-6" />
                      </div>
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-display text-sm font-black text-white uppercase tracking-wide">
                            Atuais Craques TOTM • Seleção Vigente
                          </h4>
                          <span className="px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-300 text-[10px] font-mono font-bold border border-emerald-400/30">
                            Detentores da Coroa Cyber Esmeralda
                          </span>
                        </div>
                        <p className="text-xs text-stone-300 leading-relaxed max-w-3xl">
                          Enquanto a apuração do <strong>Ciclo #2</strong> estiver em andamento, os 7 atletas consagrados permanecem expostos no Hall da Fama com suas Cartas Cyber Esmeralda TOTM ativas.
                        </p>
                      </div>
                    </div>

                    <div className="px-3.5 py-2 rounded-xl bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 font-mono text-[11px] font-black uppercase flex items-center gap-1.5 shrink-0 shadow-inner">
                      <Sparkles className="w-4 h-4 text-amber-300 animate-pulse" />
                      <span>7 Craques no Trono</span>
                    </div>
                  </div>

                  {/* CARDS DOS 7 ATUAIS TOTM */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-3 justify-items-center">
                    {reigningTotmCandidates.map((cand, idx) => (
                      <div
                        key={cand.userId}
                        onClick={() => cand.userId && onSelectPlayer && onSelectPlayer(cand.userId)}
                        className={`flex flex-col items-center w-full group ${cand.userId ? 'cursor-pointer' : ''}`}
                      >
                        <div className="relative transform group-hover:scale-105 transition-transform duration-300 w-full">
                          {cand.card ? (
                            <FIFAcard
                              card={{
                                ...cand.card,
                                special: 'totm',
                                totmExpiresAt: undefined
                              }}
                              user={groupMembers[cand.userId]}
                              stats={stats[cand.userId]}
                              className="w-full"
                            />
                          ) : (
                            <div className="w-full aspect-[2/3] rounded-2xl bg-emerald-950/60 border border-emerald-400/40 flex flex-col items-center justify-center p-3 text-center">
                              <Zap className="w-8 h-8 text-emerald-400 mb-2" />
                              <span className="text-xs font-bold text-white">{cand.name}</span>
                              <span className="text-[10px] text-emerald-300">OVR {cand.ovr}</span>
                            </div>
                          )}
                        </div>
                        <div className="mt-2 text-center space-y-0.5">
                          <span className="text-xs font-bold text-emerald-200 block truncate max-w-[120px]">
                            {cand.name}
                          </span>
                          <span className="text-[10px] font-mono font-black text-emerald-300 block">
                            🏆 {cand.cycleTotwCount !== undefined ? cand.cycleTotwCount : cand.totwCount} TOTW • #{idx + 1}
                          </span>
                          <span className="text-[9px] font-bold text-amber-300 uppercase tracking-wider block">
                            ⚡ Campeão Vigente
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 2. DISPUTA PELO CICLO #2 (EM ANDAMENTO) */}
                <div className="pt-6 border-t border-emerald-500/20 space-y-4">
                  <div className="p-4 sm:p-5 rounded-2xl bg-stone-950/90 border border-emerald-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-lg">
                    <div className="flex items-center gap-3.5">
                      <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-400/30 flex items-center justify-center shrink-0 text-emerald-400">
                        <Flame className="w-5 h-5 text-amber-400" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-display text-sm font-black text-emerald-200 uppercase tracking-wide">
                            A Corrida pelo Ciclo #{cycleNumber} • Em Andamento
                          </h4>
                          <span className="px-2.5 py-0.5 rounded-full bg-stone-900 border border-emerald-500/30 text-emerald-300 text-[10px] font-mono font-bold">
                            Futebol #{currentFutebolRound} • Semana {activeWeekInCycle} de 4
                          </span>
                        </div>
                        <p className="text-xs text-stone-300 mt-1 leading-relaxed">
                          Ao término das 4 semanas do Ciclo #{cycleNumber}, os 7 maiores pontuadores do ciclo assumirão a nova coroa TOTM. Acompanhe abaixo os postulantes que estão na zona de classificação:
                        </p>
                      </div>
                    </div>

                    <div className="w-full sm:w-48 bg-stone-900 rounded-full h-3 border border-emerald-500/30 p-0.5 shrink-0">
                      <div
                        className="bg-gradient-to-r from-emerald-400 to-teal-400 h-full rounded-full transition-all duration-500"
                        style={{ width: `${Math.min(100, (cycleProgress / 4) * 100)}%` }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-3">
                    {currentTotsCandidates.map((cand, idx) => (
                      <div
                        key={cand.userId}
                        onClick={() => cand.userId && onSelectPlayer && onSelectPlayer(cand.userId)}
                        className={`p-3 rounded-2xl bg-stone-950/80 border border-emerald-500/30 flex flex-col items-center text-center relative group ${cand.userId ? 'cursor-pointer hover:border-emerald-400/70 hover:bg-white/5' : ''}`}
                      >
                        <div className="w-full aspect-[3/4] rounded-xl bg-gradient-to-b from-emerald-950/40 to-black border border-emerald-500/20 flex flex-col items-center justify-center p-3 relative overflow-hidden mb-2">
                          <div className="w-12 h-12 rounded-full overflow-hidden border border-emerald-400/50 bg-stone-900 mb-1 flex items-center justify-center">
                            {cand.photo ? (
                              <img src={cand.photo} alt={cand.name} className="w-full h-full object-cover" />
                            ) : (
                              <span className="font-bold text-emerald-300 text-xs">{cand.name.slice(0, 2).toUpperCase()}</span>
                            )}
                          </div>
                          <Sparkles className="w-4 h-4 text-emerald-400 absolute top-2 right-2" />
                          <span className="text-[10px] font-black uppercase text-emerald-300 bg-emerald-950/90 px-1.5 py-0.2 rounded border border-emerald-500/30 mt-1">
                            #{idx + 1} Postulante
                          </span>
                        </div>

                        <span className="text-xs font-bold text-white truncate max-w-full block">
                          {cand.name}
                        </span>
                        <span className="text-[10px] font-mono font-bold text-amber-300 mt-0.5">
                          🏆 {cand.cycleTotwCount} TOTWs
                        </span>
                        <span className="text-[9px] text-emerald-400/80 font-bold uppercase mt-1">
                          Zona de Classificação
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-TAB 2: TRANSPARENCY OF VOTES (DETALHE DE CADA VOTO POR JOGADOR) */}
      {/* ========================================================================= */}
      {activeSubTab === 'transparency' && isOwner && (
        <div className="space-y-6 animate-fadeIn">
          <div className="bg-stone-950/90 border border-amber-500/30 rounded-3xl p-6 shadow-2xl space-y-6">
            
            {/* Header & Match Selector */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Eye className="w-5 h-5 text-amber-400" />
                  <h3 className="font-display text-lg sm:text-xl font-black text-white uppercase tracking-wider">
                    TRANSPARÊNCIA TOTAL DOS VOTOS
                  </h3>
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 text-[10px] font-black uppercase border border-amber-400/40">
                    👑 EXCLUSIVO DO CRIADOR
                  </span>
                </div>
                <p className="text-xs text-stone-400">
                  Veja exatamente quem foram os 3 melhores atletas escolhidos por cada membro que participou da partida.
                  Regra de Pontuação: <strong>1º Lugar = 5 Pontos</strong>, <strong>2º Lugar = 3 Pontos</strong>, <strong>3º Lugar = 1 Ponto</strong>.
                </p>
              </div>

              {(matchesWithVotes.length > 0 || allMatchesList.length > 0) && (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-stone-400 uppercase">Partida:</span>
                  <select
                    value={activeMatch?.id || ''}
                    onChange={(e) => handleSelectReferenceMatch(e.target.value)}
                    className="bg-stone-900 border border-amber-500/40 text-amber-200 text-xs font-bold rounded-xl px-3 py-2 focus:outline-none focus:border-amber-400"
                  >
                    {(matchesWithVotes.length > 0 ? matchesWithVotes : allMatchesList).map((m, idx) => (
                      <option key={`transp-m-${m.id || idx}-${idx}`} value={m.id}>
                        {m.date || 'Data'} - {m.teamAName || 'Time A'} {m.scoreA ?? 0}x{m.scoreB ?? 0} {m.teamBName || 'Time B'}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Score Tally Summary Table */}
            <div className="bg-stone-900/60 border border-white/10 rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-display text-sm font-black text-amber-200 uppercase tracking-wide flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-amber-400" />
                  APURAÇÃO DA PONTUAÇÃO GERAL (5 / 3 / 1 PONTOS)
                </h4>
                <span className="text-[11px] font-mono text-stone-400">
                  Total de Votantes: {activeMatch?.mvpVotes ? Object.keys(activeMatch.mvpVotes).length : 0}
                </span>
              </div>

              {activeMatchScoreData.sortedCandidates.length === 0 ? (
                <p className="text-xs text-stone-500 italic py-3 text-center">
                  Nenhum voto foi computado para esta partida ainda.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-white/10 text-[10px] font-mono uppercase text-stone-400">
                        <th className="py-2 px-3">Pos</th>
                        <th className="py-2 px-3">Atleta</th>
                        <th className="py-2 px-3 text-center">1º (5 pts)</th>
                        <th className="py-2 px-3 text-center">2º (3 pts)</th>
                        <th className="py-2 px-3 text-center">3º (1 pt)</th>
                        <th className="py-2 px-3 text-right">Total Pontos</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 font-semibold">
                      {activeMatchScoreData.sortedCandidates.map((c, idx) => {
                        const m = groupMembers[c.userId];
                        const card = groupCards[c.userId];
                        const name = m?.nick || m?.name || 'Jogador';
                        const isTop1 = idx === 0;
                        const isTop2 = idx === 1;
                        const isTop3 = idx === 2;

                        return (
                          <tr
                            key={c.userId}
                            className={`hover:bg-white/5 transition-colors ${
                              isTop1 ? 'bg-amber-500/10' : isTop2 ? 'bg-stone-500/10' : isTop3 ? 'bg-amber-800/10' : ''
                            }`}
                          >
                            <td className="py-2.5 px-3 font-mono font-bold">
                              {isTop1 ? '🥇 1º' : isTop2 ? '🥈 2º' : isTop3 ? '🥉 3º' : `#${idx + 1}`}
                            </td>
                            <td className="py-2.5 px-3 flex items-center gap-2">
                              <div className="w-6 h-6 rounded-full overflow-hidden border border-amber-400/40 bg-stone-800 shrink-0">
                                {card?.photo || m?.photo ? (
                                  <img src={card?.photo || m?.photo} alt={name} className="w-full h-full object-cover" />
                                ) : (
                                  <span className="text-[8px] font-bold text-amber-300 flex items-center justify-center h-full">
                                    {name.slice(0, 2).toUpperCase()}
                                  </span>
                                )}
                              </div>
                              <span className="text-stone-200">{name}</span>
                            </td>
                            <td className="py-2.5 px-3 text-center font-mono text-amber-400">{c.top1}x</td>
                            <td className="py-2.5 px-3 text-center font-mono text-stone-300">{c.top2}x</td>
                            <td className="py-2.5 px-3 text-center font-mono text-amber-600">{c.top3}x</td>
                            <td className="py-2.5 px-3 text-right font-display font-black text-sm text-amber-300">
                              {c.points} pts
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Individual Ballots Area */}
            <div className="space-y-4 pt-2">
              <h4 className="font-display text-sm font-black text-white uppercase tracking-wide flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-amber-400" />
                VOTOS INDIVIDUAIS DOS PARTICIPANTES
              </h4>

              {(!activeMatch?.mvpVotes || Object.keys(activeMatch.mvpVotes).length === 0) ? (
                <div className="p-8 rounded-2xl bg-stone-900/40 border border-white/5 text-center text-stone-500 text-xs">
                  Nenhum participante votou nesta partida ainda.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {Object.entries(activeMatch.mvpVotes as Record<string, MatchMvpVote>).map(([voterId, vote]) => {
                    const voter = groupMembers[voterId];
                    const voterCard = groupCards[voterId];
                    const voterName = voter?.nick || voter?.name || 'Votante';

                    const p1 = groupMembers[vote.top1];
                    const p1Card = groupCards[vote.top1];
                    const p1Name = p1?.nick || p1?.name || 'Não indicado';

                    const p2 = groupMembers[vote.top2];
                    const p2Card = groupCards[vote.top2];
                    const p2Name = p2?.nick || p2?.name || 'Não indicado';

                    const p3 = groupMembers[vote.top3];
                    const p3Card = groupCards[vote.top3];
                    const p3Name = p3?.nick || p3?.name || 'Não indicado';

                    return (
                      <div
                        key={voterId}
                        className="p-4 rounded-2xl bg-stone-900/80 border border-white/10 hover:border-amber-500/30 transition-all space-y-3"
                      >
                        {/* Voter Header */}
                        <div className="flex items-center justify-between pb-2.5 border-b border-white/5">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full overflow-hidden border border-amber-400/40 bg-stone-800 shrink-0">
                              {voterCard?.photo || voter?.photo ? (
                                <img src={voterCard?.photo || voter?.photo} alt={voterName} className="w-full h-full object-cover" />
                              ) : (
                                <span className="text-[10px] font-bold text-amber-300 flex items-center justify-center h-full">
                                  {voterName.slice(0, 2).toUpperCase()}
                                </span>
                              )}
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-black text-white block">{voterName}</span>
                                {vote.hasRevoted && (
                                  <span className="text-[9px] font-mono font-bold text-amber-300 bg-amber-400/20 border border-amber-400/40 px-1.5 py-0.2 rounded-full">
                                    🔄 1x Refeito
                                  </span>
                                )}
                              </div>
                              <span className="text-[10px] text-stone-400">Votou no Racha</span>
                            </div>
                          </div>

                          <span className="text-[10px] font-mono text-stone-500">
                            {vote.votedAt ? new Date(vote.votedAt).toLocaleDateString('pt-BR') : ''}
                          </span>
                        </div>

                        {/* Top 3 Chosen Players */}
                        <div className="space-y-2">
                          {/* 1º Lugar */}
                          <div className="flex items-center justify-between p-2 rounded-xl bg-amber-500/10 border border-amber-400/30">
                            <div className="flex items-center gap-2">
                              <span className="text-xs">🥇</span>
                              <span className="text-[11px] font-bold text-amber-200">{p1Name}</span>
                            </div>
                            <span className="text-[10px] font-black uppercase text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded">
                              +5 PTS
                            </span>
                          </div>

                          {/* 2º Lugar */}
                          <div className="flex items-center justify-between p-2 rounded-xl bg-stone-500/10 border border-stone-400/30">
                            <div className="flex items-center gap-2">
                              <span className="text-xs">🥈</span>
                              <span className="text-[11px] font-bold text-stone-200">{p2Name}</span>
                            </div>
                            <span className="text-[10px] font-black uppercase text-stone-300 bg-stone-400/10 px-2 py-0.5 rounded">
                              +3 PTS
                            </span>
                          </div>

                          {/* 3º Lugar */}
                          <div className="flex items-center justify-between p-2 rounded-xl bg-amber-800/10 border border-amber-700/30">
                            <div className="flex items-center gap-2">
                              <span className="text-xs">🥉</span>
                              <span className="text-[11px] font-bold text-amber-300/90">{p3Name}</span>
                            </div>
                            <span className="text-[10px] font-black uppercase text-amber-500 bg-amber-600/10 px-2 py-0.5 rounded">
                              +1 PT
                            </span>
                          </div>

                          {/* A Surpresa do Jogo */}
                          {vote.surprise && (
                            <div className="flex items-center justify-between p-2 rounded-xl bg-fuchsia-950/40 border border-fuchsia-500/30">
                              <div className="flex items-center gap-2">
                                <span className="text-xs">✨</span>
                                <span className="text-[11px] font-bold text-fuchsia-200 truncate max-w-[150px]">
                                  {vote.surprise === 'none'
                                    ? 'Sem Surpresas'
                                    : (groupMembers[vote.surprise]?.nick || groupMembers[vote.surprise]?.name || 'Jogador')}
                                </span>
                              </div>
                              <span className="text-[10px] font-black uppercase text-fuchsia-400 bg-fuchsia-500/10 px-2 py-0.5 rounded">
                                Surpresa
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-TAB 3: ADMIN TIE BREAK & PODIUM MANAGEMENT (EXCLUSIVO DE ADMS) */}
      {/* ========================================================================= */}
      {activeSubTab === 'tiebreak' && (
        <div className="space-y-6 animate-fadeIn">
          <div className="bg-stone-950/90 border-2 border-red-500/40 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
            
            {/* Header & Match Selector */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-red-500/20">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-red-500/20 border border-red-500/40 text-red-400 flex items-center justify-center shrink-0">
                  <SlidersHorizontal className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-lg sm:text-xl font-black text-white uppercase tracking-wider">
                    GESTÃO DE PÓDIO & DESEMPATE • PAINEL DE ADMS
                  </h3>
                  <p className="text-xs text-stone-400">
                    Ferramenta oficial para os Administradores e Moderadores definirem, ajustarem ou corrigirem o pódio de cada rodada.
                  </p>
                </div>
              </div>

              {/* Match Selector inside SubTab 3 */}
              {allMatchesList.length > 0 && (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-stone-400 uppercase tracking-wider">Rodada:</span>
                  <select
                    value={targetMatchForSurprise?.id || activeMatch?.id || ''}
                    onChange={(e) => handleSelectReferenceMatch(e.target.value)}
                    className="bg-stone-900 border border-red-500/40 text-amber-200 text-xs font-bold rounded-xl px-3 py-2 focus:outline-none focus:border-red-400"
                  >
                    {allMatchesList.map((m, idx) => (
                      <option key={`tiebreak-m-${m.id || idx}-${idx}`} value={m.id}>
                        {m.date || 'Data'} - {m.teamAName || 'Time A'} {m.scoreA ?? 0}x{m.scoreB ?? 0} {m.teamBName || 'Time B'} (#{allMatchesList.length - idx})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Status of Current Match Tie-Break */}
            {activeMatchScoreData.isDecidedByAdmin ? (
              /* ALREADY LOCKED & DECIDED - BUT ALLOW ADMINS TO EDIT ANYTIME! */
              <div className="p-6 rounded-2xl bg-gradient-to-r from-amber-500/15 via-stone-900 to-stone-950 border-2 border-amber-500/50 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3 text-amber-300">
                    <Lock className="w-6 h-6 shrink-0 text-amber-400" />
                    <div>
                      <h4 className="font-display text-base font-black uppercase tracking-wide text-amber-200">
                        DECISÃO DE PÓDIO REGISTRADA
                      </h4>
                      <p className="text-xs text-stone-300">
                        O pódio desta partida foi definido por <strong>{activeMatch?.tieBreakDecision?.decidedByName || 'Diretoria'}</strong> em{' '}
                        {activeMatch?.tieBreakDecision?.decidedAt ? new Date(activeMatch.tieBreakDecision.decidedAt).toLocaleString('pt-BR') : 'Data não informada'}.
                      </p>
                    </div>
                  </div>

                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleOpenEditPodiumModal(activeMatch?.id)}
                      className="px-4 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-amber-300 hover:text-amber-200 font-bold text-xs flex items-center gap-2 transition-all shrink-0 shadow-sm"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>Reabrir e Alterar Pódio</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                  {activeMatch?.tieBreakDecision?.orderedWinnerIds.map((uId, idx) => {
                    const m = groupMembers[uId];
                    const name = m?.nick || m?.name || 'Jogador';
                    return (
                      <div key={uId} className="p-3 rounded-xl bg-black/60 border border-amber-400/30 text-center">
                        <span className="text-xs font-mono font-bold text-amber-400 block">
                          {idx === 0 ? '🥇 1º MVP (+3 pts)' : idx === 1 ? '🥈 2º Lugar (+2 pts)' : '🥉 3º Lugar (+1 pt)'}
                        </span>
                        <span className="font-display font-black text-sm text-white block mt-1">{name}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : !activeMatchScoreData.hasTie ? (
              /* NO TIE DETECTED */
              <div className="p-6 rounded-2xl bg-stone-900/60 border border-emerald-500/30 text-center space-y-3">
                <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
                <h4 className="font-display text-sm font-black text-emerald-300 uppercase">
                  Nenhum Empate Detectado nesta Partida
                </h4>
                <p className="text-xs text-stone-400 max-w-lg mx-auto">
                  A apuração matemática de 5/3/1 pontos gerou uma definição direta dos 3 primeiros colocados. Se os resultados estiverem corretos, o pódio está validado. Caso precise corrigir qualquer colocação:
                </p>
                {isAdmin && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => handleOpenEditPodiumModal(activeMatch?.id)}
                      className="px-5 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 border border-amber-500/40 text-amber-300 hover:text-amber-200 font-bold text-xs flex items-center gap-2 mx-auto transition-all shadow-sm"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
                      <span>Alterar / Personalizar Pódio Manualmente</span>
                    </button>
                  </div>
                )}
              </div>
            ) : !isAdmin ? (
              /* NON-ADMIN VIEW WHEN TIE EXISTS */
              <div className="p-6 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-center space-y-2">
                <AlertTriangle className="w-10 h-10 text-amber-400 mx-auto" />
                <h4 className="font-display text-sm font-black text-amber-300 uppercase">
                  Empate em Análise pela Diretoria
                </h4>
                <p className="text-xs text-stone-400 max-w-lg mx-auto">
                  Houve um empate na contagem de pontos da votação de craques. Apenas os Administradores e Moderadores podem definir e travar a decisão final.
                </p>
              </div>
            ) : (
              /* ACTIVE TIE-BREAK FORM FOR ADMINS */
              <div className="space-y-6">
                <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                  <div className="text-xs text-stone-300 leading-relaxed">
                    <strong className="text-red-300 block mb-0.5 uppercase">Atenção, ADM:</strong>
                    Houve um empate na pontuação dos craques. Selecione abaixo a ordem definitiva dos 3 melhores da partida na sua percepção técnica.
                    Assim que você confirmar, <strong>a decisão será travada permanentemente</strong> e o resultado será consagrado no Hall da Fama e no envio de atributos.
                  </div>
                </div>

                {tieBreakError && (
                  <div className="p-3 rounded-xl bg-red-500/20 border border-red-500/40 text-red-300 text-xs font-bold">
                    {tieBreakError}
                  </div>
                )}

                {/* Candidate Selection */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {/* 1º Lugar (MVP) */}
                  <div className="space-y-2 p-4 rounded-2xl bg-stone-900 border-2 border-amber-400/50">
                    <span className="text-xs font-black text-amber-300 uppercase flex items-center gap-1.5">
                      🥇 Escolha o 1º Lugar (MVP)
                    </span>
                    <p className="text-[10px] text-stone-400">+3 Pontos de Atributos</p>
                    <select
                      value={tieBreakOrder.top1}
                      onChange={(e) => setTieBreakOrder({ ...tieBreakOrder, top1: e.target.value })}
                      className="w-full bg-black border border-amber-500/40 rounded-xl px-3 py-2.5 text-xs text-amber-200 font-bold focus:outline-none focus:border-amber-400"
                    >
                      <option value="">-- Selecionar 1º MVP --</option>
                      {activeMatchScoreData.sortedCandidates.map((c, idx) => {
                        const m = groupMembers[c.userId];
                        return (
                          <option key={`tb1-${c.userId}-${idx}`} value={c.userId}>
                            {m?.nick || m?.name} ({c.points} pts)
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  {/* 2º Lugar */}
                  <div className="space-y-2 p-4 rounded-2xl bg-stone-900 border-2 border-stone-400/50">
                    <span className="text-xs font-black text-stone-200 uppercase flex items-center gap-1.5">
                      🥈 Escolha o 2º Lugar
                    </span>
                    <p className="text-[10px] text-stone-400">+2 Pontos de Atributos</p>
                    <select
                      value={tieBreakOrder.top2}
                      onChange={(e) => setTieBreakOrder({ ...tieBreakOrder, top2: e.target.value })}
                      className="w-full bg-black border border-stone-400/40 rounded-xl px-3 py-2.5 text-xs text-stone-200 font-bold focus:outline-none focus:border-stone-300"
                    >
                      <option value="">-- Selecionar 2º Lugar --</option>
                      {activeMatchScoreData.sortedCandidates.map((c, idx) => {
                        const m = groupMembers[c.userId];
                        return (
                          <option key={`tb2-${c.userId}-${idx}`} value={c.userId}>
                            {m?.nick || m?.name} ({c.points} pts)
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  {/* 3º Lugar */}
                  <div className="space-y-2 p-4 rounded-2xl bg-stone-900 border-2 border-amber-700/50">
                    <span className="text-xs font-black text-amber-400 uppercase flex items-center gap-1.5">
                      🥉 Escolha o 3º Lugar
                    </span>
                    <p className="text-[10px] text-stone-400">+1 Ponto de Atributo</p>
                    <select
                      value={tieBreakOrder.top3}
                      onChange={(e) => setTieBreakOrder({ ...tieBreakOrder, top3: e.target.value })}
                      className="w-full bg-black border border-amber-700/40 rounded-xl px-3 py-2.5 text-xs text-amber-300 font-bold focus:outline-none focus:border-amber-600"
                    >
                      <option value="">-- Selecionar 3º Lugar --</option>
                      {activeMatchScoreData.sortedCandidates.map((c, idx) => {
                        const m = groupMembers[c.userId];
                        return (
                          <option key={`tb3-${c.userId}-${idx}`} value={c.userId}>
                            {m?.nick || m?.name} ({c.points} pts)
                          </option>
                        );
                      })}
                    </select>
                  </div>
                </div>

                {/* Confirm Action Button */}
                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    disabled={savingTieBreak || !tieBreakOrder.top1 || !tieBreakOrder.top2 || !tieBreakOrder.top3}
                    onClick={handleConfirmTieBreak}
                    className="px-6 py-3 rounded-2xl bg-gradient-to-r from-red-500 via-amber-500 to-amber-400 hover:brightness-110 text-stone-950 font-black text-xs uppercase tracking-wider shadow-xl shadow-amber-500/20 transition-all flex items-center gap-2 disabled:opacity-50"
                  >
                    {savingTieBreak ? (
                      <span>Registrando Decisão Definitiva...</span>
                    ) : (
                      <>
                        <Check className="w-4 h-4 stroke-[3]" />
                        <span>Confirmar & Travar Desempate Oficial</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5. CUSTOM CLUB HONORS & AWARDS SHOWCASE */}
      {currentGroup.customAwards && currentGroup.customAwards.length > 0 && (
        <div className="rounded-3xl p-6 sm:p-8 bg-stone-950/90 border border-amber-500/30 shadow-2xl space-y-6">
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center shrink-0">
                <Crown className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-lg sm:text-xl font-black uppercase tracking-wider text-white">
                  HONRARIAS & PREMIAÇÕES DO CLUBE
                </h3>
                <p className="text-xs text-stone-400">
                  Títulos e prêmios especiais concedidos pela diretoria aos maiores expoentes da nossa história
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {currentGroup.customAwards.map((award) => {
              const recipients = award.recipients || {};
              const recipientEntries = Object.entries(recipients);
              return (
                <div
                  key={award.id}
                  className="p-4 rounded-2xl bg-stone-900/80 border border-white/10 hover:border-amber-500/30 transition-all space-y-3"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-3xl p-2 rounded-xl bg-amber-400/10 border border-amber-400/20 shrink-0">
                      {award.emoji}
                    </span>
                    <div>
                      <h4 className="font-display text-sm font-black text-white">{award.name}</h4>
                      {award.description && (
                        <p className="text-[11px] text-stone-400 line-clamp-2">{award.description}</p>
                      )}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-white/5 space-y-1.5">
                    <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider block">
                      Vencedores:
                    </span>
                    {recipientEntries.length === 0 ? (
                      <span className="text-[11px] text-stone-500 italic block">Nenhum premiado ainda</span>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {recipientEntries.map(([uId, count]) => {
                          const m = groupMembers[uId];
                          const name = m?.nick || m?.name || 'Jogador';
                          return (
                            <span
                              key={uId}
                              className="px-2 py-0.5 rounded-lg bg-white/5 border border-white/10 text-[11px] text-stone-200 font-bold"
                            >
                              {name}: <strong className="text-amber-300">{count}x</strong>
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL DE EDIÇÃO DE PÓDIO PELOS ADMINISTRADORES (OVERRIDE TOTAL)           */}
      {/* ========================================================================= */}
      {isEditPodiumModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md overflow-y-auto animate-fadeIn">
          <div className="bg-gradient-to-b from-stone-900 via-stone-950 to-black border-2 border-amber-500/50 rounded-3xl w-full max-w-2xl p-6 sm:p-8 shadow-2xl space-y-6 my-8 max-h-[92vh] overflow-y-auto custom-scrollbar relative">
            {/* Ambient glow */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-80 h-32 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/10">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center shrink-0 shadow-lg">
                  <SlidersHorizontal className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-display text-lg sm:text-xl font-black text-white uppercase tracking-wider">
                      Ajustar Pódio da Rodada
                    </h3>
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/40 text-[10px] font-black text-amber-300 uppercase tracking-wider">
                      👑 Painel de ADMs
                    </span>
                  </div>
                  <p className="text-xs text-stone-400 mt-0.5">
                    Defina ou corrija os 3 craques da rodada e o jogador revelação manualmente.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsEditPodiumModalOpen(false)}
                className="w-8 h-8 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-stone-400 hover:text-white flex items-center justify-center transition-all shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Match Selector & Auto-fill Action */}
            <div className="p-4 rounded-2xl bg-stone-900/80 border border-white/10 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex-1">
                  <label className="text-[11px] font-bold text-stone-300 uppercase tracking-wider block mb-1">
                    Selecionar Rodada / Partida:
                  </label>
                  <select
                    value={editTargetMatchId}
                    onChange={(e) => handleEditMatchChange(e.target.value)}
                    className="w-full bg-black border border-white/20 rounded-xl px-3 py-2 text-xs text-amber-200 font-bold focus:outline-none focus:border-amber-400"
                  >
                    {allMatchesList.map((m, idx) => (
                      <option key={`edit-m-${m.id || idx}-${idx}`} value={m.id}>
                        {m.date || 'Data'} - {m.teamAName || 'Time A'} {m.scoreA ?? 0}x{m.scoreB ?? 0} {m.teamBName || 'Time B'} (#{allMatchesList.length - idx})
                      </option>
                    ))}
                  </select>
                </div>

                {editTargetMatchScoreData.sortedCandidates && editTargetMatchScoreData.sortedCandidates.length > 0 && (
                  <div className="shrink-0 self-end sm:self-auto">
                    <button
                      type="button"
                      onClick={handleAutoFillFromVotes}
                      className="px-3 py-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 text-xs font-bold flex items-center gap-1.5 transition-all"
                      title="Preencher os campos com os 3 atletas que receberam mais votos nesta partida"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Preencher com Mais Votados</span>
                    </button>
                  </div>
                )}
              </div>

              {editTargetMatch && (
                <div className="flex items-center gap-2 text-[11px] text-stone-400 pt-1">
                  <Calendar className="w-3.5 h-3.5 text-stone-500" />
                  <span>Data: <strong>{editTargetMatch.date || 'Sem data'}</strong></span>
                  <span>•</span>
                  <span>Placar: <strong>{editTargetMatch.teamAName || 'Time A'} {editTargetMatch.scoreA ?? 0} x {editTargetMatch.scoreB ?? 0} {editTargetMatch.teamBName || 'Time B'}</strong></span>
                </div>
              )}
            </div>

            {/* Error or Success alerts */}
            {editPodiumError && (
              <div className="p-3.5 rounded-2xl bg-red-500/20 border border-red-500/50 text-red-200 text-xs font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-red-400" />
                <span>{editPodiumError}</span>
              </div>
            )}

            {editPodiumSuccess && (
              <div className="p-3.5 rounded-2xl bg-emerald-500/20 border border-emerald-500/50 text-emerald-200 text-xs font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                <span>{editPodiumSuccess}</span>
              </div>
            )}

            {/* Selection Grid for Podium */}
            <div className="space-y-4">
              <span className="text-xs font-black uppercase text-stone-300 tracking-wider flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-amber-400" />
                Definição dos Craques da Partida
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* 1º Lugar (MVP) */}
                <div className="p-4 rounded-2xl bg-gradient-to-b from-amber-500/10 to-stone-900 border-2 border-amber-400/60 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-amber-300 uppercase flex items-center gap-1">
                      🥇 1º Lugar (MVP)
                    </span>
                    <span className="text-[10px] font-black uppercase text-amber-400 bg-amber-400/20 px-1.5 py-0.5 rounded">
                      +3 PTS
                    </span>
                  </div>
                  <p className="text-[10px] text-stone-400">Carta MOTM Ouro + 3 Atributos</p>
                  <select
                    value={editTop1}
                    onChange={(e) => setEditTop1(e.target.value)}
                    className="w-full bg-black border border-amber-400/50 rounded-xl px-2.5 py-2 text-xs text-amber-200 font-bold focus:outline-none focus:border-amber-300"
                  >
                    <option value="">-- Selecione o 1º --</option>
                    <optgroup label="Participantes da Partida">
                      {editTargetMatchParticipants.map((uId, idx) => {
                        const m = groupMembers[uId];
                        return (
                          <option key={`p1-part-${uId}-${idx}`} value={uId}>
                            {m?.nick || m?.name || 'Jogador'}
                          </option>
                        );
                      })}
                    </optgroup>
                    <optgroup label="Demais Membros do Grupo">
                      {memberIds
                        .filter((uId) => !editTargetMatchParticipants.includes(uId))
                        .map((uId, idx) => {
                          const m = groupMembers[uId];
                          return (
                            <option key={`p1-other-${uId}-${idx}`} value={uId}>
                              {m?.nick || m?.name || 'Jogador'}
                            </option>
                          );
                        })}
                    </optgroup>
                  </select>
                </div>

                {/* 2º Lugar */}
                <div className="p-4 rounded-2xl bg-gradient-to-b from-stone-500/10 to-stone-900 border-2 border-stone-400/60 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-stone-200 uppercase flex items-center gap-1">
                      🥈 2º Lugar
                    </span>
                    <span className="text-[10px] font-black uppercase text-stone-300 bg-stone-300/20 px-1.5 py-0.5 rounded">
                      +2 PTS
                    </span>
                  </div>
                  <p className="text-[10px] text-stone-400">Carta MOTM Prata + 2 Atributos</p>
                  <select
                    value={editTop2}
                    onChange={(e) => setEditTop2(e.target.value)}
                    className="w-full bg-black border border-stone-400/50 rounded-xl px-2.5 py-2 text-xs text-stone-200 font-bold focus:outline-none focus:border-stone-300"
                  >
                    <option value="">-- Selecione o 2º --</option>
                    <optgroup label="Participantes da Partida">
                      {editTargetMatchParticipants.map((uId, idx) => {
                        const m = groupMembers[uId];
                        return (
                          <option key={`p2-part-${uId}-${idx}`} value={uId}>
                            {m?.nick || m?.name || 'Jogador'}
                          </option>
                        );
                      })}
                    </optgroup>
                    <optgroup label="Demais Membros do Grupo">
                      {memberIds
                        .filter((uId) => !editTargetMatchParticipants.includes(uId))
                        .map((uId, idx) => {
                          const m = groupMembers[uId];
                          return (
                            <option key={`p2-other-${uId}-${idx}`} value={uId}>
                              {m?.nick || m?.name || 'Jogador'}
                            </option>
                          );
                        })}
                    </optgroup>
                  </select>
                </div>

                {/* 3º Lugar */}
                <div className="p-4 rounded-2xl bg-gradient-to-b from-amber-800/15 to-stone-900 border-2 border-amber-700/60 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-amber-400 uppercase flex items-center gap-1">
                      🥉 3º Lugar
                    </span>
                    <span className="text-[10px] font-black uppercase text-amber-500 bg-amber-600/20 px-1.5 py-0.5 rounded">
                      +1 PT
                    </span>
                  </div>
                  <p className="text-[10px] text-stone-400">Carta MOTM Bronze + 1 Atributo</p>
                  <select
                    value={editTop3}
                    onChange={(e) => setEditTop3(e.target.value)}
                    className="w-full bg-black border border-amber-700/50 rounded-xl px-2.5 py-2 text-xs text-amber-300 font-bold focus:outline-none focus:border-amber-600"
                  >
                    <option value="">-- Selecione o 3º --</option>
                    <optgroup label="Participantes da Partida">
                      {editTargetMatchParticipants.map((uId, idx) => {
                        const m = groupMembers[uId];
                        return (
                          <option key={`p3-part-${uId}-${idx}`} value={uId}>
                            {m?.nick || m?.name || 'Jogador'}
                          </option>
                        );
                      })}
                    </optgroup>
                    <optgroup label="Demais Membros do Grupo">
                      {memberIds
                        .filter((uId) => !editTargetMatchParticipants.includes(uId))
                        .map((uId, idx) => {
                          const m = groupMembers[uId];
                          return (
                            <option key={`p3-other-${uId}-${idx}`} value={uId}>
                              {m?.nick || m?.name || 'Jogador'}
                            </option>
                          );
                        })}
                    </optgroup>
                  </select>
                </div>
              </div>
            </div>

            {/* Surprise / Revelation Selector */}
            <div className="p-4 rounded-2xl bg-gradient-to-r from-fuchsia-950/40 via-purple-950/40 to-stone-900 border border-fuchsia-500/40 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-fuchsia-300 uppercase flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-fuchsia-400" />
                  A Surpresa / Revelação da Partida (Opcional)
                </span>
                <span className="text-[10px] font-black uppercase text-fuchsia-300 bg-fuchsia-500/20 px-2 py-0.5 rounded">
                  +1 Atributo
                </span>
              </div>
              <p className="text-[11px] text-stone-400">
                Selecione quem foi o destaque revelação desta rodada ou marque como sem surpresa.
              </p>
              <select
                value={editSurprise}
                onChange={(e) => setEditSurprise(e.target.value)}
                className="w-full bg-black border border-fuchsia-500/40 rounded-xl px-3 py-2 text-xs text-fuchsia-200 font-bold focus:outline-none focus:border-fuchsia-400"
              >
                <option value="">-- Manter Atual / Não Alterar --</option>
                <option value="none">🚫 Nenhuma / Sem Surpresas</option>
                <optgroup label="Participantes da Partida">
                  {editTargetMatchParticipants.map((uId, idx) => {
                    const m = groupMembers[uId];
                    return (
                      <option key={`surprise-part-${uId}-${idx}`} value={uId}>
                        {m?.nick || m?.name || 'Jogador'}
                      </option>
                    );
                  })}
                </optgroup>
                <optgroup label="Demais Membros do Grupo">
                  {memberIds
                    .filter((uId) => !editTargetMatchParticipants.includes(uId))
                    .map((uId, idx) => {
                      const m = groupMembers[uId];
                      return (
                        <option key={`surprise-other-${uId}-${idx}`} value={uId}>
                          {m?.nick || m?.name || 'Jogador'}
                        </option>
                      );
                    })}
                </optgroup>
              </select>
            </div>

            {/* Informational Guidance */}
            <div className="p-3.5 rounded-2xl bg-stone-900/60 border border-white/5 flex items-start gap-2.5 text-xs text-stone-400">
              <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                Ao salvar, o sistema atualizará a partida com a decisão oficial do ADM, limpará recompensas pendentes de quem saiu do pódio e creditará os novos pontos (+3, +2, +1) para os escolhidos.
              </span>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-3 pt-2 border-t border-white/10">
              <button
                type="button"
                disabled={savingPodiumEdit}
                onClick={() => setIsEditPodiumModalOpen(false)}
                className="px-5 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 border border-white/10 text-stone-300 font-bold text-xs transition-all disabled:opacity-50"
              >
                Cancelar
              </button>

              <button
                type="button"
                disabled={savingPodiumEdit || !editTop1 || !editTop2 || !editTop3}
                onClick={handleSavePodiumEdit}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:brightness-110 text-stone-950 font-black text-xs uppercase tracking-wider shadow-lg shadow-amber-500/20 transition-all flex items-center gap-2 disabled:opacity-50"
              >
                {savingPodiumEdit ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-stone-950 border-t-transparent rounded-full animate-spin" />
                    <span>Salvando Pódio...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Salvar e Consagrar Pódio</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal para Refazer Votos de MVPs e da Surpresa (1x) */}
      <RevoteMvpModal
        isOpen={showRevoteModal}
        match={currentMatchToInspect}
        onClose={() => setShowRevoteModal(false)}
        onSuccess={() => {
          setRevoteSuccessMsg('Votos atualizados com sucesso! Sua única alteração permitida foi computada.');
          setTimeout(() => setRevoteSuccessMsg(null), 5000);
        }}
      />
    </div>
  );
};
