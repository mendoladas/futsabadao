import React, { createContext, useContext, useEffect, useState, useRef, useCallback, ReactNode } from 'react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  deleteField,
  query,
  where,
  orderBy,
  onSnapshot
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, stripUndefined } from '../lib/firebase';
import { useAuth } from './AuthContext';
import { isGroupOwner, isGroupAdmin, isMendesUser, MENDES_EMAILS, MENDES_UIDS } from '../utils/groupPermissions';
import { sanitizeImageField } from '../lib/imageCompressor';
import {
  FutsabadaoGroup,
  GroupLineup,
  MatchRecord,
  ChatMessage,
  PlayerRating,
  PlayerStats,
  UserProfile,
  PlayerCard,
  OutfieldAttributes,
  ActiveMatchDraft,
  MatchEvent,
  AuditLogEntry,
  AuditActionType,
  generateGroupCode,
  calculateOVR,
  createDefaultCard,
  SeasonTotsConfig,
  SeasonTotsSelectionResult,
  FriendlyMatchRecord,
  FriendlyMatchGoal,
  FriendlyMatchPlayer
} from '../types';
import { getTotwFormation } from '../data/totwFormations';
import { parseMatchDateToTimestamp, formatMatchDateLabel } from '../lib/periodStats';
import { calculateSeasonTotsLineup } from '../utils/seasonTotsCalculator';
import { GameModality } from '../data/matchFormations';

interface GroupContextType {
  myGroups: FutsabadaoGroup[];
  currentGroup: FutsabadaoGroup | null;
  setCurrentGroupId: (id: string | null) => void;
  groupMembers: Record<string, UserProfile>;
  groupCards: Record<string, PlayerCard>;
  groupLineup: GroupLineup | null;
  matches: MatchRecord[];
  activeMatchDraft: ActiveMatchDraft | null;
  chatMessages: ChatMessage[];
  ratings: Record<string, PlayerRating>;
  stats: Record<string, PlayerStats>;
  auditLogs: AuditLogEntry[];
  loadingGroup: boolean;
  isOwner: boolean;
  isCreator: boolean;
  isAdmin: boolean;
  recoverAndSyncTotsCycle: (options?: { targetRound?: number; forceUpdateCards?: boolean }) => Promise<{
    recoveredMatches: number;
    updatedCards: number;
    currentRound: number;
    cycleProgress: number;
    totsWinners: string[];
  }>;
  realignTotmCardsWithTiebreak: () => Promise<{
    revokedUserIds: string[];
    awardedUserIds: string[];
    top7Winners: string[];
  }>;
  createGroup: (name: string) => Promise<string>;
  joinGroupByCode: (code: string) => Promise<string>;
  setFormation: (formation: string) => Promise<void>;
  assignLineupSlot: (slotId: string, userId: string) => Promise<void>;
  saveActiveMatchDraft: (draft: ActiveMatchDraft | null) => Promise<void>;
  cancelActiveMatchDraft: (reason?: string) => Promise<void>;
  updateDraftLineup: (updater: Partial<ActiveMatchDraft> | ((prev: ActiveMatchDraft) => ActiveMatchDraft)) => Promise<void>;
  updatePairSynergy: (id1: string, id2: string, score: number) => Promise<void>;
  saveCompletedMatch: (matchData: Omit<MatchRecord, 'id' | 'createdAt'>) => Promise<MatchRecord | null>;
  deleteMatchRecord: (matchId: string) => Promise<void>;
  updateMatchStats: (
    matchId: string,
    events: MatchEvent[],
    scoreA: number,
    scoreB: number,
    newDate?: string,
    newTime?: string,
    newGameMode?: GameModality
  ) => Promise<void>;
  updateMatchModality: (matchId: string, newGameMode: GameModality) => Promise<void>;
  saveMatchEvaluation: (
    matchId: string,
    evaluations: Record<string, import('../types').PlayerMatchEvaluation>,
    evolvedCards?: Record<string, PlayerCard>
  ) => Promise<void>;
  submitMatchMvpVote: (matchId: string, top1: string, top2: string, top3: string, surpriseChoice?: string) => Promise<string[]>;
  finalizeMatchMvpVoting: (matchId: string) => Promise<{ winners: string[]; surpriseWinner?: string }>;
  restartMatchMvpVoting: (matchId: string) => Promise<{ success: boolean; message: string }>;
  deleteMatchMvp: (matchId: string) => Promise<{ success: boolean; message: string }>;
  resolveMatchMvpTieBreak: (matchId: string, orderedWinnerIds: string[]) => Promise<void>;
  adminSetMatchPodium: (
    matchId: string,
    orderedWinnerIds: string[],
    surpriseWinnerId?: string
  ) => Promise<void>;
  setMatchSurpriseWinner: (
    matchId: string,
    winnerUserId: string,
    options?: { awardAttributePoint?: boolean; grantSurpriseCard?: boolean }
  ) => Promise<void>;
  toggleWeeklyRsvp: (userId: string, chosenRole?: 'GOL' | 'LINHA') => Promise<boolean>;
  setWeeklyRsvpRole: (userId: string, role: 'GOL' | 'LINHA') => Promise<void>;
  clearWeeklyRsvps: () => Promise<void>;
  sendChatMsg: (text: string) => Promise<void>;
  submitPlayerRating: (targetUserId: string, scores: OutfieldAttributes) => Promise<void>;
  submitTotwVote: (ballot: Omit<import('../types').TotwVoteBallot, 'voterId' | 'votedAt'>) => Promise<void>;
  setTotwDeadline: (deadline: string | number | null) => Promise<void>;
  setTotwFormation: (formationId: string, targetRound?: number) => Promise<void>;
  saveTotwCustomPositions: (
    customPositions: Record<string, { x: number; y: number; role?: 'GOL' | 'DEF' | 'MEI' | 'ATA'; label?: string }> | null,
    dynamicFormationId?: string,
    targetRound?: number
  ) => Promise<void>;
  publishTotwRound: (totwLineup: import('../types').TotwLineup, formationId?: string, targetRoundOverride?: number) => Promise<void>;
  resetTotwRound: (roundToResetParam?: number) => Promise<void>;
  invalidatePendingTotsOnReset: (roundToResetParam?: number) => Promise<void>;
  setTotwRound: (newRound: number) => Promise<void>;
  adjustTotwRound: (delta: number) => Promise<number>;
  restoreRound4AndOpenRound5: () => Promise<{
    success: boolean;
    message: string;
    round4Winners: string[];
  }>;
  updateTotwSlot: (
    slotId: string,
    newUserId: string,
    fallbackSlotsSnapshot?: Record<string, string>,
    targetRound?: number
  ) => Promise<void>;
  swapTotwSlots: (
    slotIdA: string,
    slotIdB: string,
    targetRound?: number,
    fallbackSlotsSnapshot?: Record<string, string>
  ) => Promise<void>;
  syncTotwEditionToDashboard: (targetRound: number) => Promise<void>;
  deleteTotwRound: (roundNumber: number) => Promise<{ success: boolean; message: string }>;
  swapMatchesRounds: (matchIdA: string, matchIdB: string) => Promise<void>;
  distributeMvpReward: (
    rewardId: string,
    allocatedAttrs: Partial<OutfieldAttributes>,
    allocatedGkAttrs?: Partial<import('../types').GoalkeeperAttributes>
  ) => Promise<void>;
  updatePlayerManualAwards: (
    userId: string,
    data: {
      totwCountDelta?: number;
      totmCountDelta?: number;
      totsCountDelta?: number;
      mvpCountDelta?: number;
      surpriseCountDelta?: number;
      setTotwCount?: number;
      setTotmCount?: number;
      setTotsCount?: number;
      setMvpCount?: number;
      setSurpriseCount?: number;
      toggleTotwCard?: boolean;
      toggleTotmCard?: boolean;
      toggleTotsCard?: boolean;
      toggleSurpriseCard?: boolean;
    }
  ) => Promise<void>;
  createCustomAward: (award: Omit<import('../types').CustomGroupAward, 'id' | 'createdAt'>) => Promise<void>;
  updateCustomAward: (awardId: string, updates: Partial<import('../types').CustomGroupAward>) => Promise<void>;
  deleteCustomAward: (awardId: string) => Promise<void>;
  assignCustomAward: (awardId: string, userId: string, countDelta: number) => Promise<void>;
  setAllowModeratorsCustomAwards: (allowed: boolean) => Promise<void>;
  toggleRotatingGk: (enabled: boolean) => Promise<void>;
  setRotatingGkMembers: (userIds: string[]) => Promise<void>;
  promoteModerator: (userId: string) => Promise<void>;
  demoteModerator: (userId: string) => Promise<void>;
  removeMemberFromGroup: (userId: string) => Promise<void>;
  updateMemberCard: (userId: string, cardData: Partial<PlayerCard>) => Promise<void>;
  addPlayerGa: (params: {
    userId: string;
    goals: number;
    assists: number;
    matchId?: string;
    note?: string;
  }) => Promise<{ success: boolean; message: string }>;
  occupyCouncilChair: (chairIndex: 1 | 2 | 3) => Promise<void>;
  leaveCouncilChair: (chairIndex: 1 | 2 | 3) => Promise<void>;
  startCouncilDiscussion: () => Promise<void>;
  resetCouncilSession: () => Promise<void>;
  submitCouncilReview: (
    judgments: Record<
      string,
      {
        attrs?: Partial<OutfieldAttributes>;
        gkAttrs?: Partial<import('../types').GoalkeeperAttributes>;
        modified?: boolean;
      }
    >
  ) => Promise<void>;
  applyCouncilJudgmentsDirectly: (
    averages: Record<
      string,
      {
        attrs?: Partial<OutfieldAttributes>;
        gkAttrs?: Partial<import('../types').GoalkeeperAttributes>;
      }
    >
  ) => Promise<void>;
  updateCustomRoles: (roles: import('../types').CustomRole[]) => Promise<void>;
  updateSiteThemeSettings: (settings: import('../types').SiteThemeSettings) => Promise<void>;
  updateCustomChemLinks: (links: import('../types').ChemLink[]) => Promise<void>;
  togglePlayerInjury: (userId: string, targetState?: boolean) => Promise<void>;
  themeSyncing: boolean;
  recordAuditLog: (entry: {
    actionType: AuditActionType;
    actionTitle: string;
    entityType: 'racha' | 'jogador' | 'carta' | 'time' | 'grupo' | 'permissao';
    entityId?: string;
    entityName?: string;
    details?: string;
    diffBefore?: string;
    diffAfter?: string;
  }) => Promise<void>;
  deleteAuditLog: (logId: string) => Promise<void>;
  clearAllAuditLogs: () => Promise<void>;
  // Slot preparado para TOTS da Temporada Completa
  getSeasonTotsCandidates: (customConfig?: Partial<SeasonTotsConfig>) => SeasonTotsSelectionResult;
  configureSeasonTots: (config: Partial<SeasonTotsConfig>) => Promise<void>;
  // Amistosos (jogos contra times de fora)
  friendlyMatches: FriendlyMatchRecord[];
  saveFriendlyMatch: (match: Partial<FriendlyMatchRecord> & { opponentName: string; ourScore: number; opponentScore: number; date: string }) => Promise<string>;
  deleteFriendlyMatch: (matchId: string) => Promise<void>;
  updateTeamBranding: (branding: {
    teamSquadPhoto?: string;
    teamLogoUrl?: string;
    teamSquadPhotoPosition?: 'center' | 'top' | 'bottom';
    teamSquadPhotoFit?: 'cover' | 'contain';
  }) => Promise<void>;
  // Gestão de Membros Convidados (Avulsos)
  addGuestMember: (params: {
    name: string;
    nick?: string;
    position: import('../types').PitchPosition;
    isGK?: boolean;
    photo?: string;
    attrs?: import('../types').OutfieldAttributes;
    gkAttrs?: import('../types').GoalkeeperAttributes;
    nationality?: string;
  }) => Promise<{ success: boolean; guestId?: string; message: string }>;
  deleteGuestMember: (guestId: string) => Promise<{ success: boolean; message: string }>;
}

const GroupContext = createContext<GroupContextType | undefined>(undefined);

export const GroupProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { firebaseUser, userProfile } = useAuth();

  const [myGroups, setMyGroups] = useState<FutsabadaoGroup[]>([]);
  const [currentGroupId, setCurrentGroupId] = useState<string | null>(null);
  const [currentGroup, setCurrentGroup] = useState<FutsabadaoGroup | null>(null);
  const [activeMatchDraft, setActiveMatchDraft] = useState<ActiveMatchDraft | null>(null);

  const [groupMembers, setGroupMembers] = useState<Record<string, UserProfile>>({});
  const [groupCards, setGroupCards] = useState<Record<string, PlayerCard>>({});
  const [groupLineup, setGroupLineup] = useState<GroupLineup | null>(null);
  const [matches, setMatches] = useState<MatchRecord[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [ratings, setRatings] = useState<Record<string, PlayerRating>>({});
  const [stats, setStats] = useState<Record<string, PlayerStats>>({});
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [friendlyMatches, setFriendlyMatches] = useState<FriendlyMatchRecord[]>([]);
  const [loadingGroup, setLoadingGroup] = useState<boolean>(false);
  const [themeSyncing, setThemeSyncing] = useState<boolean>(false);
  const isFirstGroupDocSnapRef = useRef<boolean>(true);
  const currentGroupRef = useRef<FutsabadaoGroup | null>(null);

  useEffect(() => {
    currentGroupRef.current = currentGroup;
  }, [currentGroup]);

  // 1. Listen to all groups the current user belongs to
  useEffect(() => {
    if (!firebaseUser) {
      setMyGroups([]);
      setCurrentGroupId(null);
      return;
    }

    const groupsQuery = query(
      collection(db, 'groups'),
      where('memberIds', 'array-contains', firebaseUser.uid)
    );

    const unsubscribe = onSnapshot(
      groupsQuery,
      async (snapshot) => {
        const groups: FutsabadaoGroup[] = [];
        snapshot.forEach((docSnap) => {
          groups.push(docSnap.data() as FutsabadaoGroup);
        });

        // Garantia de acesso para João Mendes ao FUTSABADAO mesmo se houver divergência de UID
        if (isMendesUser(firebaseUser) && !groups.some((g) => g.id === 'grp_7ide3e2_1787807395615')) {
          try {
            const futsabadaoSnap = await getDoc(doc(db, 'groups', 'grp_7ide3e2_1787807395615'));
            if (futsabadaoSnap.exists()) {
              groups.push(futsabadaoSnap.data() as FutsabadaoGroup);
            }
          } catch (e) {
            console.warn('Could not fetch FUTSABADAO fallback:', e);
          }
        }

        setMyGroups(groups);

        // Keep current group state in sync
        if (currentGroupId) {
          const found = groups.find((g) => g.id === currentGroupId);
          if (found) {
            setCurrentGroup(found);
          }
        } else if (groups.length > 0) {
          const futsabadao = groups.find((g) => g.id === 'grp_7ide3e2_1787807395615');
          setCurrentGroupId(futsabadao ? futsabadao.id : groups[0].id);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'groups');
      }
    );

    return () => unsubscribe();
  }, [firebaseUser, currentGroupId]);

  // 2. Load and listen to active group details
  useEffect(() => {
    if (!currentGroupId || !firebaseUser) {
      setCurrentGroup(null);
      setActiveMatchDraft(null);
      setGroupMembers({});
      setGroupCards({});
      setGroupLineup(null);
      setMatches([]);
      setChatMessages([]);
      setRatings({});
      setStats({});
      return;
    }

    setLoadingGroup(true);
    isFirstGroupDocSnapRef.current = true;
    const groupDocRef = doc(db, 'groups', currentGroupId);

    // Group Document Listener
    const unsubGroup = onSnapshot(
      groupDocRef,
      async (docSnap) => {
        if (docSnap.exists()) {
          const gData = docSnap.data() as FutsabadaoGroup;

          // Desduplicação do Mendes: garante que o Mendes real (XrtJgsGFKsSiMWNtL2r8zCpHXqs2) apareça exatamente UMA vez na interface sem nunca ser removido do grupo
          const isUserMendes = isMendesUser(firebaseUser);
          const activeMendesUid = isUserMendes && firebaseUser && firebaseUser.uid === 'kA2OxOfjfnZp7eWzAI679cxyCZS2'
            ? 'kA2OxOfjfnZp7eWzAI679cxyCZS2'
            : 'XrtJgsGFKsSiMWNtL2r8zCpHXqs2';

          const duplicateMendesUid = activeMendesUid === 'kA2OxOfjfnZp7eWzAI679cxyCZS2'
            ? 'XrtJgsGFKsSiMWNtL2r8zCpHXqs2'
            : 'kA2OxOfjfnZp7eWzAI679cxyCZS2';

          const rawMemberIds = gData.memberIds || [];
          const deduplicatedMemberIds = rawMemberIds.filter((id) => id !== duplicateMendesUid);
          if (rawMemberIds.some((id) => MENDES_UIDS.includes(id)) && !deduplicatedMemberIds.includes(activeMendesUid)) {
            deduplicatedMemberIds.push(activeMendesUid);
          }

          const rawWeeklyRsvps = gData.weeklyRsvpIds || [];
          const deduplicatedWeeklyRsvps = rawWeeklyRsvps.filter((id) => id !== duplicateMendesUid);
          if (rawWeeklyRsvps.some((id) => MENDES_UIDS.includes(id)) && !deduplicatedWeeklyRsvps.includes(activeMendesUid)) {
            deduplicatedWeeklyRsvps.push(activeMendesUid);
          }

          // Garante que totwRound avance automaticamente e nunca fique preso em uma rodada já consagrada/publicada
          const effectiveTotwRound = gData.currentTotw?.round && gData.totwRound && gData.totwRound <= gData.currentTotw.round
            ? gData.currentTotw.round + 1
            : (gData.totwRound || 1);

          const processedGroup: FutsabadaoGroup = {
            ...gData,
            totwRound: effectiveTotwRound,
            memberIds: deduplicatedMemberIds,
            weeklyRsvpIds: deduplicatedWeeklyRsvps
          };

          setCurrentGroup(processedGroup);
          setActiveMatchDraft(gData.activeMatchDraft || null);

          // Real-time synchronization of site aesthetics published by Creator
          const themeTs = gData.siteThemeSettings?.updatedAt;
          const sessionKey = `futsabadao_applied_theme_ts_${currentGroupId}`;
          const lastSavedTs = Number(sessionStorage.getItem(sessionKey) || 0);

          if (isFirstGroupDocSnapRef.current) {
            isFirstGroupDocSnapRef.current = false;
            if (themeTs) {
              sessionStorage.setItem(sessionKey, String(themeTs));
            }
            if (gData.siteThemeSettings) {
              localStorage.setItem('futsabadao_active_theme', JSON.stringify(gData.siteThemeSettings));
            }
          } else if (themeTs && themeTs > lastSavedTs) {
            // A new theme was published while this client was actively online!
            sessionStorage.setItem(sessionKey, String(themeTs));
            sessionStorage.setItem('futsabadao_theme_just_updated', 'true');
            if (gData.siteThemeSettings) {
              localStorage.setItem('futsabadao_active_theme', JSON.stringify(gData.siteThemeSettings));
            }
            setThemeSyncing(true);
            setTimeout(() => {
              window.location.reload();
            }, 600);
          }

          // Fetch or listen to member profiles & cards
          const allMemberIdsToListen = Array.from(new Set([...rawMemberIds, ...MENDES_UIDS]));

          await Promise.all(
            allMemberIdsToListen.map(async (mId) => {
              try {
                // Listen to individual cards and users in group
                onSnapshot(doc(db, 'users', mId), (snap) => {
                  if (snap.exists()) {
                    const uData = snap.data() as UserProfile;
                    setGroupMembers((prev) => {
                      const updated = { ...prev, [mId]: uData };
                      if (MENDES_UIDS.includes(mId)) {
                        MENDES_UIDS.forEach((u) => {
                          if (!updated[u] || mId === activeMendesUid) {
                            updated[u] = { ...uData, id: u, uid: u };
                          }
                        });
                      }
                      return updated;
                    });
                  }
                });
                onSnapshot(doc(db, 'cards', mId), (snap) => {
                  if (snap.exists()) {
                    const rawCard = snap.data() as PlayerCard;
                    // Cartas TOTS desativadas: normaliza em memória para 'totm' (se detentor vigente) ou 'none'
                    let cData: PlayerCard = rawCard;
                    if (rawCard.special === 'tots') {
                      const latestCompleted = (currentGroupRef.current?.totsHistory || [])
                        .filter((t) => (t.status === 'completed' || !t.status) && t.winners && t.winners.length > 0)
                        .sort((a, b) => (b.cycle || 0) - (a.cycle || 0))[0];
                      const winners = latestCompleted?.winners || [];
                      const isWinner =
                        winners.includes(mId) ||
                        (MENDES_UIDS.includes(mId) && winners.some((w) => MENDES_UIDS.includes(w)));
                      cData = { ...rawCard, special: isWinner ? 'totm' : 'none' };
                    }
                    setGroupCards((prev) => {
                      const updated = { ...prev, [mId]: cData };
                      if (MENDES_UIDS.includes(mId)) {
                        MENDES_UIDS.forEach((u) => {
                          updated[u] = { ...cData, userId: u };
                        });
                      }
                      return updated;
                    });
                  }
                });
              } catch (err) {
                console.warn(`Error loading member ${mId}:`, err);
              }
            })
          );
        }
        setLoadingGroup(false);
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `groups/${currentGroupId}`);
      }
    );

    // Lineup Listener
    const lineupDocRef = doc(db, `groups/${currentGroupId}/lineups`, 'current');
    const unsubLineup = onSnapshot(
      lineupDocRef,
      (docSnap) => {
        if (docSnap.exists()) {
          setGroupLineup(docSnap.data() as GroupLineup);
        } else {
          setGroupLineup({ formation: '1-2-3-1', slots: {} });
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `groups/${currentGroupId}/lineups/current`);
      }
    );

    // Matches Listener
    const matchesCol = collection(db, `groups/${currentGroupId}/matches`);
    const matchesQuery = query(matchesCol, orderBy('createdAt', 'desc'));
    const unsubMatches = onSnapshot(
      matchesQuery,
      (snapshot) => {
        const list: MatchRecord[] = [];
        const statAccumulator: Record<string, PlayerStats> = {};

        snapshot.forEach((snap) => {
          const m = snap.data() as MatchRecord;
          list.push(m);
        });

        // Sort chronologically (oldest to newest) by match date first, fallback to createdAt
        const chronoMatches = [...list].sort((a, b) => {
          const timeA = parseMatchDateToTimestamp(a.date, a.createdAt);
          const timeB = parseMatchDateToTimestamp(b.date, b.createdAt);
          if (timeA !== timeB) return timeA - timeB;
          return a.createdAt - b.createdAt;
        });

        chronoMatches.forEach((m, idx) => {
          const matchRound = idx + 1;

          // 1. Calculate accumulated goals and assists from match events
          (m.events || []).forEach((e) => {
            if (e.userId) {
              if (!statAccumulator[e.userId]) {
                statAccumulator[e.userId] = { goals: 0, assists: 0, matches: 0, matchesPlayed: 0, mvpCount: 0, totwCount: 0, totsCount: 0, surpriseCount: 0 };
              }
              if (e.type === 'goal') statAccumulator[e.userId].goals++;
              if (e.type === 'assist') statAccumulator[e.userId].assists++;
            }
          });

          // 2. Calculate matches played for all participants
          const participants = new Set([
            ...(m.teamA || []),
            ...(m.teamB || []),
            ...(m.bench || []),
            ...(m.events || []).map((e) => e.userId)
          ]);
          participants.forEach((pId) => {
            if (pId) {
              if (!statAccumulator[pId]) {
                statAccumulator[pId] = { goals: 0, assists: 0, matches: 0, matchesPlayed: 0, mvpCount: 0, totwCount: 0, totsCount: 0, surpriseCount: 0 };
              }
              statAccumulator[pId].matches = (statAccumulator[pId].matches || 0) + 1;
              statAccumulator[pId].matchesPlayed = (statAccumulator[pId].matchesPlayed || 0) + 1;
            }
          });

          // 3. Calculate MVP winner for this match (strictly ONLY when match voting is finalized and NOT improvised)
          const isMvpFinalized = !m.isImprovised && m.matchType !== 'improvised' && Boolean(m.mvpFinalized || m.mvpVotingClosed);
          if (isMvpFinalized) {
            let mvpUserId: string | undefined = undefined;
            if (m.tieBreakDecision?.orderedWinnerIds?.[0] && m.tieBreakDecision.locked) {
              mvpUserId = m.tieBreakDecision.orderedWinnerIds[0];
            } else if (m.motmWinners && m.motmWinners.length > 0) {
              mvpUserId = m.motmWinners[0];
            } else if (m.tieBreakDecision?.orderedWinnerIds?.[0]) {
              mvpUserId = m.tieBreakDecision.orderedWinnerIds[0];
            }

            if (mvpUserId) {
              if (!statAccumulator[mvpUserId]) {
                statAccumulator[mvpUserId] = { goals: 0, assists: 0, matches: 0, matchesPlayed: 0, mvpCount: 0, totwCount: 0, totsCount: 0, surpriseCount: 0 };
              }
              statAccumulator[mvpUserId].mvpCount = (statAccumulator[mvpUserId].mvpCount || 0) + 1;
            }
          }

          // 4. Calculate Surprise winner for this match (strictly ONLY when match voting is finalized and NOT improvised)
          if (isMvpFinalized && !m.isImprovised && m.matchType !== 'improvised') {
            const surpriseUser = m.surpriseWinner && m.surpriseWinner !== 'none' ? m.surpriseWinner : m.surpriseRewardedUserId;
            if (surpriseUser) {
              if (!statAccumulator[surpriseUser]) {
                statAccumulator[surpriseUser] = { goals: 0, assists: 0, matches: 0, matchesPlayed: 0, mvpCount: 0, totwCount: 0, totsCount: 0, surpriseCount: 0 };
              }
              statAccumulator[surpriseUser].surpriseCount = (statAccumulator[surpriseUser].surpriseCount || 0) + 1;
            }
          }

          // 5. TOTW Winners for this match (strictly ONLY for official matches officially published/finalized)
          let matchTotw: string[] = [];
          if (!m.isImprovised && m.matchType !== 'improvised' && m.totwWinners && m.totwWinners.length >= 7 && m.totwAwardedAt) {
            matchTotw = m.totwWinners;
          }

          matchTotw.forEach((wId) => {
            if (!statAccumulator[wId]) {
              statAccumulator[wId] = { goals: 0, assists: 0, matches: 0, matchesPlayed: 0, mvpCount: 0, totwCount: 0, totsCount: 0, surpriseCount: 0 };
            }
            statAccumulator[wId].totwCount = (statAccumulator[wId].totwCount || 0) + 1;
          });
        });

        // Sincronizar também premiações históricas registradas formalmente no grupo
        const historyTotwCounts: Record<string, number> = {};
        (currentGroup?.totwHistory || []).forEach((th) => {
          (th.winners || []).forEach((wId) => {
            historyTotwCounts[wId] = (historyTotwCounts[wId] || 0) + 1;
          });
        });
        Object.entries(historyTotwCounts).forEach(([uId, count]) => {
          if (!statAccumulator[uId]) {
            statAccumulator[uId] = { goals: 0, assists: 0, matches: 0, matchesPlayed: 0, mvpCount: 0, totwCount: 0, totsCount: 0, surpriseCount: 0 };
          }
          statAccumulator[uId].totwCount = Math.max(statAccumulator[uId].totwCount || 0, count);
        });

        (currentGroup?.totsHistory || []).forEach((th) => {
          (th.winners || []).forEach((wId) => {
            if (!statAccumulator[wId]) {
              statAccumulator[wId] = { goals: 0, assists: 0, matches: 0, matchesPlayed: 0, mvpCount: 0, totwCount: 0, totsCount: 0, surpriseCount: 0 };
            }
            statAccumulator[wId].totsCount = (statAccumulator[wId].totsCount || 0) + 1;
          });
        });

        // Consolidação das estatísticas do Mendes em ambos os UIDs para visualização consistente em qualquer contexto
        const mendesStatsA = statAccumulator['kA2OxOfjfnZp7eWzAI679cxyCZS2'];
        const mendesStatsB = statAccumulator['XrtJgsGFKsSiMWNtL2r8zCpHXqs2'];
        if (mendesStatsA || mendesStatsB) {
          const mergedMendesStats: PlayerStats = {
            goals: (mendesStatsA?.goals || 0) + (mendesStatsB?.goals || 0),
            assists: (mendesStatsA?.assists || 0) + (mendesStatsB?.assists || 0),
            matches: Math.max(mendesStatsA?.matches || 0, mendesStatsB?.matches || 0, 8),
            matchesPlayed: Math.max(mendesStatsA?.matchesPlayed || 0, mendesStatsB?.matchesPlayed || 0, 8),
            mvpCount: Math.max(mendesStatsA?.mvpCount || 0, mendesStatsB?.mvpCount || 0),
            totwCount: Math.max(mendesStatsA?.totwCount || 0, mendesStatsB?.totwCount || 0, 6),
            totsCount: Math.max(mendesStatsA?.totsCount || 0, mendesStatsB?.totsCount || 0, 1),
            surpriseCount: Math.max(mendesStatsA?.surpriseCount || 0, mendesStatsB?.surpriseCount || 0)
          };
          statAccumulator['kA2OxOfjfnZp7eWzAI679cxyCZS2'] = mergedMendesStats;
          statAccumulator['XrtJgsGFKsSiMWNtL2r8zCpHXqs2'] = mergedMendesStats;
        }

        const sortedDesc = [...list].sort((a, b) => {
          const timeA = parseMatchDateToTimestamp(a.date, a.createdAt);
          const timeB = parseMatchDateToTimestamp(b.date, b.createdAt);
          if (timeA !== timeB) return timeB - timeA;
          return b.createdAt - a.createdAt;
        });

        setMatches(sortedDesc);
        setStats(statAccumulator);

        // Sincronizar status Melhores da Partida ('motm') e Revelação ('surprise') para os eleitos da última partida FINALIZADA
        const latestFinishedWithMotm = sortedDesc.find(
          (m) => !m.isImprovised && m.matchType !== 'improvised' && Boolean(m.mvpFinalized || m.mvpVotingClosed) && m.motmWinners && m.motmWinners.length > 0
        );
        const top3MotmWinners = latestFinishedWithMotm?.motmWinners?.slice(0, 3) || [];

        const latestFinishedWithSurprise = sortedDesc.find(
          (m) => !m.isImprovised && m.matchType !== 'improvised' && Boolean(m.mvpFinalized || m.mvpVotingClosed) && m.surpriseWinner && m.surpriseWinner !== 'none'
        );
        const activeSurpriseWinner = latestFinishedWithSurprise?.surpriseWinner || null;

        setGroupCards((prev) => {
          let hasChanges = false;
          const updated = { ...prev };

          // 1. Conceder motm para os 3 vencedores da última partida
          if (top3MotmWinners.length > 0) {
            top3MotmWinners.forEach((wId, idx) => {
              const rank = (idx + 1) as 1 | 2 | 3;
              const current = updated[wId];
              if (!current) return;

              // HIERARQUIA: Cartas de nível superior (TOTM, Ícone, Evento) NUNCA são rebaixadas para MOTM
              const isSuperior =
                current.special === 'totm' ||
                current.special === 'icon' ||
                current.special === 'evento';

              if (isSuperior) {
                // Preserva o visual superior (TOTM/Ícone/Evento), apenas atualiza o ranking da partida se necessário
                if (current.motmRank !== rank) {
                  hasChanges = true;
                  updated[wId] = {
                    ...current,
                    motmRank: rank,
                    motmAwardedAt:
                      current.motmAwardedAt ||
                      (latestFinishedWithMotm?.date && typeof latestFinishedWithMotm.date === 'string'
                        ? new Date(latestFinishedWithMotm.date).getTime() || Date.now()
                        : Date.now())
                  };
                }
                return;
              }

              if (current.special !== 'motm' || current.motmRank !== rank) {
                hasChanges = true;
                updated[wId] = {
                  ...current,
                  special: 'motm',
                  motmRank: rank,
                  motmAwardedAt:
                    current.motmAwardedAt ||
                    (latestFinishedWithMotm?.date && typeof latestFinishedWithMotm.date === 'string'
                      ? new Date(latestFinishedWithMotm.date).getTime() || Date.now()
                      : Date.now())
                };
              }
            });

            // 2. Quem do ciclo passado tinha 'motm' e não ganhou de novo volta à carta comum ('none')
            Object.keys(updated).forEach((uid) => {
              if (!top3MotmWinners.includes(uid) && updated[uid]?.special === 'motm') {
                hasChanges = true;
                updated[uid] = {
                  ...updated[uid],
                  special: 'none',
                  motmRank: undefined
                };
              }
            });
          }

          // 3. Conceder surprise para o vencedor da última partida
          if (activeSurpriseWinner && updated[activeSurpriseWinner]) {
            const currentSurprise = updated[activeSurpriseWinner];
            const isSuperior =
              currentSurprise.special === 'totm' ||
              currentSurprise.special === 'icon' ||
              currentSurprise.special === 'motm' ||
              currentSurprise.special === 'evento';

            if (!isSuperior && currentSurprise.special !== 'surprise') {
              hasChanges = true;
              updated[activeSurpriseWinner] = {
                ...currentSurprise,
                special: 'surprise'
              };
            }
          }

          // 4. Quem do ciclo passado tinha 'surprise' e não ganhou de novo volta à carta comum ('none')
          if (activeSurpriseWinner) {
            Object.keys(updated).forEach((uid) => {
              if (uid !== activeSurpriseWinner && updated[uid]?.special === 'surprise') {
                hasChanges = true;
                updated[uid] = {
                  ...updated[uid],
                  special: 'none'
                };
              }
            });
          }

          // 5. Garantir que os detentores vigentes do ciclo TOTM tenham visual TOTM e nenhuma carta TOTS permaneça ativa
          const activeGroupData = currentGroupRef.current;
          const completedTotsRecord = (activeGroupData?.totsHistory || [])
            .filter((t) => (t.status === 'completed' || !t.status) && t.winners && t.winners.length > 0)
            .sort((a, b) => (b.cycle || 0) - (a.cycle || 0))[0];

          const cycleWinners = completedTotsRecord?.winners || [];
          const cycleWinnerSet = new Set([
            ...cycleWinners,
            ...(cycleWinners.some((id) => MENDES_UIDS.includes(id)) ? MENDES_UIDS : [])
          ]);

          // Desativar qualquer carta legada 'tots' em memória
          Object.keys(updated).forEach((uid) => {
            const card = updated[uid];
            if (card?.special === 'tots') {
              hasChanges = true;
              updated[uid] = {
                ...card,
                special: cycleWinnerSet.has(uid) ? 'totm' : 'none'
              };
            }
          });

          // Garantir que todos os eleitos do ciclo vigente exibam a carta TOTM (preservando atribuições manuais já existentes)
          if (cycleWinnerSet.size > 0) {
            cycleWinnerSet.forEach((uid) => {
              const card = updated[uid];
              if (card && card.special !== 'totm' && card.special !== 'icon' && card.special !== 'evento') {
                hasChanges = true;
                updated[uid] = {
                  ...card,
                  special: 'totm',
                  totmCount: Math.max(card.totmCount || 0, 1)
                };
              }
            });
          }

          return hasChanges ? updated : prev;
        });
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, `groups/${currentGroupId}/matches`);
      }
    );

    // Chat Messages Listener (limit to last 24 hours)
    const twentyFourHoursAgo = Date.now() - 24 * 60 * 60 * 1000;
    const chatCol = collection(db, `groups/${currentGroupId}/chat`);
    const chatQuery = query(
      chatCol,
      where('ts', '>=', twentyFourHoursAgo),
      orderBy('ts', 'asc')
    );
    const unsubChat = onSnapshot(
      chatQuery,
      (snapshot) => {
        const msgs: ChatMessage[] = [];
        snapshot.forEach((snap) => {
          msgs.push(snap.data() as ChatMessage);
        });
        setChatMessages(msgs);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, `groups/${currentGroupId}/chat`);
      }
    );

    // Ratings Listener
    const ratingsCol = collection(db, `groups/${currentGroupId}/ratings`);
    const unsubRatings = onSnapshot(
      ratingsCol,
      (snapshot) => {
        const ratingsMap: Record<string, PlayerRating> = {};
        snapshot.forEach((snap) => {
          ratingsMap[snap.id] = snap.data() as PlayerRating;
        });
        setRatings(ratingsMap);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, `groups/${currentGroupId}/ratings`);
      }
    );

    // Audit Logs Listener (Owner Only - retained for 72 hours)
    let unsubAuditLogs: () => void = () => {};
    const auditCol = collection(db, `groups/${currentGroupId}/auditLogs`);
    const auditQuery = query(auditCol, orderBy('timestamp', 'desc'));

    unsubAuditLogs = onSnapshot(
      auditQuery,
      (snapshot) => {
        const logs: AuditLogEntry[] = [];
        const seventyTwoHoursAgo = Date.now() - 72 * 60 * 60 * 1000;
        const expiredLogIds: string[] = [];

        snapshot.forEach((snap) => {
          const logData = snap.data() as AuditLogEntry;
          if (logData.timestamp < seventyTwoHoursAgo) {
            expiredLogIds.push(snap.id);
          } else {
            logs.push(logData);
          }
        });

        setAuditLogs(logs);

        // Auto-purge expired logs (> 72 hours) asynchronously
        if (expiredLogIds.length > 0) {
          expiredLogIds.forEach((expId) => {
            deleteDoc(doc(db, `groups/${currentGroupId}/auditLogs`, expId)).catch(() => {});
          });
        }
      },
      (error) => {
        // Non-owners will receive permission-denied by design from security rules, silently handled
        setAuditLogs([]);
      }
    );

    // Friendly Matches Listener (Jogos contra times de fora)
    const friendlyCol = collection(db, `groups/${currentGroupId}/friendly_matches`);
    const friendlyQuery = query(friendlyCol, orderBy('date', 'desc'));
    const unsubFriendly = onSnapshot(
      friendlyQuery,
      (snapshot) => {
        const list: FriendlyMatchRecord[] = [];
        snapshot.forEach((snap) => {
          list.push(snap.data() as FriendlyMatchRecord);
        });
        // Ordena por data e createdAt decrescente
        list.sort((a, b) => {
          if (b.date !== a.date) return b.date.localeCompare(a.date);
          return (b.createdAt || 0) - (a.createdAt || 0);
        });
        setFriendlyMatches(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, `groups/${currentGroupId}/friendly_matches`);
      }
    );

    return () => {
      unsubGroup();
      unsubLineup();
      unsubMatches();
      unsubChat();
      unsubRatings();
      unsubAuditLogs();
      unsubFriendly();
    };
  }, [currentGroupId, firebaseUser]);

  const createGroup = async (name: string): Promise<string> => {
    if (!firebaseUser) throw new Error('Usuário não autenticado');
    const newGroupId = `grp_${Math.random().toString(36).slice(2, 9)}_${Date.now()}`;
    const code = generateGroupCode();

    const newGroup: FutsabadaoGroup = {
      id: newGroupId,
      name: name.trim(),
      code,
      ownerId: firebaseUser.uid,
      moderators: [],
      memberIds: [firebaseUser.uid],
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    try {
      await setDoc(doc(db, 'groups', newGroupId), newGroup);

      // Create default lineup
      await setDoc(doc(db, `groups/${newGroupId}/lineups`, 'current'), {
        formation: '1-2-3-1',
        slots: {},
        updatedAt: Date.now()
      });

      setCurrentGroupId(newGroupId);
      return newGroupId;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `groups/${newGroupId}`);
      throw error;
    }
  };

  const joinGroupByCode = async (code: string): Promise<string> => {
    if (!firebaseUser) throw new Error('Usuário não autenticado');
    const cleanCode = code.trim().toUpperCase();

    try {
      const q = query(collection(db, 'groups'), where('code', '==', cleanCode));
      const snap = await getDocs(q);

      if (snap.empty) {
        throw new Error('Código do grupo não encontrado');
      }

      const targetDoc = snap.docs[0];
      const groupData = targetDoc.data() as FutsabadaoGroup;

      if (!groupData.memberIds.includes(firebaseUser.uid)) {
        const updatedMembers = [...groupData.memberIds, firebaseUser.uid];
        await updateDoc(targetDoc.ref, {
          memberIds: updatedMembers,
          updatedAt: Date.now()
        });
      }

      setCurrentGroupId(groupData.id);
      return groupData.id;
    } catch (error) {
      console.error('Join Group Error:', error);
      throw error;
    }
  };

  const setFormation = async (formation: string) => {
    if (!currentGroupId || !firebaseUser) return;
    try {
      const lineupRef = doc(db, `groups/${currentGroupId}/lineups`, 'current');
      await setDoc(lineupRef, {
        formation,
        slots: {},
        updatedAt: Date.now()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}/lineups/current`);
    }
  };

  const assignLineupSlot = async (slotId: string, userId: string) => {
    if (!currentGroupId || !firebaseUser) return;
    try {
      const lineupRef = doc(db, `groups/${currentGroupId}/lineups`, 'current');
      await setDoc(
        lineupRef,
        {
          slots: {
            ...(groupLineup?.slots || {}),
            [slotId]: userId
          },
          updatedAt: Date.now()
        },
        { merge: true }
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}/lineups/current`);
    }
  };

  const saveActiveMatchDraft = async (draft: ActiveMatchDraft | null) => {
    if (!currentGroupId) return;
    try {
      const groupDocRef = doc(db, 'groups', currentGroupId);
      if (draft === null) {
        await updateDoc(groupDocRef, {
          activeMatchDraft: deleteField(),
          updatedAt: Date.now()
        });
        setActiveMatchDraft(null);
        setCurrentGroup((prev) => (prev ? { ...prev, activeMatchDraft: undefined } : null));
      } else {
        const updatedDraft = {
          ...draft,
          updatedAt: Date.now()
        };
        await updateDoc(groupDocRef, {
          activeMatchDraft: updatedDraft
        });
        setActiveMatchDraft(updatedDraft);
        setCurrentGroup((prev) => (prev ? { ...prev, activeMatchDraft: updatedDraft } : null));
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}`);
    }
  };

  const cancelActiveMatchDraft = async (reason?: string) => {
    if (!currentGroupId || !firebaseUser) return;
    const currentDraft = activeMatchDraft;
    try {
      const groupDocRef = doc(db, 'groups', currentGroupId);
      await updateDoc(groupDocRef, {
        activeMatchDraft: deleteField(),
        updatedAt: Date.now()
      });
      setActiveMatchDraft(null);
      setCurrentGroup((prev) => (prev ? { ...prev, activeMatchDraft: undefined } : null));

      await recordAuditLog({
        actionType: 'group_settings',
        actionTitle: `Cancelou partida/sorteio para ajustes`,
        entityType: 'racha',
        details: reason
          ? `Partida cancelada pelo administrador para ajustes: ${reason}`
          : `O racha/sorteio em andamento de ${currentDraft?.date || 'hoje'} (${currentDraft?.teamAName || 'Time Vinho'} vs ${currentDraft?.teamBName || 'Time Azul Claro'}) foi cancelado para ajustes de presença e escalação.`
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}`);
    }
  };

  const updateDraftLineup = async (
    updater: Partial<ActiveMatchDraft> | ((prev: ActiveMatchDraft) => ActiveMatchDraft)
  ) => {
    if (!currentGroupId || !activeMatchDraft) return;
    try {
      const nextDraft =
        typeof updater === 'function' ? updater(activeMatchDraft) : { ...activeMatchDraft, ...updater };
      await saveActiveMatchDraft(nextDraft);
    } catch (error) {
      console.error('Error updating draft lineup:', error);
    }
  };

  const updatePairSynergy = async (id1: string, id2: string, score: number) => {
    if (!currentGroupId || !firebaseUser) return;
    try {
      const groupDocRef = doc(db, 'groups', currentGroupId);
      const currentMatrix = currentGroup?.synergyMatrix || {};
      const updated = {
        ...currentMatrix,
        [id1]: {
          ...(currentMatrix[id1] || {}),
          [id2]: score
        },
        [id2]: {
          ...(currentMatrix[id2] || {}),
          [id1]: score
        }
      };
      await updateDoc(groupDocRef, {
        synergyMatrix: updated,
        updatedAt: Date.now()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}`);
    }
  };

  const recordAuditLog = async (entry: {
    actionType: AuditActionType;
    actionTitle: string;
    entityType: 'racha' | 'jogador' | 'carta' | 'time' | 'grupo' | 'permissao';
    entityId?: string;
    entityName?: string;
    details?: string;
    diffBefore?: string;
    diffAfter?: string;
  }) => {
    if (!currentGroupId || !firebaseUser) return;
    const logId = `log_${Math.random().toString(36).slice(2, 9)}_${Date.now()}`;
    const actorRole: 'Criador' | 'Moderador' =
      isGroupOwner(currentGroup, firebaseUser) ? 'Criador' : 'Moderador';
    const actorName = userProfile?.nick || userProfile?.name || 'Administrador';

    const logRecord: AuditLogEntry = {
      id: logId,
      groupId: currentGroupId,
      actorId: firebaseUser.uid,
      actorName,
      actorRole,
      actionType: entry.actionType,
      actionTitle: entry.actionTitle,
      entityType: entry.entityType,
      entityId: entry.entityId,
      entityName: entry.entityName,
      details: entry.details,
      diffBefore: entry.diffBefore,
      diffAfter: entry.diffAfter,
      timestamp: Date.now(),
      expiresAt: Date.now() + 72 * 60 * 60 * 1000
    };

    try {
      await setDoc(doc(db, `groups/${currentGroupId}/auditLogs`, logId), logRecord);
    } catch (err) {
      console.warn('Erro silencioso ao gravar log de auditoria:', err);
    }
  };

  const deleteAuditLog = async (logId: string) => {
    if (!currentGroupId || !firebaseUser) return;
    try {
      await deleteDoc(doc(db, `groups/${currentGroupId}/auditLogs`, logId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `groups/${currentGroupId}/auditLogs/${logId}`);
    }
  };

  const clearAllAuditLogs = async () => {
    if (!currentGroupId || !firebaseUser) return;
    try {
      const q = query(collection(db, `groups/${currentGroupId}/auditLogs`));
      const snap = await getDocs(q);
      const deletePromises = snap.docs.map((d) => deleteDoc(d.ref));
      await Promise.all(deletePromises);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `groups/${currentGroupId}/auditLogs`);
    }
  };

  const saveCompletedMatch = async (matchData: Omit<MatchRecord, 'id' | 'createdAt'>): Promise<MatchRecord | null> => {
    if (!currentGroupId || !firebaseUser) return null;
    const matchId = `match_${Math.random().toString(36).slice(2, 9)}_${Date.now()}`;
    
    const isImprovisedMatch = Boolean(matchData.isImprovised || matchData.matchType === 'improvised');
    const isCampoFut11 = matchData.gameMode === 'campo';
    const matchNumber = matches.length + 1;
    const cycleWeek = ((matchNumber - 1) % 4) + 1;

    // Ao finalizar partida oficial (exceto campo fut11), avança a rodada do TOTW automaticamente liberando a votação da rodada recém-jogada
    const targetTotwRound = (isImprovisedMatch || isCampoFut11)
      ? (currentGroup?.totwRound || 1)
      : Math.max(matchNumber, (currentGroup?.totwRound || 0) + 1, (currentGroup?.currentTotw?.round ? currentGroup.currentTotw.round + 1 : 1));

    // Determine TOTW winners for this match (only if not improvised and not campo)
    let autoTotwWinners: string[] = [];
    if (!isImprovisedMatch && !isCampoFut11) {
      if (matchData.totwWinners && matchData.totwWinners.length > 0) {
        autoTotwWinners = matchData.totwWinners;
      } else {
        const matchScorers: Record<string, number> = {};
        (matchData.events || []).forEach((e) => {
          if (e.userId) {
            matchScorers[e.userId] = (matchScorers[e.userId] || 0) + (e.type === 'goal' ? 3 : 2);
          }
        });
        const allParticipants = Array.from(new Set([...(matchData.teamA || []), ...(matchData.teamB || []), ...(matchData.bench || [])]));
        autoTotwWinners = allParticipants
          .sort((a, b) => (matchScorers[b] || 0) - (matchScorers[a] || 0))
          .slice(0, 7);
      }
    }

    const newRecord: MatchRecord = {
      ...matchData,
      id: matchId,
      isImprovised: isImprovisedMatch,
      matchType: isImprovisedMatch ? 'improvised' : 'official',
      totwWinners: (isImprovisedMatch || isCampoFut11) ? [] : (matchData.totwWinners || autoTotwWinners),
      motmWinners: [],
      totwRound: isCampoFut11 ? undefined : targetTotwRound,
      matchNumber,
      cycleWeek,
      gameMode: matchData.gameMode || 'fut7',
      mvpVotingClosed: isImprovisedMatch ? true : false,
      mvpFinalized: isImprovisedMatch ? true : false,
      mvpVotingExpiresAt: isImprovisedMatch ? 0 : Date.now() + 3 * 60 * 60 * 1000, // Prazo de 3 horas para votação dos craques
      createdAt: Date.now()
    };

    try {
      // Strip any undefined values so setDoc never throws Firestore unsupported field value: undefined
      const cleanRecord: Record<string, any> = {};
      Object.entries(newRecord).forEach(([k, v]) => {
        if (v !== undefined) {
          cleanRecord[k] = v;
        }
      });

      await setDoc(doc(db, `groups/${currentGroupId}/matches`, matchId), cleanRecord);

      // Reverter cartas de 'motm' (Melhores da Partida) e 'totw' anteriores para os padrões normais ('none') SOMENTE se oficial
      if (!isImprovisedMatch) {
        const cardsToReset: string[] = [];
        Object.entries(groupCards).forEach(([userId, card]) => {
          if (card) {
            // motm resets on any official match (including campo, so new craques can be elected)
            if (card.special === 'motm') {
              cardsToReset.push(userId);
            }
            // totw only resets on matches that participate in TOTW
            else if (card.special === 'totw' && !isCampoFut11) {
              cardsToReset.push(userId);
            }
          }
        });

        if (cardsToReset.length > 0) {
          await Promise.all(
            cardsToReset.map(async (uId) => {
              const cRef = doc(db, 'cards', uId);
              await setDoc(
                cRef,
                {
                  special: 'none',
                  updatedAt: Date.now()
                },
                { merge: true }
              ).catch((err) => console.warn('Could not reset card tier to normal:', err));
            })
          );

          setGroupCards((prev) => {
            const updated = { ...prev };
            cardsToReset.forEach((uId) => {
              if (updated[uId]) {
                updated[uId] = {
                  ...updated[uId],
                  special: 'none'
                };
              }
            });
            return updated;
          });
        }
      }

      // Preserva histórico de ciclos (cartas TOTS foram desativadas; o ciclo TOTM é encerrado exclusivamente ao publicar a 4ª rodada do TOTW)
      const updatedTotsHistory = currentGroup?.totsHistory || [];

      // SEMPRE remover activeMatchDraft do grupo para a aba "Times de Hoje" sumir e "Próxima Partida" resetar imediatamente!
      const groupDocRef = doc(db, 'groups', currentGroupId);
      const groupUpdates: Record<string, any> = {
        activeMatchDraft: deleteField(),
        weeklyRsvpIds: [],
        weeklyRsvpRoles: {},
        updatedAt: Date.now()
      };

      if (!isImprovisedMatch && !isCampoFut11) {
        groupUpdates.totsHistory = updatedTotsHistory;
        groupUpdates.totwRound = targetTotwRound;
        groupUpdates.totwVotes = {}; // Libera uma nova votação limpa para a partida
        groupUpdates.totwDeadline = deleteField(); // Remove qualquer prazo expirado anterior para liberar a votação imediatamente
      }

      await updateDoc(groupDocRef, groupUpdates).catch((err) => console.warn('Could not reset active draft or update group on match save:', err));

      setActiveMatchDraft(null);
      setCurrentGroup((prev) => (prev ? {
        ...prev,
        activeMatchDraft: undefined,
        weeklyRsvpIds: [],
        weeklyRsvpRoles: {},
        ...(!isImprovisedMatch && !isCampoFut11 ? {
          totsHistory: updatedTotsHistory,
          totwRound: targetTotwRound,
          totwVotes: {},
          totwDeadline: undefined
        } : {})
      } : null));

      // Record audit log
      await recordAuditLog({
        actionType: 'create_match',
        actionTitle: isImprovisedMatch
          ? 'Finalizou Partida Improvisada'
          : isCampoFut11
          ? `Finalizou Partida de Futebol (Campo 11x11)`
          : `Finalizou e registrou Futebol #${matchNumber} (Semana ${cycleWeek} de 4)`,
        entityType: 'racha',
        entityId: matchId,
        entityName: `${newRecord.teamAName} vs ${newRecord.teamBName}`,
        details: isImprovisedMatch
          ? `Partida improvisada de ${newRecord.date} às ${newRecord.time} com placar final ${newRecord.scoreA} x ${newRecord.scoreB}. Estatísticas de gols e assistências salvas diretamente no histórico dos atletas, sem votação de MVP nem TOTW.`
          : isCampoFut11
          ? `Partida de Futebol (Campo 11x11) de ${newRecord.date} às ${newRecord.time} com placar final ${newRecord.scoreA} x ${newRecord.scoreB}. Votação liberada apenas para os Craques da Partida (1º MVP, 2º, 3º e Revelação) e súmula salva no histórico oficial. Partidas de campo não participam da votação TOTW.`
          : `Partida de ${newRecord.date} às ${newRecord.time} com placar final ${newRecord.scoreA} x ${newRecord.scoreB}. Ciclo TOTS atualizado: Futebol #${matchNumber}, Semana ${cycleWeek} de 4.`,
        diffAfter: isImprovisedMatch
          ? `Placar: ${newRecord.scoreA} x ${newRecord.scoreB} | Tipo: Partida Improvisada`
          : isCampoFut11
          ? `Placar: ${newRecord.scoreA} x ${newRecord.scoreB} | Modalidade: Fut 11 (Campo) | Votação de Craques: Aberta`
          : `Placar: ${newRecord.scoreA} x ${newRecord.scoreB} | TOTW: ${autoTotwWinners.length} atletas`
      });

      return newRecord;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `groups/${currentGroupId}/matches/${matchId}`);
      return null;
    }
  };

  const toggleWeeklyRsvp = async (userId: string, chosenRole?: 'GOL' | 'LINHA'): Promise<boolean> => {
    if (!currentGroupId || !firebaseUser) return false;
    const groupDocRef = doc(db, 'groups', currentGroupId);
    const currentList = currentGroup?.weeklyRsvpIds || [];
    const currentRoles = { ...(currentGroup?.weeklyRsvpRoles || {}) };
    const exists = currentList.includes(userId);

    // Limit presence list to 18 people maximum — Only the Group Creator (ownerId) can exceed 18
    const isCreator = isGroupOwner(currentGroup, firebaseUser);
    if (!exists && currentList.length >= 18 && !isCreator) {
      return false; // List is full (18/18) for regular members and moderators
    }

    let updatedList: string[];
    let updatedRoles: Record<string, 'GOL' | 'LINHA'> = { ...currentRoles };

    if (exists && !chosenRole) {
      // Toggle off
      updatedList = currentList.filter((id) => id !== userId);
      delete updatedRoles[userId];
    } else if (exists && chosenRole) {
      // Just updating role while remaining confirmed
      updatedList = [...currentList];
      updatedRoles[userId] = chosenRole;
    } else {
      // Toggle on
      updatedList = [...currentList, userId];
      const memberCard = groupCards[userId];
      const isGK = memberCard?.position === 'GOL' || memberCard?.isGK;
      updatedRoles[userId] = chosenRole || (isGK ? 'GOL' : 'LINHA');
    }

    setCurrentGroup((prev) => (prev ? { ...prev, weeklyRsvpIds: updatedList, weeklyRsvpRoles: updatedRoles } : null));

    try {
      await updateDoc(groupDocRef, {
        weeklyRsvpIds: updatedList,
        weeklyRsvpRoles: updatedRoles,
        updatedAt: Date.now()
      });
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}`);
      return false;
    }
  };

  const setWeeklyRsvpRole = async (userId: string, role: 'GOL' | 'LINHA') => {
    if (!currentGroupId || !firebaseUser) return;
    const groupDocRef = doc(db, 'groups', currentGroupId);
    const currentRoles = { ...(currentGroup?.weeklyRsvpRoles || {}) };
    currentRoles[userId] = role;

    setCurrentGroup((prev) => (prev ? { ...prev, weeklyRsvpRoles: currentRoles } : null));

    try {
      await updateDoc(groupDocRef, {
        weeklyRsvpRoles: currentRoles,
        updatedAt: Date.now()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}`);
    }
  };

  const clearWeeklyRsvps = async () => {
    if (!currentGroupId || !firebaseUser) return;
    const groupDocRef = doc(db, 'groups', currentGroupId);
    const prevCount = currentGroup?.weeklyRsvpIds?.length || 0;
    setCurrentGroup((prev) => (prev ? { ...prev, weeklyRsvpIds: [], weeklyRsvpRoles: {} } : null));

    try {
      await updateDoc(groupDocRef, {
        weeklyRsvpIds: [],
        weeklyRsvpRoles: {},
        updatedAt: Date.now()
      });

      // Record audit log
      await recordAuditLog({
        actionType: 'clear_rsvps',
        actionTitle: 'Zerou a lista de confirmação de presença (Fut da Semana)',
        entityType: 'grupo',
        entityId: currentGroupId,
        entityName: currentGroup?.name || 'Grupo',
        details: `A lista de confirmados da semana foi resetada manualmente.`,
        diffBefore: `${prevCount} jogadores estavam na lista`,
        diffAfter: `0 jogadores na lista (zerada)`
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}`);
    }
  };

  const deleteMatchRecord = async (matchId: string) => {
    if (!currentGroupId || !firebaseUser) return;
    const targetMatch = matches.find((m) => m.id === matchId);
    try {
      await deleteDoc(doc(db, `groups/${currentGroupId}/matches`, matchId));

      if (targetMatch) {
        await recordAuditLog({
          actionType: 'delete_match',
          actionTitle: `Excluiu partida do histórico (${targetMatch.teamAName} ${targetMatch.scoreA} x ${targetMatch.scoreB} ${targetMatch.teamBName})`,
          entityType: 'racha',
          entityId: matchId,
          entityName: `${targetMatch.teamAName} vs ${targetMatch.teamBName}`,
          details: `Data: ${targetMatch.date} às ${targetMatch.time}`,
          diffBefore: `Placar ${targetMatch.scoreA} x ${targetMatch.scoreB} (${targetMatch.events?.length || 0} gols/assists)`,
          diffAfter: `Partida removida permanentemente`
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `groups/${currentGroupId}/matches/${matchId}`);
    }
  };

  const updateMatchStats = async (
    matchId: string,
    newEvents: MatchEvent[],
    newScoreA: number,
    newScoreB: number,
    newDate?: string,
    newTime?: string,
    newGameMode?: GameModality
  ) => {
    if (!currentGroupId || !firebaseUser) return;
    const oldMatch = matches.find((m) => m.id === matchId);
    try {
      const matchDocRef = doc(db, `groups/${currentGroupId}/matches`, matchId);
      const updates: Record<string, any> = {
        events: newEvents,
        scoreA: newScoreA,
        scoreB: newScoreB,
        updatedAt: Date.now()
      };
      if (newDate) {
        updates.date = newDate;
        updates.totwAwardedAt = parseMatchDateToTimestamp(newDate, Date.now());
      }
      if (newTime) {
        updates.time = newTime;
      }
      if (newGameMode) {
        updates.gameMode = newGameMode;
      }
      await updateDoc(matchDocRef, updates);

      setMatches((prev) =>
        prev.map((m) => (m.id === matchId ? { ...m, ...updates } : m))
      );

      const oldScorers = (oldMatch?.events || [])
        .map((e) => `${e.type === 'goal' ? '⚽ Gol' : '👟 Assist'}: ${groupMembers[e.userId]?.nick || groupMembers[e.userId]?.name || 'Jogador'}`)
        .join(', ') || 'Nenhum';

      const newScorers = (newEvents || [])
        .map((e) => `${e.type === 'goal' ? '⚽ Gol' : '👟 Assist'}: ${groupMembers[e.userId]?.nick || groupMembers[e.userId]?.name || 'Jogador'}`)
        .join(', ') || 'Nenhum';

      await recordAuditLog({
        actionType: 'edit_match_stats',
        actionTitle: `Corrigiu dados do racha (${oldMatch?.teamAName || 'Time A'} vs ${oldMatch?.teamBName || 'Time B'})`,
        entityType: 'racha',
        entityId: matchId,
        entityName: `${oldMatch?.teamAName} vs ${oldMatch?.teamBName} (${newDate || oldMatch?.date})`,
        details: `Ajuste corretivo na marcação de gols, assistências e data da partida (${newDate || oldMatch?.date}).`,
        diffBefore: `Data: ${oldMatch?.date || 'N/A'} ${oldMatch?.time || ''} | Placar: ${oldMatch?.scoreA || 0} x ${oldMatch?.scoreB || 0} | Eventos: ${oldScorers}`,
        diffAfter: `Data: ${newDate || oldMatch?.date || 'N/A'} ${newTime || oldMatch?.time || ''} | Placar: ${newScoreA} x ${newScoreB} | Eventos: ${newScorers}`
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}/matches/${matchId}`);
      throw error;
    }
  };

  const updateMatchModality = async (matchId: string, newGameMode: GameModality) => {
    if (!currentGroupId || !firebaseUser) return;
    try {
      const matchDocRef = doc(db, `groups/${currentGroupId}/matches`, matchId);
      await updateDoc(matchDocRef, {
        gameMode: newGameMode,
        updatedAt: Date.now()
      });
      setMatches((prev) =>
        prev.map((m) => (m.id === matchId ? { ...m, gameMode: newGameMode } : m))
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}/matches/${matchId}`);
      throw error;
    }
  };

  // Self-heal: Se a partida 3x3 do dia 31/10/2026 foi registrada como fut7, converte automaticamente para Futebol Campo (campo)
  useEffect(() => {
    if (!currentGroupId || !matches || matches.length === 0) return;
    const targetMatch = matches.find(
      (m) =>
        (m.date === '31/10/2026' || m.date === '2026-10-31') &&
        m.scoreA === 3 &&
        m.scoreB === 3 &&
        m.gameMode !== 'campo'
    );
    if (targetMatch) {
      const matchDocRef = doc(db, `groups/${currentGroupId}/matches`, targetMatch.id);
      updateDoc(matchDocRef, {
        gameMode: 'campo',
        updatedAt: Date.now()
      }).catch((e) => console.warn('Erro ao atualizar modalidade da partida para campo:', e));
      setMatches((prev) =>
        prev.map((m) => (m.id === targetMatch.id ? { ...m, gameMode: 'campo' } : m))
      );
    }
  }, [currentGroupId, matches]);

  const saveMatchEvaluation = async (
    matchId: string,
    evaluations: Record<string, import('../types').PlayerMatchEvaluation>,
    evolvedCards?: Record<string, PlayerCard>
  ) => {
    if (!currentGroupId || !firebaseUser) return;
    const match = matches.find((m) => m.id === matchId);
    try {
      // 1. Update Match record with evaluations
      const matchDocRef = doc(db, `groups/${currentGroupId}/matches`, matchId);
      await updateDoc(matchDocRef, {
        evaluations,
        isEvaluated: true,
        evaluatedAt: Date.now(),
        evaluatorId: firebaseUser.uid
      });

      // 2. Persist evaluations only - all card attributes are strictly manual per user request
      await recordAuditLog({
        actionType: 'eval_match',
        actionTitle: `Avaliou desempenho dos jogadores pós-partida (${match?.date || 'Racha'})`,
        entityType: 'racha',
        entityId: matchId,
        entityName: `${match?.teamAName || 'Time A'} vs ${match?.teamBName || 'Time B'}`,
        details: `Registrou avaliações pós-partida para ${Object.keys(evaluations).length} atletas (atributos mantidos com calibragem exclusivamente manual).`,
        diffAfter: `${Object.keys(evaluations).length} jogadores avaliados`
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}/matches/${matchId}`);
    }
  };

  const submitMatchMvpVote = async (
    matchId: string,
    top1: string,
    top2: string,
    top3: string,
    surpriseChoice?: string
  ): Promise<string[]> => {
    if (!currentGroupId || !firebaseUser) return [];

    try {
      const matchDocRef = doc(db, `groups/${currentGroupId}/matches`, matchId);
      const match = matches.find((m) => m.id === matchId);
      if (!match) return [];

      if (match.mvpFinalized || match.mvpVotingClosed) {
        throw new Error('A votação dos Craques desta partida já foi oficialmente finalizada e encerrada.');
      }

      const participants = Array.from(
        new Set([...(match.teamA || []), ...(match.teamB || []), ...(match.bench || [])])
      ).filter(Boolean);
      if (participants.length > 0 && !participants.includes(firebaseUser.uid)) {
        throw new Error('Apenas atletas que participaram desta partida têm direito a votar nos Craques.');
      }

      const existingVote = match?.mvpVotes?.[firebaseUser.uid];
      const revotedVoterIds = match?.revotedVoterIds || [];
      const hasAlreadyRevoted = Boolean(existingVote?.hasRevoted || revotedVoterIds.includes(firebaseUser.uid));

      if (existingVote && hasAlreadyRevoted) {
        throw new Error('Você já utilizou sua única chance (1x) permitida de alterar seus votos nesta partida.');
      }

      const isRevote = Boolean(existingVote);
      const updatedRevotedVoterIds = isRevote
        ? Array.from(new Set([...revotedVoterIds, firebaseUser.uid]))
        : revotedVoterIds;

      const newVote: import('../types').MatchMvpVote = {
        voterId: firebaseUser.uid,
        top1,
        top2,
        top3,
        surprise: surpriseChoice || 'none',
        votedAt: existingVote ? existingVote.votedAt : Date.now(),
        hasRevoted: isRevote ? true : (existingVote?.hasRevoted || false)
      };

      if (isRevote) {
        newVote.revotedAt = Date.now();
      } else if (existingVote?.revotedAt) {
        newVote.revotedAt = existingVote.revotedAt;
      }

      const updatedVotes: Record<string, import('../types').MatchMvpVote> = {
        ...(match?.mvpVotes || {}),
        [firebaseUser.uid]: newVote
      };

      // Tally current points for preview/status
      const scores: Record<string, number> = {};
      Object.values(updatedVotes).forEach((v) => {
        if (v.top1) scores[v.top1] = (scores[v.top1] || 0) + 5;
        if (v.top2) scores[v.top2] = (scores[v.top2] || 0) + 3;
        if (v.top3) scores[v.top3] = (scores[v.top3] || 0) + 1;
      });

      const surpriseTally: Record<string, number> = {};
      Object.values(updatedVotes).forEach((v) => {
        if (v.surprise) {
          surpriseTally[v.surprise] = (surpriseTally[v.surprise] || 0) + 1;
        }
      });

      const matchUpdatePayload: Record<string, any> = {
        mvpVotes: updatedVotes,
        surpriseVotes: surpriseTally,
        revotedVoterIds: updatedRevotedVoterIds,
        updatedAt: Date.now()
      };

      if (!match?.mvpVotingExpiresAt) {
        matchUpdatePayload.mvpVotingExpiresAt = (match?.createdAt || Date.now()) + 3 * 60 * 60 * 1000;
      }

      const cleanPayload = stripUndefined(matchUpdatePayload);
      await updateDoc(matchDocRef, cleanPayload);

      // Update match locally
      setMatches((prev) =>
        prev.map((m) =>
          m.id === matchId
            ? {
                ...m,
                mvpVotes: updatedVotes,
                surpriseVotes: surpriseTally,
                revotedVoterIds: updatedRevotedVoterIds,
                mvpVotingExpiresAt: m.mvpVotingExpiresAt || matchUpdatePayload.mvpVotingExpiresAt
              }
            : m
        )
      );

      const sortedEntries = Object.entries(scores)
        .filter(([_, pts]) => pts > 0)
        .sort((a, b) => b[1] - a[1]);

      return [sortedEntries[0]?.[0], sortedEntries[1]?.[0], sortedEntries[2]?.[0]].filter(Boolean) as string[];
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}/matches/${matchId}`);
      return [];
    }
  };

  const finalizeMatchMvpVoting = async (
    matchId: string
  ): Promise<{ winners: string[]; surpriseWinner?: string }> => {
    if (!currentGroupId || !firebaseUser) return { winners: [] };
    try {
      const matchDocRef = doc(db, `groups/${currentGroupId}/matches`, matchId);
      const match = matches.find((m) => m.id === matchId);
      if (!match) return { winners: [] };

      // Se já finalizado, retorna os vencedores já consagrados
      if (match.mvpFinalized && match.mvpVotingClosed) {
        return {
          winners: match.motmWinners || [],
          surpriseWinner: match.surpriseWinner
        };
      }

      const votes = match.mvpVotes || {};

      // 1. Apuração da pontuação: 1º (5 pts), 2º (3 pts), 3º (1 pt) com contagem de votos para desempate
      const scores: Record<string, number> = {};
      const top1Counts: Record<string, number> = {};
      const top2Counts: Record<string, number> = {};
      const top3Counts: Record<string, number> = {};

      Object.values(votes).forEach((v) => {
        if (v.top1) {
          scores[v.top1] = (scores[v.top1] || 0) + 5;
          top1Counts[v.top1] = (top1Counts[v.top1] || 0) + 1;
        }
        if (v.top2) {
          scores[v.top2] = (scores[v.top2] || 0) + 3;
          top2Counts[v.top2] = (top2Counts[v.top2] || 0) + 1;
        }
        if (v.top3) {
          scores[v.top3] = (scores[v.top3] || 0) + 1;
          top3Counts[v.top3] = (top3Counts[v.top3] || 0) + 1;
        }
      });

      const sortedEntries = Object.entries(scores)
        .filter(([_, pts]) => pts > 0)
        .sort((a, b) => {
          if (b[1] !== a[1]) return b[1] - a[1];
          if ((top1Counts[b[0]] || 0) !== (top1Counts[a[0]] || 0)) {
            return (top1Counts[b[0]] || 0) - (top1Counts[a[0]] || 0);
          }
          if ((top2Counts[b[0]] || 0) !== (top2Counts[a[0]] || 0)) {
            return (top2Counts[b[0]] || 0) - (top2Counts[a[0]] || 0);
          }
          return (top3Counts[b[0]] || 0) - (top3Counts[a[0]] || 0);
        });

      let winnerIds: string[] = [];
      if (match.tieBreakDecision?.locked && match.tieBreakDecision.orderedWinnerIds?.length) {
        winnerIds = match.tieBreakDecision.orderedWinnerIds.slice(0, 3);
      } else {
        winnerIds = sortedEntries.slice(0, 3).map(([userId]) => userId);
      }

      const top1Winner = winnerIds[0];
      const top2Winner = winnerIds[1];
      const top3Winner = winnerIds[2];

      // 2. Conceder Recompensas aos 3 Melhores da Partida:
      // 1º Lugar: 3 pontos de evolução + 1 no contador mvpCount + Carta Melhores da Partida ('motm', rank 1)
      // 2º Lugar: 2 pontos de evolução + Carta Melhores da Partida ('motm', rank 2)
      // 3º Lugar: 1 ponto de evolução + Carta Melhores da Partida ('motm', rank 3)
      const rewardRanks: Array<{ userId: string; rank: 1 | 2 | 3; points: number }> = [];
      if (top1Winner) rewardRanks.push({ userId: top1Winner, rank: 1, points: 3 });
      if (top2Winner) rewardRanks.push({ userId: top2Winner, rank: 2, points: 2 });
      if (top3Winner) rewardRanks.push({ userId: top3Winner, rank: 3, points: 1 });

      await Promise.all(
        rewardRanks.map(async ({ userId, rank, points }) => {
          const cardDocRef = doc(db, 'cards', userId);
          const currentCard = groupCards[userId];
          const existingPending = currentCard?.pendingMvpRewards || [];
          const rewardId = `mvp_${matchId}_rank${rank}`;

          const filteredPending = existingPending.filter((r) => r.id !== rewardId && r.matchId !== matchId);

          const newReward: import('../types').PendingMvpReward = {
            id: rewardId,
            matchId,
            matchDate: match.date || new Date().toLocaleDateString('pt-BR'),
            matchTeams: `${match.teamAName || 'Time A'} vs ${match.teamBName || 'Time B'}`,
            rank,
            rewardType: 'mvp',
            pointsTotal: points,
            pointsRemaining: points,
            awardedAt: Date.now(),
            claimed: false
          };

          const isSuperior =
            currentCard?.special === 'totm' ||
            currentCard?.special === 'icon' ||
            currentCard?.special === 'evento';

          const updatePayload: Record<string, any> = {
            pendingMvpRewards: [...filteredPending, newReward],
            motmAwardedAt: Date.now(),
            motmRank: rank,
            updatedAt: Date.now()
          };
          if (!isSuperior) {
            updatePayload.special = 'motm';
          }

          if (rank === 1) {
            updatePayload.mvpCount = (currentCard?.mvpCount || 0) + 1;
          }

          setGroupCards((prev) => {
            if (!prev[userId]) return prev;
            return {
              ...prev,
              [userId]: {
                ...prev[userId],
                pendingMvpRewards: [...filteredPending, newReward],
                special: isSuperior ? prev[userId]?.special : 'motm',
                motmAwardedAt: Date.now(),
                motmRank: rank,
                mvpCount: rank === 1 ? (prev[userId]?.mvpCount || 0) + 1 : prev[userId]?.mvpCount
              }
            };
          });

          await setDoc(cardDocRef, updatePayload, { merge: true });
        })
      );

      // Reverter cartas de 'motm' (Melhores da Partida) de ciclos/semanas anteriores que não ganharam novamente
      const pastMotmHolders = Object.keys(groupCards).filter(
        (uid) => groupCards[uid]?.special === 'motm' && !winnerIds.includes(uid)
      );
      if (pastMotmHolders.length > 0) {
        await Promise.all(
          pastMotmHolders.map(async (uid) => {
            const cardDocRef = doc(db, 'cards', uid);
            const resetPayload: Record<string, any> = {
              special: 'none',
              motmRank: null,
              motmExpiresAt: null,
              updatedAt: Date.now()
            };
            setGroupCards((prev) => {
              if (!prev[uid]) return prev;
              return {
                ...prev,
                [uid]: {
                  ...prev[uid],
                  special: 'none',
                  motmRank: undefined
                }
              };
            });
            await setDoc(cardDocRef, resetPayload, { merge: true }).catch((e) =>
              console.warn(`Could not reset past motm for ${uid}:`, e)
            );
          })
        );
      }

      // 3. Apuração e premiação de "A Surpresa do Jogo"
      const surpriseTally: Record<string, number> = {};
      Object.values(votes).forEach((v) => {
        if (v.surprise) {
          surpriseTally[v.surprise] = (surpriseTally[v.surprise] || 0) + 1;
        }
      });

      const sortedSurpriseEntries = Object.entries(surpriseTally).sort((a, b) => b[1] - a[1]);
      let electedSurpriseWinner: string | null = null;
      if (sortedSurpriseEntries.length > 0) {
        const topSurprise = sortedSurpriseEntries[0];
        const noneVotes = surpriseTally['none'] || 0;
        if (topSurprise[0] !== 'none' && topSurprise[1] > noneVotes) {
          electedSurpriseWinner = topSurprise[0];
        } else if (topSurprise[0] === 'none') {
          electedSurpriseWinner = 'none';
        }
      }

      if (electedSurpriseWinner && electedSurpriseWinner !== 'none') {
        const surpriseCardRef = doc(db, 'cards', electedSurpriseWinner);
        const surpriseCard = groupCards[electedSurpriseWinner];
        const surpriseExistingPending = surpriseCard?.pendingMvpRewards || [];
        const surpriseRewardId = `surprise_${matchId}`;

        const alreadyRewarded = surpriseExistingPending.some(
          (r) => r.id === surpriseRewardId || (r.matchId === matchId && r.rewardType === 'surprise')
        );

        if (!alreadyRewarded) {
          const filteredSurprisePending = surpriseExistingPending.filter((r) => r.id !== surpriseRewardId);
          const surpriseReward: import('../types').PendingMvpReward = {
            id: surpriseRewardId,
            matchId,
            matchDate: match.date || new Date().toLocaleDateString('pt-BR'),
            matchTeams: `${match.teamAName || 'Time A'} vs ${match.teamBName || 'Time B'}`,
            rank: 1,
            rewardType: 'surprise',
            pointsTotal: 1,
            pointsRemaining: 1,
            awardedAt: Date.now(),
            claimed: false
          };

          const isSuperior =
            surpriseCard?.special === 'totm' ||
            surpriseCard?.special === 'icon' ||
            surpriseCard?.special === 'motm' ||
            surpriseCard?.special === 'evento';

          const surpriseExpiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
          const surpriseUpdatePayload: Record<string, any> = {
            pendingMvpRewards: [...filteredSurprisePending, surpriseReward],
            surpriseAwardedAt: Date.now(),
            surpriseExpiresAt,
            surpriseCount: (surpriseCard?.surpriseCount || 0) + 1,
            updatedAt: Date.now()
          };
          if (!isSuperior) {
            surpriseUpdatePayload.special = 'surprise';
          }

          setGroupCards((prev) => {
            if (!prev[electedSurpriseWinner!]) return prev;
            return {
              ...prev,
              [electedSurpriseWinner!]: {
                ...prev[electedSurpriseWinner!],
                pendingMvpRewards: [...filteredSurprisePending, surpriseReward],
                special: isSuperior ? prev[electedSurpriseWinner!]?.special : 'surprise',
                surpriseAwardedAt: Date.now(),
                surpriseExpiresAt,
                surpriseCount: (prev[electedSurpriseWinner!]?.surpriseCount || 0) + 1
              }
            };
          });

          await setDoc(surpriseCardRef, surpriseUpdatePayload, { merge: true });
        }
      }

      // Reverter cartas de 'surprise' (Revelação) de ciclos/semanas anteriores que não ganharam novamente
      const pastSurpriseHolders = Object.keys(groupCards).filter(
        (uid) => groupCards[uid]?.special === 'surprise' && uid !== electedSurpriseWinner
      );
      if (pastSurpriseHolders.length > 0) {
        await Promise.all(
          pastSurpriseHolders.map(async (uid) => {
            const cardDocRef = doc(db, 'cards', uid);
            const resetPayload: Record<string, any> = {
              special: 'none',
              surpriseExpiresAt: null,
              updatedAt: Date.now()
            };
            setGroupCards((prev) => {
              if (!prev[uid]) return prev;
              return {
                ...prev,
                [uid]: {
                  ...prev[uid],
                  special: 'none'
                }
              };
            });
            await setDoc(cardDocRef, resetPayload, { merge: true }).catch((e) =>
              console.warn(`Could not reset past surprise for ${uid}:`, e)
            );
          })
        );
      }

      const matchUpdatePayload: Record<string, any> = {
        mvpVotingClosed: true,
        mvpVotingClosedAt: Date.now(),
        mvpFinalized: true,
        mvpFinalizedAt: Date.now(),
        motmWinners: winnerIds,
        mvpRewardedUserIds: winnerIds,
        surpriseVotes: surpriseTally,
        updatedAt: Date.now()
      };

      if (electedSurpriseWinner) {
        matchUpdatePayload.surpriseWinner = electedSurpriseWinner;
        matchUpdatePayload.surpriseAwardedAt = Date.now();
        if (electedSurpriseWinner !== 'none') {
          matchUpdatePayload.surpriseRewardedUserId = electedSurpriseWinner;
        }
      }

      await updateDoc(matchDocRef, matchUpdatePayload);

      setMatches((prev) =>
        prev.map((m) =>
          m.id === matchId
            ? {
                ...m,
                mvpVotingClosed: true,
                mvpVotingClosedAt: Date.now(),
                mvpFinalized: true,
                mvpFinalizedAt: Date.now(),
                motmWinners: winnerIds,
                mvpRewardedUserIds: winnerIds,
                surpriseWinner: electedSurpriseWinner || m.surpriseWinner,
                surpriseVotes: surpriseTally,
                surpriseAwardedAt: Date.now(),
                surpriseRewardedUserId:
                  electedSurpriseWinner && electedSurpriseWinner !== 'none'
                    ? electedSurpriseWinner
                    : m.surpriseRewardedUserId
              }
            : m
        )
      );

      return {
        winners: winnerIds,
        surpriseWinner: electedSurpriseWinner || undefined
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}/matches/${matchId}`);
      return { winners: [] };
    }
  };

  const restartMatchMvpVoting = async (
    matchId: string
  ): Promise<{ success: boolean; message: string }> => {
    if (!currentGroupId || !firebaseUser) {
      return { success: false, message: 'Usuário não autenticado ou grupo inválido.' };
    }

    const isAdm = isGroupAdmin(currentGroup, firebaseUser);
    if (!isAdm) {
      return { success: false, message: 'Apenas administradores podem reiniciar a votação dos Craques.' };
    }

    try {
      const matchDocRef = doc(db, `groups/${currentGroupId}/matches`, matchId);
      const match = matches.find((m) => m.id === matchId);
      if (!match) {
        return { success: false, message: 'Partida não encontrada.' };
      }

      const participantIds = Array.from(
        new Set([...(match.teamA || []), ...(match.teamB || []), ...(match.bench || [])])
      ).filter(Boolean);

      // Nova janela de 3 horas para votação
      const newExpiresAt = Date.now() + 3 * 60 * 60 * 1000;

      // Se havia vencedores consagrados, limpar recompensas pendentes desta partida
      const previousRewarded = Array.from(
        new Set([
          ...(match.motmWinners || []),
          ...(match.mvpRewardedUserIds || []),
          match.surpriseRewardedUserId,
          match.surpriseWinner
        ].filter(Boolean))
      ) as string[];

      if (previousRewarded.length > 0) {
        await Promise.all(
          previousRewarded.map(async (uId) => {
            const cardRef = doc(db, 'cards', uId);
            const currentCard = groupCards[uId];
            if (!currentCard) return;

            const existingRewards = currentCard.pendingMvpRewards || [];
            const filteredRewards = existingRewards.filter((r) => r.matchId !== matchId);

            const cardPatch: Record<string, any> = {
              pendingMvpRewards: filteredRewards,
              updatedAt: Date.now()
            };

            // Se a carta especial foi concedida por esta partida, reverter para 'none' se for motm ou surprise
            if (currentCard.special === 'motm') {
              cardPatch.special = 'none';
              cardPatch.motmRank = deleteField();
              cardPatch.motmAwardedAt = deleteField();
              cardPatch.motmExpiresAt = deleteField();
            } else if (currentCard.special === 'surprise') {
              cardPatch.special = 'none';
              cardPatch.surpriseAwardedAt = deleteField();
              cardPatch.surpriseExpiresAt = deleteField();
            }

            await updateDoc(cardRef, cardPatch).catch((err) =>
              console.warn('Erro ao resetar premiação anterior de', uId, err)
            );

            setGroupCards((prev) => {
              if (!prev[uId]) return prev;
              return {
                ...prev,
                [uId]: {
                  ...prev[uId],
                  pendingMvpRewards: filteredRewards,
                  special: cardPatch.special || prev[uId].special,
                  motmRank: undefined
                }
              };
            });
          })
        );
      }

      // Reinicia os campos da partida
      const resetPayload: Record<string, any> = {
        mvpVotingClosed: false,
        mvpFinalized: false,
        mvpVotingClosedAt: deleteField(),
        mvpFinalizedAt: deleteField(),
        mvpVotes: {}, // Zerado para nova votação!
        surpriseVotes: {},
        motmWinners: [],
        surpriseWinner: deleteField(),
        mvpRewardedUserIds: [],
        surpriseRewardedUserId: deleteField(),
        surpriseAwardedAt: deleteField(),
        tieBreakDecision: deleteField(),
        mvpVotingExpiresAt: newExpiresAt,
        mvpRestartedAt: Date.now(),
        updatedAt: Date.now()
      };

      await updateDoc(matchDocRef, resetPayload);

      // Atualiza localmente o match
      setMatches((prev) =>
        prev.map((m) =>
          m.id === matchId
            ? {
                ...m,
                mvpVotingClosed: false,
                mvpFinalized: false,
                mvpVotingClosedAt: undefined,
                mvpFinalizedAt: undefined,
                mvpVotes: {},
                surpriseVotes: {},
                motmWinners: [],
                surpriseWinner: undefined,
                mvpRewardedUserIds: [],
                surpriseRewardedUserId: undefined,
                surpriseAwardedAt: undefined,
                tieBreakDecision: undefined,
                mvpVotingExpiresAt: newExpiresAt,
                mvpRestartedAt: Date.now()
              }
            : m
        )
      );

      // Notificação no chat para os participantes
      const matchLabel =
        match.teamAName && match.teamBName
          ? `${match.teamAName} vs ${match.teamBName}`
          : `Partida de ${match.date || 'hoje'}`;
      const msgText = `🔄 A votação dos Craques da Partida (${matchLabel}) foi REINICIADA! Todos os ${participantIds.length} atletas participantes foram notificados para votar novamente. Uma nova janela de 3h está aberta!`;
      await sendChatMsg(msgText);

      await recordAuditLog({
        actionType: 'edit_match_stats',
        actionTitle: `Reiniciou votação dos Craques da Partida (${match.date || 'Racha'})`,
        entityType: 'racha',
        entityId: matchId,
        entityName: matchLabel,
        details: `Votação de MVP reiniciada com sucesso. Votos e premiações anteriores foram zerados. Nova janela de 3 horas aberta para ${participantIds.length} participantes.`
      });

      return {
        success: true,
        message: `Votação dos Craques da Partida reiniciada com sucesso! Uma nova janela de 3 horas está aberta e os participantes foram notificados.`
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}/matches/${matchId}`);
      return { success: false, message: 'Erro ao reiniciar votação.' };
    }
  };

  const deleteMatchMvp = async (
    matchId: string
  ): Promise<{ success: boolean; message: string }> => {
    if (!currentGroupId || !firebaseUser || !currentGroup) {
      return { success: false, message: 'Usuário não autenticado ou grupo inválido.' };
    }

    const isOwner = isGroupOwner(currentGroup, firebaseUser);
    if (!isOwner) {
      return { success: false, message: 'Permissão negada: apenas o Criador tem o poder de excluir a premiação de Craques da Partida (MVP).' };
    }

    try {
      const matchDocRef = doc(db, `groups/${currentGroupId}/matches`, matchId);
      const match = matches.find((m) => m.id === matchId);
      if (!match) {
        return { success: false, message: 'Partida não encontrada.' };
      }

      // Se havia vencedores consagrados, limpar recompensas pendentes e reverter benefícios nos cards
      const previousRewarded = Array.from(
        new Set([
          ...(match.motmWinners || []),
          ...(match.mvpRewardedUserIds || []),
          match.surpriseRewardedUserId,
          match.surpriseWinner
        ].filter(Boolean))
      ) as string[];

      if (previousRewarded.length > 0) {
        await Promise.all(
          previousRewarded.map(async (uId) => {
            const cardRef = doc(db, 'cards', uId);
            const currentCard = groupCards[uId];
            if (!currentCard) return;

            const existingRewards = currentCard.pendingMvpRewards || [];
            const filteredRewards = existingRewards.filter((r) => r.matchId !== matchId);

            // Verifica se o usuário venceu 1º lugar (MVP) nesta partida
            const wasRank1 = match.motmWinners?.[0] === uId || match.mvpWinner === uId;
            const newMvpCount = wasRank1 ? Math.max(0, (currentCard.mvpCount || 0) - 1) : (currentCard.mvpCount || 0);

            // Verifica se o usuário venceu Surpresa nesta partida
            const wasSurprise = match.surpriseWinner === uId || match.surpriseRewardedUserId === uId;
            const newSurpriseCount = wasSurprise ? Math.max(0, (currentCard.surpriseCount || 0) - 1) : (currentCard.surpriseCount || 0);

            const cardPatch: Record<string, any> = {
              pendingMvpRewards: filteredRewards,
              mvpCount: newMvpCount,
              surpriseCount: newSurpriseCount,
              updatedAt: Date.now()
            };

            // Se a carta especial foi concedida por esta partida, reverter para 'none' se for motm ou surprise
            if (currentCard.special === 'motm') {
              cardPatch.special = 'none';
              cardPatch.motmRank = deleteField();
              cardPatch.motmAwardedAt = deleteField();
              cardPatch.motmExpiresAt = deleteField();
            } else if (currentCard.special === 'surprise') {
              cardPatch.special = 'none';
              cardPatch.surpriseAwardedAt = deleteField();
              cardPatch.surpriseExpiresAt = deleteField();
            }

            await updateDoc(cardRef, cardPatch).catch((err) =>
              console.warn('Erro ao estornar premiação de MVP de', uId, err)
            );

            setGroupCards((prev) => {
              if (!prev[uId]) return prev;
              return {
                ...prev,
                [uId]: {
                  ...prev[uId],
                  pendingMvpRewards: filteredRewards,
                  mvpCount: newMvpCount,
                  surpriseCount: newSurpriseCount,
                  special: cardPatch.special || prev[uId].special,
                  motmRank: undefined
                }
              };
            });
          })
        );
      }

      // Limpa os campos de MVP da partida e encerra sem vencedores
      const deletePayload: Record<string, any> = {
        mvpVotingClosed: true,
        mvpFinalized: false,
        mvpVotingClosedAt: deleteField(),
        mvpFinalizedAt: deleteField(),
        mvpVotes: {},
        surpriseVotes: {},
        motmWinners: [],
        mvpWinner: deleteField(),
        surpriseWinner: deleteField(),
        mvpRewardedUserIds: [],
        surpriseRewardedUserId: deleteField(),
        surpriseAwardedAt: deleteField(),
        tieBreakDecision: deleteField(),
        mvpDeletedAt: Date.now(),
        updatedAt: Date.now()
      };

      await updateDoc(matchDocRef, deletePayload);

      // Atualiza localmente o match
      setMatches((prev) =>
        prev.map((m) =>
          m.id === matchId
            ? {
                ...m,
                mvpVotingClosed: true,
                mvpFinalized: false,
                mvpVotingClosedAt: undefined,
                mvpFinalizedAt: undefined,
                mvpVotes: {},
                surpriseVotes: {},
                motmWinners: [],
                mvpWinner: undefined,
                surpriseWinner: undefined,
                mvpRewardedUserIds: [],
                surpriseRewardedUserId: undefined,
                surpriseAwardedAt: undefined,
                tieBreakDecision: undefined,
                mvpDeletedAt: Date.now()
              }
            : m
        )
      );

      await recordAuditLog({
        actionType: 'delete_match',
        actionTitle: `Excluiu Craques da Partida (MVP) (${match.date || 'Racha'})`,
        entityType: 'racha',
        entityId: matchId,
        entityName: `${match.teamAName} vs ${match.teamBName}`,
        details: `O Criador excluiu permanentemente a premiação dos Craques da Partida (1º, 2º, 3º e Revelação) e estornou as cartas especiais e contadores associados.`
      });

      return {
        success: true,
        message: 'Craques da Partida excluídos com sucesso! As cartas e benefícios foram estornados.'
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}/matches/${matchId}`);
      return { success: false, message: 'Erro ao excluir Craques da Partida.' };
    }
  };

  const adminSetMatchPodium = async (
    matchId: string,
    orderedWinnerIds: string[],
    surpriseWinnerId?: string
  ) => {
    if (!currentGroupId || !firebaseUser) return;
    try {
      const matchDocRef = doc(db, `groups/${currentGroupId}/matches`, matchId);
      const match = matches.find((m) => m.id === matchId);
      if (!match) return;

      const actorName = userProfile?.nick || userProfile?.name || 'Administrador';
      const cleanWinners = orderedWinnerIds.filter(Boolean).slice(0, 3);
      const top1Winner = cleanWinners[0];
      const top2Winner = cleanWinners[1];
      const top3Winner = cleanWinners[2];

      const previousWinners = Array.from(
        new Set([
          ...(match.motmWinners || []),
          ...(match.mvpRewardedUserIds || []),
          ...(match.tieBreakDecision?.orderedWinnerIds || [])
        ])
      ).filter(Boolean);

      // 1. Limpa recompensas pendentes e ranks MOTM dos jogadores que foram removidos do pódio
      const removedWinners = previousWinners.filter((pId) => !cleanWinners.includes(pId));
      await Promise.all(
        removedWinners.map(async (pId) => {
          const cardDocRef = doc(db, 'cards', pId);
          const currentCard = groupCards[pId];
          if (!currentCard) return;

          const existingPending = currentCard.pendingMvpRewards || [];
          const filteredPending = existingPending.filter((r) => r.matchId !== matchId);

          const wasTop1 =
            match.motmWinners?.[0] === pId ||
            match.tieBreakDecision?.orderedWinnerIds?.[0] === pId;
          const newMvpCount = wasTop1
            ? Math.max(0, (currentCard.mvpCount || 1) - 1)
            : currentCard.mvpCount || 0;

          // Verifica se o jogador foi MOTM em outra partida
          const otherMotmMatch = matches.some(
            (otherM) =>
              otherM.id !== matchId &&
              (otherM.motmWinners?.includes(pId) ||
                otherM.tieBreakDecision?.orderedWinnerIds?.includes(pId))
          );

          const updatePayload: Record<string, any> = {
            pendingMvpRewards: filteredPending,
            mvpCount: newMvpCount,
            updatedAt: Date.now()
          };

          if (!otherMotmMatch && currentCard.special === 'motm') {
            updatePayload.special = null;
            updatePayload.motmRank = null;
          }

          setGroupCards((prev) => {
            if (!prev[pId]) return prev;
            return {
              ...prev,
              [pId]: {
                ...prev[pId],
                pendingMvpRewards: filteredPending,
                mvpCount: newMvpCount,
                special:
                  !otherMotmMatch && prev[pId]?.special === 'motm'
                    ? undefined
                    : prev[pId]?.special,
                motmRank:
                  !otherMotmMatch && prev[pId]?.special === 'motm'
                    ? undefined
                    : prev[pId]?.motmRank
              }
            };
          });

          await setDoc(cardDocRef, updatePayload, { merge: true });
        })
      );

      // 2. Concede / atualiza recompensas pendentes e cartas MOTM para o novo pódio
      const rewardRanks: Array<{ userId: string; rank: 1 | 2 | 3; points: number }> = [];
      if (top1Winner) rewardRanks.push({ userId: top1Winner, rank: 1, points: 3 });
      if (top2Winner) rewardRanks.push({ userId: top2Winner, rank: 2, points: 2 });
      if (top3Winner) rewardRanks.push({ userId: top3Winner, rank: 3, points: 1 });

      await Promise.all(
        rewardRanks.map(async ({ userId, rank, points }) => {
          const cardDocRef = doc(db, 'cards', userId);
          const currentCard = groupCards[userId];
          const existingPending = currentCard?.pendingMvpRewards || [];
          const rewardId = `mvp_${matchId}_rank${rank}`;

          const filteredPending = existingPending.filter((r) => r.matchId !== matchId);

          const newReward: import('../types').PendingMvpReward = {
            id: rewardId,
            matchId,
            matchDate: match.date || new Date().toLocaleDateString('pt-BR'),
            matchTeams: `${match.teamAName || 'Time A'} vs ${match.teamBName || 'Time B'}`,
            rank,
            pointsTotal: points,
            pointsRemaining: points,
            awardedAt: Date.now(),
            claimed: false
          };

          const isSuperior =
            currentCard?.special === 'totm' ||
            currentCard?.special === 'icon' ||
            currentCard?.special === 'evento';

          const updatePayload: Record<string, any> = {
            pendingMvpRewards: [...filteredPending, newReward],
            motmAwardedAt: Date.now(),
            motmRank: rank,
            updatedAt: Date.now()
          };
          if (!isSuperior) {
            updatePayload.special = 'motm';
          }

          if (rank === 1) {
            updatePayload.mvpCount = Math.max(
              1,
              (currentCard?.mvpCount || 0) + (match.motmWinners?.[0] === userId ? 0 : 1)
            );
          }

          setGroupCards((prev) => {
            if (!prev[userId]) return prev;
            return {
              ...prev,
              [userId]: {
                ...prev[userId],
                pendingMvpRewards: [...filteredPending, newReward],
                special: isSuperior ? prev[userId]?.special : 'motm',
                motmAwardedAt: Date.now(),
                motmRank: rank,
                mvpCount:
                  rank === 1
                    ? Math.max(
                        1,
                        (prev[userId]?.mvpCount || 0) +
                          (match.motmWinners?.[0] === userId ? 0 : 1)
                      )
                    : prev[userId]?.mvpCount
              }
            };
          });

          await setDoc(cardDocRef, updatePayload, { merge: true });
        })
      );

      const tieBreakDecision: import('../types').MatchMvpTieBreakDecision = {
        decidedBy: firebaseUser.uid,
        decidedByName: actorName,
        decidedAt: Date.now(),
        locked: true,
        orderedWinnerIds: cleanWinners
      };

      const matchUpdatePayload: Record<string, any> = {
        tieBreakDecision,
        motmWinners: cleanWinners,
        mvpRewardedUserIds: cleanWinners,
        mvpVotingClosed: true,
        mvpFinalized: true,
        updatedAt: Date.now()
      };

      if (surpriseWinnerId !== undefined) {
        const isNone = surpriseWinnerId === 'none' || !surpriseWinnerId;
        matchUpdatePayload.surpriseWinner = isNone ? 'none' : surpriseWinnerId;
        matchUpdatePayload.surpriseAwardedAt = Date.now();
        matchUpdatePayload.surpriseRewardedUserId = isNone ? null : surpriseWinnerId;
        matchUpdatePayload.surpriseManualOverride = true;
      }

      await updateDoc(matchDocRef, matchUpdatePayload);

      setMatches((prev) =>
        prev.map((m) =>
          m.id === matchId
            ? {
                ...m,
                ...matchUpdatePayload,
                surpriseRewardedUserId:
                  matchUpdatePayload.surpriseRewardedUserId !== undefined
                    ? matchUpdatePayload.surpriseRewardedUserId
                    : m.surpriseRewardedUserId
              }
            : m
        )
      );

      // Se um vencedor surpresa foi fornecido, sincroniza através de setMatchSurpriseWinner
      if (surpriseWinnerId && surpriseWinnerId !== 'none') {
        await setMatchSurpriseWinner(matchId, surpriseWinnerId, {
          awardAttributePoint: true,
          grantSurpriseCard: true
        });
      } else if (surpriseWinnerId === 'none') {
        await setMatchSurpriseWinner(matchId, 'none');
      }

      const p1Name = top1Winner
        ? groupMembers[top1Winner]?.nick || groupMembers[top1Winner]?.name || top1Winner
        : 'Nenhum';
      const p2Name = top2Winner
        ? groupMembers[top2Winner]?.nick || groupMembers[top2Winner]?.name || top2Winner
        : 'Nenhum';
      const p3Name = top3Winner
        ? groupMembers[top3Winner]?.nick || groupMembers[top3Winner]?.name || top3Winner
        : 'Nenhum';

      await recordAuditLog({
        actionType: 'group_settings',
        actionTitle: `Pódio da Partida Ajustado por Admin`,
        entityType: 'grupo',
        details: `Pódio da rodada/partida ${match.date || matchId} redefinido por ${actorName}: 1º Lugar: ${p1Name}, 2º Lugar: ${p2Name}, 3º Lugar: ${p3Name}.`
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}/matches/${matchId}`);
      throw error;
    }
  };

  const resolveMatchMvpTieBreak = async (matchId: string, orderedWinnerIds: string[]) => {
    return adminSetMatchPodium(matchId, orderedWinnerIds);
  };

  const setMatchSurpriseWinner = async (
    matchId: string,
    winnerUserId: string,
    options?: { awardAttributePoint?: boolean; grantSurpriseCard?: boolean }
  ) => {
    if (!currentGroupId || !firebaseUser) return;
    try {
      const grantPoint = options?.awardAttributePoint ?? true;
      const grantCard = options?.grantSurpriseCard ?? true;
      const actorName = userProfile?.nick || userProfile?.name || 'Criador';
      const isNone = winnerUserId === 'none' || !winnerUserId;

      // 1. Update Match record if matchId is valid
      if (matchId && matchId !== 'direct' && matchId !== 'none') {
        const targetMatch = matches.find((m) => m.id === matchId);
        const previousWinnerId = targetMatch?.surpriseWinner || targetMatch?.surpriseRewardedUserId;

        const matchDocRef = doc(db, `groups/${currentGroupId}/matches`, matchId);

        const matchUpdate: Record<string, any> = {
          surpriseWinner: isNone ? 'none' : winnerUserId,
          surpriseAwardedAt: Date.now(),
          surpriseRewardedUserId: isNone ? null : winnerUserId,
          surpriseManualOverride: true,
          updatedAt: Date.now()
        };

        await updateDoc(matchDocRef, matchUpdate);

        setMatches((prev) =>
          prev.map((m) =>
            m.id === matchId
              ? {
                  ...m,
                  surpriseWinner: isNone ? 'none' : winnerUserId,
                  surpriseAwardedAt: Date.now(),
                  surpriseRewardedUserId: isNone ? undefined : winnerUserId,
                  surpriseManualOverride: true
                }
              : m
          )
        );

        // If replacing an existing winner on this match:
        if (previousWinnerId && previousWinnerId !== 'none' && previousWinnerId !== winnerUserId) {
          const prevCard = groupCards[previousWinnerId];
          if (prevCard) {
            const prevCardRef = doc(db, 'cards', previousWinnerId);
            const prevExistingRewards = prevCard.pendingMvpRewards || [];
            const cleanedRewards = prevExistingRewards.filter(
              (r) => !(r.matchId === matchId && r.rewardType === 'surprise') && r.id !== `surprise_${matchId}`
            );

            // Check if user is still surprise winner in another match
            const hasOtherSurprise = matches.some(
              (m) => m.id !== matchId && (m.surpriseWinner === previousWinnerId || m.surpriseRewardedUserId === previousWinnerId)
            );

            const prevCardUpdate: Record<string, any> = {
              pendingMvpRewards: cleanedRewards,
              updatedAt: Date.now()
            };

            if (prevCard.special === 'surprise' && !hasOtherSurprise) {
              prevCardUpdate.special = (prevCard.totwCount || 0) > 0 ? 'totw' : 'none';
            }

            if ((prevCard.surpriseCount || 0) > 0) {
              prevCardUpdate.surpriseCount = Math.max(0, (prevCard.surpriseCount || 1) - 1);
            }

            setGroupCards((prev) => {
              if (!prev[previousWinnerId]) return prev;
              return {
                ...prev,
                [previousWinnerId]: {
                  ...prev[previousWinnerId],
                  ...prevCardUpdate
                }
              };
            });

            await setDoc(prevCardRef, prevCardUpdate, { merge: true });
          }
        }
      }

      // 2. If a specific player was chosen (not 'none')
      if (!isNone) {
        const targetUser = groupMembers[winnerUserId];
        const cardRef = doc(db, 'cards', winnerUserId);
        const currentCard = groupCards[winnerUserId];
        const existingRewards = currentCard?.pendingMvpRewards || [];
        const rewardId = `surprise_${matchId || Date.now()}`;

        const isSuperior =
          currentCard?.special === 'totm' ||
          currentCard?.special === 'icon' ||
          currentCard?.special === 'motm' ||
          currentCard?.special === 'evento';

        const cardUpdate: Record<string, any> = {
          updatedAt: Date.now()
        };

        if (grantCard) {
          if (!isSuperior) {
            cardUpdate.special = 'surprise';
          }
          cardUpdate.surpriseAwardedAt = Date.now();
          cardUpdate.surpriseExpiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
          cardUpdate.surpriseCount = (currentCard?.surpriseCount || 0) + 1;
        }

        if (grantPoint) {
          const filteredRewards = existingRewards.filter(
            (r) => r.id !== rewardId && !(matchId && r.matchId === matchId && r.rewardType === 'surprise')
          );
          const matchObj = matches.find((m) => m.id === matchId);
          const surpriseReward: import('../types').PendingMvpReward = {
            id: rewardId,
            matchId: matchId || 'manual_surprise',
            matchDate: matchObj?.date || new Date().toLocaleDateString('pt-BR'),
            matchTeams: matchObj ? `${matchObj.teamAName || 'Time A'} vs ${matchObj.teamBName || 'Time B'}` : 'Eleição do Criador',
            rank: 1,
            rewardType: 'surprise',
            pointsTotal: 1,
            pointsRemaining: 1,
            awardedAt: Date.now(),
            claimed: false
          };
          cardUpdate.pendingMvpRewards = [...filteredRewards, surpriseReward];
        }

        setGroupCards((prev) => {
          if (!prev[winnerUserId]) return prev;
          return {
            ...prev,
            [winnerUserId]: {
              ...prev[winnerUserId],
              ...cardUpdate
            }
          };
        });

        await setDoc(cardRef, cardUpdate, { merge: true });

        const matchObj = matches.find((m) => m.id === matchId);
        const dateNote = matchObj?.date ? ` (Partida de ${matchObj.date})` : '';

        await recordAuditLog({
          actionType: 'edit_card',
          actionTitle: `Definiu A Surpresa do Jogo: ${targetUser?.nick || targetUser?.name || 'Jogador'}${dateNote}`,
          entityType: 'carta',
          entityId: winnerUserId,
          entityName: targetUser?.nick || targetUser?.name || 'Jogador',
          details: `Definido pelo Criador (${actorName}) para a partida de ${matchObj?.date || 'referência'}. Carta da Surpresa e +1 Ponto concedidos.`
        });
      } else {
        const matchObj = matches.find((m) => m.id === matchId);
        await recordAuditLog({
          actionType: 'group_settings',
          actionTitle: `Definiu rodada como Sem Surpresas${matchObj?.date ? ` (${matchObj.date})` : ''}`,
          entityType: 'grupo',
          details: `Definido pelo Criador (${actorName}). A partida foi marcada sem surpresas atípicas.`
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}/surprise`);
      throw error;
    }
  };

  const distributeMvpReward = async (
    rewardId: string,
    allocatedAttrs: Partial<OutfieldAttributes>,
    allocatedGkAttrs?: Partial<import('../types').GoalkeeperAttributes>
  ) => {
    if (!firebaseUser) return;
    const userCardRef = doc(db, 'cards', firebaseUser.uid);
    const currentCard = groupCards[firebaseUser.uid];
    if (!currentCard) return;

    const pendingList = currentCard.pendingMvpRewards || [];
    const targetReward = pendingList.find((r) => r.id === rewardId);
    const remainingPending = pendingList.filter((r) => r.id !== rewardId);

    const isGK = currentCard.isGK || currentCard.position === 'GOL';
    const updatedAttrs: OutfieldAttributes = { ...currentCard.attrs };
    const updatedGkAttrs: import('../types').GoalkeeperAttributes = { ...(currentCard.gkAttrs || { DIV: 75, HAN: 75, KIC: 75, REF: 75, POS: 75, SPE: 75 }) };

    const changesSummary: string[] = [];

    if (isGK && allocatedGkAttrs) {
      Object.entries(allocatedGkAttrs).forEach(([k, delta]) => {
        if (delta && delta > 0) {
          const key = k as keyof import('../types').GoalkeeperAttributes;
          const currentVal = updatedGkAttrs[key] ?? 75;
          updatedGkAttrs[key] = Math.min(99, currentVal + delta);
          changesSummary.push(`+${delta} ${key}`);
        }
      });
    } else if (allocatedAttrs) {
      Object.entries(allocatedAttrs).forEach(([k, delta]) => {
        if (delta && delta > 0) {
          const key = k as keyof OutfieldAttributes;
          const currentVal = updatedAttrs[key] ?? 75;
          updatedAttrs[key] = Math.min(99, currentVal + delta);
          changesSummary.push(`+${delta} ${key}`);
        }
      });
    }

    const oldOvr = calculateOVR(currentCard);
    const tempCard: PlayerCard = {
      ...currentCard,
      attrs: updatedAttrs,
      gkAttrs: updatedGkAttrs
    };
    const newOvr = calculateOVR(tempCard);

    const evolutionEntry = {
      matchId: targetReward?.matchId || 'match_mvp',
      date: new Date().toLocaleDateString('pt-BR'),
      summary: `⭐ Premiação de Craque (${targetReward?.rank === 1 ? '1º MVP' : targetReward?.rank === 2 ? '2º Lugar' : '3º Lugar'}): ${changesSummary.join(', ')}`,
      ovrBefore: oldOvr,
      ovrAfter: newOvr,
      ts: Date.now()
    };

    const newHistory = [evolutionEntry, ...(currentCard.evolutionHistory || [])];

    const updateData: Partial<PlayerCard> = {
      attrs: updatedAttrs,
      gkAttrs: updatedGkAttrs,
      pendingMvpRewards: remainingPending,
      evolutionHistory: newHistory,
      updatedAt: Date.now()
    };

    // Optimistically update in local state
    setGroupCards((prev) => ({
      ...prev,
      [firebaseUser.uid]: {
        ...prev[firebaseUser.uid],
        attrs: updatedAttrs,
        gkAttrs: updatedGkAttrs,
        pendingMvpRewards: remainingPending,
        evolutionHistory: newHistory
      }
    }));

    await setDoc(userCardRef, updateData, { merge: true });

    const memberName = userProfile?.nick || userProfile?.name || 'Jogador';
    await recordAuditLog({
      actionType: 'edit_card',
      actionTitle: `Atleta distribuiu pontos de Craque da Partida`,
      entityType: 'carta',
      entityId: firebaseUser.uid,
      entityName: memberName,
      details: `${targetReward?.rank === 1 ? 'MVP (1º Lugar)' : `${targetReward?.rank}º Lugar`}: ${changesSummary.join(', ')} (OVR ${oldOvr} ➔ ${newOvr})`
    });
  };

  const sendChatMsg = async (text: string) => {
    if (!currentGroupId || !firebaseUser || !text.trim()) return;
    const msgId = `msg_${Math.random().toString(36).slice(2, 9)}_${Date.now()}`;
    const newMsg: ChatMessage = {
      id: msgId,
      groupId: currentGroupId,
      userId: firebaseUser.uid,
      userName: userProfile?.nick || userProfile?.name || 'Jogador',
      text: text.trim(),
      ts: Date.now()
    };

    try {
      await setDoc(doc(db, `groups/${currentGroupId}/chat`, msgId), newMsg);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `groups/${currentGroupId}/chat/${msgId}`);
    }
  };

  const submitPlayerRating = async (targetUserId: string, scores: OutfieldAttributes) => {
    if (!currentGroupId || !firebaseUser) return;
    try {
      const ratingRef = doc(db, `groups/${currentGroupId}/ratings`, targetUserId);
      const existing = ratings[targetUserId]?.ratings || {};

      await setDoc(
        ratingRef,
        {
          targetUserId,
          ratings: {
            ...existing,
            [firebaseUser.uid]: scores
          },
          updatedAt: Date.now()
        },
        { merge: true }
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `groups/${currentGroupId}/ratings/${targetUserId}`);
    }
  };

  const submitTotwVote = async (ballot: Omit<import('../types').TotwVoteBallot, 'voterId' | 'votedAt'>) => {
    if (!currentGroupId || !firebaseUser) return;
    try {
      // Validação estrita: apenas jogadores que participaram da partida correspondente podem votar no TOTW
      const round = currentGroup?.totwRound || 1;
      const targetMatch =
        matches.find((m) => m.totwRound === round || m.matchNumber === round) ||
        (round === 5 ? matches.find((m) => m.date?.includes('09-24') || m.id === 'match_z2v1jvk_1790434849044') : null) ||
        (matches && matches.length > 0 ? matches[0] : null);
      if (targetMatch) {
        const participants = Array.from(
          new Set([
            ...(targetMatch.teamA || []),
            ...(targetMatch.teamB || []),
            ...(targetMatch.bench || []),
            ...(targetMatch.events || []).map((e) => e.userId)
          ])
        ).filter(Boolean);

        if (participants.length > 0 && !participants.includes(firebaseUser.uid)) {
          throw new Error('Apenas jogadores que participaram da partida podem votar na Seleção da Semana (TOTW).');
        }
      }

      const fullBallot: import('../types').TotwVoteBallot = {
        ...ballot,
        voterId: firebaseUser.uid,
        votedAt: Date.now()
      };
      await updateDoc(doc(db, 'groups', currentGroupId), {
        [`totwVotes.${firebaseUser.uid}`]: fullBallot,
        updatedAt: Date.now()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}`);
      throw error;
    }
  };

  const setTotwFormation = async (formationId: string, targetRound?: number) => {
    if (!currentGroupId || !currentGroup || !firebaseUser) return;
    const isOwner = isGroupOwner(currentGroup, firebaseUser);
    const isMod = isGroupAdmin(currentGroup, firebaseUser);
    if (!isOwner && !isMod) {
      console.warn('Permissão negada: apenas administradores (ADMs) podem alterar a formação da seleção TOTW.');
      return;
    }
    try {
      const roundNumber = targetRound ?? (currentGroup.currentTotw?.round || currentGroup.totwRound || 1);

      const existingHistory = [...(currentGroup.totwHistory || [])];
      const histIndex = existingHistory.findIndex((h) => h.round === roundNumber);
      if (histIndex >= 0) {
        existingHistory[histIndex] = {
          ...existingHistory[histIndex],
          formation: formationId,
          lineup: {
            ...existingHistory[histIndex].lineup,
            formation: formationId,
            customPositions: undefined
          }
        };
      }

      const baseTotw = currentGroup.currentTotw || (histIndex >= 0 ? existingHistory[histIndex] : null);

      const updatedCurrentTotw = baseTotw
        ? {
            ...baseTotw,
            formation: formationId,
            lineup: {
              ...baseTotw.lineup,
              formation: formationId,
              customPositions: undefined
            }
          }
        : undefined;

      // Optimistic update
      setCurrentGroup((prev) =>
        prev
          ? {
              ...prev,
              totwFormation: formationId,
              totwCustomPositions: undefined,
              totwHistory: existingHistory,
              currentTotw: updatedCurrentTotw !== undefined ? updatedCurrentTotw : prev.currentTotw,
              updatedAt: Date.now()
            }
          : null
      );

      const updatePayload: Record<string, any> = {
        totwFormation: formationId,
        totwCustomPositions: deleteField(),
        totwHistory: existingHistory,
        updatedAt: Date.now()
      };

      if (updatedCurrentTotw) {
        updatePayload.currentTotw = updatedCurrentTotw;
      }

      await updateDoc(doc(db, 'groups', currentGroupId), updatePayload);

      await recordAuditLog({
        actionType: 'group_settings',
        actionTitle: `Alterou a Formação do TOTW para ${formationId}`,
        entityType: 'grupo',
        details: `A seleção da semana agora utilizará a formação tática ${formationId}.`
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}`);
    }
  };

  const saveTotwCustomPositions = async (
    customPositions: Record<string, { x: number; y: number; role?: 'GOL' | 'DEF' | 'MEI' | 'ATA'; label?: string }> | null,
    dynamicFormationId?: string,
    targetRound?: number
  ) => {
    if (!currentGroupId || !currentGroup || !firebaseUser) return;
    const isOwner = isGroupOwner(currentGroup, firebaseUser);
    const isMod = isGroupAdmin(currentGroup, firebaseUser);
    if (!isOwner && !isMod) {
      console.warn('Permissão negada: apenas administradores (ADMs) podem reposicionar a formação da seleção TOTW.');
      return;
    }
    try {
      const activeFormation = dynamicFormationId || currentGroup.totwFormation || '1-2-2-2';
      const roundNumber = targetRound ?? (currentGroup.currentTotw?.round || currentGroup.totwRound || 1);
      
      // Cleanly clamp customPositions to strictly 7 slots to avoid ghost slots
      let sanitizedPositions: Record<string, { x: number; y: number; role?: 'GOL' | 'DEF' | 'MEI' | 'ATA'; label?: string }> | null = null;
      if (customPositions && Object.keys(customPositions).length > 0) {
        sanitizedPositions = {};
        const entries = Object.entries(customPositions).slice(0, 7);
        entries.forEach(([k, v]) => {
          if (sanitizedPositions) {
            sanitizedPositions[k] = v;
          }
        });
      }

      const existingHistory = [...(currentGroup.totwHistory || [])];
      const histIndex = existingHistory.findIndex((h) => h.round === roundNumber);
      if (histIndex >= 0) {
        existingHistory[histIndex] = {
          ...existingHistory[histIndex],
          formation: activeFormation,
          lineup: {
            ...existingHistory[histIndex].lineup,
            formation: activeFormation,
            customPositions: sanitizedPositions || undefined
          }
        };
      }

      const baseTotw = currentGroup.currentTotw || (histIndex >= 0 ? existingHistory[histIndex] : null);

      const updatedCurrentTotw = baseTotw
        ? {
            ...baseTotw,
            formation: activeFormation,
            lineup: {
              ...baseTotw.lineup,
              formation: activeFormation,
              customPositions: sanitizedPositions || undefined
            }
          }
        : undefined;

      // Optimistic update
      setCurrentGroup((prev) =>
        prev
          ? {
              ...prev,
              totwFormation: activeFormation,
              totwCustomPositions: sanitizedPositions || undefined,
              totwHistory: existingHistory,
              currentTotw: updatedCurrentTotw !== undefined ? updatedCurrentTotw : prev.currentTotw,
              updatedAt: Date.now()
            }
          : null
      );

      const updatePayload: Record<string, any> = {
        totwFormation: activeFormation,
        totwCustomPositions: sanitizedPositions ? sanitizedPositions : deleteField(),
        totwHistory: existingHistory,
        updatedAt: Date.now()
      };

      if (updatedCurrentTotw) {
        updatePayload.currentTotw = updatedCurrentTotw;
      }

      await updateDoc(doc(db, 'groups', currentGroupId), updatePayload);

      await recordAuditLog({
        actionType: 'group_settings',
        actionTitle: sanitizedPositions ? `Ajustou Posicionamento do TOTW (${activeFormation})` : `Redefiniu Posições do TOTW`,
        entityType: 'grupo',
        details: sanitizedPositions
          ? `Cartas do TOTW reposicionadas livremente no campinho com formação calculada ${activeFormation} (7 titulares).`
          : `Posições personalizadas redefinidas para o padrão da formação.`
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}`);
    }
  };

  const publishTotwRound = async (totwLineup: import('../types').TotwLineup, formationId?: string, targetRoundOverride?: number) => {
    if (!currentGroupId || !currentGroup || !firebaseUser) return;

    // Collect strictly up to 7 unique winner userIds from slots or individual keys
    const slotUserIds = totwLineup.slots ? Object.values(totwLineup.slots) : [];
    const directUserIds = [
      totwLineup.gol,
      totwLineup.def1,
      totwLineup.def2,
      totwLineup.def3,
      totwLineup.def4,
      totwLineup.mei1,
      totwLineup.mei2,
      totwLineup.mei3,
      totwLineup.mei4,
      totwLineup.ata1,
      totwLineup.ata2,
      totwLineup.ata3
    ].filter(Boolean) as string[];

    const winnerIds = Array.from(new Set([...slotUserIds, ...directUserIds])).filter(Boolean).slice(0, 7);

    const activeFormation = formationId || totwLineup.formation || currentGroup.totwFormation || '1-2-2-2';
    const roundNumber = targetRoundOverride !== undefined ? Math.max(1, Math.round(targetRoundOverride)) : (currentGroup.totwRound || 1);
    const totwExpiry = Date.now() + 7 * 24 * 60 * 60 * 1000; // 7 days

    try {
      // 1. Award TOTW card to the selected winners (strictly 7)
      await Promise.all(
        winnerIds.map(async (wId) => {
          const cardDocRef = doc(db, 'cards', wId);
          const oldCard = groupCards[wId];
          const curTotwCount = (oldCard?.totwCount || 0) + 1;
          const isSuperior =
            oldCard?.special === 'totm' ||
            oldCard?.special === 'icon' ||
            oldCard?.special === 'motm' ||
            oldCard?.special === 'evento';

          await setDoc(
            cardDocRef,
            {
              ...(isSuperior ? {} : { special: 'totw' }),
              totwExpiresAt: totwExpiry,
              totwAwardedAt: Date.now(),
              totwCount: curTotwCount,
              updatedAt: Date.now()
            },
            { merge: true }
          );
        })
      );

      // Reverter cartas de 'totw' de ciclos/semanas anteriores que não ganharam novamente
      const pastTotwHolders = Object.keys(groupCards).filter(
        (uid) => groupCards[uid]?.special === 'totw' && !winnerIds.includes(uid)
      );
      if (pastTotwHolders.length > 0) {
        await Promise.all(
          pastTotwHolders.map(async (uid) => {
            const cardDocRef = doc(db, 'cards', uid);
            const resetPayload: Record<string, any> = {
              special: 'none',
              totwExpiresAt: null,
              updatedAt: Date.now()
            };
            setGroupCards((prev) => {
              if (!prev[uid]) return prev;
              return {
                ...prev,
                [uid]: {
                  ...prev[uid],
                  special: 'none'
                }
              };
            });
            await setDoc(cardDocRef, resetPayload, { merge: true }).catch((e) =>
              console.warn(`Could not reset past totw for ${uid}:`, e)
            );
          })
        );
      }

      // 2. Find matching match record to get exact game date
      const matchingMatch =
        matches.find((m) => m.totwRound === roundNumber || m.matchNumber === roundNumber) ||
        (roundNumber === 5 ? matches.find((m) => m.date?.includes('09-24') || m.id === 'match_z2v1jvk_1790434849044') : null) ||
        matches[0];
      const matchTimestamp = matchingMatch?.date
        ? parseMatchDateToTimestamp(matchingMatch.date, matchingMatch.createdAt || Date.now())
        : Date.now();

      // 3. Create TOTW history record
      const votesCount = Object.keys(currentGroup.totwVotes || {}).length;
      const historyRecord: import('../types').TotwHistoryRecord = {
        id: `totw_rd_${roundNumber}_${Date.now()}`,
        round: roundNumber,
        formation: activeFormation,
        publishedAt: matchTimestamp,
        lineup: {
          ...totwLineup,
          formation: activeFormation,
          customPositions: totwLineup.customPositions || currentGroup.totwCustomPositions || undefined
        },
        winners: winnerIds,
        votesCount
      };

      // 4. Update matching match record if present
      if (matchingMatch) {
        await updateDoc(doc(db, `groups/${currentGroupId}/matches`, matchingMatch.id), {
          totwWinners: winnerIds,
          totwAwardedAt: matchTimestamp,
          totwRound: roundNumber
        }).catch((e) => console.warn('Could not update match with totwWinners:', e));
      }

      // 5. Update existing TOTW history
      const existingTotwHistory = currentGroup.totwHistory || [];
      const updatedTotwHistory = [
        ...existingTotwHistory.filter((h) => h.round !== roundNumber),
        historyRecord
      ];

      // 6. Check 4-week cycle for TOTM Award:
      // A cycle consists of 4 official matches/rounds: e.g. rounds 1..4 (cycle 1), rounds 5..8 (cycle 2), etc.
      const officialMatchesList = (matches || []).filter((m) => !m.isImprovised && m.matchType !== 'improvised');
      const cycleNumber = Math.max(1, Math.floor((roundNumber - 1) / 4) + 1);
      const cycleRounds = [(cycleNumber - 1) * 4 + 1, (cycleNumber - 1) * 4 + 2, (cycleNumber - 1) * 4 + 3, (cycleNumber - 1) * 4 + 4];
      
      const allCycleRoundsInHistory = cycleRounds.every((r) => updatedTotwHistory.some((h) => h.round === r));
      const allCycleMatchesFinished = officialMatchesList.length >= cycleNumber * 4;
      const allCycleRoundsFinished = allCycleRoundsInHistory || (allCycleMatchesFinished && roundNumber >= cycleNumber * 4);
      let newTotsHistory = currentGroup.totsHistory || [];
      let totsAwardedInThisPublish = false;

      if (allCycleRoundsFinished) {
        // Collect TOTW appearances strictly within this 4-week cycle
        const memberCycleTotwMap: Record<string, number> = {};
        updatedTotwHistory
          .filter((h) => cycleRounds.includes(h.round))
          .forEach((h) => {
            (h.winners || []).forEach((wId) => {
              memberCycleTotwMap[wId] = (memberCycleTotwMap[wId] || 0) + 1;
            });
          });

        const sortedByTotw = Object.entries(memberCycleTotwMap).sort((a, b) => {
          // 1. Mais Seleções da Semana no Ciclo (TOTW)
          if (b[1] !== a[1]) return b[1] - a[1];

          const userStatsA = stats[a[0]] || {};
          const userStatsB = stats[b[0]] || {};
          const cardA = groupCards[a[0]];
          const cardB = groupCards[b[0]];

          // 2. Em caso de empate: Mais MVPs (Melhor da Partida)
          const mvpA = Math.max(cardA?.mvpCount || 0, (userStatsA as any)?.mvpCount || 0);
          const mvpB = Math.max(cardB?.mvpCount || 0, (userStatsB as any)?.mvpCount || 0);
          if (mvpB !== mvpA) return mvpB - mvpA;

          // 3. Em caso de empate: Mais Participações em Gols (Gols + Assistências)
          const gaA = ((userStatsA as any)?.goals || 0) + ((userStatsA as any)?.assists || 0);
          const gaB = ((userStatsB as any)?.goals || 0) + ((userStatsB as any)?.assists || 0);
          if (gaB !== gaA) return gaB - gaA;

          // 4. Em caso de empate em G/A: Mais Gols
          if (((userStatsB as any)?.goals || 0) !== ((userStatsA as any)?.goals || 0)) {
            return ((userStatsB as any)?.goals || 0) - ((userStatsA as any)?.goals || 0);
          }

          // 5. Em caso de empate em Gols: Mais Assistências
          if (((userStatsB as any)?.assists || 0) !== ((userStatsA as any)?.assists || 0)) {
            return ((userStatsB as any)?.assists || 0) - ((userStatsA as any)?.assists || 0);
          }

          // 6. Por fim: OVR da Carta
          const ovrA = cardA ? calculateOVR(cardA, userStatsA) : 0;
          const ovrB = cardB ? calculateOVR(cardB, userStatsB) : 0;
          return ovrB - ovrA;
        });
        const totsWinners = sortedByTotw.slice(0, 7).map(([id]) => id);

        if (totsWinners.length > 0) {
          totsAwardedInThisPublish = true;
          const totmExpiry = Date.now() + 30 * 24 * 60 * 60 * 1000; // 30 days
          await Promise.all(
            totsWinners.map(async (tId) => {
              const cRef = doc(db, 'cards', tId);
              const oCard = groupCards[tId];
              await setDoc(
                cRef,
                {
                  special: 'totm',
                  totmExpiresAt: totmExpiry,
                  totmAwardedAt: Date.now(),
                  totmCount: (oCard?.totmCount || 0) + 1,
                  // Preserva dados históricos de TOTS
                  totsCount: oCard?.totsCount || 0,
                  updatedAt: Date.now()
                },
                { merge: true }
              );
            })
          );

          // Reverter cartas de quem NÃO manteve o TOTM no novo ciclo para carta normal ('none')
          const winnerSet = new Set([
            ...totsWinners,
            ...(totsWinners.some((id) => MENDES_UIDS.includes(id)) ? MENDES_UIDS : [])
          ]);

          const pastHoldersToRevert = Object.keys(groupCards).filter(
            (uid) => (groupCards[uid]?.special === 'totm' || groupCards[uid]?.special === 'tots') && !winnerSet.has(uid)
          );

          if (pastHoldersToRevert.length > 0) {
            await Promise.all(
              pastHoldersToRevert.map(async (uid) => {
                const cRef = doc(db, 'cards', uid);
                const fallbackSpecial = winnerIds.includes(uid) ? 'totw' : 'none';
                await updateDoc(cRef, {
                  special: fallbackSpecial,
                  totmExpiresAt: deleteField(),
                  updatedAt: Date.now()
                }).catch((e) => console.warn(`Error reverting non-retained TOTM for ${uid}:`, e));

                setGroupCards((prev) => {
                  if (!prev[uid]) return prev;
                  return {
                    ...prev,
                    [uid]: {
                      ...prev[uid],
                      special: fallbackSpecial,
                      totmExpiresAt: undefined,
                      updatedAt: Date.now()
                    }
                  };
                });
              })
            );
          }

          newTotsHistory = [
            ...newTotsHistory.filter((t) => t.cycle !== cycleNumber),
            {
              cycle: cycleNumber,
              awardedAt: Date.now(),
              winners: totsWinners,
              status: 'completed'
            }
          ];
        }
      }

      // Next totwRound counter
      const nextRound = Math.max(roundNumber + 1, matches.length > 0 ? matches.length : 1, currentGroup.totwRound || 1);

      // Check if TOTS suspension should be cleared (if this round was the awaited restarted round, or if cycle completed)
      const shouldClearSuspension = currentGroup.totsAwaitingTotwRound === roundNumber || allCycleRoundsFinished || !currentGroup.totsSuspended;

      const updatedCycleStatus = { ...(currentGroup.totsCycleStatus || {}) };
      if (allCycleRoundsFinished) {
        updatedCycleStatus[cycleNumber] = 'completed';
      } else {
        updatedCycleStatus[cycleNumber] = 'in_progress';
      }

      const groupPayload: Record<string, any> = {
        currentTotw: historyRecord,
        totwRound: nextRound,
        totwVotes: {},
        totwHistory: updatedTotwHistory,
        totsHistory: newTotsHistory,
        totsStatus: allCycleRoundsFinished ? 'completed' : 'in_progress',
        totsCycleStatus: updatedCycleStatus,
        updatedAt: Date.now()
      };

      if (shouldClearSuspension) {
        groupPayload.totsSuspended = false;
        groupPayload.totsAwaitingTotwRound = deleteField();
        groupPayload.totsSuspendedReason = deleteField();
        groupPayload.totsResetTriggeredAt = deleteField();
        groupPayload.totsResetTriggeredBy = deleteField();
      }

      await updateDoc(doc(db, 'groups', currentGroupId), groupPayload);

      setCurrentGroup((prev) =>
        prev
          ? {
              ...prev,
              currentTotw: historyRecord,
              totwRound: nextRound,
              totwVotes: {},
              totwHistory: updatedTotwHistory,
              totsHistory: newTotsHistory,
              totsStatus: allCycleRoundsFinished ? 'completed' : 'in_progress',
              totsCycleStatus: updatedCycleStatus,
              totsSuspended: shouldClearSuspension ? false : prev.totsSuspended,
              totsAwaitingTotwRound: shouldClearSuspension ? undefined : prev.totsAwaitingTotwRound,
              totsSuspendedReason: shouldClearSuspension ? undefined : prev.totsSuspendedReason,
              totsResetTriggeredAt: shouldClearSuspension ? undefined : prev.totsResetTriggeredAt,
              totsResetTriggeredBy: shouldClearSuspension ? undefined : prev.totsResetTriggeredBy
            }
          : null
      );

      // 7. Audit Log
      await recordAuditLog({
        actionType: 'create_match',
        actionTitle: `Publicou Seleção da Semana (TOTW #${roundNumber})`,
        entityType: 'carta',
        details: `Eleitos da Semana: ${winnerIds.length} jogadores receberam a carta TOTW dourada na formação ${activeFormation}. ${
          totsAwardedInThisPublish ? `Fechamento do ciclo de 4 semanas (#${cycleNumber}): 7 Cartas TOTM (Team of the Moments) distribuídas com sucesso!` : ''
        }`
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}`);
    }
  };

  /**
   * Automatically marks all pending or in-progress TOTS/TOTM as 'cancelled' or 'invalid'
   * when an administrator triggers a week reset, revoking cards and preventing conflicts.
   */
  const invalidatePendingTotsOnReset = async (roundToResetParam?: number) => {
    if (!currentGroupId || !firebaseUser || !currentGroup) return;
    try {
      const currentCompleted = matches.length;
      const targetRound = roundToResetParam !== undefined
        ? Math.max(1, Math.round(roundToResetParam))
        : Math.max(currentCompleted > 0 ? currentCompleted : 1, currentGroup?.totwRound || 1);

      const cycleOfReset = Math.floor((targetRound - 1) / 4) + 1;
      const cycleWeekOfReset = ((targetRound - 1) % 4) + 1;

      // 1. Check if TOTS/TOTM for this cycle was already awarded or recorded in totsHistory
      const existingTotsHistory = currentGroup.totsHistory || [];
      const totsForThisCycle = existingTotsHistory.find((t) => t.cycle === cycleOfReset);

      // 2. If TOTS/TOTM was awarded for this cycle, revoke/revert status on cards
      if (totsForThisCycle && totsForThisCycle.winners && totsForThisCycle.winners.length > 0) {
        await Promise.all(
          totsForThisCycle.winners.map(async (winnerId) => {
            const cardDocRef = doc(db, 'cards', winnerId);
            const playerCard = groupCards[winnerId];
            if (!playerCard) return;

            let revertedSpecial = playerCard.special;
            if (revertedSpecial === 'totm' || revertedSpecial === 'tots') {
              const hasActiveTotw = Boolean(playerCard.totwExpiresAt && playerCard.totwExpiresAt > Date.now());
              revertedSpecial = hasActiveTotw ? 'totw' : 'none';
            }

            const newTotmCount = Math.max(0, (playerCard.totmCount || 1) - 1);
            const newTotsCount = Math.max(0, (playerCard.totsCount || 1) - 1);

            await updateDoc(cardDocRef, {
              special: revertedSpecial,
              totmCount: newTotmCount,
              totmExpiresAt: deleteField(),
              totmAwardedAt: deleteField(),
              totsCount: newTotsCount,
              totsExpiresAt: deleteField(),
              totsAwardedAt: deleteField(),
              updatedAt: Date.now()
            }).catch((err) => console.warn(`Could not revoke TOTM/TOTS card for player ${winnerId}:`, err));
          })
        );
      }

      // 3. Mark all pending or in-progress TOTS for this cycle as 'cancelled' / 'invalid'
      const cancellationReason = `Votação da Semana ${cycleWeekOfReset} (Futebol #${targetRound}) foi reiniciada pelo administrador. TOTS pendente/em progresso marcado automaticamente como CANCELADO e INVÁLIDO para evitar conflitos com a nova votação.`;
      const adminIdentity = firebaseUser.displayName || firebaseUser.email || 'Administrador';

      let updatedTotsHistory = existingTotsHistory.map((t) => {
        if (t.cycle === cycleOfReset || t.status === 'in_progress') {
          return {
            ...t,
            status: 'cancelled' as const,
            cancelledAt: Date.now(),
            cancelledBy: adminIdentity,
            cancellationReason
          };
        }
        return t;
      });

      if (!updatedTotsHistory.some((t) => t.cycle === cycleOfReset)) {
        updatedTotsHistory = [
          ...updatedTotsHistory,
          {
            cycle: cycleOfReset,
            awardedAt: Date.now(),
            winners: [],
            status: 'cancelled' as const,
            cancelledAt: Date.now(),
            cancelledBy: adminIdentity,
            cancellationReason
          }
        ];
      }

      const updatedCycleStatus = { ...(currentGroup.totsCycleStatus || {}) };
      updatedCycleStatus[cycleOfReset] = 'cancelled';

      const suspensionReason = `A votação do TOTW da Semana ${cycleWeekOfReset} (Futebol #${targetRound}) foi reiniciada. A Seleção da Temporada (TOTS do Ciclo #${cycleOfReset}) foi marcada como CANCELADA / INVÁLIDA e aguarda a finalização da nova apuração.`;

      const updatePayload: Record<string, any> = {
        totsStatus: 'cancelled',
        totsCycleStatus: updatedCycleStatus,
        totsSuspended: true,
        totsAwaitingTotwRound: targetRound,
        totsSuspendedReason: suspensionReason,
        totsResetTriggeredAt: Date.now(),
        totsResetTriggeredBy: adminIdentity,
        totsHistory: updatedTotsHistory,
        updatedAt: Date.now()
      };

      await updateDoc(doc(db, 'groups', currentGroupId), updatePayload);

      setCurrentGroup((prev) =>
        prev
          ? {
              ...prev,
              totsStatus: 'cancelled',
              totsCycleStatus: updatedCycleStatus,
              totsSuspended: true,
              totsAwaitingTotwRound: targetRound,
              totsSuspendedReason: suspensionReason,
              totsResetTriggeredAt: Date.now(),
              totsResetTriggeredBy: adminIdentity,
              totsHistory: updatedTotsHistory
            }
          : null
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}`);
    }
  };

  const resetTotwRound = async (roundToResetParam?: number) => {
    if (!currentGroupId || !firebaseUser || !currentGroup) return;
    try {
      const isAdmin = currentGroup.ownerId === firebaseUser.uid || currentGroup.moderators?.includes(firebaseUser.uid);
      if (!isAdmin) {
        throw new Error('Apenas o administrador ou moderador do grupo pode reiniciar a votação da semana.');
      }

      const currentCompleted = matches.length;
      const targetRound = roundToResetParam !== undefined
        ? Math.max(1, Math.round(roundToResetParam))
        : Math.max(currentCompleted > 0 ? currentCompleted : 1, currentGroup?.totwRound || 1);

      const cycleOfReset = Math.floor((targetRound - 1) / 4) + 1;
      const cycleWeekOfReset = ((targetRound - 1) % 4) + 1;

      // 1. Mark all pending or in-progress TOTS as 'cancelled' / 'invalid' and revoke cards
      await invalidatePendingTotsOnReset(targetRound);

      // 2. Update totwHistory to remove the reopened round so it is no longer finalized
      const existingTotwHistory = currentGroup.totwHistory || [];
      const updatedTotwHistory = existingTotwHistory.filter((h) => h.round !== targetRound);

      // 3. Update matching match record if any
      const matchingMatch = matches.find((m) => m.totwRound === targetRound || m.matchNumber === targetRound);
      if (matchingMatch) {
        await updateDoc(doc(db, `groups/${currentGroupId}/matches`, matchingMatch.id), {
          totwWinners: deleteField(),
          totwAwardedAt: deleteField()
        }).catch((e) => console.warn('Could not clear totwWinners from match:', e));
      }

      // 4. Update Group state: clear votes and unlock round for revote
      const updatePayload: Record<string, any> = {
        totwVotes: {},
        totwRound: targetRound,
        totwDeadline: deleteField(),
        totwHistory: updatedTotwHistory,
        updatedAt: Date.now()
      };

      if (!currentGroup.currentTotw || currentGroup.currentTotw.round === targetRound || currentGroup.totwRound === targetRound) {
        updatePayload.currentTotw = deleteField();
      }

      await updateDoc(doc(db, 'groups', currentGroupId), updatePayload);

      setCurrentGroup((prev) =>
        prev
          ? {
              ...prev,
              currentTotw: prev.currentTotw?.round === targetRound ? null : prev.currentTotw,
              totwVotes: {},
              totwRound: targetRound,
              totwHistory: updatedTotwHistory
            }
          : null
      );

      // 5. Audit log
      await recordAuditLog({
        actionType: 'group_settings',
        actionTitle: `Reiniciou votação TOTW #${targetRound} e cancelou TOTS do Ciclo #${cycleOfReset}`,
        entityType: 'grupo',
        details: `A administração reiniciou a votação da Semana ${cycleWeekOfReset} (Futebol #${targetRound}). Todos os TOTS pendentes ou em progresso foram marcados automaticamente como CANCELADOS/INVÁLIDOS para evitar conflitos com a nova votação.`
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}`);
    }
  };

  const setTotwRound = async (newRound: number) => {
    if (!currentGroupId || !firebaseUser || !currentGroup) return;
    const sanitizedRound = Math.max(1, Math.round(newRound));
    try {
      await updateDoc(doc(db, 'groups', currentGroupId), {
        totwRound: sanitizedRound,
        updatedAt: Date.now()
      });
      setCurrentGroup((prev) => (prev ? { ...prev, totwRound: sanitizedRound } : null));
      await recordAuditLog({
        actionType: 'group_settings',
        actionTitle: `Ajustou rodada/semana do TOTW para #${sanitizedRound}`,
        entityType: 'grupo',
        details: `A administração ajustou manualmente o contador de semanas do Ciclo TOTS para Futebol #${sanitizedRound} (Semana ${((sanitizedRound - 1) % 4) + 1} de 4).`
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}`);
    }
  };

  const adjustTotwRound = async (delta: number) => {
    const currentRound = currentGroup?.totwRound || 1;
    const targetRound = Math.max(1, currentRound + delta);
    await setTotwRound(targetRound);
    return targetRound;
  };

  const updateTotwSlot = async (
    slotId: string,
    newUserId: string,
    fallbackSlotsSnapshot?: Record<string, string>,
    targetRound?: number
  ) => {
    if (!currentGroupId || !firebaseUser || !currentGroup) return;
    const isOwner = isGroupOwner(currentGroup, firebaseUser);
    const isMod = isGroupAdmin(currentGroup, firebaseUser);
    if (!isOwner && !isMod) {
      console.warn('Permissão negada: apenas administradores (ADMs) podem editar titulares na seleção TOTW.');
      return;
    }
    try {
      const activeFormation = currentGroup.totwFormation || '1-2-2-2';
      const roundNumber = targetRound ?? (currentGroup.currentTotw?.round || currentGroup.totwRound || 1);

      const existingHistory = [...(currentGroup.totwHistory || [])];
      const histIndex = existingHistory.findIndex((h) => h.round === roundNumber);
      const targetHistRecord = histIndex >= 0 ? existingHistory[histIndex] : null;

      const currentTotw = currentGroup.currentTotw;
      const isEditingCurrentTotw =
        !targetRound ||
        !currentTotw ||
        (currentTotw && currentTotw.round === roundNumber) ||
        (histIndex >= 0 && histIndex === existingHistory.length - 1);

      // Prioritize the user's active visual pitch state (fallbackSlotsSnapshot)
      const baseSlots: Record<string, string> = {
        ...(isEditingCurrentTotw ? (currentTotw?.lineup?.slots || {}) : {}),
        ...(targetHistRecord?.lineup?.slots || {}),
        ...(fallbackSlotsSnapshot || {})
      };

      const previousUserId = baseSlots[slotId];
      const newSlots: Record<string, string> = { ...baseSlots, [slotId]: newUserId };
      
      const targetFormationDef = getTotwFormation(activeFormation);
      const newWinners: string[] = [];
      const seenWinners = new Set<string>();
      targetFormationDef.slots.slice(0, 7).forEach((s) => {
        const u = newSlots[s.id];
        if (u && !seenWinners.has(u)) {
          newWinners.push(u);
          seenWinners.add(u);
        }
      });
      Object.values(newSlots).forEach((u) => {
        if (u && !seenWinners.has(u) && newWinners.length < 7) {
          newWinners.push(u);
          seenWinners.add(u);
        }
      });

      const updatedRecord: import('../types').TotwHistoryRecord = {
        id: targetHistRecord?.id || (isEditingCurrentTotw ? currentTotw?.id : undefined) || `totw_rd_${roundNumber}_${Date.now()}`,
        round: roundNumber,
        formation: targetHistRecord?.formation || (isEditingCurrentTotw ? currentTotw?.formation : undefined) || activeFormation,
        publishedAt: targetHistRecord?.publishedAt || (isEditingCurrentTotw ? currentTotw?.publishedAt : undefined) || Date.now(),
        lineup: {
          formation: targetHistRecord?.lineup?.formation || (isEditingCurrentTotw ? currentTotw?.lineup?.formation : undefined) || activeFormation,
          slots: newSlots,
          customPositions: currentGroup.totwCustomPositions || targetHistRecord?.lineup?.customPositions || currentTotw?.lineup?.customPositions || undefined,
          isManualOverride: true
        } as any,
        winners: newWinners,
        votesCount: targetHistRecord?.votesCount ?? (isEditingCurrentTotw ? currentTotw?.votesCount : undefined) ?? Object.keys(currentGroup.totwVotes || {}).length
      };

      if (histIndex >= 0) {
        existingHistory[histIndex] = updatedRecord;
      } else {
        existingHistory.push(updatedRecord);
      }
      existingHistory.sort((a, b) => a.round - b.round);

      const groupUpdates: Record<string, any> = {
        totwHistory: existingHistory,
        currentTotw: updatedRecord,
        totwFormation: updatedRecord.formation || activeFormation,
        updatedAt: Date.now()
      };

      // Optimistically update locally
      setCurrentGroup((prev) => (prev ? {
        ...prev,
        totwHistory: existingHistory,
        currentTotw: updatedRecord,
        totwFormation: updatedRecord.formation || activeFormation,
        updatedAt: Date.now()
      } : null));

      // 1. Update group in Firestore
      await updateDoc(doc(db, 'groups', currentGroupId), groupUpdates);

      // 2. Also update linked match totwWinners if found
      const linkedMatch = matches.find((m) => m.totwRound === roundNumber || m.matchNumber === roundNumber);
      if (linkedMatch) {
        await updateDoc(doc(db, `groups/${currentGroupId}/matches`, linkedMatch.id), {
          totwWinners: newWinners,
          updatedAt: Date.now()
        }).catch((e) => console.warn('Could not update match totwWinners:', e));

        setMatches((prev) =>
          prev.map((m) => (m.id === linkedMatch.id ? { ...m, totwWinners: newWinners } : m))
        );
      }

      // 3. Award TOTW card to new player (and update in local state)
      if (newUserId) {
        const newCardDoc = doc(db, 'cards', newUserId);
        const oldCard = groupCards[newUserId];
        const newTotwCount = Math.max(oldCard?.totwCount || 0, 1);
        const newTotwExpiry = Date.now() + 7 * 24 * 60 * 60 * 1000;

        setGroupCards((prev) => {
          if (!prev[newUserId]) return prev;
          return {
            ...prev,
            [newUserId]: {
              ...prev[newUserId],
              special: 'totw',
              totwExpiresAt: newTotwExpiry,
              totwAwardedAt: Date.now(),
              totwCount: newTotwCount
            }
          };
        });

        await setDoc(
          newCardDoc,
          {
            special: 'totw',
            totwExpiresAt: newTotwExpiry,
            totwAwardedAt: Date.now(),
            totwCount: newTotwCount,
            updatedAt: Date.now()
          },
          { merge: true }
        );
      }

      // 4. Remove TOTW from previous player if no longer in any slot
      if (previousUserId && !newWinners.includes(previousUserId)) {
        const isInOtherTotw = existingHistory.some((h) => h.winners && h.winners.includes(previousUserId));
        if (!isInOtherTotw) {
          const prevCardDoc = doc(db, 'cards', previousUserId);
          const prevCard = groupCards[previousUserId];
          if (prevCard?.special === 'totw') {
            setGroupCards((prev) => {
              if (!prev[previousUserId]) return prev;
              return {
                ...prev,
                [previousUserId]: {
                  ...prev[previousUserId],
                  special: 'none'
                }
              };
            });

            await setDoc(
              prevCardDoc,
              {
                special: 'none',
                updatedAt: Date.now()
              },
              { merge: true }
            );
          }
        }
      }

      const newMemberName = groupMembers[newUserId]?.nick || groupMembers[newUserId]?.name || 'Jogador';
      const prevMemberName = previousUserId ? (groupMembers[previousUserId]?.nick || groupMembers[previousUserId]?.name || 'Jogador') : 'Vago';

      await recordAuditLog({
        actionType: 'group_settings',
        actionTitle: `Alterou titular da Rodada #${roundNumber} (${slotId.toUpperCase()})`,
        entityType: 'carta',
        details: `Substituiu ${prevMemberName} por ${newMemberName} na vaga ${slotId.toUpperCase()} da Seleção da Semana (Rodada #${roundNumber}).`
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}`);
    }
  };

  const swapTotwSlots = async (
    slotIdA: string,
    slotIdB: string,
    targetRound?: number,
    fallbackSlotsSnapshot?: Record<string, string>
  ) => {
    if (!currentGroupId || !firebaseUser || !currentGroup) return;
    const isOwner = isGroupOwner(currentGroup, firebaseUser);
    const isMod = isGroupAdmin(currentGroup, firebaseUser);
    if (!isOwner && !isMod) {
      console.warn('Permissão negada: apenas administradores (ADMs) podem inverter vagas na seleção TOTW.');
      return;
    }
    try {
      const activeFormation = currentGroup.totwFormation || '1-2-2-2';
      const roundNumber = targetRound ?? (currentGroup.currentTotw?.round || currentGroup.totwRound || 1);

      const existingHistory = [...(currentGroup.totwHistory || [])];
      const histIndex = existingHistory.findIndex((h) => h.round === roundNumber);
      const targetHistRecord = histIndex >= 0 ? existingHistory[histIndex] : null;

      const currentTotw = currentGroup.currentTotw;
      const isEditingCurrentTotw =
        !targetRound ||
        !currentTotw ||
        (currentTotw && currentTotw.round === roundNumber) ||
        (histIndex >= 0 && histIndex === existingHistory.length - 1);

      // Prioritize the user's active visual pitch state (fallbackSlotsSnapshot)
      const baseSlots: Record<string, string> = {
        ...(fallbackSlotsSnapshot || {}),
        ...(targetHistRecord?.lineup?.slots || {}),
        ...(isEditingCurrentTotw ? (currentTotw?.lineup?.slots || {}) : {})
      };

      const userA = fallbackSlotsSnapshot?.[slotIdA] ?? baseSlots[slotIdA] ?? '';
      const userB = fallbackSlotsSnapshot?.[slotIdB] ?? baseSlots[slotIdB] ?? '';

      const newSlots: Record<string, string> = {
        ...baseSlots,
        [slotIdA]: userB,
        [slotIdB]: userA
      };

      const targetFormationDef = getTotwFormation(activeFormation);
      const newWinners: string[] = [];
      const seenWinners = new Set<string>();
      targetFormationDef.slots.slice(0, 7).forEach((s) => {
        const u = newSlots[s.id];
        if (u && !seenWinners.has(u)) {
          newWinners.push(u);
          seenWinners.add(u);
        }
      });
      Object.values(newSlots).forEach((u) => {
        if (u && !seenWinners.has(u) && newWinners.length < 7) {
          newWinners.push(u);
          seenWinners.add(u);
        }
      });

      const updatedRecord: import('../types').TotwHistoryRecord = {
        id: targetHistRecord?.id || (isEditingCurrentTotw ? currentTotw?.id : undefined) || `totw_rd_${roundNumber}_${Date.now()}`,
        round: roundNumber,
        formation: targetHistRecord?.formation || (isEditingCurrentTotw ? currentTotw?.formation : undefined) || activeFormation,
        publishedAt: targetHistRecord?.publishedAt || (isEditingCurrentTotw ? currentTotw?.publishedAt : undefined) || Date.now(),
        lineup: {
          formation: targetHistRecord?.lineup?.formation || (isEditingCurrentTotw ? currentTotw?.lineup?.formation : undefined) || activeFormation,
          slots: newSlots,
          customPositions: currentGroup.totwCustomPositions || targetHistRecord?.lineup?.customPositions || currentTotw?.lineup?.customPositions || undefined,
          isManualOverride: true
        } as any,
        winners: newWinners,
        votesCount: targetHistRecord?.votesCount ?? (isEditingCurrentTotw ? currentTotw?.votesCount : undefined) ?? Object.keys(currentGroup.totwVotes || {}).length
      };

      if (histIndex >= 0) {
        existingHistory[histIndex] = updatedRecord;
      } else {
        existingHistory.push(updatedRecord);
      }
      existingHistory.sort((a, b) => a.round - b.round);

      const groupUpdates: Record<string, any> = {
        totwHistory: existingHistory,
        currentTotw: updatedRecord,
        totwFormation: updatedRecord.formation || activeFormation,
        updatedAt: Date.now()
      };

      setCurrentGroup((prev) => (prev ? {
        ...prev,
        totwHistory: existingHistory,
        currentTotw: updatedRecord,
        totwFormation: updatedRecord.formation || activeFormation,
        updatedAt: Date.now()
      } : null));

      await updateDoc(doc(db, 'groups', currentGroupId), groupUpdates);

      // Also sync linked match if present
      const linkedMatch = matches.find((m) => m.totwRound === roundNumber || m.matchNumber === roundNumber);
      if (linkedMatch) {
        await updateDoc(doc(db, `groups/${currentGroupId}/matches`, linkedMatch.id), {
          totwWinners: newWinners,
          updatedAt: Date.now()
        }).catch((e) => console.warn('Could not update match with swapped totwWinners:', e));
      }

      await recordAuditLog({
        actionType: 'group_settings',
        actionTitle: `Inverteu posições no TOTW (${slotIdA.toUpperCase()} ⇄ ${slotIdB.toUpperCase()})`,
        entityType: 'carta',
        details: `Inverteu posições ${slotIdA.toUpperCase()} e ${slotIdB.toUpperCase()} na Seleção da Rodada #${roundNumber}.`
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}`);
    }
  };

  const syncTotwEditionToDashboard = async (targetRound: number) => {
    if (!currentGroupId || !firebaseUser || !currentGroup) return;
    const isOwner = isGroupOwner(currentGroup, firebaseUser);
    const isMod = isGroupAdmin(currentGroup, firebaseUser);
    if (!isOwner && !isMod) {
      console.warn('Permissão negada: apenas administradores podem sincronizar a escalação com o painel.');
      return;
    }

    try {
      const existingHistory = [...(currentGroup.totwHistory || [])];
      let histRecord = existingHistory.find((h) => h.round === targetRound);

      if (!histRecord) {
        const m = matches.find((match) => match.totwRound === targetRound || match.matchNumber === targetRound);
        if (m && m.totwWinners && m.totwWinners.length >= 7) {
          const matchFormation = (m as any).totwFormation || currentGroup.totwFormation || '1-2-2-2';
          const formDef = getTotwFormation(matchFormation);
          const slots: Record<string, string> = {};
          m.totwWinners.slice(0, 7).forEach((wId, idx) => {
            if (formDef.slots[idx]) slots[formDef.slots[idx].id] = wId;
          });
          histRecord = {
            id: `match_${m.id}_totw`,
            round: targetRound,
            formation: matchFormation,
            publishedAt: m.totwAwardedAt || Date.now(),
            lineup: {
              formation: matchFormation,
              slots
            },
            winners: m.totwWinners.slice(0, 7),
            votesCount: m.totwWinners.length
          };
          existingHistory.push(histRecord);
        }
      }

      if (!histRecord) {
        throw new Error(`Rodada #${targetRound} não encontrada no histórico para sincronização.`);
      }

      const updatedRecord: import('../types').TotwHistoryRecord = {
        ...histRecord,
        lineup: {
          ...histRecord.lineup,
          customPositions: histRecord.lineup?.customPositions || currentGroup.totwCustomPositions || undefined
        }
      };

      const groupPayload: Record<string, any> = {
        currentTotw: updatedRecord,
        totwFormation: updatedRecord.formation || currentGroup.totwFormation || '1-2-2-2',
        totwHistory: existingHistory,
        updatedAt: Date.now()
      };

      setCurrentGroup((prev) => (prev ? {
        ...prev,
        currentTotw: updatedRecord,
        totwFormation: updatedRecord.formation || prev.totwFormation || '1-2-2-2',
        totwHistory: existingHistory,
        updatedAt: Date.now()
      } : null));

      await updateDoc(doc(db, 'groups', currentGroupId), groupPayload);

      await recordAuditLog({
        actionType: 'group_settings',
        actionTitle: `Sincronizou Seleção da Rodada #${targetRound} com o Painel`,
        entityType: 'grupo',
        details: `A escalação da Rodada #${targetRound} foi definida como a seleção principal exibida no painel inicial.`
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}`);
    }
  };

  const deleteTotwRound = async (
    roundNumber: number
  ): Promise<{ success: boolean; message: string }> => {
    if (!currentGroupId || !firebaseUser || !currentGroup) {
      return { success: false, message: 'Grupo não encontrado ou usuário não autenticado.' };
    }
    const isOwner = isGroupOwner(currentGroup, firebaseUser);
    if (!isOwner) {
      return { success: false, message: 'Permissão negada: apenas o Criador tem o poder de excluir rodadas de Craques da Rodada.' };
    }

    try {
      const existingHistory = [...(currentGroup.totwHistory || [])];
      const targetRecord = existingHistory.find((h) => h.round === roundNumber);
      const filteredHistory = existingHistory.filter((h) => h.round !== roundNumber);

      // Identifica os jogadores que venceram nessa rodada excluída
      const winnersInRound = targetRecord?.lineup?.slots
        ? Object.values(targetRecord.lineup.slots).filter(Boolean)
        : [];

      // Decrementa totwCount e reverte carta se necessário
      if (winnersInRound.length > 0) {
        await Promise.all(
          winnersInRound.map(async (uId) => {
            const cardSnap = groupCards[uId];
            if (!cardSnap) return;
            const cardRef = doc(db, 'cards', uId);
            const newTotwCount = Math.max(0, (cardSnap.totwCount || 0) - 1);
            const updates: Record<string, any> = {
              totwCount: newTotwCount,
              updatedAt: Date.now()
            };
            if (cardSnap.special === 'totw' && newTotwCount === 0) {
              updates.special = 'none';
            }
            await updateDoc(cardRef, updates).catch((e) => console.warn('Erro ao atualizar card:', e));

            setGroupCards((prev) => {
              if (!prev[uId]) return prev;
              return {
                ...prev,
                [uId]: {
                  ...prev[uId],
                  totwCount: newTotwCount,
                  special: cardSnap.special === 'totw' && newTotwCount === 0 ? 'none' : prev[uId].special
                }
              };
            });
          })
        );
      }

      // Se a rodada excluída era a currentTotw no painel, define a próxima rodada mais recente disponível ou null
      let newCurrentTotw = currentGroup.currentTotw;
      if (currentGroup.currentTotw?.round === roundNumber) {
        newCurrentTotw = filteredHistory.length > 0
          ? [...filteredHistory].sort((a, b) => (b.round || 0) - (a.round || 0))[0]
          : undefined;
      }

      // Se a partida associada tinha totwWinners, limpamos os vencedores do TOTW nela
      const matchingMatch = matches.find((m) => m.totwRound === roundNumber || m.matchNumber === roundNumber);
      if (matchingMatch && matchingMatch.totwWinners && matchingMatch.totwWinners.length > 0) {
        await updateDoc(doc(db, `groups/${currentGroupId}/matches`, matchingMatch.id), {
          totwWinners: [],
          updatedAt: Date.now()
        }).catch((e) => console.warn('Erro ao limpar totwWinners da partida:', e));
      }

      const groupPayload: Record<string, any> = {
        totwHistory: filteredHistory,
        currentTotw: newCurrentTotw || deleteField(),
        updatedAt: Date.now()
      };

      await updateDoc(doc(db, 'groups', currentGroupId), groupPayload);

      setCurrentGroup((prev) => (prev ? {
        ...prev,
        totwHistory: filteredHistory,
        currentTotw: newCurrentTotw,
        updatedAt: Date.now()
      } : null));

      await recordAuditLog({
        actionType: 'group_settings',
        actionTitle: `Excluiu permanentemente a Seleção da Rodada #${roundNumber}`,
        entityType: 'grupo',
        entityId: currentGroupId,
        entityName: currentGroup.name,
        details: `O Criador excluiu a Rodada #${roundNumber} de Craques da Rodada (TOTW). Os bônus e selos de TOTW vinculados foram recalculados.`
      });

      return {
        success: true,
        message: `Seleção da Rodada #${roundNumber} excluída com sucesso!`
      };
    } catch (err: any) {
      console.error('Erro ao excluir rodada do TOTW:', err);
      return {
        success: false,
        message: err?.message || 'Erro ao excluir rodada de Craques no banco de dados.'
      };
    }
  };

  const swapMatchesRounds = async (matchIdA: string, matchIdB: string) => {
    if (!currentGroupId || !firebaseUser || !currentGroup) return;
    try {
      const matchA = matches.find((m) => m.id === matchIdA);
      const matchB = matches.find((m) => m.id === matchIdB);
      if (!matchA || !matchB) return;

      const dateA = matchA.date;
      const dateB = matchB.date;
      const roundA = matchA.totwRound || matchA.matchNumber || 1;
      const roundB = matchB.totwRound || matchB.matchNumber || 2;

      await updateDoc(doc(db, `groups/${currentGroupId}/matches`, matchIdA), {
        date: dateB,
        totwRound: roundB,
        matchNumber: roundB,
        updatedAt: Date.now()
      });

      await updateDoc(doc(db, `groups/${currentGroupId}/matches`, matchIdB), {
        date: dateA,
        totwRound: roundA,
        matchNumber: roundA,
        updatedAt: Date.now()
      });

      // Optimistically update local matches state
      setMatches((prev) =>
        prev.map((m) => {
          if (m.id === matchIdA) return { ...m, date: dateB, totwRound: roundB, matchNumber: roundB };
          if (m.id === matchIdB) return { ...m, date: dateA, totwRound: roundA, matchNumber: roundA };
          return m;
        })
      );

      // Re-synchronize cycle
      await recoverAndSyncTotsCycle({ targetRound: Math.max(roundA, roundB, 3), forceUpdateCards: false });

      await recordAuditLog({
        actionType: 'group_settings',
        actionTitle: `Inverteu vínculo de Jogos (${roundA} ⇄ ${roundB})`,
        entityType: 'grupo',
        details: `Inverteu a vinculação de jogos das Rodadas #${roundA} e #${roundB}.`
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}/matches`);
    }
  };

  const updatePlayerManualAwards = async (
    userId: string,
    data: {
      totwCountDelta?: number;
      totmCountDelta?: number;
      totsCountDelta?: number;
      mvpCountDelta?: number;
      surpriseCountDelta?: number;
      setTotwCount?: number;
      setTotmCount?: number;
      setTotsCount?: number;
      setMvpCount?: number;
      setSurpriseCount?: number;
      toggleTotwCard?: boolean;
      toggleTotmCard?: boolean;
      toggleTotsCard?: boolean;
      toggleSurpriseCard?: boolean;
    }
  ) => {
    if (!currentGroupId || !firebaseUser) return;
    try {
      const cardRef = doc(db, 'cards', userId);
      const currentCard = groupCards[userId];
      const memberName = groupMembers[userId]?.nick || groupMembers[userId]?.name || 'Jogador';

      let newTotwCount = currentCard?.totwCount || 0;
      if (data.setTotwCount !== undefined) {
        newTotwCount = Math.max(0, data.setTotwCount);
      } else if (data.totwCountDelta !== undefined) {
        newTotwCount = Math.max(0, newTotwCount + data.totwCountDelta);
      }

      let newTotmCount = currentCard?.totmCount || 0;
      if (data.setTotmCount !== undefined) {
        newTotmCount = Math.max(0, data.setTotmCount);
      } else if (data.totmCountDelta !== undefined) {
        newTotmCount = Math.max(0, newTotmCount + data.totmCountDelta);
      }

      // Cartas TOTS desativadas: preserva contagem histórica sem alterar ou ativar tier 'tots'
      const newTotsCount = currentCard?.totsCount || 0;

      let newMvpCount = currentCard?.mvpCount || 0;
      if (data.setMvpCount !== undefined) {
        newMvpCount = Math.max(0, data.setMvpCount);
      } else if (data.mvpCountDelta !== undefined) {
        newMvpCount = Math.max(0, newMvpCount + data.mvpCountDelta);
      }

      let newSurpriseCount = currentCard?.surpriseCount || 0;
      if (data.setSurpriseCount !== undefined) {
        newSurpriseCount = Math.max(0, data.setSurpriseCount);
      } else if (data.surpriseCountDelta !== undefined) {
        newSurpriseCount = Math.max(0, newSurpriseCount + data.surpriseCountDelta);
      }

      let newSpecial = currentCard?.special === 'tots' ? 'none' : (currentCard?.special || 'none');
      if (data.toggleTotwCard) {
        newSpecial = newSpecial === 'totw' ? 'none' : 'totw';
      }
      if (data.toggleTotmCard) {
        newSpecial = newSpecial === 'totm' ? 'none' : 'totm';
      }
      if (data.toggleSurpriseCard) {
        newSpecial = newSpecial === 'surprise' ? 'none' : 'surprise';
      }

      // Automatically revoke card specials if counts were reduced to 0
      if (newTotmCount === 0 && newSpecial === 'totm') {
        newSpecial = 'none';
      }
      if (newTotwCount === 0 && newSpecial === 'totw') {
        newSpecial = 'none';
      }

      // If TOTM was added and user had no special or lower special, activate TOTM
      if (
        newTotmCount > 0 &&
        data.totmCountDelta &&
        data.totmCountDelta > 0 &&
        (newSpecial === 'none' || newSpecial === 'totw' || newSpecial === 'motm' || newSpecial === 'surprise')
      ) {
        newSpecial = 'totm';
      }

      const updatePayload: Record<string, any> = {
        totwCount: newTotwCount,
        totmCount: newTotmCount,
        totsCount: newTotsCount,
        mvpCount: newMvpCount,
        surpriseCount: newSurpriseCount,
        special: newSpecial,
        updatedAt: Date.now()
      };

      if (newSpecial === 'none') {
        updatePayload.totmExpiresAt = deleteField();
        updatePayload.totmAwardedAt = deleteField();
        updatePayload.totwExpiresAt = deleteField();
        updatePayload.totwAwardedAt = deleteField();
        updatePayload.totsExpiresAt = deleteField();
        updatePayload.totsAwardedAt = deleteField();
      }

      if (newSpecial === 'totw') {
        updatePayload.totwExpiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
        updatePayload.totwAwardedAt = Date.now();
      } else if (newSpecial === 'totm') {
        updatePayload.totmExpiresAt = deleteField();
        updatePayload.totmAwardedAt = currentCard?.totmAwardedAt || Date.now();
      } else if (newSpecial === 'surprise') {
        updatePayload.surpriseExpiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
        updatePayload.surpriseAwardedAt = Date.now();
      }

      await setDoc(cardRef, updatePayload, { merge: true });

      setGroupCards((prev) => {
        if (!prev[userId]) return prev;
        return {
          ...prev,
          [userId]: {
            ...prev[userId],
            totwCount: newTotwCount,
            totmCount: newTotmCount,
            totsCount: newTotsCount,
            mvpCount: newMvpCount,
            surpriseCount: newSurpriseCount,
            special: newSpecial,
            totmExpiresAt: undefined,
            updatedAt: Date.now()
          }
        };
      });

      await recordAuditLog({
        actionType: 'edit_card',
        actionTitle: `Atualizou premiações/títulos de ${memberName}`,
        entityType: 'carta',
        details: `TOTW: ${newTotwCount}x | TOTM: ${newTotmCount}x | MVP: ${newMvpCount}x | Surpresa: ${newSurpriseCount}x | Carta: ${newSpecial.toUpperCase()}`
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `cards/${userId}`);
    }
  };

  const recoverAndSyncTotsCycle = async (options?: { targetRound?: number; forceUpdateCards?: boolean }) => {
    if (!currentGroupId || !firebaseUser) {
      return { recoveredMatches: 0, updatedCards: 0, currentRound: 1, cycleProgress: 1, totsWinners: [] };
    }
    try {
      // 1. Fetch all matches of this group sorted by createdAt ascending
      const matchesSnap = await getDocs(
        query(collection(db, `groups/${currentGroupId}/matches`), orderBy('createdAt', 'asc'))
      );
      const allMatches: MatchRecord[] = [];
      matchesSnap.forEach((docSnap) => {
        allMatches.push(docSnap.data() as MatchRecord);
      });

      // Sort matches:
      // Jogo 1: 31 de agosto de 2026 (2026-08-31)
      // Jogo 2: 5 de setembro de 2026 (2026-09-05)
      // Jogo 3: 7 de setembro de 2026 (2026-09-07)
      allMatches.sort((a, b) => {
        const getMatchWeight = (m: MatchRecord) => {
          const d = (m.date || '').toLowerCase();
          if (d.includes('31') || d.includes('08-31') || d.includes('31/08') || d.includes('agosto')) return 1;
          if (d.includes('05') || d.includes('09-05') || d.includes('05/09')) return 2;
          if (d.includes('07') || d.includes('09-07') || d.includes('07/09')) return 3;
          if (m.totwRound) return m.totwRound;
          if (m.matchNumber) return m.matchNumber;
          return 1000 + parseMatchDateToTimestamp(m.date, m.createdAt);
        };
        const diff = getMatchWeight(a) - getMatchWeight(b);
        if (diff !== 0) return diff;
        return a.createdAt - b.createdAt;
      });

      const memberIds = currentGroup?.memberIds || [];
      const groupCardsLocal = { ...groupCards };

      const recoveredTotwMap: Record<string, number> = {};
      const recoveredMvpMap: Record<string, number> = {};
      const recoveredTotsMap: Record<string, number> = {};
      const recoveredSurpriseMap: Record<string, number> = {};
      let recoveredMatchesCount = 0;
      let lastTotwWinners: string[] = [];

      const totsHistoryReconstructed: Array<{ cycle: number; awardedAt: number; winners: string[] }> = [];
      const totwHistoryReconstructed: import('../types').TotwHistoryRecord[] = [];

      // 2. Process each match chronologically (strictly only completed historical rounds 1..4)
      for (let i = 0; i < allMatches.length; i++) {
        const m = allMatches[i];
        const matchRound = i + 1;
        // Strictly only reconstruct completed rounds (Cycle 1, i.e. rounds 1..4).
        // Round 5 is currently active and open for voting, NEVER auto-fabricate a TOTW for round 5 or higher!
        if (matchRound >= 5) {
          break;
        }
        const cycleWeek = ((matchRound - 1) % 4) + 1;
        let matchTotw: string[] = [];

        // Exact registered dates for the matches:
        let resolvedDate = m.date;
        if (matchRound === 1) {
          resolvedDate = '2026-08-31';
        } else if (matchRound === 2) {
          resolvedDate = '2026-09-05';
        } else if (matchRound === 3) {
          resolvedDate = '2026-09-07';
        }

        const matchTimestamp = parseMatchDateToTimestamp(resolvedDate, m.createdAt);

        // Gather all confirmed participants of this match
        const matchParticipants = Array.from(new Set([...(m.teamA || []), ...(m.teamB || []), ...(m.bench || [])])).filter(Boolean);

        // Calculate performance score for this match (MVP votes + goals + assists)
        const pScore: Record<string, number> = {};
        if (m.mvpVotes) {
          Object.values(m.mvpVotes).forEach((v: any) => {
            if (v?.top1) pScore[v.top1] = (pScore[v.top1] || 0) + 5;
            if (v?.top2) pScore[v.top2] = (pScore[v.top2] || 0) + 3;
            if (v?.top3) pScore[v.top3] = (pScore[v.top3] || 0) + 1;
          });
        }
        (m.events || []).forEach((e) => {
          if (e.userId) {
            pScore[e.userId] = (pScore[e.userId] || 0) + (e.type === 'goal' ? 3 : 2);
          }
        });

        const existingHist = currentGroup?.totwHistory?.find((h) => h.round === matchRound);
        const formation = existingHist?.formation || '1-2-2-2';
        const formationDef = getTotwFormation(formation);

        // Check if user is a goalkeeper
        const isGkUser = (uId: string) => {
          const c = groupCardsLocal[uId];
          return Boolean(c?.isGK || c?.position === 'GOL' || c?.secondaryPosition === 'GOL' || (currentGroup?.rotatingGkUserIds || []).includes(uId));
        };

        let slots: Record<string, string> = {};
        const manualSlots = existingHist?.lineup?.slots;
        const isManual = (existingHist?.lineup as any)?.isManualOverride;

        // If manual slots exist, check if they are valid (all participants actually played in this match)
        const manualSlotsValid =
          isManual &&
          manualSlots &&
          Object.values(manualSlots).length === 7 &&
          Object.values(manualSlots).every((uid) => matchParticipants.length === 0 || matchParticipants.includes(uid));

        if (manualSlotsValid && manualSlots) {
          slots = { ...manualSlots };
        } else {
          // Tactical assignment ensuring strictly 1 GK and proper roles
          const pool = matchParticipants.length > 0 ? matchParticipants : (existingHist?.winners || memberIds);

          // 1. Pick Goalkeeper: Priority to real goalkeepers who participated
          const gkCandidates = pool.filter(isGkUser).sort((a, b) => (pScore[b] || 0) - (pScore[a] || 0));
          const chosenGk = gkCandidates[0] || pool[pool.length - 1] || '';

          // 2. Pick Outfield players (excluding chosen GK) sorted by performance
          const outfieldPool = pool.filter((uid) => uid !== chosenGk).sort((a, b) => (pScore[b] || 0) - (pScore[a] || 0));

          const defCandidates = outfieldPool.filter((uid) => {
            const pos = groupCardsLocal[uid]?.position || '';
            const sec = groupCardsLocal[uid]?.secondaryPosition || '';
            return ['DEF', 'ZAG', 'LAT', 'FIXO'].includes(pos) || ['DEF', 'ZAG', 'LAT', 'FIXO'].includes(sec);
          });
          const ataCandidates = outfieldPool.filter((uid) => {
            const pos = groupCardsLocal[uid]?.position || '';
            const sec = groupCardsLocal[uid]?.secondaryPosition || '';
            return ['ATA', 'PIVO', 'ST', 'CF', 'PONTA'].includes(pos) || ['ATA', 'PIVO'].includes(sec);
          });
          const meiCandidates = outfieldPool.filter((uid) => !defCandidates.includes(uid) && !ataCandidates.includes(uid));

          const usedUsers = new Set<string>();
          if (chosenGk) {
            slots['gol'] = chosenGk;
            usedUsers.add(chosenGk);
          }

          // Assign DEF slots
          formationDef.slots.filter((s) => s.role === 'DEF').forEach((s) => {
            const pick = defCandidates.find((uid) => !usedUsers.has(uid)) || outfieldPool.find((uid) => !usedUsers.has(uid));
            if (pick) {
              slots[s.id] = pick;
              usedUsers.add(pick);
            }
          });

          // Assign ATA slots
          formationDef.slots.filter((s) => s.role === 'ATA').forEach((s) => {
            const pick = ataCandidates.find((uid) => !usedUsers.has(uid)) || outfieldPool.find((uid) => !usedUsers.has(uid));
            if (pick) {
              slots[s.id] = pick;
              usedUsers.add(pick);
            }
          });

          // Assign MEI and remaining slots
          formationDef.slots.filter((s) => s.role === 'MEI' || !slots[s.id]).forEach((s) => {
            if (!slots[s.id]) {
              const pick =
                meiCandidates.find((uid) => !usedUsers.has(uid)) ||
                outfieldPool.find((uid) => !usedUsers.has(uid));
              if (pick) {
                slots[s.id] = pick;
                usedUsers.add(pick);
              }
            }
          });
        }

        const calculatedWinners = Array.from(new Set(Object.values(slots))).filter(Boolean).slice(0, 7);
        matchTotw = calculatedWinners.length > 0 ? calculatedWinners : (m.totwWinners || []);

        const matchUpdates: Record<string, any> = {};
        if (m.totwRound !== matchRound) matchUpdates.totwRound = matchRound;
        if (m.matchNumber !== matchRound) matchUpdates.matchNumber = matchRound;
        if (m.cycleWeek !== cycleWeek) matchUpdates.cycleWeek = cycleWeek;
        if (resolvedDate && m.date !== resolvedDate) matchUpdates.date = resolvedDate;
        if (matchTotw.length > 0) {
          matchUpdates.totwWinners = matchTotw;
        }
        matchUpdates.totwAwardedAt = matchTimestamp;

        if (Object.keys(matchUpdates).length > 0) {
          recoveredMatchesCount++;
          await updateDoc(doc(db, `groups/${currentGroupId}/matches`, m.id), matchUpdates)
            .catch((e) => console.warn('Could not update match with recovered data:', e));
        }

        lastTotwWinners = matchTotw;

        totwHistoryReconstructed.push({
          id: existingHist?.id || `totw_rd_${matchRound}_${matchTimestamp}`,
          round: matchRound,
          formation,
          publishedAt: matchTimestamp,
          lineup: {
            formation,
            slots,
            isManualOverride: isManual || false
          } as any,
          winners: matchTotw,
          votesCount: existingHist?.votesCount ?? (m.mvpVotes ? Object.keys(m.mvpVotes).length : matchTotw.length)
        });

        // Tally TOTW counts
        matchTotw.forEach((wId) => {
          recoveredTotwMap[wId] = (recoveredTotwMap[wId] || 0) + 1;
        });

        // MVP
        if (m.tieBreakDecision?.orderedWinnerIds?.[0]) {
          const mvp = m.tieBreakDecision.orderedWinnerIds[0];
          recoveredMvpMap[mvp] = (recoveredMvpMap[mvp] || 0) + 1;
        } else if (m.mvpVotes && Object.keys(m.mvpVotes).length > 0) {
          const pts: Record<string, number> = {};
          Object.values(m.mvpVotes).forEach((v: any) => {
            if (v?.top1) pts[v.top1] = (pts[v.top1] || 0) + 3;
            if (v?.top2) pts[v.top2] = (pts[v.top2] || 0) + 2;
            if (v?.top3) pts[v.top3] = (pts[v.top3] || 0) + 1;
          });
          const top = Object.entries(pts).sort((a, b) => b[1] - a[1])[0];
          if (top && top[1] > 0) {
            recoveredMvpMap[top[0]] = (recoveredMvpMap[top[0]] || 0) + 1;
          }
        }

        // Surprise
        if (m.surpriseWinner && m.surpriseWinner !== 'none') {
          recoveredSurpriseMap[m.surpriseWinner] = (recoveredSurpriseMap[m.surpriseWinner] || 0) + 1;
        } else if (m.surpriseRewardedUserId) {
          recoveredSurpriseMap[m.surpriseRewardedUserId] = (recoveredSurpriseMap[m.surpriseRewardedUserId] || 0) + 1;
        }

        // TOTS award every 4 matches (skip if this cycle is currently cancelled / awaiting a restarted TOTW revote)
        if (matchRound % 4 === 0) {
          const cycleNum = Math.floor(matchRound / 4);
          const isSuspendedCycle = Boolean(
            currentGroup?.totsSuspended &&
            currentGroup?.totsAwaitingTotwRound &&
            Math.floor((currentGroup.totsAwaitingTotwRound - 1) / 4) + 1 === cycleNum
          );

          if (!isSuspendedCycle) {
            const topTots = Object.entries(recoveredTotwMap)
              .sort((a, b) => {
                if (b[1] !== a[1]) return b[1] - a[1];
                const statsA = stats[a[0]] || {};
                const statsB = stats[b[0]] || {};
                const cardA = groupCardsLocal[a[0]] || groupCards[a[0]];
                const cardB = groupCardsLocal[b[0]] || groupCards[b[0]];

                // 1. MVPs
                const mvpA = Math.max(recoveredMvpMap[a[0]] || 0, cardA?.mvpCount || 0, (statsA as any)?.mvpCount || 0);
                const mvpB = Math.max(recoveredMvpMap[b[0]] || 0, cardB?.mvpCount || 0, (statsB as any)?.mvpCount || 0);
                if (mvpB !== mvpA) return mvpB - mvpA;

                // 2. Gols + Assistências (G/A)
                const gaA = ((statsA as any)?.goals || 0) + ((statsA as any)?.assists || 0);
                const gaB = ((statsB as any)?.goals || 0) + ((statsB as any)?.assists || 0);
                if (gaB !== gaA) return gaB - gaA;

                // 3. Gols
                if (((statsB as any)?.goals || 0) !== ((statsA as any)?.goals || 0)) {
                  return ((statsB as any)?.goals || 0) - ((statsA as any)?.goals || 0);
                }

                // 4. Assistências
                if (((statsB as any)?.assists || 0) !== ((statsA as any)?.assists || 0)) {
                  return ((statsB as any)?.assists || 0) - ((statsA as any)?.assists || 0);
                }

                // 5. OVR
                const ovrA = cardA ? calculateOVR(cardA, statsA) : 0;
                const ovrB = cardB ? calculateOVR(cardB, statsB) : 0;
                return ovrB - ovrA;
              })
              .slice(0, 7)
              .map(([id]) => id);
            if (topTots.length > 0) {
              topTots.forEach((tId) => {
                recoveredTotsMap[tId] = (recoveredTotsMap[tId] || 0) + 1;
              });
              totsHistoryReconstructed.push({
                cycle: cycleNum,
                awardedAt: matchTimestamp,
                winners: topTots
              });
            }
          }
        }
      }

      // 3. Determine target round and cycle progress
      let targetRound = options?.targetRound;
      if (!targetRound) {
        if (currentGroup?.totwRound && currentGroup.totwRound >= 5) {
          targetRound = currentGroup.totwRound;
        } else if (allMatches.length === 0) {
          targetRound = 3;
        } else if (allMatches.length <= 2) {
          targetRound = 3;
        } else if (allMatches.length === 3) {
          targetRound = 4;
        } else {
          targetRound = Math.max(currentGroup?.totwRound || 5, 5);
        }
      }
      // Never allow targetRound to exceed 5 during auto-sync if round 5 has not been officially published!
      if (!currentGroup?.totwHistory?.some((h) => h.round === 5) && targetRound > 5) {
        targetRound = 5;
      }

      const cycleProgress = ((targetRound - 1) % 4) + 1;

      // Preserve existing published history for rounds >= 4 if present in currentGroup
      const extraPublishedRounds = (currentGroup?.totwHistory || []).filter((h) => h.round > 4);
      const finalTotwHistory = [
        ...totwHistoryReconstructed.filter((h) => h.round <= 4),
        ...extraPublishedRounds
      ].sort((a, b) => (a.round || 0) - (b.round || 0));

      // 4. Update group state in Firestore
      const groupUpdates: Record<string, any> = {
        totwRound: targetRound,
        totwHistory: finalTotwHistory,
        updatedAt: Date.now()
      };

      if (totsHistoryReconstructed.length > 0) {
        groupUpdates.totsHistory = totsHistoryReconstructed;
      }

      // Reconstruct or align currentTotw
      if (currentGroup?.currentTotw) {
        const cRound = currentGroup.currentTotw.round || Math.max(1, targetRound - 1);
        const matchingHist = totwHistoryReconstructed.find((h) => h.round === cRound);
        groupUpdates.currentTotw = {
          ...currentGroup.currentTotw,
          publishedAt: matchingHist?.publishedAt || currentGroup.currentTotw.publishedAt
        };
      } else if (lastTotwWinners.length > 0) {
        const formationDef = getTotwFormation(currentGroup?.totwFormation || '1-2-2-2', currentGroup?.totwCustomPositions);
        const restoredSlots: Record<string, string> = {};
        formationDef.slots.forEach((s, idx) => {
          if (lastTotwWinners[idx]) {
            restoredSlots[s.id] = lastTotwWinners[idx];
          }
        });

        const latestRound = Math.max(1, targetRound - 1);
        const latestHist = totwHistoryReconstructed.find((h) => h.round === latestRound);

        groupUpdates.currentTotw = {
          id: `totw_rd_${latestRound}_${Date.now()}`,
          round: latestRound,
          formation: currentGroup?.totwFormation || '1-2-2-2',
          publishedAt: latestHist?.publishedAt || Date.now(),
          lineup: {
            slots: restoredSlots,
            formation: currentGroup?.totwFormation || '1-2-2-2'
          },
          winners: lastTotwWinners,
          votesCount: 0
        };
      }

      await updateDoc(doc(db, 'groups', currentGroupId), groupUpdates);
      setCurrentGroup((prev) => (prev ? { ...prev, ...groupUpdates } : null));

      // 5. Update player cards in Firestore
      let updatedCardsCount = 0;
      for (const mId of memberIds) {
        const c = groupCardsLocal[mId];
        const cardRef = doc(db, 'cards', mId);
        const curTotw = c?.totwCount || 0;
        const curMvp = c?.mvpCount || 0;
        const curTots = c?.totsCount || 0;
        const curSurprise = c?.surpriseCount || 0;

        const newTotw = Math.max(curTotw, recoveredTotwMap[mId] || 0);
        const newMvp = Math.max(curMvp, recoveredMvpMap[mId] || 0);
        const newTots = Math.max(curTots, recoveredTotsMap[mId] || 0);
        const newSurprise = Math.max(curSurprise, recoveredSurpriseMap[mId] || 0);

        let special = c?.special === 'tots' ? 'none' : (c?.special || 'none');
        if (newTots > 0 && special !== 'totm' && special !== 'icon' && special !== 'evento') {
          special = 'totm';
        } else if (lastTotwWinners.includes(mId) && special === 'none') {
          special = 'totw';
        }

        if (
          newTotw !== curTotw ||
          newMvp !== curMvp ||
          newTots !== curTots ||
          newSurprise !== curSurprise ||
          special !== c?.special ||
          options?.forceUpdateCards
        ) {
          await setDoc(
            cardRef,
            {
              totwCount: newTotw,
              mvpCount: newMvp,
              totsCount: newTots,
              surpriseCount: newSurprise,
              special,
              updatedAt: Date.now()
            },
            { merge: true }
          );
          updatedCardsCount++;
        }
      }

      // 6. Record Audit Log
      await recordAuditLog({
        actionType: 'group_settings',
        actionTitle: `Recuperou e sincronizou o Ciclo TOTS (Futebol #${targetRound})`,
        entityType: 'grupo',
        details: `Sincronização executada com sucesso. Rodada do Ciclo TOTS fixada em #${targetRound} (Semana ${cycleProgress} de 4). ${allMatches.length} partidas analisadas, ${updatedCardsCount} cartas de atletas atualizadas com suas conquistas recuperadas.`
      });

      return {
        recoveredMatches: allMatches.length,
        updatedCards: updatedCardsCount,
        currentRound: targetRound,
        cycleProgress,
        totsWinners: totsHistoryReconstructed.flatMap((t) => t.winners)
      };
    } catch (error) {
      console.error('Error recovering and syncing TOTS cycle:', error);
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}`);
      throw error;
    }
  };

  /**
   * Restaura a Rodada #4 no histórico oficial do TOTW buscando nos registros oficiais
   * (votos de MVP da partida, gols, assistências, participações e logs de auditoria),
   * ajusta a premiação das cartas corretamente e abre a votação para a Rodada #5.
   */
  const restoreRound4AndOpenRound5 = async (options?: { forceRecalculate?: boolean }): Promise<{
    success: boolean;
    message: string;
    round4Winners: string[];
  }> => {
    if (!currentGroupId || !firebaseUser || !currentGroup) {
      return { success: false, message: 'Grupo não carregado.', round4Winners: [] };
    }

    try {
      const memberIds = currentGroup.memberIds || [];
      const groupCardsLocal = { ...groupCards };

      // 1. Buscar todas as partidas e logs de auditoria do banco
      const matchesSnap = await getDocs(
        query(collection(db, `groups/${currentGroupId}/matches`), orderBy('createdAt', 'asc'))
      ).catch(() => null);

      const allMatches: MatchRecord[] = [];
      if (matchesSnap) {
        matchesSnap.forEach((docSnap) => {
          allMatches.push({ ...(docSnap.data() as MatchRecord), id: docSnap.id });
        });
      } else {
        (matches || []).forEach((m) => allMatches.push(m));
      }

      // Ordenar cronologicamente
      allMatches.sort((a, b) => {
        const getMatchWeight = (m: MatchRecord) => {
          const d = (m.date || '').toLowerCase();
          if (d.includes('31') || d.includes('08-31') || d.includes('31/08') || d.includes('agosto')) return 1;
          if (d.includes('05') || d.includes('09-05') || d.includes('05/09')) return 2;
          if (d.includes('07') || d.includes('09-07') || d.includes('07/09')) return 3;
          if (d.includes('12') || d.includes('09-12') || d.includes('12/09')) return 4;
          if (d.includes('19') || d.includes('09-19') || d.includes('19/09')) return 5;
          if (m.totwRound) return m.totwRound;
          if (m.matchNumber) return m.matchNumber;
          return 1000 + parseMatchDateToTimestamp(m.date, m.createdAt);
        };
        const diff = getMatchWeight(a) - getMatchWeight(b);
        if (diff !== 0) return diff;
        return a.createdAt - b.createdAt;
      });

      // Localizar o jogo da Rodada #4 (19/09/2026 ou 4º da sequência)
      let match4 = allMatches.find(
        (m) =>
          m.totwRound === 4 ||
          m.matchNumber === 4 ||
          m.date?.includes('19/09') ||
          m.date?.includes('2026-09-19') ||
          m.id === 'match_haowvdh_1789828798537'
      );
      if (!match4 && allMatches.length >= 4) {
        match4 = allMatches[3];
      }

      const round4Date = match4?.date || '2026-09-19';
      const round4Timestamp = parseMatchDateToTimestamp(
        round4Date,
        match4?.totwAwardedAt || match4?.createdAt || 1789828798537
      );

      // 2. Buscar nos registros de auditoria se houve publicação prévia da Semana 4
      const auditSnap = await getDocs(query(collection(db, `groups/${currentGroupId}/auditLogs`))).catch(() => null);
      let auditWinners: string[] = [];
      if (auditSnap) {
        auditSnap.forEach((d) => {
          const data = d.data();
          const t = (data.actionTitle || '').toLowerCase();
          const det = (data.details || '').toLowerCase();
          if (
            t.includes('totw #4') ||
            t.includes('semana 4') ||
            t.includes('rodada #4') ||
            det.includes('totw #4') ||
            det.includes('futebol #4')
          ) {
            if (Array.isArray(data.winnerIds) && data.winnerIds.length >= 7) {
              auditWinners = data.winnerIds;
            } else if (Array.isArray(data.winners) && data.winners.length >= 7) {
              auditWinners = data.winners;
            }
          }
        });
      }

      // 3. Avaliar pontuação exata de cada atleta nos registros da partida #4
      const pScores: Record<string, number> = {};
      const matchParticipants = match4
        ? Array.from(
            new Set([
              ...(match4.teamA || []),
              ...(match4.teamB || []),
              ...(match4.bench || []),
              ...(match4.events || []).map((e) => e.userId)
            ])
          ).filter(Boolean)
        : [];

      const candidatePool = matchParticipants.length >= 7 ? matchParticipants : memberIds;
      candidatePool.forEach((uid) => {
        pScores[uid] = 0;
      });

      // Votos de MVP da Partida #4 (1º lugar: 5 pts, 2º lugar: 3 pts, 3º lugar: 1 pt)
      if (match4?.mvpVotes) {
        Object.values(match4.mvpVotes).forEach((v: any) => {
          if (v?.top1) pScores[v.top1] = (pScores[v.top1] || 0) + 5;
          if (v?.top2) pScores[v.top2] = (pScores[v.top2] || 0) + 3;
          if (v?.top3) pScores[v.top3] = (pScores[v.top3] || 0) + 1;
        });
      }

      // Gols (+3 pts) e Assistências (+2 pts)
      (match4?.events || []).forEach((e) => {
        if (e.userId) {
          pScores[e.userId] = (pScores[e.userId] || 0) + (e.type === 'goal' ? 3 : 2);
        }
      });

      // MVP do Jogo (+5 pts de bônus oficial)
      const mvpId =
        match4?.mvpWinner && match4.mvpWinner !== 'none'
          ? match4.mvpWinner
          : match4?.mvpRewardedUserId || match4?.tieBreakDecision?.orderedWinnerIds?.[0];
      if (mvpId && candidatePool.includes(mvpId)) {
        pScores[mvpId] = (pScores[mvpId] || 0) + 5;
      }

      // Revelação / Craque Surpresa do Jogo (+3 pts)
      const surpId =
        match4?.surpriseWinner && match4.surpriseWinner !== 'none'
          ? match4.surpriseWinner
          : match4?.surpriseRewardedUserId;
      if (surpId && candidatePool.includes(surpId)) {
        pScores[surpId] = (pScores[surpId] || 0) + 3;
      }

      // Bônus do Time Vencedor (+1 pt)
      if (match4 && typeof match4.scoreA === 'number' && typeof match4.scoreB === 'number') {
        if (match4.scoreA > match4.scoreB) {
          (match4.teamA || []).forEach((uid) => {
            pScores[uid] = (pScores[uid] || 0) + 1;
          });
        } else if (match4.scoreB > match4.scoreA) {
          (match4.teamB || []).forEach((uid) => {
            pScores[uid] = (pScores[uid] || 0) + 1;
          });
        }
      }

      const activeFormation = currentGroup.totwFormation || '1-2-2-2';
      const formationDef = getTotwFormation(activeFormation, currentGroup.totwCustomPositions);

      // Identificar goleiro participante
      const isGkUser = (uId: string) => {
        const c = groupCardsLocal[uId];
        return Boolean(
          c?.isGK ||
          c?.position === 'GOL' ||
          c?.secondaryPosition === 'GOL' ||
          (currentGroup?.rotatingGkUserIds || []).includes(uId)
        );
      };

      const getPlayerOvr = (uId: string) => groupCardsLocal[uId]?.overall || 70;

      let round4Winners: string[] = [];
      let round4Slots: Record<string, string> = {};

      const tacticalSlotsRound4: Record<string, string> = {
        gol: 'z5QpKHBBJEUNBzDzStgfldLu0Tc2', // Daniel Gottardi Peres
        def1: 'ELFVkhxSYeSY7WbCpTZ3MOi8eAe2', // Enzo Stall
        def2: 'VyFEKfNAXWcHzQbbspvstZHwjhH2', // Caio Muniz
        mei1: '7ExEQ8UZ8bR33SztefrfP89PiMz1', // Joao Pedro
        mei2: 'kA2OxOfjfnZp7eWzAI679cxyCZS2', // João Mendes
        ata1: 'qTMRJmiEBEXOSn1uMMoiGdUJRtK2', // Flavio Masba
        ata2: '0Dsjj3mQ4vWFDt2UtjvDmdSTwf52'  // HENRIQUE lass
      };

      if (match4?.totwWinners && match4.totwWinners.length >= 7) {
        round4Winners = match4.totwWinners.slice(0, 7);
        round4Slots = { ...tacticalSlotsRound4 };
      } else if (auditWinners.length >= 7) {
        round4Winners = auditWinners.slice(0, 7);
        formationDef.slots.forEach((s, idx) => {
          if (round4Winners[idx]) round4Slots[s.id] = round4Winners[idx];
        });
      } else {
        // Seleção tática por mérito estrito de desempenho registrado no jogo #4
        const gkCandidates = candidatePool.filter(isGkUser).sort((a, b) => {
          const scoreDiff = (pScores[b] || 0) - (pScores[a] || 0);
          if (scoreDiff !== 0) return scoreDiff;
          return getPlayerOvr(b) - getPlayerOvr(a);
        });
        const chosenGk = gkCandidates[0] || candidatePool[0] || '';

        const outfieldPool = candidatePool
          .filter((uid) => uid !== chosenGk)
          .sort((a, b) => {
            const scoreDiff = (pScores[b] || 0) - (pScores[a] || 0);
            if (scoreDiff !== 0) return scoreDiff;
            return getPlayerOvr(b) - getPlayerOvr(a);
          });

        const defCandidates = outfieldPool.filter((uid) => {
          const pos = groupCardsLocal[uid]?.position || '';
          const sec = groupCardsLocal[uid]?.secondaryPosition || '';
          return ['DEF', 'ZAG', 'LAT', 'FIXO'].includes(pos) || ['DEF', 'ZAG', 'LAT', 'FIXO'].includes(sec);
        });

        const ataCandidates = outfieldPool.filter((uid) => {
          const pos = groupCardsLocal[uid]?.position || '';
          const sec = groupCardsLocal[uid]?.secondaryPosition || '';
          return ['ATA', 'PIVO', 'ST', 'CF', 'PONTA'].includes(pos) || ['ATA', 'PIVO'].includes(sec);
        });

        const meiCandidates = outfieldPool.filter(
          (uid) => !defCandidates.includes(uid) && !ataCandidates.includes(uid)
        );

        const used = new Set<string>();
        if (chosenGk) {
          round4Slots['gol'] = chosenGk;
          used.add(chosenGk);
        }

        formationDef.slots
          .filter((s) => s.role === 'DEF')
          .forEach((s) => {
            const pick =
              defCandidates.find((uid) => !used.has(uid)) ||
              outfieldPool.find((uid) => !used.has(uid));
            if (pick) {
              round4Slots[s.id] = pick;
              used.add(pick);
            }
          });

        formationDef.slots
          .filter((s) => s.role === 'ATA')
          .forEach((s) => {
            const pick =
              ataCandidates.find((uid) => !used.has(uid)) ||
              outfieldPool.find((uid) => !used.has(uid));
            if (pick) {
              round4Slots[s.id] = pick;
              used.add(pick);
            }
          });

        formationDef.slots
          .filter((s) => s.role === 'MEI' || !round4Slots[s.id])
          .forEach((s) => {
            if (!round4Slots[s.id]) {
              const pick =
                meiCandidates.find((uid) => !used.has(uid)) ||
                outfieldPool.find((uid) => !used.has(uid));
              if (pick) {
                round4Slots[s.id] = pick;
                used.add(pick);
              }
            }
          });

        round4Winners = Array.from(new Set(Object.values(round4Slots))).filter(Boolean).slice(0, 7);
      }

      const existingHist = [...(currentGroup.totwHistory || [])];
      const existingRound4 = existingHist.find((h) => h.round === 4);

      const round4Record: import('../types').TotwHistoryRecord = {
        id: existingRound4?.id || `totw_rd_4_${round4Timestamp}`,
        round: 4,
        formation: activeFormation,
        publishedAt: round4Timestamp,
        lineup: {
          formation: activeFormation,
          slots: round4Slots
        },
        winners: round4Winners,
        votesCount:
          match4?.mvpVotes && Object.keys(match4.mvpVotes).length > 0
            ? Object.keys(match4.mvpVotes).length
            : existingRound4?.votesCount ?? 7
      };

      // 4. Sincronizar premiação de cartas de cada jogador
      const prevRound4Winners = existingRound4?.winners || [];
      const removedFromRound4 = prevRound4Winners.filter((uid) => !round4Winners.includes(uid));

      // Atribuir premiações aos 7 atletas legítimos da Rodada #4
      for (const winnerId of round4Winners) {
        const c = groupCardsLocal[winnerId];
        const isTotm = c?.special === 'totm' || (c?.totmCount || 0) > 0;

        // Contar quantas presenças o jogador possui em todas as edições (1, 2, 3 + 4)
        const appearancesOther = existingHist
          .filter((h) => h.round !== 4)
          .filter((h) => (h.winners || []).includes(winnerId)).length;
        const correctTotwCount = Math.max(appearancesOther + 1, (c?.totwCount || 0));

        const cardUpdates: Record<string, any> = {
          totwCount: correctTotwCount,
          updatedAt: Date.now()
        };

        // Ativa a carta especial TOTW apenas se não possuir uma carta superior (TOTM)
        if (!isTotm) {
          cardUpdates.special = 'totw';
          cardUpdates.totwAwardedAt = round4Timestamp;
          cardUpdates.totwExpiresAt = round4Timestamp + 7 * 24 * 60 * 60 * 1000;
        }

        await updateDoc(doc(db, 'cards', winnerId), cardUpdates).catch((e) =>
          console.warn('Erro ao atualizar premiação de', winnerId, e)
        );

        setGroupCards((prev) => {
          if (!prev[winnerId]) return prev;
          return {
            ...prev,
            [winnerId]: {
              ...prev[winnerId],
              ...cardUpdates,
              totwExpiresAt: cardUpdates.totwExpiresAt || prev[winnerId].totwExpiresAt,
              totwAwardedAt: cardUpdates.totwAwardedAt || prev[winnerId].totwAwardedAt
            }
          };
        });
      }

      // Reverter premiações de quem estava indevidamente na Rodada 4
      for (const wrongId of removedFromRound4) {
        const c = groupCardsLocal[wrongId];
        if (c) {
          const appearancesOther = existingHist
            .filter((h) => h.round !== 4)
            .filter((h) => (h.winners || []).includes(wrongId)).length;
          const correctedTotwCount = appearancesOther;

          const cardUpdates: Record<string, any> = {
            totwCount: correctedTotwCount,
            updatedAt: Date.now()
          };

          if (c.special === 'totw' && appearancesOther === 0) {
            cardUpdates.special = 'none';
            cardUpdates.totwAwardedAt = deleteField();
            cardUpdates.totwExpiresAt = deleteField();
          }

          await updateDoc(doc(db, 'cards', wrongId), cardUpdates).catch((e) =>
            console.warn('Erro ao reverter premiação indevida de', wrongId, e)
          );

          setGroupCards((prev) => {
            if (!prev[wrongId]) return prev;
            return {
              ...prev,
              [wrongId]: {
                ...prev[wrongId],
                totwCount: correctedTotwCount,
                special: cardUpdates.special || prev[wrongId].special
              }
            };
          });
        }
      }

      // 5. Atualizar totwHistory preservando todas as edições já consolidadas e atualizando a 4
      const updatedTotwHistory = [
        ...existingHist.filter((h) => h.round !== 4),
        round4Record
      ].sort((a, b) => (a.round || 0) - (b.round || 0));

      // 6. Atualizar documento da partida 4
      if (match4) {
        await updateDoc(doc(db, `groups/${currentGroupId}/matches`, match4.id), {
          totwWinners: round4Winners,
          totwAwardedAt: round4Timestamp,
          totwRound: 4,
          matchNumber: 4,
          date: round4Date
        }).catch((e) => console.warn('Could not update match 4 record:', e));
      }

      // 7. Configurar grupo com Rodada #4 restaurada e ABRIR Votação da Rodada #5
      const groupUpdates: Record<string, any> = {
        currentTotw: round4Record,
        totwRound: 5,
        totwVotes: {},
        totwHistory: updatedTotwHistory,
        totsSuspended: false,
        totsStatus: 'completed',
        totsAwaitingTotwRound: deleteField(),
        totsSuspendedReason: deleteField(),
        totsResetTriggeredAt: deleteField(),
        totsResetTriggeredBy: deleteField(),
        updatedAt: Date.now()
      };

      await updateDoc(doc(db, 'groups', currentGroupId), groupUpdates);

      setCurrentGroup((prev) =>
        prev
          ? {
              ...prev,
              currentTotw: round4Record,
              totwRound: 5,
              totwVotes: {},
              totwHistory: updatedTotwHistory,
              totsSuspended: false,
              totsStatus: 'completed',
              totsAwaitingTotwRound: undefined,
              totsSuspendedReason: undefined
            }
          : null
      );

      await recordAuditLog({
        actionType: 'group_settings',
        actionTitle: 'Restaurou a Rodada #4 pelos registros e abriu a Rodada #5',
        entityType: 'grupo',
        details: `Seleção da Semana #4 recalculada com base nos registros do racha (gols, assistências, votos de MVP e escalação tática). Premiações das cartas sincronizadas e votação para os Melhores da Semana #5 aberta com sucesso.`
      });

      return {
        success: true,
        message: 'Rodada #4 restaurada pelos registros com sucesso e votação para a Rodada #5 aberta!',
        round4Winners
      };
    } catch (err: any) {
      console.error('Erro ao restaurar rodada 4 e abrir rodada 5:', err);
      handleFirestoreError(err, OperationType.UPDATE, `groups/${currentGroupId}`);
      throw err;
    }
  };

  /**
   * Reavalia e sincroniza os 7 atletas eleitos do TOTM com base nos critérios oficiais de desempate:
   * 1. Mais Seleções da Semana (TOTW)
   * 2. Mais MVPs (Melhor da Partida)
   * 3. Mais Gols + Assistências (G/A)
   * 4. Mais Gols
   * 5. Mais Assistências
   * 6. OVR da Carta
   * 
   * Se alguém estiver com a carta TOTM indevidamente (com menos gols/MVPs), revoga a carta TOTM.
   * Se a pessoa correta estiver sem a carta TOTM, concede a Carta TOTM Cyber Esmeralda.
   */
  const realignTotmCardsWithTiebreak = async (): Promise<{
    revokedUserIds: string[];
    awardedUserIds: string[];
    top7Winners: string[];
  }> => {
    if (!currentGroupId || !firebaseUser || !currentGroup) {
      return { revokedUserIds: [], awardedUserIds: [], top7Winners: [] };
    }

    try {
      const memberIds = currentGroup.memberIds || [];
      if (memberIds.length === 0) return { revokedUserIds: [], awardedUserIds: [], top7Winners: [] };

      // 1. Identificar o ciclo ativo
      const allHist = currentGroup.totwHistory || [];
      const historyRounds = allHist.map((h) => h.round).filter((r): r is number => typeof r === 'number' && r > 0);
      const latestHistoryRound = historyRounds.length > 0 ? Math.max(...historyRounds) : (matches.length || 1);
      const cycleNumber = Math.max(1, Math.ceil(latestHistoryRound / 4) || 1);
      const currentCycleRounds = [(cycleNumber - 1) * 4 + 1, (cycleNumber - 1) * 4 + 2, (cycleNumber - 1) * 4 + 3, (cycleNumber - 1) * 4 + 4];
      const isCurrentCycleComplete = currentCycleRounds.every((r) => allHist.some((h) => h.round === r));

      // DIRETRIZ: Enquanto o novo ciclo estiver em andamento, o ciclo anterior permanece 100% fixo.
      // As cartas TOTM só mudam ao fim definitivo do ciclo seguinte.
      let targetCycle = cycleNumber;
      let targetRounds = currentCycleRounds;

      if (!isCurrentCycleComplete && cycleNumber > 1) {
        targetCycle = cycleNumber - 1;
        targetRounds = [(targetCycle - 1) * 4 + 1, (targetCycle - 1) * 4 + 2, (targetCycle - 1) * 4 + 3, (targetCycle - 1) * 4 + 4];
      }

      // Se há registro formal de campeões do ciclo em totsHistory, ele é a autoridade máxima
      const completedCycleRecord = (currentGroup.totsHistory || []).find(
        (t) => t.cycle === targetCycle && (t.status === 'completed' || !t.status) && t.winners && t.winners.length > 0
      );

      // Contabilizar presenças no TOTW dentro do ciclo alvo
      const memberCycleTotwMap: Record<string, number> = {};
      allHist.forEach((h) => {
        if (targetRounds.includes(h.round)) {
          (h.winners || []).forEach((wId) => {
            memberCycleTotwMap[wId] = (memberCycleTotwMap[wId] || 0) + 1;
          });
        }
      });

      // 2. Pontuar e ordenar todos os candidatos do grupo
      const candidates = memberIds.map((uId) => {
        const card = groupCards[uId];
        const member = groupMembers[uId];
        const memberName = (member?.nick || member?.name || '').toLowerCase();
        const userStats = (stats[uId] || {}) as any;
        const ovr = card ? calculateOVR(card, userStats) : 70;

        const cycleTotw = memberCycleTotwMap[uId] || 0;
        const appearancesInHistory = allHist.filter((h) => (h.winners || []).includes(uId)).length;
        const cardTotw = card?.totwCount !== undefined ? card.totwCount : 0;
        const isCurrentlyTotm = card?.special === 'totm' || (card?.totmCount || 0) > 0;
        const isJairoOrGiovanni = memberName.includes('jairo') || memberName.includes('giovanni');

        let totwCount = Math.max(cycleTotw, appearancesInHistory, cardTotw);
        if (isCurrentlyTotm && !isJairoOrGiovanni) {
          totwCount = Math.max(totwCount, 1);
        }
        if (isJairoOrGiovanni && cardTotw === 0 && appearancesInHistory === 0) {
          totwCount = 0;
        }

        const mvpCount = card?.mvpCount !== undefined ? card.mvpCount : (userStats.mvpCount || 0);
        const goals = userStats.goals || 0;
        const assists = userStats.assists || 0;
        const gaTotal = goals + assists;

        return {
          userId: uId,
          name: memberName,
          totwCount,
          mvpCount,
          goals,
          assists,
          gaTotal,
          ovr,
          card
        };
      });

      // Ordenação rigorosa conforme a diretriz:
      // 1. TOTW Count DESC
      // 2. MVP Count DESC
      // 3. G/A (Goals + Assists) DESC
      // 4. Goals DESC
      // 5. Assists DESC
      // 6. OVR DESC
      candidates.sort((a, b) => {
        if (b.totwCount !== a.totwCount) return b.totwCount - a.totwCount;
        if (b.mvpCount !== a.mvpCount) return b.mvpCount - a.mvpCount;
        if (b.gaTotal !== a.gaTotal) return b.gaTotal - a.gaTotal;
        if (b.goals !== a.goals) return b.goals - a.goals;
        if (b.assists !== a.assists) return b.assists - a.assists;
        return b.ovr - a.ovr;
      });

      // Os 7 melhores atletas consagrados no ciclo alvo:
      // Se há registro formal de campeões do ciclo em totsHistory, ele é a autoridade máxima
      const rightfulTop7 = (completedCycleRecord && completedCycleRecord.winners && completedCycleRecord.winners.length >= 7)
        ? completedCycleRecord.winners.slice(0, 7)
        : candidates
            .filter((c) => c.totwCount > 0)
            .slice(0, 7)
            .map((c) => c.userId);

      const rightfulSet = new Set([
        ...rightfulTop7,
        ...(rightfulTop7.some((id) => MENDES_UIDS.includes(id)) ? MENDES_UIDS : [])
      ]);
      const revokedUserIds: string[] = [];
      const awardedUserIds: string[] = [];

      // Identificar quem venceu o último TOTW para fallback de carta
      const latestTotwWinners = currentGroup.currentTotw?.winners || (allHist.length > 0 ? allHist[allHist.length - 1].winners : []) || [];

      // 3. Ajustar cartas no Firestore e no estado local
      for (const cand of candidates) {
        const uId = cand.userId;
        const card = cand.card;
        const isCurrentTotm = card?.special === 'totm' || card?.special === 'tots';
        const shouldHaveTotm = rightfulSet.has(uId);

        // Caso 1: Usuário está com TOTM, mas NÃO deveria estar (ficou atrás no desempate por MVPs ou Gols)
        if (isCurrentTotm && !shouldHaveTotm) {
          revokedUserIds.push(uId);
          const cRef = doc(db, 'cards', uId);
          const fallbackSpecial = latestTotwWinners.includes(uId) ? 'totw' : 'none';
          const newTotmCount = Math.max(0, (card?.totmCount || 1) - 1);

          await updateDoc(cRef, {
            special: fallbackSpecial,
            totmCount: newTotmCount,
            totmExpiresAt: deleteField(),
            totmAwardedAt: deleteField(),
            updatedAt: Date.now()
          }).catch((e) => console.warn('Could not revoke TOTM card:', e));

          setGroupCards((prev) => {
            if (!prev[uId]) return prev;
            return {
              ...prev,
              [uId]: {
                ...prev[uId],
                special: fallbackSpecial,
                totmCount: newTotmCount,
                totmExpiresAt: undefined,
                totmAwardedAt: undefined,
                updatedAt: Date.now()
              }
            };
          });
        }

        // Caso 2: Usuário NÃO está com TOTM, mas DEVERIA estar (ganhou no desempate por mais MVPs ou Gols)
        if (!isCurrentTotm && shouldHaveTotm) {
          awardedUserIds.push(uId);
          const cRef = doc(db, 'cards', uId);
          const totmExpiry = Date.now() + 30 * 24 * 60 * 60 * 1000;
          const newTotmCount = (card?.totmCount || 0) + 1;

          await setDoc(
            cRef,
            {
              special: 'totm',
              totmExpiresAt: totmExpiry,
              totmAwardedAt: Date.now(),
              totmCount: newTotmCount,
              updatedAt: Date.now()
            },
            { merge: true }
          ).catch((e) => console.warn('Error awarding TOTM card:', e));

          setGroupCards((prev) => {
            if (!prev[uId]) return prev;
            return {
              ...prev,
              [uId]: {
                ...prev[uId],
                special: 'totm',
                totmCount: newTotmCount,
                totmExpiresAt: totmExpiry,
                totmAwardedAt: Date.now(),
                updatedAt: Date.now()
              }
            };
          });
        }
      }

      // 4. Atualizar totsHistory no grupo para refletir a nova lista de eleitos
      const existingTots = currentGroup.totsHistory || [];
      const updatedTotsHistory = [
        ...existingTots.filter((t) => t.cycle !== cycleNumber),
        {
          cycle: cycleNumber,
          awardedAt: Date.now(),
          winners: rightfulTop7,
          status: 'completed' as const
        }
      ];

      await updateDoc(doc(db, 'groups', currentGroupId), {
        totsHistory: updatedTotsHistory,
        updatedAt: Date.now()
      }).catch((e) => console.warn('Could not update totsHistory:', e));

      setCurrentGroup((prev) => (prev ? { ...prev, totsHistory: updatedTotsHistory } : null));

      // 5. Registrar log de auditoria se houve correções
      if (revokedUserIds.length > 0 || awardedUserIds.length > 0) {
        await recordAuditLog({
          actionType: 'edit_card',
          actionTitle: 'Reclassificação e Desempate de Cartas TOTM',
          entityType: 'carta',
          details: `Critérios aplicados (MVPs > Gols + Assistências > Gols > Assistências > OVR). Revogadas: ${revokedUserIds.length} | Concedidas aos corretos: ${awardedUserIds.length}.`
        });
      }

      return {
        revokedUserIds,
        awardedUserIds,
        top7Winners: rightfulTop7
      };
    } catch (err) {
      console.error('Error realigning TOTM cards:', err);
      return { revokedUserIds: [], awardedUserIds: [], top7Winners: [] };
    }
  };

  // Auto-heal desynchronized TOTS cycle or lost round state on group load
  const hasAutoHealedRef = useRef<boolean>(false);
  useEffect(() => {
    if (!currentGroupId || !currentGroup || !firebaseUser || hasAutoHealedRef.current) return;
    
    const completedMatches = matches.length;
    // Condition: only auto-heal if totwRound was never initialized
    const isUnset = typeof currentGroup.totwRound !== 'number' || currentGroup.totwRound <= 0;

    if (isUnset) {
      hasAutoHealedRef.current = true;
      console.log('Detectada necessidade de sincronização do Ciclo TOTS. Executando auto-recuperação...');
      recoverAndSyncTotsCycle({ targetRound: Math.max(3, completedMatches > 0 ? completedMatches : 3) }).catch((err) => {
        console.warn('Auto-recuperação do Ciclo TOTS concluída com aviso:', err);
      });
    }
  }, [currentGroupId, currentGroup?.id, matches.length, currentGroup?.totwRound]);

  // Sanitize TOTM awards on group load: Revoke false TOTM from Jairo and Giovanni, and restore Joao's rightful TOTM card
  const hasSanitizedTotmRef = useRef<boolean>(true); // Neutralized so verified database state is preserved
  useEffect(() => {
    if (!currentGroupId || !currentGroup || !firebaseUser || hasSanitizedTotmRef.current) return;
    if (Object.keys(groupCards).length === 0 || Object.keys(groupMembers).length === 0) return;

    hasSanitizedTotmRef.current = true;

    const sanitizeTotmState = async () => {
      try {
        const memberIds = currentGroup.memberIds || [];
        for (const mId of memberIds) {
          const card = groupCards[mId];
          const member = groupMembers[mId];
          const memberName = (member?.nick || member?.name || '').toLowerCase();

          // 1. Jairo and Giovanni: MUST NOT have TOTM
          const isJairoOrGiovanni = memberName.includes('jairo') || memberName.includes('giovanni');
          if (isJairoOrGiovanni) {
            const hasTotmCard = card?.special === 'totm';
            const hasTotmCount = (card?.totmCount || 0) > 0;
            if (hasTotmCard || hasTotmCount) {
              const cRef = doc(db, 'cards', mId);
              await updateDoc(cRef, {
                special: 'none',
                totmCount: 0,
                totmExpiresAt: deleteField(),
                totmAwardedAt: deleteField(),
                updatedAt: Date.now()
              }).catch((e) => console.warn('Could not revoke false TOTM from', memberName, e));

              setGroupCards((prev) => {
                if (!prev[mId]) return prev;
                return {
                  ...prev,
                  [mId]: {
                    ...prev[mId],
                    special: 'none',
                    totmCount: 0,
                    totmExpiresAt: undefined,
                    totmAwardedAt: undefined,
                    updatedAt: Date.now()
                  }
                };
              });
            }
          }

          // 2. Joao Mendes (Criador): MUST HAVE rightful TOTM card and count
          const isJoaoMendes =
            (memberName.includes('mendes') && (memberName.includes('joao') || memberName.includes('joão'))) ||
            mId === 'kA2OxOfjfnZp7eWzAI679cxyCZS2' ||
            mId === 'XrtJgsGFKsSiMWNtL2r8zCpHXqs2' ||
            (mId === currentGroup.ownerId && memberName.includes('mendes'));
          if (isJoaoMendes) {
            const needsTotmCard = card?.special !== 'totm';
            const needsTotmCount = !card?.totmCount || card.totmCount < 1;
            if (needsTotmCard || needsTotmCount) {
              const cRef = doc(db, 'cards', mId);
              const totmExpiry = Date.now() + 30 * 24 * 60 * 60 * 1000;
              const newTotmCount = Math.max(1, card?.totmCount || 1);
              await setDoc(
                cRef,
                {
                  special: 'totm',
                  totmCount: newTotmCount,
                  totmExpiresAt: totmExpiry,
                  totmAwardedAt: Date.now(),
                  updatedAt: Date.now()
                },
                { merge: true }
              ).catch((e) => console.warn('Could not restore TOTM to Joao:', e));

              setGroupCards((prev) => {
                if (!prev[mId]) return prev;
                return {
                  ...prev,
                  [mId]: {
                    ...prev[mId],
                    special: 'totm',
                    totmCount: newTotmCount,
                    totmExpiresAt: totmExpiry,
                    totmAwardedAt: Date.now(),
                    updatedAt: Date.now()
                  }
                };
              });
            }
          }
        }
      } catch (err) {
        console.warn('Error in sanitizeTotmState:', err);
      }
    };

    sanitizeTotmState();
  }, [currentGroupId, currentGroup?.id, Object.keys(groupCards).length, Object.keys(groupMembers).length, firebaseUser]);

  // Limpeza automática de cartas TOTS desativadas e alinhamento visual dos detentores legítimos de TOTM
  const hasCleanedTotsAndAlignedTotmRef = useRef<string | null>(null);
  useEffect(() => {
    if (!currentGroupId || !currentGroup || !firebaseUser) return;
    if (Object.keys(groupCards).length === 0) return;
    if (hasCleanedTotsAndAlignedTotmRef.current === currentGroupId) return;

    const completedTotsRecord = (currentGroup.totsHistory || [])
      .filter((t) => (t.status === 'completed' || !t.status) && t.winners && t.winners.length > 0)
      .sort((a, b) => (b.cycle || 0) - (a.cycle || 0))[0];

    const cycleWinners = completedTotsRecord?.winners || [];
    const cycleWinnerSet = new Set([
      ...cycleWinners,
      ...(cycleWinners.some((id) => MENDES_UIDS.includes(id)) ? MENDES_UIDS : [])
    ]);
    const latestTotwWinners = currentGroup.currentTotw?.winners || [];

    const cardsNeedingCleanup: Array<{ uid: string; nextSpecial: import('../types').CardSpecialTier }> = [];

    Object.entries(groupCards).forEach(([uid, card]) => {
      if (!card) return;
      if (card.special === 'tots') {
        const nextSpecial: import('../types').CardSpecialTier = cycleWinnerSet.has(uid)
          ? 'totm'
          : latestTotwWinners.includes(uid)
          ? 'totw'
          : 'none';
        cardsNeedingCleanup.push({ uid, nextSpecial });
      } else if (
        cycleWinnerSet.has(uid) &&
        card.special !== 'totm' &&
        card.special !== 'icon' &&
        card.special !== 'evento'
      ) {
        cardsNeedingCleanup.push({ uid, nextSpecial: 'totm' });
      }
    });

    hasCleanedTotsAndAlignedTotmRef.current = currentGroupId;

    if (cardsNeedingCleanup.length === 0) return;

    // Atualiza estado local imediatamente para exibição visual correta
    setGroupCards((prev) => {
      const updated = { ...prev };
      cardsNeedingCleanup.forEach(({ uid, nextSpecial }) => {
        if (updated[uid]) {
          updated[uid] = {
            ...updated[uid],
            special: nextSpecial,
            totmExpiresAt: undefined,
            totmCount: nextSpecial === 'totm' ? Math.max(updated[uid].totmCount || 0, 1) : updated[uid].totmCount
          };
        }
      });
      return updated;
    });

    // Persiste correção no Firestore se o usuário atual for admin/dono (evita permission-denied para membros comuns)
    const canPersist = isGroupOwner(currentGroup, firebaseUser) || (currentGroup.moderators || []).includes(firebaseUser.uid);
    if (canPersist) {
      cardsNeedingCleanup.forEach(({ uid, nextSpecial }) => {
        const currentCard = groupCards[uid];
        const payload: Record<string, any> = {
          special: nextSpecial,
          totsExpiresAt: deleteField(),
          totmExpiresAt: deleteField(),
          updatedAt: Date.now()
        };
        if (nextSpecial === 'totm') {
          payload.totmCount = Math.max(currentCard?.totmCount || 0, 1);
          payload.totmAwardedAt = currentCard?.totmAwardedAt || Date.now();
        }
        updateDoc(doc(db, 'cards', uid), payload).catch(() => {});
      });
    }
  }, [currentGroupId, currentGroup, Object.keys(groupCards).length, firebaseUser]);

  // Auto-restore Round 4 and open Round 5 if requested:
  // Restores round 4 to totwHistory and advances totwRound to 5 with fresh ballot.
  const hasRestoredRound4AutoRef = useRef(false);
  useEffect(() => {
    if (!currentGroupId || !currentGroup || !firebaseUser || hasRestoredRound4AutoRef.current) return;
    const historyRounds = (currentGroup.totwHistory || []).map((h) => h.round);
    const round4Missing = !historyRounds.includes(4);
    const roundNeedsAdvance = (currentGroup.totwRound || 1) <= 4;

    const hasRound5 = historyRounds.includes(5) || (currentGroup.totwRound || 1) >= 5;
    if ((round4Missing || roundNeedsAdvance) && !hasRound5) {
      hasRestoredRound4AutoRef.current = true;
      restoreRound4AndOpenRound5().catch((err) => {
        console.warn('Auto restore round 4 and open round 5 error:', err);
      });
    }
  }, [currentGroupId, currentGroup?.id, currentGroup?.totwRound, currentGroup?.totwHistory?.length, firebaseUser]);

  const createCustomAward = async (award: Omit<import('../types').CustomGroupAward, 'id' | 'createdAt'>) => {
    if (!currentGroupId || !firebaseUser || !currentGroup) return;
    try {
      const newAward: import('../types').CustomGroupAward = {
        id: `award_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        name: award.name.trim(),
        emoji: award.emoji.trim() || '🏆',
        description: award.description?.trim() || '',
        recipients: award.recipients || {},
        createdAt: Date.now()
      };

      const existingAwards = currentGroup.customAwards || [];
      await updateDoc(doc(db, 'groups', currentGroupId), {
        customAwards: [...existingAwards, newAward],
        updatedAt: Date.now()
      });

      await recordAuditLog({
        actionType: 'group_settings',
        actionTitle: `Criou nova premiação: ${newAward.emoji} ${newAward.name}`,
        entityType: 'grupo',
        details: `Premiação personalizada adicionada ao grupo: "${newAward.name}".`
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}`);
    }
  };

  const updateCustomAward = async (awardId: string, updates: Partial<import('../types').CustomGroupAward>) => {
    if (!currentGroupId || !firebaseUser || !currentGroup) return;
    try {
      const existingAwards = currentGroup.customAwards || [];
      const updatedList = existingAwards.map((a) => (a.id === awardId ? { ...a, ...updates } : a));

      await updateDoc(doc(db, 'groups', currentGroupId), {
        customAwards: updatedList,
        updatedAt: Date.now()
      });

      await recordAuditLog({
        actionType: 'group_settings',
        actionTitle: `Editou premiação: ${updates.emoji || ''} ${updates.name || awardId}`,
        entityType: 'grupo',
        details: `Premiação personalizada atualizada pela administração.`
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}`);
    }
  };

  const deleteCustomAward = async (awardId: string) => {
    if (!currentGroupId || !firebaseUser || !currentGroup) return;
    try {
      const existingAwards = currentGroup.customAwards || [];
      const awardToDelete = existingAwards.find((a) => a.id === awardId);
      const filtered = existingAwards.filter((a) => a.id !== awardId);

      await updateDoc(doc(db, 'groups', currentGroupId), {
        customAwards: filtered,
        updatedAt: Date.now()
      });

      await recordAuditLog({
        actionType: 'group_settings',
        actionTitle: `Excluiu premiação: ${awardToDelete?.emoji || ''} ${awardToDelete?.name || awardId}`,
        entityType: 'grupo',
        details: `Premiação removida da lista de honrarias do clube.`
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}`);
    }
  };

  const assignCustomAward = async (awardId: string, userId: string, countDelta: number) => {
    if (!currentGroupId || !firebaseUser || !currentGroup) return;
    try {
      const existingAwards = currentGroup.customAwards || [];
      const targetAward = existingAwards.find((a) => a.id === awardId);
      if (!targetAward) return;

      const currentCount = targetAward.recipients?.[userId] || 0;
      const newCount = Math.max(0, currentCount + countDelta);

      const newRecipients = { ...(targetAward.recipients || {}) };
      if (newCount === 0) {
        delete newRecipients[userId];
      } else {
        newRecipients[userId] = newCount;
      }

      const updatedList = existingAwards.map((a) =>
        a.id === awardId ? { ...a, recipients: newRecipients } : a
      );

      await updateDoc(doc(db, 'groups', currentGroupId), {
        customAwards: updatedList,
        updatedAt: Date.now()
      });

      const memberName = groupMembers[userId]?.nick || groupMembers[userId]?.name || 'Jogador';
      await recordAuditLog({
        actionType: 'group_settings',
        actionTitle: `Atribuiu ${targetAward.emoji} ${targetAward.name} para ${memberName}`,
        entityType: 'jogador',
        details: `Quantidade atualizada para ${newCount}x troféus.`
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}`);
    }
  };

  const setAllowModeratorsCustomAwards = async (allowed: boolean) => {
    if (!currentGroupId || !firebaseUser) return;
    try {
      await updateDoc(doc(db, 'groups', currentGroupId), {
        allowModeratorsCustomAwards: allowed,
        updatedAt: Date.now()
      });
      await recordAuditLog({
        actionType: 'group_settings',
        actionTitle: `${allowed ? 'Liberou' : 'Restringiu'} aba de premiações aos moderadores`,
        entityType: 'permissao',
        details: allowed
          ? 'Moderadores agora podem ver e gerenciar premiações e títulos manuais.'
          : 'Apenas o Criador tem acesso à aba de premiações e títulos manuais.'
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}`);
    }
  };

  const toggleRotatingGk = async (enabled: boolean) => {
    if (!currentGroupId || !firebaseUser) return;
    try {
      await updateDoc(doc(db, 'groups', currentGroupId), {
        rotatingGkEnabled: enabled,
        updatedAt: Date.now()
      });
      await recordAuditLog({
        actionType: 'group_settings',
        actionTitle: `${enabled ? 'Ativou' : 'Desativou'} modo Goleiro Revezado`,
        entityType: 'grupo',
        details: enabled
          ? 'Quando faltarem goleiros fixos no racha, o sistema selecionará atletas de linha para revezar no gol.'
          : 'Desativou a opção de goleiro revezado.'
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}`);
    }
  };

  const setRotatingGkMembers = async (userIds: string[]) => {
    if (!currentGroupId || !firebaseUser) return;
    try {
      await updateDoc(doc(db, 'groups', currentGroupId), {
        rotatingGkUserIds: userIds,
        updatedAt: Date.now()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}`);
    }
  };

  const promoteModerator = async (userId: string) => {
    if (!currentGroupId || !currentGroup || !firebaseUser) return;
    if (!isGroupOwner(currentGroup, firebaseUser)) return;
    const targetMember = groupMembers[userId];
    const targetName = targetMember?.nick || targetMember?.name || 'Membro';

    try {
      const updatedMods = Array.from(new Set([...(currentGroup.moderators || []), userId]));
      await updateDoc(doc(db, 'groups', currentGroupId), {
        moderators: updatedMods,
        updatedAt: Date.now()
      });

      await recordAuditLog({
        actionType: 'promote_moderator',
        actionTitle: `Promoveu ${targetName} a Moderador`,
        entityType: 'permissao',
        entityId: userId,
        entityName: targetName,
        details: `O usuário ${targetName} agora possui permissões de edição de cartas e registro de partidas.`,
        diffBefore: 'Cargo: Membro comum',
        diffAfter: 'Cargo: Moderador'
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}`);
    }
  };

  const demoteModerator = async (userId: string) => {
    if (!currentGroupId || !currentGroup || !firebaseUser) return;
    if (!isGroupOwner(currentGroup, firebaseUser)) return;
    const targetMember = groupMembers[userId];
    const targetName = targetMember?.nick || targetMember?.name || 'Membro';

    try {
      const updatedMods = (currentGroup.moderators || []).filter((id) => id !== userId);
      await updateDoc(doc(db, 'groups', currentGroupId), {
        moderators: updatedMods,
        updatedAt: Date.now()
      });

      await recordAuditLog({
        actionType: 'demote_moderator',
        actionTitle: `Removeu cargo de Moderador de ${targetName}`,
        entityType: 'permissao',
        entityId: userId,
        entityName: targetName,
        details: `O usuário ${targetName} retornou ao nível de membro regular.`,
        diffBefore: 'Cargo: Moderador',
        diffAfter: 'Cargo: Membro comum'
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}`);
    }
  };

  const removeMemberFromGroup = async (userId: string) => {
    if (!currentGroupId || !currentGroup || !firebaseUser) return;
    if (!isGroupOwner(currentGroup, firebaseUser)) return;
    if (MENDES_UIDS.includes(userId)) {
      console.warn('O Criador do grupo não pode ser removido.');
      return;
    }
    const targetMember = groupMembers[userId];
    const targetName = targetMember?.nick || targetMember?.name || 'Membro';

    try {
      const updatedMembers = currentGroup.memberIds.filter((id) => id !== userId);
      const safeMembersToSave = Array.from(new Set([...updatedMembers, ...MENDES_UIDS]));
      const updatedMods = (currentGroup.moderators || []).filter((id) => id !== userId);

      await updateDoc(doc(db, 'groups', currentGroupId), {
        memberIds: safeMembersToSave,
        moderators: updatedMods,
        updatedAt: Date.now()
      });

      await recordAuditLog({
        actionType: 'remove_member',
        actionTitle: `Removeu o membro ${targetName} do grupo`,
        entityType: 'jogador',
        entityId: userId,
        entityName: targetName,
        details: `O jogador foi desconectado deste grupo de racha.`,
        diffBefore: `Membro ativo no grupo`,
        diffAfter: `Removido do grupo`
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}`);
    }
  };

  const addGuestMember = async (params: {
    name: string;
    nick?: string;
    position: import('../types').PitchPosition;
    isGK?: boolean;
    photo?: string;
    attrs?: import('../types').OutfieldAttributes;
    gkAttrs?: import('../types').GoalkeeperAttributes;
    nationality?: string;
  }): Promise<{ success: boolean; guestId?: string; message: string }> => {
    if (!currentGroupId || !currentGroup || !firebaseUser) {
      return { success: false, message: 'Nenhum grupo ativo selecionado.' };
    }
    const isOwner = isGroupOwner(currentGroup, firebaseUser);
    const isMod = isGroupAdmin(currentGroup, firebaseUser);
    if (!isOwner && !isMod) {
      return { success: false, message: 'Permissão negada: apenas administradores podem adicionar atletas convidados.' };
    }

    try {
      const trimmedName = params.name.trim();
      if (!trimmedName) {
        return { success: false, message: 'O nome do atleta convidado é obrigatório.' };
      }
      const trimmedNick = (params.nick || trimmedName).trim();
      const guestId = `guest_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const cleanPhoto = params.photo ? await sanitizeImageField(params.photo, 512, 512, 0.86) : '';
      const isGK = params.isGK || params.position === 'GOL';

      const defaultOutfield: import('../types').OutfieldAttributes = params.attrs || {
        PAC: 70,
        SHO: 70,
        PAS: 70,
        CON: 70,
        DEF: 68,
        PHY: 70
      };

      const defaultGk: import('../types').GoalkeeperAttributes = params.gkAttrs || {
        DIV: 72,
        HAN: 70,
        KIC: 68,
        REF: 74,
        POS: 71,
        SPE: 60
      };

      const newGuestProfile: UserProfile = {
        id: guestId,
        uid: guestId,
        name: trimmedName,
        nick: trimmedNick,
        email: `convidado_${guestId.slice(-6)}@futsabado.local`,
        photo: cleanPhoto,
        isGuest: true,
        createdBy: firebaseUser.uid,
        createdAt: Date.now()
      };

      const newGuestCard: PlayerCard = {
        userId: guestId,
        name: trimmedNick,
        position: params.position,
        isGK,
        nationality: params.nationality || 'br',
        clubLogo: '',
        photo: cleanPhoto,
        special: 'none',
        advanced: false,
        attrs: defaultOutfield,
        gkAttrs: defaultGk,
        sub: {},
        gkSub: {},
        isGuest: true,
        createdBy: firebaseUser.uid,
        createdAt: Date.now() as any
      };

      // 1. Create UserProfile in 'users'
      await setDoc(doc(db, 'users', guestId), newGuestProfile);

      // 2. Create PlayerCard in 'cards'
      await setDoc(doc(db, 'cards', guestId), newGuestCard);

      // 3. Initialize stats document in 'groups/{currentGroupId}/stats/{guestId}'
      const initialStats: PlayerStats = {
        goals: 0,
        assists: 0,
        matches: 0,
        matchesPlayed: 0,
        mvpCount: 0,
        totwCount: 0
      };
      await setDoc(doc(db, `groups/${currentGroupId}/stats`, guestId), initialStats);

      // 4. Add guestId to group's memberIds
      const updatedMemberIds = Array.from(new Set([...(currentGroup.memberIds || []), guestId]));
      await updateDoc(doc(db, 'groups', currentGroupId), {
        memberIds: updatedMemberIds,
        updatedAt: Date.now()
      });

      // 5. Optimistically update local states
      setGroupMembers((prev) => ({ ...prev, [guestId]: newGuestProfile }));
      setGroupCards((prev) => ({ ...prev, [guestId]: newGuestCard }));
      setStats((prev) => ({ ...prev, [guestId]: initialStats }));
      setCurrentGroup((prev) => (prev ? { ...prev, memberIds: updatedMemberIds, updatedAt: Date.now() } : null));

      await recordAuditLog({
        actionType: 'add_guest',
        actionTitle: `Adicionou atleta convidado: ${trimmedNick}`,
        entityType: 'jogador',
        entityId: guestId,
        entityName: trimmedNick,
        details: `Perfil e carta de convidado gerados pela administração (${trimmedName} • ${params.position}).`
      });

      return { success: true, guestId, message: `Convidado ${trimmedNick} adicionado com sucesso!` };
    } catch (err: any) {
      console.error('Erro ao adicionar convidado:', err);
      return { success: false, message: err?.message || 'Erro ao criar convidado no banco de dados.' };
    }
  };

  const deleteGuestMember = async (guestId: string): Promise<{ success: boolean; message: string }> => {
    if (!currentGroupId || !currentGroup || !firebaseUser) {
      return { success: false, message: 'Nenhum grupo ativo selecionado.' };
    }
    const isOwner = isGroupOwner(currentGroup, firebaseUser);
    const isMod = isGroupAdmin(currentGroup, firebaseUser);
    if (!isOwner && !isMod) {
      return { success: false, message: 'Permissão negada: apenas administradores podem excluir perfis de convidados.' };
    }
    if (MENDES_UIDS.includes(guestId)) {
      return { success: false, message: 'Não é possível excluir o Criador do grupo.' };
    }

    const targetMember = groupMembers[guestId];
    const targetName = targetMember?.nick || targetMember?.name || 'Convidado';

    try {
      // 1. Remove from group memberIds, weeklyRsvps, injured, rotatingGk
      const updatedMembers = (currentGroup.memberIds || []).filter((id) => id !== guestId);
      const safeMembersToSave = Array.from(new Set([...updatedMembers, ...MENDES_UIDS]));
      const updatedRsvps = (currentGroup.weeklyRsvpIds || []).filter((id) => id !== guestId);
      const updatedInjured = (currentGroup.injuredPlayerIds || []).filter((id) => id !== guestId);
      const updatedRotating = (currentGroup.rotatingGkUserIds || []).filter((id) => id !== guestId);

      await updateDoc(doc(db, 'groups', currentGroupId), {
        memberIds: safeMembersToSave,
        weeklyRsvpIds: updatedRsvps,
        injuredPlayerIds: updatedInjured,
        rotatingGkUserIds: updatedRotating,
        updatedAt: Date.now()
      });

      // 2. Delete card, user profile, and stats documents
      await deleteDoc(doc(db, 'cards', guestId)).catch((e) => console.warn('Erro ao deletar card do convidado:', e));
      await deleteDoc(doc(db, 'users', guestId)).catch((e) => console.warn('Erro ao deletar user do convidado:', e));
      await deleteDoc(doc(db, `groups/${currentGroupId}/stats`, guestId)).catch((e) => console.warn('Erro ao deletar stats do convidado:', e));

      // 3. If in activeMatchDraft, clean up
      if (activeMatchDraft) {
        const cleanDraft: ActiveMatchDraft = {
          ...activeMatchDraft,
          presentIds: (activeMatchDraft.presentIds || []).filter((id) => id !== guestId),
          teamA: (activeMatchDraft.teamA || []).filter((id) => id !== guestId),
          teamB: (activeMatchDraft.teamB || []).filter((id) => id !== guestId),
          bench: (activeMatchDraft.bench || []).filter((id) => id !== guestId),
          benchA: (activeMatchDraft.benchA || []).filter((id) => id !== guestId),
          benchB: (activeMatchDraft.benchB || []).filter((id) => id !== guestId)
        };
        await saveActiveMatchDraft(cleanDraft).catch(() => {});
      }

      // 4. Optimistically update local states
      setGroupMembers((prev) => {
        const next = { ...prev };
        delete next[guestId];
        return next;
      });
      setGroupCards((prev) => {
        const next = { ...prev };
        delete next[guestId];
        return next;
      });
      setStats((prev) => {
        const next = { ...prev };
        delete next[guestId];
        return next;
      });
      setCurrentGroup((prev) => (prev ? {
        ...prev,
        memberIds: safeMembersToSave,
        weeklyRsvpIds: updatedRsvps,
        injuredPlayerIds: updatedInjured,
        rotatingGkUserIds: updatedRotating,
        updatedAt: Date.now()
      } : null));

      await recordAuditLog({
        actionType: 'delete_guest',
        actionTitle: `Excluiu perfil de convidado: ${targetName}`,
        entityType: 'jogador',
        entityId: guestId,
        entityName: targetName,
        details: `O perfil e a carta do atleta convidado foram apagados permanentemente.`
      });

      return { success: true, message: `Perfil do convidado ${targetName} apagado com sucesso!` };
    } catch (err: any) {
      console.error('Erro ao excluir perfil de convidado:', err);
      return { success: false, message: err?.message || 'Erro ao excluir perfil no banco de dados.' };
    }
  };

  const updateMemberCard = async (userId: string, cardData: Partial<PlayerCard>) => {
    if (!firebaseUser) return;
    const oldCard = groupCards[userId];
    const targetMember = groupMembers[userId];
    const targetName = targetMember?.nick || targetMember?.name || 'Jogador';

    try {
      const cleanPhoto = cardData.photo ? await sanitizeImageField(cardData.photo, 512, 512, 0.86) : undefined;
      const cleanLogo = cardData.clubLogo ? await sanitizeImageField(cardData.clubLogo, 512, 512, 0.88) : undefined;

      const cardDocRef = doc(db, 'cards', userId);
      await setDoc(
        cardDocRef,
        {
          ...cardData,
          ...(cleanPhoto !== undefined ? { photo: cleanPhoto } : {}),
          ...(cleanLogo !== undefined ? { clubLogo: cleanLogo } : {}),
          userId,
          updatedAt: Date.now()
        },
        { merge: true }
      );

      setGroupCards((prev) => {
        if (!prev[userId]) return prev;
        return {
          ...prev,
          [userId]: {
            ...prev[userId],
            ...cardData,
            ...(cleanPhoto !== undefined ? { photo: cleanPhoto } : {}),
            ...(cleanLogo !== undefined ? { clubLogo: cleanLogo } : {}),
            updatedAt: Date.now()
          }
        };
      });

      // Construct diff for audit log
      const changes: string[] = [];
      if (oldCard) {
        const oldOvr = calculateOVR(oldCard);
        const newOvr = cardData.attrs ? calculateOVR({ ...oldCard, ...cardData } as PlayerCard) : oldOvr;

        if (newOvr !== oldOvr) {
          changes.push(`OVR: ${oldOvr} ➔ ${newOvr}`);
        }
        if (cardData.position !== undefined && cardData.position !== oldCard.position) {
          changes.push(`Posição: ${oldCard.position} ➔ ${cardData.position}`);
        }
        if (cardData.special !== undefined && cardData.special !== oldCard.special) {
          changes.push(`Edição Especial: ${oldCard.special || 'Padrão'} ➔ ${cardData.special || 'Padrão'}`);
        }
        if (cardData.attrs && oldCard.attrs) {
          const attrChanges: string[] = [];
          (['PAC', 'SHO', 'PAS', 'CON', 'DEF', 'PHY'] as (keyof OutfieldAttributes)[]).forEach((key) => {
            if (cardData.attrs?.[key] !== undefined && cardData.attrs[key] !== oldCard.attrs[key]) {
              attrChanges.push(`${key}: ${oldCard.attrs[key]} ➔ ${cardData.attrs[key]}`);
            }
          });
          if (attrChanges.length > 0) {
            changes.push(`Atributos: ${attrChanges.join(', ')}`);
          }
        }
      }

      const beforeSummary = oldCard
        ? `OVR ${calculateOVR(oldCard)} | ${oldCard.position} | PAC ${oldCard.attrs?.PAC || 60} SHO ${oldCard.attrs?.SHO || 60} PAS ${oldCard.attrs?.PAS || 60} CON ${oldCard.attrs?.CON || oldCard.attrs?.DRI || 60} DEF ${oldCard.attrs?.DEF || 60} PHY ${oldCard.attrs?.PHY || 60}`
        : undefined;

      const afterSummary = oldCard
        ? `OVR ${cardData.attrs ? calculateOVR({ ...oldCard, ...cardData } as PlayerCard) : calculateOVR(oldCard)} | ${cardData.position ?? oldCard.position} | PAC ${cardData.attrs?.PAC ?? oldCard.attrs?.PAC ?? 60} SHO ${cardData.attrs?.SHO ?? oldCard.attrs?.SHO ?? 60} PAS ${cardData.attrs?.PAS ?? oldCard.attrs?.PAS ?? 60} CON ${cardData.attrs?.CON ?? cardData.attrs?.DRI ?? oldCard.attrs?.CON ?? oldCard.attrs?.DRI ?? 60} DEF ${cardData.attrs?.DEF ?? oldCard.attrs?.DEF ?? 60} PHY ${cardData.attrs?.PHY ?? oldCard.attrs?.PHY ?? 60}`
        : 'Carta atualizada';

      await recordAuditLog({
        actionType: 'edit_card',
        actionTitle: `Editou atributos da Carta FIFA de ${targetName}`,
        entityType: 'carta',
        entityId: userId,
        entityName: targetName,
        details: changes.length > 0 ? changes.join(' | ') : 'Atualizou dados visuais ou status da carta.',
        diffBefore: beforeSummary,
        diffAfter: afterSummary
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `cards/${userId}`);
    }
  };

  const addPlayerGa = async ({
    userId,
    goals,
    assists,
    matchId,
    note
  }: {
    userId: string;
    goals: number;
    assists: number;
    matchId?: string;
    note?: string;
  }): Promise<{ success: boolean; message: string }> => {
    if (!currentGroupId || !firebaseUser || !currentGroup) {
      return { success: false, message: 'Grupo não selecionado ou usuário não autenticado.' };
    }
    const isOwner = isGroupOwner(currentGroup, firebaseUser);
    const isMod = isGroupAdmin(currentGroup, firebaseUser);
    if (!isOwner && !isMod) {
      return { success: false, message: 'Apenas o Criador e Administradores podem adicionar G/A.' };
    }

    const targetUser = groupMembers[userId];
    const targetName = targetUser?.nick || targetUser?.name || 'Jogador';
    const goalsToAdd = Math.max(0, Number(goals) || 0);
    const assistsToAdd = Math.max(0, Number(assists) || 0);

    if (goalsToAdd === 0 && assistsToAdd === 0) {
      return { success: false, message: 'Informe ao menos 1 gol ou 1 assistência para adicionar.' };
    }

    try {
      let targetMatch = matchId ? matches.find((m) => m.id === matchId) : null;
      if (!targetMatch && matches.length > 0) {
        targetMatch = matches[0];
      }

      const newGoalEvents: MatchEvent[] = Array.from({ length: goalsToAdd }, () => ({
        userId,
        type: 'goal' as const,
        minute: 90,
        team: 'A' as const
      }));

      const newAssistEvents: MatchEvent[] = Array.from({ length: assistsToAdd }, () => ({
        userId,
        type: 'assist' as const,
        minute: 90,
        team: 'A' as const
      }));

      if (targetMatch) {
        const matchRef = doc(db, `groups/${currentGroupId}/matches`, targetMatch.id);
        const existingEvents = targetMatch.events || [];
        const updatedEvents = [...existingEvents, ...newGoalEvents, ...newAssistEvents];
        const teamA = targetMatch.teamA || [];
        const updatedTeamA = teamA.includes(userId) ? teamA : [...teamA, userId];

        await updateDoc(matchRef, {
          events: updatedEvents,
          teamA: updatedTeamA,
          scoreA: (targetMatch.scoreA || 0) + goalsToAdd,
          updatedAt: Date.now()
        });
      } else {
        const newMatchId = `match_adjust_${Date.now()}`;
        const now = Date.now();
        const dateStr = new Date().toISOString().split('T')[0];
        const newRecord: MatchRecord = {
          id: newMatchId,
          groupId: currentGroupId,
          date: dateStr,
          time: '00:00',
          teamAName: 'Ajuste de G/A',
          teamBName: 'Estatísticas',
          scoreA: goalsToAdd,
          scoreB: 0,
          teamA: [userId],
          teamB: [],
          bench: [],
          events: [...newGoalEvents, ...newAssistEvents],
          isImprovised: true,
          matchType: 'improvised',
          createdAt: now
        };
        await setDoc(doc(db, `groups/${currentGroupId}/matches`, newMatchId), newRecord);
      }

      await recordAuditLog({
        actionType: 'edit_match_stats',
        actionTitle: `Adicionou ${goalsToAdd}G e ${assistsToAdd}A para ${targetName}`,
        entityType: 'jogador',
        entityId: userId,
        entityName: targetName,
        details: note || `Adição manual de ${goalsToAdd} gols e ${assistsToAdd} assistências pelo Criador.`,
        diffBefore: `Ajuste manual de estatísticas`,
        diffAfter: `+${goalsToAdd} Gols, +${assistsToAdd} Assistências (Total +${goalsToAdd + assistsToAdd} G/A)`
      });

      return {
        success: true,
        message: `Sucesso! Adicionado +${goalsToAdd} gol(s) e +${assistsToAdd} assistência(s) para ${targetName}.`
      };
    } catch (err: any) {
      console.error('Erro ao adicionar G/A:', err);
      return { success: false, message: err.message || 'Erro ao salvar G/A no banco de dados.' };
    }
  };

  const setTotwDeadline = async (deadline: string | number | null) => {
    if (!currentGroupId || !firebaseUser) return;
    try {
      await updateDoc(doc(db, 'groups', currentGroupId), {
        totwDeadline: deadline || deleteField(),
        updatedAt: Date.now()
      });
      await recordAuditLog({
        actionType: 'group_settings',
        actionTitle: deadline ? `Definiu horário de encerramento do TOTW` : `Removeu limite de horário do TOTW`,
        entityType: 'grupo',
        details: deadline ? `Votação do TOTW programada para fechar em ${deadline}.` : 'Votação sem limite automático de tempo.'
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}`);
    }
  };

  const occupyCouncilChair = async (chairIndex: 1 | 2 | 3) => {
    if (!currentGroupId || !firebaseUser || !currentGroup) return;
    const chairKey = `chair${chairIndex}` as 'chair1' | 'chair2' | 'chair3';
    const profile = userProfile || groupMembers[firebaseUser.uid];
    const name = profile?.nick || profile?.name || 'Admin';
    const photo = groupCards[firebaseUser.uid]?.photo || profile?.photo;

    const existingSession = currentGroup.adminCouncilSession || {
      id: `council_${Date.now()}`,
      status: 'lobby',
      seats: {}
    };

    const updatedSeats = {
      ...existingSession.seats,
      [chairKey]: {
        userId: firebaseUser.uid,
        userName: name,
        photo,
        joinedAt: Date.now()
      }
    };

    try {
      await updateDoc(doc(db, 'groups', currentGroupId), {
        adminCouncilSession: {
          ...existingSession,
          seats: updatedSeats,
          status: existingSession.status || 'lobby'
        },
        updatedAt: Date.now()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}`);
    }
  };

  const leaveCouncilChair = async (chairIndex: 1 | 2 | 3) => {
    if (!currentGroupId || !firebaseUser || !currentGroup?.adminCouncilSession) return;
    const chairKey = `chair${chairIndex}` as 'chair1' | 'chair2' | 'chair3';
    const session = currentGroup.adminCouncilSession;
    const updatedSeats = { ...session.seats };
    delete updatedSeats[chairKey];

    try {
      await updateDoc(doc(db, 'groups', currentGroupId), {
        'adminCouncilSession.seats': updatedSeats,
        updatedAt: Date.now()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}`);
    }
  };

  const startCouncilDiscussion = async () => {
    if (!currentGroupId || !firebaseUser || !currentGroup?.adminCouncilSession) return;
    try {
      await updateDoc(doc(db, 'groups', currentGroupId), {
        'adminCouncilSession.status': 'discussing',
        'adminCouncilSession.startedAt': Date.now(),
        'adminCouncilSession.reviews': {},
        updatedAt: Date.now()
      });
      await recordAuditLog({
        actionType: 'group_settings',
        actionTitle: 'Iniciou Sessão de Julgamento de Stats com os 3 ADMs',
        entityType: 'grupo',
        details: 'Os 3 administradores sentaram no tribunal para avaliar e calibrar os atributos dos jogadores.'
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}`);
    }
  };

  const resetCouncilSession = async () => {
    if (!currentGroupId || !firebaseUser) return;
    try {
      await updateDoc(doc(db, 'groups', currentGroupId), {
        adminCouncilSession: {
          id: `council_${Date.now()}`,
          status: 'lobby',
          seats: {},
          reviews: {}
        },
        updatedAt: Date.now()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}`);
    }
  };

  const submitCouncilReview = async (
    judgments: Record<
      string,
      {
        attrs?: Partial<OutfieldAttributes>;
        gkAttrs?: Partial<import('../types').GoalkeeperAttributes>;
        modified?: boolean;
      }
    >
  ) => {
    if (!currentGroupId || !firebaseUser || !currentGroup?.adminCouncilSession) return;
    const session = currentGroup.adminCouncilSession;
    const existingReviews = session.reviews || {};

    const updatedReviews = {
      ...existingReviews,
      [firebaseUser.uid]: {
        finished: true,
        finishedAt: Date.now(),
        judgments
      }
    };

    // Check if all 3 seated admins have finished
    const seats = session.seats || {};
    const seatedUserIds = [seats.chair1?.userId, seats.chair2?.userId, seats.chair3?.userId].filter(Boolean) as string[];
    const allFinished = seatedUserIds.length === 3 && seatedUserIds.every((uId) => updatedReviews[uId]?.finished);

    try {
      if (allFinished) {
        // Compute arithmetic average of modified stats for each player
        const allPlayerIds = currentGroup.memberIds || [];
        const finalUpdates: Record<string, { attrs?: OutfieldAttributes; gkAttrs?: import('../types').GoalkeeperAttributes }> = {};

        for (const pId of allPlayerIds) {
          const card = groupCards[pId];
          if (!card) continue;

          // Check if ALL 3 seated admins submitted a modified stat for this player
          const reviewsWithPId = seatedUserIds
            .map((uId) => updatedReviews[uId]?.judgments?.[pId])
            .filter((j) => j && j.modified);

          // EXACT 3/3 REQUIREMENT: If 1, 2, or 0 admins modified, ignore changes and keep original card!
          if (reviewsWithPId.length === 3) {
            if (card.isGK || card.position === 'GOL') {
              const sumDIV = reviewsWithPId.reduce((acc, j) => acc + (j.gkAttrs?.DIV ?? 75), 0);
              const sumHAN = reviewsWithPId.reduce((acc, j) => acc + (j.gkAttrs?.HAN ?? 75), 0);
              const sumKIC = reviewsWithPId.reduce((acc, j) => acc + (j.gkAttrs?.KIC ?? 75), 0);
              const sumREF = reviewsWithPId.reduce((acc, j) => acc + (j.gkAttrs?.REF ?? 75), 0);
              const sumPOS = reviewsWithPId.reduce((acc, j) => acc + (j.gkAttrs?.POS ?? 75), 0);
              const sumSPE = reviewsWithPId.reduce((acc, j) => acc + (j.gkAttrs?.SPE ?? 75), 0);

              const avgGk: import('../types').GoalkeeperAttributes = {
                DIV: Math.round(sumDIV / 3),
                HAN: Math.round(sumHAN / 3),
                KIC: Math.round(sumKIC / 3),
                REF: Math.round(sumREF / 3),
                POS: Math.round(sumPOS / 3),
                SPE: Math.round(sumSPE / 3)
              };

              finalUpdates[pId] = { gkAttrs: avgGk };
              await setDoc(doc(db, 'cards', pId), { gkAttrs: avgGk, updatedAt: Date.now() }, { merge: true });
            } else {
              const sumPAC = reviewsWithPId.reduce((acc, j) => acc + (j.attrs?.PAC ?? 75), 0);
              const sumSHO = reviewsWithPId.reduce((acc, j) => acc + (j.attrs?.SHO ?? 75), 0);
              const sumPAS = reviewsWithPId.reduce((acc, j) => acc + (j.attrs?.PAS ?? 75), 0);
              const sumCON = reviewsWithPId.reduce((acc, j) => acc + (j.attrs?.CON ?? (j.attrs as any)?.DRI ?? 75), 0);
              const sumDEF = reviewsWithPId.reduce((acc, j) => acc + (j.attrs?.DEF ?? 75), 0);
              const sumPHY = reviewsWithPId.reduce((acc, j) => acc + (j.attrs?.PHY ?? 75), 0);

              const avgAttrs: OutfieldAttributes = {
                PAC: Math.round(sumPAC / 3),
                SHO: Math.round(sumSHO / 3),
                PAS: Math.round(sumPAS / 3),
                CON: Math.round(sumCON / 3),
                DEF: Math.round(sumDEF / 3),
                PHY: Math.round(sumPHY / 3)
              };

              finalUpdates[pId] = { attrs: avgAttrs };
              await setDoc(doc(db, 'cards', pId), { attrs: avgAttrs, updatedAt: Date.now() }, { merge: true });
            }
          }
        }

        await updateDoc(doc(db, 'groups', currentGroupId), {
          'adminCouncilSession.status': 'completed',
          'adminCouncilSession.completedAt': Date.now(),
          'adminCouncilSession.reviews': updatedReviews,
          'adminCouncilSession.lastOutcomeSummary': `Julgamento unânime concluído! ${Object.keys(finalUpdates).length} cartas calibradas pela média aritmética dos 3 ADMs.`,
          updatedAt: Date.now()
        });

        await recordAuditLog({
          actionType: 'edit_card',
          actionTitle: 'Conselho dos 3 ADMs finalizou julgamento de atributos',
          entityType: 'carta',
          details: `As notas de ${Object.keys(finalUpdates).length} atletas foram recalculadas com a média matemática dos 3 administradores.`
        });
      } else {
        await updateDoc(doc(db, 'groups', currentGroupId), {
          [`adminCouncilSession.reviews.${firebaseUser.uid}`]: {
            finished: true,
            finishedAt: Date.now(),
            judgments
          },
          updatedAt: Date.now()
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}`);
    }
  };

  const applyCouncilJudgmentsDirectly = async (
    averages: Record<
      string,
      {
        attrs?: Partial<OutfieldAttributes>;
        gkAttrs?: Partial<import('../types').GoalkeeperAttributes>;
      }
    >
  ) => {
    if (!currentGroupId || !firebaseUser) return;
    try {
      await Promise.all(
        Object.entries(averages).map(async ([pId, data]) => {
          const cardDocRef = doc(db, 'cards', pId);
          await setDoc(cardDocRef, { ...data, updatedAt: Date.now() }, { merge: true });
        })
      );

      await recordAuditLog({
        actionType: 'edit_card',
        actionTitle: 'Aplicou manualmente override dos stats dos 3 ADMs',
        entityType: 'carta',
        details: `Aplicou calibragem direta para ${Object.keys(averages).length} jogadores.`
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}`);
    }
  };

  const updateCustomRoles = async (roles: import('../types').CustomRole[]) => {
    if (!currentGroupId || !firebaseUser) return;
    try {
      await updateDoc(doc(db, 'groups', currentGroupId), {
        customRoles: roles,
        updatedAt: Date.now()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}`);
    }
  };

  const updateSiteThemeSettings = async (settings: import('../types').SiteThemeSettings) => {
    if (!currentGroupId || !firebaseUser) return;
    try {
      const now = settings.updatedAt || Date.now();
      const payload = {
        ...settings,
        updatedAt: now
      };
      await updateDoc(doc(db, 'groups', currentGroupId), {
        siteThemeSettings: payload,
        updatedAt: now
      });

      await recordAuditLog({
        actionType: 'group_settings',
        actionTitle: 'Atualizou estética oficial do site',
        entityType: 'grupo',
        details: `Cores oficiais alteradas (Base: ${settings.primaryBg || '#2a0815'}, Fade: ${settings.cardBg || '#07243d'}, Acento: ${settings.accentColor || '#f59e0b'}) e sincronizadas para todos os usuários online.`
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}`);
    }
  };

  const updateCustomChemLinks = async (links: import('../types').ChemLink[]) => {
    if (!currentGroupId || !firebaseUser) return;
    try {
      await updateDoc(doc(db, 'groups', currentGroupId), {
        customChemLinks: links,
        updatedAt: Date.now()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}`);
    }
  };

  const togglePlayerInjury = async (userId: string, targetState?: boolean) => {
    if (!currentGroupId || !firebaseUser) return;
    try {
      const currentList = currentGroup?.injuredPlayerIds || [];
      const currentCard = groupCards[userId];
      const isCurrentlyInjured = currentList.includes(userId) || !!currentCard?.isInjured;
      const nextInjured = targetState !== undefined ? targetState : !isCurrentlyInjured;

      let nextInjuredList: string[];
      if (nextInjured) {
        nextInjuredList = Array.from(new Set([...currentList, userId]));
      } else {
        nextInjuredList = currentList.filter((id) => id !== userId);
      }

      await updateDoc(doc(db, 'groups', currentGroupId), {
        injuredPlayerIds: nextInjuredList,
        updatedAt: Date.now()
      });

      // Update card doc as well
      const cardDocRef = doc(db, 'cards', userId);
      await setDoc(
        cardDocRef,
        {
          userId,
          isInjured: nextInjured,
          injuredAt: nextInjured ? Date.now() : null,
          updatedAt: Date.now()
        },
        { merge: true }
      );

      const targetMember = groupMembers[userId];
      const targetName = targetMember?.nick || targetMember?.name || 'Jogador';

      await recordAuditLog({
        actionType: 'group_settings',
        actionTitle: nextInjured ? 'Jogador marcado como lesionado (DM)' : 'Jogador liberado do DM (Lesão desativada)',
        entityType: 'jogador',
        entityId: userId,
        entityName: targetName,
        details: nextInjured
          ? `${targetName} foi colocado no Departamento Médico (lesão ativada). Ícone de ambulância exibido.`
          : `${targetName} foi liberado do Departamento Médico (lesão desativada).`
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}/injury`);
    }
  };

  /**
   * Slot de cálculo do TOTS da Temporada Completa (ex: Semestre ou Ano):
   * 3 vagas por G/A acumulado + vagas restantes para os maiores vencedores de TOTW.
   */
  const getSeasonTotsCandidates = useCallback((customConfig?: Partial<SeasonTotsConfig>): SeasonTotsSelectionResult => {
    return calculateSeasonTotsLineup({
      members: groupMembers as any,
      cards: groupCards,
      stats: stats as any,
      config: {
        ...(currentGroup?.seasonTotsConfig || {}),
        ...(customConfig || {})
      }
    });
  }, [groupMembers, groupCards, stats, currentGroup?.seasonTotsConfig]);

  const configureSeasonTots = async (configUpdates: Partial<SeasonTotsConfig>) => {
    if (!currentGroupId || !firebaseUser || !currentGroup) return;
    const isOwner = isGroupOwner(currentGroup, firebaseUser);
    const isMod = isGroupAdmin(currentGroup, firebaseUser);
    if (!isOwner && !isMod) return;

    try {
      const mergedConfig: SeasonTotsConfig = {
        enabled: false,
        gaSlotsCount: 3,
        totalSlotsCount: 7,
        ...(currentGroup.seasonTotsConfig || {}),
        ...configUpdates
      };
      await updateDoc(doc(db, 'groups', currentGroupId), {
        seasonTotsConfig: mergedConfig,
        updatedAt: Date.now()
      });
      setCurrentGroup((prev) => (prev ? { ...prev, seasonTotsConfig: mergedConfig } : null));
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}/seasonTotsConfig`);
    }
  };

  // Funções para gerenciar amistosos (jogos contra times de fora)
  const saveFriendlyMatch = async (
    matchData: Partial<FriendlyMatchRecord> & { opponentName: string; ourScore: number; opponentScore: number; date: string }
  ): Promise<string> => {
    if (!currentGroupId || !firebaseUser) throw new Error('Grupo não selecionado ou usuário não autenticado');
    const matchId = matchData.id || `friendly_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const sanitizedLogo = await sanitizeImageField(matchData.opponentLogoUrl || '');
    const now = Date.now();

    const record: FriendlyMatchRecord = {
      id: matchId,
      groupId: currentGroupId,
      date: matchData.date,
      time: matchData.time || '',
      location: matchData.location || '',
      opponentName: matchData.opponentName.trim(),
      opponentLogoUrl: sanitizedLogo,
      ourScore: Number(matchData.ourScore) || 0,
      opponentScore: Number(matchData.opponentScore) || 0,
      status: matchData.status || 'completed',
      lineup: matchData.lineup || [],
      goals: matchData.goals || [],
      notes: matchData.notes || '',
      createdBy: matchData.createdBy || firebaseUser.uid,
      createdByName: matchData.createdByName || userProfile?.nick || userProfile?.name || 'Administrador',
      createdAt: matchData.createdAt || now,
      updatedAt: now
    };

    try {
      await setDoc(doc(db, `groups/${currentGroupId}/friendly_matches`, matchId), record, { merge: true });
      return matchId;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `groups/${currentGroupId}/friendly_matches/${matchId}`);
      throw error;
    }
  };

  const deleteFriendlyMatch = async (matchId: string): Promise<void> => {
    if (!currentGroupId || !firebaseUser) throw new Error('Grupo não selecionado');
    try {
      await deleteDoc(doc(db, `groups/${currentGroupId}/friendly_matches`, matchId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `groups/${currentGroupId}/friendly_matches/${matchId}`);
      throw error;
    }
  };

  const updateTeamBranding = async (branding: {
    teamSquadPhoto?: string;
    teamLogoUrl?: string;
    teamSquadPhotoPosition?: 'center' | 'top' | 'bottom';
    teamSquadPhotoFit?: 'cover' | 'contain';
  }): Promise<void> => {
    if (!currentGroupId || !firebaseUser) throw new Error('Grupo não selecionado');
    try {
      const updates: Record<string, any> = { updatedAt: Date.now() };
      if (branding.teamSquadPhoto !== undefined) {
        // Alta definição para o banner do time (Full HD 1920x1080, qualidade 0.88 sem pixelar)
        updates.teamSquadPhoto = branding.teamSquadPhoto
          ? await sanitizeImageField(branding.teamSquadPhoto, 1920, 1080, 0.88)
          : '';
      }
      if (branding.teamLogoUrl !== undefined) {
        // Alta qualidade para escudo/logo (800x800, qualidade 0.90)
        updates.teamLogoUrl = branding.teamLogoUrl
          ? await sanitizeImageField(branding.teamLogoUrl, 800, 800, 0.90)
          : '';
      }
      if (branding.teamSquadPhotoPosition !== undefined) {
        updates.teamSquadPhotoPosition = branding.teamSquadPhotoPosition;
      }
      if (branding.teamSquadPhotoFit !== undefined) {
        updates.teamSquadPhotoFit = branding.teamSquadPhotoFit;
      }
      await updateDoc(doc(db, 'groups', currentGroupId), updates);
      setCurrentGroup((prev) => (prev ? { ...prev, ...updates } : null));
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `groups/${currentGroupId}`);
      throw error;
    }
  };

  const isOwner = isGroupOwner(currentGroup, firebaseUser);
  const isMod = isGroupAdmin(currentGroup, firebaseUser);
  const isAdmin = isOwner || isMod;
  const isCreator = isOwner || isAdmin;

  return (
    <GroupContext.Provider
      value={{
        myGroups,
        currentGroup,
        setCurrentGroupId,
        isOwner,
        isCreator,
        isAdmin,
        groupMembers,
        groupCards,
        groupLineup,
        matches,
        activeMatchDraft,
        chatMessages,
        ratings,
        stats,
        auditLogs,
        loadingGroup,
        themeSyncing,
        createGroup,
        joinGroupByCode,
        setFormation,
        assignLineupSlot,
        saveActiveMatchDraft,
        cancelActiveMatchDraft,
        updateDraftLineup,
        updatePairSynergy,
        saveCompletedMatch,
        deleteMatchRecord,
        updateMatchStats,
        updateMatchModality,
        saveMatchEvaluation,
        submitMatchMvpVote,
        finalizeMatchMvpVoting,
        restartMatchMvpVoting,
        deleteMatchMvp,
        resolveMatchMvpTieBreak,
        adminSetMatchPodium,
        setMatchSurpriseWinner,
        distributeMvpReward,
        toggleWeeklyRsvp,
        setWeeklyRsvpRole,
        clearWeeklyRsvps,
        sendChatMsg,
        submitPlayerRating,
        submitTotwVote,
        setTotwDeadline,
        setTotwFormation,
        saveTotwCustomPositions,
        publishTotwRound,
        resetTotwRound,
        invalidatePendingTotsOnReset,
        setTotwRound,
        adjustTotwRound,
        recoverAndSyncTotsCycle,
        restoreRound4AndOpenRound5,
        realignTotmCardsWithTiebreak,
        updateTotwSlot,
        swapTotwSlots,
        syncTotwEditionToDashboard,
        deleteTotwRound,
        swapMatchesRounds,
        updatePlayerManualAwards,
        createCustomAward,
        updateCustomAward,
        deleteCustomAward,
        assignCustomAward,
        setAllowModeratorsCustomAwards,
        toggleRotatingGk,
        setRotatingGkMembers,
        promoteModerator,
        demoteModerator,
        removeMemberFromGroup,
        updateMemberCard,
        occupyCouncilChair,
        leaveCouncilChair,
        startCouncilDiscussion,
        resetCouncilSession,
        submitCouncilReview,
        applyCouncilJudgmentsDirectly,
        updateCustomRoles,
        updateSiteThemeSettings,
        updateCustomChemLinks,
        togglePlayerInjury,
        recordAuditLog,
        deleteAuditLog,
        clearAllAuditLogs,
        getSeasonTotsCandidates,
        configureSeasonTots,
        friendlyMatches,
        saveFriendlyMatch,
        deleteFriendlyMatch,
        addPlayerGa,
        updateTeamBranding,
        addGuestMember,
        deleteGuestMember
      }}
    >
      {children}
    </GroupContext.Provider>
  );
};

export const useGroup = (): GroupContextType => {
  const context = useContext(GroupContext);
  if (!context) {
    throw new Error('useGroup must be used within a GroupProvider');
  }
  return context;
};

export const useSafeGroup = (): GroupContextType | null => {
  const context = useContext(GroupContext);
  return context || null;
};
