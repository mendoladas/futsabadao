import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { GroupProvider, useGroup } from './context/GroupContext';
import { isGroupOwner, isGroupAdmin, MENDES_UIDS } from './utils/groupPermissions';
import { Splash } from './components/Splash';
import { AuthScreen } from './components/AuthScreen';
import { ChoiceScreen } from './components/ChoiceScreen';
import { Navbar } from './components/Navbar';
import { FIFAcard } from './components/FIFAcard';
import { CardEditorModal } from './components/CardEditorModal';
import { HallOfFameTab } from './components/HallOfFameTab';
import { SmartMatchFlow } from './components/SmartMatchFlow';
import { MatchHistory } from './components/MatchHistory';
import { GroupManagement } from './components/GroupManagement';
import { AccountModal } from './components/AccountModal';
import { TodayTeamsView } from './components/TodayTeamsView';
import { FriendlyMatchesTab } from './components/FriendlyMatchesTab';
import { BiometryPromptModal } from './components/BiometryPromptModal';
import { MvpRewardClaimModal } from './components/MvpRewardClaimModal';
import { HomeGroupDashboard } from './components/HomeGroupDashboard';
import { TotwVotingTab } from './components/TotwVotingTab';
import { AdmsManagementTab } from './components/AdmsManagementTab';
import { PlayersLeaderboardSubTab } from './components/PlayersLeaderboardSubTab';
import { VotingReminderModal } from './components/VotingReminderModal';
import { AddPlayerGaModal } from './components/AddPlayerGaModal';
import { AddGuestModal } from './components/AddGuestModal';
import { PeriodSelector } from './components/PeriodSelector';
import {
  SelectedPeriod,
  getAvailableMonthPeriods,
  resolveTargetPeriod,
  filterMatchesByPeriod,
  computePeriodStats
} from './lib/periodStats';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AmbulanceIcon } from './components/AmbulanceIcon';
import { createDefaultCard, calculateOVR, CLUB_LOGO_DEFAULT } from './types';
import {
  Home,
  IdCard,
  Crown,
  Trophy,
  History,
  Users,
  Edit3,
  Sparkles,
  ArrowRight,
  Plus,
  Filter,
  Search,
  Shield,
  Zap,
  Crosshair,
  ArrowUpDown,
  UserCheck,
  ShieldCheck,
  Flame,
  UserPlus,
  Trash2
} from 'lucide-react';

type AppTabKey = 'painel' | 'jogadores' | 'hall_da_fama' | 'totw' | 'amistosos' | 'adms' | 'times_hoje' | 'proxima' | 'historico' | 'grupo';

const MainAppContent: React.FC = () => {
  const { firebaseUser, userProfile, playerCard, updatePlayerCard, loading } = useAuth();
  const {
    myGroups,
    currentGroup,
    setCurrentGroupId,
    groupMembers,
    groupCards,
    updateMemberCard,
    togglePlayerInjury,
    activeMatchDraft,
    stats,
    distributeMvpReward,
    themeSyncing,
    matches,
    deleteGuestMember
  } = useGroup();

  const [showSplash, setShowSplash] = useState(true);
  const [authViewActive, setAuthViewActive] = useState(false);
  const [activeTab, setActiveTab] = useState<AppTabKey>(() => {
    const saved = sessionStorage.getItem('futsabadao_active_tab') as string | null;
    const validTabs: AppTabKey[] = ['painel', 'totw', 'jogadores', 'hall_da_fama', 'times_hoje', 'proxima', 'historico', 'amistosos', 'grupo', 'adms'];
    if (saved === 'escalacao') return 'hall_da_fama';
    if (saved && (validTabs as string[]).includes(saved)) {
      return saved as AppTabKey;
    }
    return 'painel';
  });

  const handleSelectTab = (tab: AppTabKey | string) => {
    const target = tab === 'escalacao' ? 'hall_da_fama' : (tab as AppTabKey);
    setActiveTab(target);
    sessionStorage.setItem('futsabadao_active_tab', target);
  };

  // Se não houver partida/sorteio ativo, a aba temporária 'times_hoje' deve sumir e voltar para 'proxima'
  useEffect(() => {
    if (!activeMatchDraft && activeTab === 'times_hoje') {
      handleSelectTab('proxima');
    }
  }, [activeMatchDraft, activeTab]);

  const [dismissedBiometry, setDismissedBiometry] = useState(() => {
    return sessionStorage.getItem('futsabadao_dismissed_biometry') === 'true';
  });
  const [editingCardUserId, setEditingCardUserId] = useState<string | null>(null);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [dismissedRewardId, setDismissedRewardId] = useState<string | null>(null);
  const [jogadoresSubTab, setJogadoresSubTab] = useState<'cartas' | 'stats'>('cartas');
  const [positionFilter, setPositionFilter] = useState<string>('ALL');
  const [playerCardSort, setPlayerCardSort] = useState<'ga_desc' | 'ga_asc' | 'ovr_desc' | 'ovr_asc' | 'name_asc'>('ga_desc');
  const [searchPlayer, setSearchPlayer] = useState<string>('');
  const [showAddGaModal, setShowAddGaModal] = useState(false);
  const [showAddGuestModal, setShowAddGuestModal] = useState(false);
  const [guestToDeleteId, setGuestToDeleteId] = useState<string | null>(null);
  const [isDeletingGuest, setIsDeletingGuest] = useState(false);
  const [guestActionToast, setGuestActionToast] = useState<string | null>(null);
  const [preselectedGaPlayerId, setPreselectedGaPlayerId] = useState<string | undefined>(undefined);
  const [explicitChoiceScreen, setExplicitChoiceScreen] = useState(false);
  const [themeUpdatedToast, setThemeUpdatedToast] = useState(false);
  const [injuryToast, setInjuryToast] = useState<{ name: string; action: 'activated' | 'deactivated' } | null>(null);
  const [statsPeriod, setStatsPeriod] = useState<SelectedPeriod>({ mode: 'all' });

  // Period-aware stats for squad cards and leaderboard
  const availableMonths = React.useMemo(() => getAvailableMonthPeriods(matches || []), [matches]);
  const targetStatsPeriod = React.useMemo(() => resolveTargetPeriod(statsPeriod), [statsPeriod]);
  const filteredMatchesForApp = React.useMemo(
    () => filterMatchesByPeriod(matches || [], targetStatsPeriod),
    [matches, targetStatsPeriod]
  );
  const periodStatsMap = React.useMemo(() => {
    const candidateIds = Array.from(new Set([...(currentGroup?.memberIds || []), ...MENDES_UIDS]));
    return computePeriodStats(filteredMatchesForApp, candidateIds, stats, targetStatsPeriod.isAll);
  }, [filteredMatchesForApp, currentGroup, stats, targetStatsPeriod.isAll]);

  const [votingReminderDismissed, setVotingReminderDismissed] = useState<boolean>(() => {
    return sessionStorage.getItem('futsabadao_dismissed_voting_reminder') === 'true';
  });

  React.useEffect(() => {
    if (currentGroup && matches) {
      fetch('/api/report-state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentGroup: {
            id: currentGroup.id,
            name: currentGroup.name,
            totwRound: currentGroup.totwRound,
            totwHistory: currentGroup.totwHistory,
            totwVotes: currentGroup.totwVotes,
            currentTotw: currentGroup.currentTotw
          },
          matches: (matches || []).map((m) => ({
            id: m.id,
            date: m.date,
            totwRound: m.totwRound,
            matchNumber: m.matchNumber,
            totwWinners: m.totwWinners,
            mvpWinner: m.mvpWinner,
            mvpRewardedUserId: m.mvpRewardedUserId,
            mvpVotes: m.mvpVotes,
            events: m.events,
            teamA: m.teamA,
            teamB: m.teamB,
            bench: m.bench
          })),
          groupCards: Object.fromEntries(
            Object.entries(groupCards || {}).map(([uid, c]) => [
              uid,
              { name: c.name, position: c.position, special: c.special, totwCount: c.totwCount, totmCount: c.totmCount, mvpCount: c.mvpCount }
            ])
          ),
          groupMembers: Object.fromEntries(
            Object.entries(groupMembers || {}).map(([uid, m]) => [
              uid,
              { name: m.name, nick: m.nick }
            ])
          )
        })
      }).catch(() => {});
    }
  }, [currentGroup?.id, currentGroup?.totwRound, matches?.length, Object.keys(groupCards || {}).length]);

  const latestMatch = matches && matches.length > 0 ? matches[0] : null;
  const latestOfficialMatch = matches ? (matches.find((m) => !m.isImprovised && m.matchType !== 'improvised') || null) : null;

  // Check if today is Match Day (Dia de Racha)
  const isMatchDay = React.useMemo(() => {
    if (!currentGroup) return false;
    const now = new Date();
    // 1. Saturday is the namesake racha day for Futsabadão
    if (now.getDay() === 6) return true;

    // 2. An active match draft is being set up or played
    if (activeMatchDraft) return true;

    if (!latestMatch) return false;

    // 3. A match was created / played today (local YYYY-MM-DD)
    const todayLocalStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    if (latestMatch.date === todayLocalStr) return true;

    // 4. A match finished recently (within last 48h) and post-match voting is actively open
    const matchCreatedAt = latestMatch.createdAt || 0;
    const isRecentMatch = matchCreatedAt > 0 && Date.now() - matchCreatedAt < 48 * 60 * 60 * 1000;
    const isVotingStillOpen = !latestMatch.mvpFinalized && !latestMatch.mvpVotingClosed;
    if (isRecentMatch && isVotingStillOpen) return true;

    return false;
  }, [currentGroup, activeMatchDraft, latestMatch]);

  // Check pending MVP vote across recent matches that are open and unvoted
  const activePendingMvpMatch = React.useMemo(() => {
    if (!firebaseUser || !matches || matches.length === 0) return null;
    return (
      matches.find((m) => {
        if (m.isImprovised || m.matchType === 'improvised') return false;
        if (m.mvpFinalized || m.mvpVotingClosed) return false;

        const expiresAt =
          m.mvpVotingExpiresAt ||
          (m.createdAt || Date.now()) + 3 * 60 * 60 * 1000;
        if (Date.now() > expiresAt) return false;

        const participants = [
          ...(m.teamA || []),
          ...(m.teamB || []),
          ...(m.bench || [])
        ];
        const isParticipant =
          participants.length === 0 || participants.includes(firebaseUser.uid);
        if (!isParticipant) return false;

        return !m.mvpVotes?.[firebaseUser.uid];
      }) || null
    );
  }, [firebaseUser, matches]);

  const needsMvpVote = Boolean(activePendingMvpMatch);

  // Check pending TOTW vote
  const needsTotwVote = React.useMemo(() => {
    if (!firebaseUser || !currentGroup) return false;

    // Partidas Fut 11 (campo) não participam da votação TOTW. Se a partida mais recente for de campo, desativa pendência de TOTW!
    const latestGroupMatch = matches && matches.length > 0 ? matches[0] : null;
    if (latestGroupMatch?.gameMode === 'campo' || activePendingMvpMatch?.gameMode === 'campo') {
      return false;
    }

    // 1. If deadline expired, voting is strictly closed - no notifications
    const isDeadlineExpired = Boolean(
      currentGroup.totwDeadline && (
        !isNaN(Number(currentGroup.totwDeadline))
          ? Date.now() > Number(currentGroup.totwDeadline)
          : new Date(currentGroup.totwDeadline).getTime() < Date.now()
      )
    );
    if (isDeadlineExpired) return false;

    // 2. If the TOTW round was already published/finalized, voting is closed
    const isRoundFinalized = Boolean(
      currentGroup.currentTotw && (currentGroup.currentTotw.round || 0) === (currentGroup.totwRound || 1)
    );
    if (isRoundFinalized) return false;

    // Check participation in latest official match (excluding Fut 11 campo matches which do not participate in TOTW)
    const latestOfficialMatch = matches.find((m) => !m.isImprovised && m.matchType !== 'improvised' && m.gameMode !== 'campo') || null;
    const lastMatchParticipants = latestOfficialMatch
      ? [
          ...(latestOfficialMatch.teamA || []),
          ...(latestOfficialMatch.teamB || []),
          ...(latestOfficialMatch.bench || []),
          ...(latestOfficialMatch.events || []).map((e: any) => e.userId)
        ]
      : (currentGroup.weeklyRsvpIds?.length
          ? currentGroup.weeklyRsvpIds
          : currentGroup.memberIds || []);

    const isEligibleTotw =
      lastMatchParticipants.length === 0 ||
      lastMatchParticipants.includes(firebaseUser.uid);
    if (!isEligibleTotw) return false;

    // Has user voted?
    const myVote = currentGroup.totwVotes?.[firebaseUser.uid];
    const hasVotedTotw = Boolean(
      myVote && myVote.slots && Object.keys(myVote.slots).length > 0
    );
    return !hasVotedTotw;
  }, [firebaseUser, currentGroup, matches, activePendingMvpMatch]);

  const isCampoLatest = latestMatch?.gameMode === 'campo' || activePendingMvpMatch?.gameMode === 'campo';

  const shouldShowVotingReminder =
    Boolean(
      currentGroup &&
      firebaseUser &&
      isMatchDay &&
      (isCampoLatest ? needsMvpVote : (needsMvpVote || needsTotwVote)) &&
      !votingReminderDismissed
    );

  // Sync activeTab to sessionStorage
  React.useEffect(() => {
    sessionStorage.setItem('futsabadao_active_tab', activeTab);
  }, [activeTab]);

  // Check if page was refreshed due to a theme update
  React.useEffect(() => {
    if (sessionStorage.getItem('futsabadao_theme_just_updated') === 'true') {
      setThemeUpdatedToast(true);
      sessionStorage.removeItem('futsabadao_theme_just_updated');
      const timer = setTimeout(() => {
        setThemeUpdatedToast(false);
      }, 4500);
      return () => clearTimeout(timer);
    }
  }, []);

  // Apply group theme styling in real time
  React.useEffect(() => {
    const theme = currentGroup?.siteThemeSettings;
    const start = theme?.primaryBg || '#052e16';
    const end = theme?.cardBg || '#021e0f';
    const accent = theme?.accentColor || '#f59e0b';

    const hexToRgbStr = (hex: string, fallback: string) => {
      try {
        const clean = hex.replace('#', '');
        if (clean.length === 3) {
          const r = parseInt(clean[0] + clean[0], 16);
          const g = parseInt(clean[1] + clean[1], 16);
          const b = parseInt(clean[2] + clean[2], 16);
          return `${r}, ${g}, ${b}`;
        } else if (clean.length === 6) {
          const r = parseInt(clean.substring(0, 2), 16);
          const g = parseInt(clean.substring(2, 4), 16);
          const b = parseInt(clean.substring(4, 6), 16);
          return `${r}, ${g}, ${b}`;
        }
      } catch (e) {
        // Fallback
      }
      return fallback;
    };

    document.documentElement.style.setProperty('--theme-bg-start', start);
    document.documentElement.style.setProperty('--theme-bg-end', end);
    document.documentElement.style.setProperty('--theme-accent', accent);
    document.documentElement.style.setProperty('--theme-bg-start-rgb', hexToRgbStr(start, '5, 46, 22'));
    document.documentElement.style.setProperty('--theme-bg-end-rgb', hexToRgbStr(end, '2, 30, 15'));
  }, [currentGroup?.siteThemeSettings]);

  // Auto-route to group directly if user has a group and hasn't explicitly returned to welcome screen
  React.useEffect(() => {
    if (firebaseUser && myGroups.length > 0 && !currentGroup && !explicitChoiceScreen) {
      const savedGId = localStorage.getItem('last_active_group_id');
      const targetGroup = myGroups.find((g) => g.id === savedGId) || myGroups[0];
      if (targetGroup) {
        setCurrentGroupId(targetGroup.id);
      }
    }
  }, [firebaseUser, myGroups, currentGroup, explicitChoiceScreen, setCurrentGroupId]);

  if (showSplash) {
    return <Splash onFinish={() => setShowSplash(false)} />;
  }

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 text-amber-400">
        <div className="w-10 h-10 border-4 border-amber-400 border-t-transparent rounded-full animate-spin" />
        <span className="text-xs font-bold uppercase tracking-wider text-stone-300">Carregando Futsabadão...</span>
      </div>
    );
  }

  // 1. Not Authenticated
  if (!firebaseUser) {
    if (authViewActive) {
      return <AuthScreen onBackToHub={() => setAuthViewActive(false)} />;
    }

    // Hub Landing Screen
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center">
        <div className="w-36 h-36 sm:w-40 sm:h-40 rounded-full overflow-hidden border-4 border-amber-400/80 shadow-[0_15px_40px_rgba(217,178,76,0.4)] mb-8 flex items-center justify-center bg-transparent">
          <img
            src={CLUB_LOGO_DEFAULT}
            alt="Futsabadão FC"
            className="w-full h-full object-cover rounded-full select-none"
          />
        </div>
        <h1 className="font-display text-5xl sm:text-6xl font-black tracking-widest bg-gradient-to-r from-amber-200 via-amber-400 to-amber-500 bg-clip-text text-transparent">
          FUTSABADÃO
        </h1>
        <p className="text-stone-300 text-sm sm:text-base max-w-md mt-3 tracking-wide">
          Monte seus times com sorteio equilibrado por OVR, personalize sua carta FIFA e domine o racha do sabadão.
        </p>

        <button
          type="button"
          onClick={() => setAuthViewActive(true)}
          className="mt-8 px-10 py-4.5 rounded-2xl font-display text-xl tracking-wider font-black bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 shadow-xl shadow-amber-500/25 hover:brightness-110 active:scale-[0.98] transition-all flex items-center gap-3"
        >
          ENTRAR NO APP <ArrowRight className="w-6 h-6" />
        </button>
      </div>
    );
  }

  // 2. Authenticated, but no group selected (Welcome / Choice Screen)
  if (!currentGroup) {
    return (
      <>
        <ChoiceScreen
          onEnterGroup={(gId) => {
            localStorage.setItem('last_active_group_id', gId);
            setExplicitChoiceScreen(false);
            setCurrentGroupId(gId);
            setActiveTab('painel');
          }}
          onOpenAccountModal={() => setShowAccountModal(true)}
        />
        {showAccountModal && <AccountModal onClose={() => setShowAccountModal(false)} />}
      </>
    );
  }

  // 3. Inside a Group Shell
  const isOwner = isGroupOwner(currentGroup, firebaseUser);
  const isMod = isGroupAdmin(currentGroup, firebaseUser);
  const isAdmin = isOwner || isMod;

  const userProfileOfEditingCard = editingCardUserId
    ? groupMembers[editingCardUserId] || (editingCardUserId === firebaseUser.uid ? userProfile : null)
    : null;

  const isCreationMode = editingCardUserId === firebaseUser.uid && !playerCard;

  const cardToEdit = editingCardUserId
    ? (groupCards[editingCardUserId] || (editingCardUserId === firebaseUser.uid ? playerCard : null) || createDefaultCard(editingCardUserId, userProfileOfEditingCard?.photo || firebaseUser.photoURL || undefined))
    : null;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Topbar with Back to Welcome Arrow */}
      <Navbar
        onBackToChoice={() => {
          setExplicitChoiceScreen(true);
          setCurrentGroupId(null);
        }}
        onOpenAccountModal={() => setShowAccountModal(true)}
      />

      {/* Tabs Navigation Bar (sincronizada com o tema do site) */}
      <nav
        className="w-full backdrop-blur-md border-b border-amber-500/20 px-4 overflow-x-auto touch-scroll-smooth scrollbar-none transition-colors duration-500"
        style={{
          background: 'linear-gradient(90deg, rgba(var(--theme-bg-start-rgb, 5, 46, 22), 0.88) 0%, rgba(var(--theme-bg-end-rgb, 2, 30, 15), 0.88) 100%)',
          backgroundColor: 'var(--theme-bg-end, #021e0f)'
        }}
      >
        <div className="max-w-7xl mx-auto flex gap-2 py-2.5">
          {/* TAB 1: PAINEL */}
          <button
            type="button"
            onClick={() => handleSelectTab('painel')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
              activeTab === 'painel'
                ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 shadow font-black'
                : 'text-stone-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <Home className="w-4 h-4" /> PAINEL
          </button>

          {/* TAB 2: VOTAÇÃO TOTW */}
          <button
            type="button"
            onClick={() => handleSelectTab('totw')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
              activeTab === 'totw'
                ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 shadow font-black'
                : 'text-stone-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <Trophy className="w-4 h-4 text-amber-400" /> Seleção TOTW
          </button>

          {/* TAB 3: JOGADORES */}
          <button
            type="button"
            onClick={() => handleSelectTab('jogadores')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
              activeTab === 'jogadores'
                ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 shadow font-black'
                : 'text-stone-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <IdCard className="w-4 h-4" /> Jogadores
          </button>

          {/* TAB 4: HALL DA FAMA (REPLACES ESCALAÇÃO) */}
          <button
            type="button"
            onClick={() => handleSelectTab('hall_da_fama')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
              activeTab === 'hall_da_fama'
                ? 'bg-gradient-to-r from-amber-400 via-amber-300 to-sky-400 text-stone-950 shadow font-black'
                : 'text-stone-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <Crown className="w-4 h-4 text-amber-400" /> HALL DA FAMA
          </button>

          {/* Temporary Tab: TIMES DE HOJE (Appears when activeMatchDraft exists, disappears after finish) */}
          {activeMatchDraft && (
            <button
              type="button"
              onClick={() => handleSelectTab('times_hoje')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
                activeTab === 'times_hoje'
                  ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 shadow ring-2 ring-amber-400/40 font-black'
                  : 'bg-amber-500/15 text-amber-300 hover:text-white hover:bg-amber-500/25 border border-amber-500/30'
              }`}
            >
              <Users className="w-4 h-4 text-amber-400" />
              <span>Times de Hoje</span>
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            </button>
          )}

          {/* TAB 5: PRÓXIMA PARTIDA */}
          <button
            type="button"
            onClick={() => handleSelectTab('proxima')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
              activeTab === 'proxima'
                ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 shadow font-black'
                : 'text-stone-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <Trophy className="w-4 h-4" /> Próxima Partida
          </button>

          {/* TAB: AMISTOSOS */}
          <button
            type="button"
            onClick={() => handleSelectTab('amistosos')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
              activeTab === 'amistosos'
                ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 shadow font-black'
                : 'text-stone-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <Shield className="w-4 h-4 text-amber-400" /> Amistosos
          </button>

          {/* TAB 6: HISTÓRICO */}
          <button
            type="button"
            onClick={() => handleSelectTab('historico')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
              activeTab === 'historico'
                ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 shadow font-black'
                : 'text-stone-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <History className="w-4 h-4" /> Histórico
          </button>

          {/* TAB 7: GRUPO */}
          <button
            type="button"
            onClick={() => handleSelectTab('grupo')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
              activeTab === 'grupo'
                ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 shadow font-black'
                : 'text-stone-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <Users className="w-4 h-4" /> Grupo
          </button>

          {/* TAB 8: ADMs (ONLY VISIBLE TO CREATOR AND MODS) */}
          {isAdmin && (
            <button
              type="button"
              onClick={() => handleSelectTab('adms')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
                activeTab === 'adms'
                  ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 shadow font-black'
                  : 'text-stone-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <ShieldCheck className="w-4 h-4 text-amber-400" /> ADMs
            </button>
          )}
        </div>
      </nav>

      {/* Main Tab Content */}
      <main className="flex-1 max-w-7xl mx-auto w-full p-4 sm:p-6">
        <ErrorBoundary fallbackTitle="Erro ao carregar esta seção">
          {/* TAB 0: PAINEL (Home Dashboard) */}
          {activeTab === 'painel' && (
            <HomeGroupDashboard
              onNavigateTab={(tab) => handleSelectTab(tab)}
              onOpenCard={(uId) => setEditingCardUserId(uId)}
              onOpenVotingReminder={() => setVotingReminderDismissed(false)}
              pendingVotesNotice={
                isMatchDay && (needsMvpVote || needsTotwVote)
                  ? { hasPendingMvp: needsMvpVote, hasPendingTotw: needsTotwVote }
                  : null
              }
            />
          )}

          {/* TAB 1: VOTAÇÃO TOTW */}
          {activeTab === 'totw' && (
            <TotwVotingTab
              onOpenCard={(targetId) => setEditingCardUserId(targetId)}
              onOpenCardEditor={(targetId) => setEditingCardUserId(targetId)}
            />
          )}

        {/* TAB 2: JOGADORES / CARTAS */}
        {activeTab === 'jogadores' && (
          <div className="flex flex-col gap-6">
            {/* Banner if current player hasn't created card yet */}
            {firebaseUser && !playerCard && (
              <div className="p-5 rounded-3xl bg-gradient-to-r from-amber-500/20 via-amber-500/10 to-transparent border-2 border-amber-400/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xl">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-500 text-stone-950 flex items-center justify-center font-black shadow-md shrink-0">
                    <Sparkles className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-bold text-amber-300">
                      Você ainda não criou a sua Carta FIFA!
                    </h3>
                    <p className="text-xs text-stone-300 mt-0.5">
                      Crie sua carta agora para definir sua foto, posição e atributos iniciais para entrar nas escalações do grupo.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingCardUserId(firebaseUser.uid)}
                  className="px-6 py-3 rounded-2xl font-display text-sm font-black bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 shadow-lg shadow-amber-500/20 hover:brightness-110 active:scale-95 transition-all whitespace-nowrap flex items-center gap-2"
                >
                  <Plus className="w-4 h-4 stroke-[3]" /> CRIAR MINHA CARTA
                </button>
              </div>
            )}

            {/* SUB-ABAS: CARTAS DO ELENCO vs ARTILHARIA & GARÇONS (G/A) */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-stone-900/90 border border-white/10 w-fit shadow-md">
                <button
                  type="button"
                  onClick={() => setJogadoresSubTab('cartas')}
                  className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${
                    jogadoresSubTab === 'cartas'
                      ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 shadow-md'
                      : 'text-stone-300 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <IdCard className="w-4 h-4" /> Cartas do Elenco
                </button>

                <button
                  type="button"
                  onClick={() => setJogadoresSubTab('stats')}
                  className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${
                    jogadoresSubTab === 'stats'
                      ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 shadow-md'
                      : 'text-stone-300 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Flame className="w-4 h-4" /> Artilharia & Garçons (G/A)
                </button>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {jogadoresSubTab === 'cartas' && isAdmin && (
                  <button
                    type="button"
                    onClick={() => setShowAddGuestModal(true)}
                    className="px-4 py-2.5 rounded-xl font-bold text-xs shadow transition-all flex items-center gap-2 bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500 text-stone-950 hover:brightness-110 font-black cursor-pointer active:scale-95"
                    title="Adicionar atleta convidado sem necessidade de login"
                  >
                    <UserPlus className="w-4 h-4 stroke-[2.5]" />
                    <span>+ Convidado</span>
                  </button>
                )}

                {jogadoresSubTab === 'cartas' && firebaseUser && (
                  <button
                    type="button"
                    onClick={() => setEditingCardUserId(firebaseUser.uid)}
                    className={`px-5 py-2.5 rounded-xl font-bold text-xs shadow transition-all flex items-center gap-2 ${
                      !playerCard
                        ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 hover:brightness-110 font-black'
                        : 'bg-white/10 hover:bg-white/20 text-stone-200 border border-white/15'
                    }`}
                  >
                    <Edit3 className="w-4 h-4" /> {!playerCard ? 'Criar Minha Carta' : 'Alterar Foto da Minha Carta'}
                  </button>
                )}
              </div>
            </div>

            {/* SUB-ABA 2: ARTILHARIA, GARÇONS & G/A */}
            {jogadoresSubTab === 'stats' && (
              <PlayersLeaderboardSubTab
                onOpenCard={(targetId) => setEditingCardUserId(targetId)}
                selectedPeriod={statsPeriod}
                onPeriodChange={setStatsPeriod}
              />
            )}

            {/* SUB-ABA 1: CARTAS DO ELENCO (ORDENADAS POR PADRÃO POR G/A) */}
            {jogadoresSubTab === 'cartas' && (
              <>
                <div className="flex justify-between items-center flex-wrap gap-4">
                  <div>
                    <h2 className="font-display text-2xl font-black text-amber-300">Cartas do Elenco</h2>
                    <p className="text-xs text-stone-400">
                      Cartas ordenadas por padrão por <strong className="text-amber-300">G/A</strong> (participações em gol). Quem mais decide aparece no topo.
                    </p>
                  </div>
                  {/* Period Filter for Cards */}
                  <div className="w-full sm:w-auto">
                    <PeriodSelector
                      compact
                      selectedPeriod={statsPeriod}
                      onSelectPeriod={setStatsPeriod}
                      availableMonths={availableMonths}
                      totalMatchesInPeriod={filteredMatchesForApp.length}
                    />
                  </div>
                </div>

            {/* Position Filter & Search Bar */}
            {(() => {
              const allMembersList = currentGroup.memberIds || [];
              const totalCards = allMembersList.filter((id) => !!groupCards[id]).length;

              const isGKPos = (c: any) => c.isGK || c.position === 'GOL';
              const isDefPos = (c: any) =>
                !c.isGK && ['DEF', 'LAT'].includes(c.position);
              const isMidPos = (c: any) =>
                !c.isGK && ['MEI', 'VOL'].includes(c.position);
              const isAttPos = (c: any) =>
                !c.isGK && ['ATA'].includes(c.position);

              const countGK = allMembersList.filter((id) => groupCards[id] && isGKPos(groupCards[id])).length;
              const countDef = allMembersList.filter((id) => groupCards[id] && isDefPos(groupCards[id])).length;
              const countMid = allMembersList.filter((id) => groupCards[id] && isMidPos(groupCards[id])).length;
              const countAtt = allMembersList.filter((id) => groupCards[id] && isAttPos(groupCards[id])).length;
              const countInjured = allMembersList.filter(
                (id) => (currentGroup.injuredPlayerIds || []).includes(id) || !!groupCards[id]?.isInjured
              ).length;

              return (
                <div className="flex flex-col gap-3 p-4 rounded-3xl bg-white/5 border border-amber-500/20 backdrop-blur-sm">
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                    {/* Main Sector Filters */}
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
                      <button
                        type="button"
                        onClick={() => setPositionFilter('ALL')}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${
                          positionFilter === 'ALL'
                            ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 font-black shadow-md'
                            : 'bg-white/5 text-stone-300 hover:bg-white/10 border border-white/10'
                        }`}
                      >
                        <Filter className="w-3.5 h-3.5" /> Todos ({totalCards})
                      </button>

                      <button
                        type="button"
                        onClick={() => setPositionFilter('GOL')}
                        className={`px-3 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${
                          positionFilter === 'GOL'
                            ? 'bg-amber-400 text-stone-950 font-black shadow-md'
                            : 'bg-white/5 text-stone-300 hover:bg-white/10 border border-white/10'
                        }`}
                      >
                        🧤 Goleiros ({countGK})
                      </button>

                      <button
                        type="button"
                        onClick={() => setPositionFilter('DEF')}
                        className={`px-3 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${
                          positionFilter === 'DEF'
                            ? 'bg-amber-400 text-stone-950 font-black shadow-md'
                            : 'bg-white/5 text-stone-300 hover:bg-white/10 border border-white/10'
                        }`}
                      >
                        <Shield className="w-3.5 h-3.5" /> Defesa ({countDef})
                      </button>

                      <button
                        type="button"
                        onClick={() => setPositionFilter('MEI')}
                        className={`px-3 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${
                          positionFilter === 'MEI'
                            ? 'bg-amber-400 text-stone-950 font-black shadow-md'
                            : 'bg-white/5 text-stone-300 hover:bg-white/10 border border-white/10'
                        }`}
                      >
                        <Zap className="w-3.5 h-3.5" /> Meio-Campo ({countMid})
                      </button>

                      <button
                        type="button"
                        onClick={() => setPositionFilter('ATA')}
                        className={`px-3 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${
                          positionFilter === 'ATA'
                            ? 'bg-amber-400 text-stone-950 font-black shadow-md'
                            : 'bg-white/5 text-stone-300 hover:bg-white/10 border border-white/10'
                        }`}
                      >
                        <Crosshair className="w-3.5 h-3.5" /> Ataque ({countAtt})
                      </button>

                      {countInjured > 0 && (
                        <button
                          type="button"
                          onClick={() => setPositionFilter(positionFilter === 'INJURED' ? 'ALL' : 'INJURED')}
                          className={`px-3 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${
                            positionFilter === 'INJURED'
                              ? 'bg-red-600 text-white font-black shadow-md'
                              : 'bg-red-500/10 text-red-300 hover:bg-red-500/20 border border-red-500/30'
                          }`}
                        >
                          <AmbulanceIcon className="w-4 h-3.5" /> DM ({countInjured})
                        </button>
                      )}
                    </div>

                    {/* Quick Search & Creator Add G/A Button */}
                    <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                      <div className="relative min-w-[200px] flex-1">
                        <Search className="w-4 h-4 text-stone-400 absolute left-3 top-2.5" />
                        <input
                          type="text"
                          placeholder="Buscar por nome ou apelido..."
                          value={searchPlayer}
                          onChange={(e) => setSearchPlayer(e.target.value)}
                          className="w-full pl-9 pr-3 py-2 rounded-xl bg-black/40 border border-white/10 text-xs text-stone-200 placeholder-stone-500 focus:outline-none focus:border-amber-400 transition-colors"
                        />
                      </div>

                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => {
                            setPreselectedGaPlayerId(undefined);
                            setShowAddGaModal(true);
                          }}
                          className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:from-amber-300 hover:to-yellow-300 text-stone-950 text-xs font-black flex items-center gap-1.5 shadow-md shadow-amber-500/20 active:scale-95 transition-all shrink-0 cursor-pointer"
                          title="Adicionar gols e assistências para um jogador (Função do Criador)"
                        >
                          <Plus className="w-3.5 h-3.5 stroke-[3]" />
                          <span>Adicionar G/A</span>
                          <span className="text-[10px] bg-black/20 px-1 py-0.2 rounded font-bold">⚽👟</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Specific Official Positions: GOL, DEF, LAT, VOL, MEI, ATA + OVR Sort Toggle */}
                  <div className="flex items-center justify-between gap-2 flex-wrap pt-1 border-t border-white/5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] uppercase font-bold text-stone-400 mr-1">Posição:</span>
                      {['GOL', 'DEF', 'LAT', 'VOL', 'MEI', 'ATA'].map((pos) => {
                        const isSelected = positionFilter === pos;
                        return (
                          <button
                            key={pos}
                            type="button"
                            onClick={() => setPositionFilter(isSelected ? 'ALL' : pos)}
                            className={`px-2.5 py-0.5 rounded-lg text-[10px] font-black transition-all ${
                              isSelected
                                ? 'bg-amber-400 text-stone-950 shadow'
                                : 'bg-white/5 text-stone-400 hover:text-stone-200 hover:bg-white/10 border border-white/5'
                            }`}
                          >
                            {pos}
                          </button>
                        );
                      })}
                    </div>

                    {/* Card Sort Order Selector (Defaults to G/A descending) */}
                    <button
                      type="button"
                      onClick={() => {
                        setPlayerCardSort((prev) => {
                          if (prev === 'ga_desc') return 'ga_asc';
                          if (prev === 'ga_asc') return 'ovr_desc';
                          if (prev === 'ovr_desc') return 'ovr_asc';
                          if (prev === 'ovr_asc') return 'name_asc';
                          return 'ga_desc';
                        });
                      }}
                      className={`px-3 py-1 rounded-xl text-[11px] font-black transition-all flex items-center gap-1.5 ${
                        playerCardSort.startsWith('ga')
                          ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 shadow-md ring-1 ring-amber-300'
                          : 'bg-white/5 text-stone-300 hover:bg-white/10 border border-white/10'
                      }`}
                    >
                      <ArrowUpDown className="w-3.5 h-3.5" />
                      {playerCardSort === 'ga_desc'
                        ? 'G/A: Maior ➔ Menor (Padrão)'
                        : playerCardSort === 'ga_asc'
                        ? 'G/A: Menor ➔ Maior'
                        : playerCardSort === 'ovr_desc'
                        ? 'OVR: Maior ➔ Menor'
                        : playerCardSort === 'ovr_asc'
                        ? 'OVR: Menor ➔ Maior'
                        : 'Nome: A-Z'}
                    </button>
                  </div>
                </div>
              );
            })()}

            {/* Cards Grid - Responsive for mobile */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4 justify-items-center">
              {(currentGroup.memberIds || [])
                .filter((mId) => {
                  const card = groupCards[mId];
                  const member = groupMembers[mId];

                  // If searching by text
                  if (searchPlayer.trim()) {
                    const q = searchPlayer.toLowerCase();
                    const nameMatch = member?.name?.toLowerCase().includes(q);
                    const nickMatch = member?.nick?.toLowerCase().includes(q);
                    const posMatch = card?.position?.toLowerCase().includes(q);
                    if (!nameMatch && !nickMatch && !posMatch) return false;
                  }

                  // If user has no card yet and is current user, always allow when filter is ALL
                  if (mId === firebaseUser.uid && !card) {
                    return positionFilter === 'ALL';
                  }

                  if (!card) return false;

                  if (positionFilter === 'ALL') return true;
                  if (positionFilter === 'INJURED') {
                    return (currentGroup.injuredPlayerIds || []).includes(mId) || !!card.isInjured;
                  }
                  if (positionFilter === 'GOL') return card.isGK || card.position === 'GOL';
                  if (positionFilter === 'DEF')
                    return !card.isGK && ['DEF', 'LAT'].includes(card.position);
                  if (positionFilter === 'MEI')
                    return !card.isGK && ['MEI', 'VOL'].includes(card.position);
                  if (positionFilter === 'ATA')
                    return !card.isGK && ['ATA'].includes(card.position);

                  // Specific position match
                  return card.position === positionFilter;
                })
                .sort((aId, bId) => {
                  const cardA = groupCards[aId];
                  const cardB = groupCards[bId];
                  const mendesOtherA = MENDES_UIDS.includes(aId) ? MENDES_UIDS.find((u) => u !== aId) : null;
                  const mendesOtherB = MENDES_UIDS.includes(bId) ? MENDES_UIDS.find((u) => u !== bId) : null;
                  const pStatsA = periodStatsMap[aId] || (mendesOtherA ? periodStatsMap[mendesOtherA] : null) || { goals: 0, assists: 0, matches: 0, totalGa: 0 };
                  const pStatsB = periodStatsMap[bId] || (mendesOtherB ? periodStatsMap[mendesOtherB] : null) || { goals: 0, assists: 0, matches: 0, totalGa: 0 };
                  const statsA = stats[aId] || (mendesOtherA ? stats[mendesOtherA] : null) || { goals: 0, assists: 0, matches: 0 };
                  const statsB = stats[bId] || (mendesOtherB ? stats[mendesOtherB] : null) || { goals: 0, assists: 0, matches: 0 };
                  const gaA = pStatsA.totalGa;
                  const gaB = pStatsB.totalGa;
                  const goalsA = pStatsA.goals;
                  const goalsB = pStatsB.goals;
                  const ovrA = cardA ? calculateOVR(cardA, statsA) : 0;
                  const ovrB = cardB ? calculateOVR(cardB, statsB) : 0;

                  if (playerCardSort === 'ga_desc') {
                    if (gaB !== gaA) return gaB - gaA; // Most G/A on top, lowest on bottom
                    if (goalsB !== goalsA) return goalsB - goalsA; // tiebreaker: goals
                    if (ovrB !== ovrA) return ovrB - ovrA; // tiebreaker: OVR
                    const nameA = groupMembers[aId]?.nick || groupMembers[aId]?.name || '';
                    const nameB = groupMembers[bId]?.nick || groupMembers[bId]?.name || '';
                    return nameA.localeCompare(nameB);
                  }
                  if (playerCardSort === 'ga_asc') {
                    if (gaA !== gaB) return gaA - gaB;
                    if (goalsA !== goalsB) return goalsA - goalsB;
                    return ovrA - ovrB;
                  }
                  if (playerCardSort === 'ovr_desc') {
                    if (ovrB !== ovrA) return ovrB - ovrA;
                    return gaB - gaA;
                  }
                  if (playerCardSort === 'ovr_asc') {
                    if (ovrA !== ovrB) return ovrA - ovrB;
                    return gaA - gaB;
                  }
                  if (playerCardSort === 'name_asc') {
                    const nameA = groupMembers[aId]?.nick || groupMembers[aId]?.name || '';
                    const nameB = groupMembers[bId]?.nick || groupMembers[bId]?.name || '';
                    return nameA.localeCompare(nameB);
                  }
                  return 0;
                })
                .map((mId) => {
                const card = groupCards[mId];
                const member = groupMembers[mId];
                const isInjured = (currentGroup.injuredPlayerIds || []).includes(mId) || !!card?.isInjured;

                // If this is the current user and they have no card yet, render creation placeholder
                if (mId === firebaseUser.uid && !card) {
                  return (
                    <div key={mId} className="flex flex-col items-center gap-2 w-full max-w-[230px]">
                      <div
                        onClick={() => setEditingCardUserId(firebaseUser.uid)}
                        className="w-full aspect-[2/3] rounded-3xl border-2 border-dashed border-amber-400/50 hover:border-amber-400 bg-amber-400/5 hover:bg-amber-400/10 transition-all flex flex-col items-center justify-center p-4 text-center gap-3 cursor-pointer group shadow-lg"
                      >
                        <div className="w-12 h-12 rounded-2xl bg-amber-400/20 border border-amber-400/40 text-amber-400 group-hover:scale-110 transition-transform flex items-center justify-center">
                          <Plus className="w-6 h-6 stroke-[3]" />
                        </div>
                        <div>
                          <span className="font-display text-xs sm:text-sm font-bold text-amber-300 block">
                            Criar Minha Carta
                          </span>
                          <span className="text-[10px] text-stone-400 mt-1 block">
                            Clique para personalizar
                          </span>
                        </div>
                      </div>
                      <span className="font-bold text-xs text-stone-200 truncate max-w-[120px]">
                        {userProfile?.nick || userProfile?.name || 'Você'}
                      </span>
                    </div>
                  );
                }

                if (!card) return null;

                return (
                  <div key={mId} className="mobile-card-item flex flex-col items-center gap-1.5 w-full max-w-[230px]">
                    {(() => {
                      const mendesOther = MENDES_UIDS.includes(mId) ? MENDES_UIDS.find((u) => u !== mId) : null;
                      const effectiveStats = stats[mId] || (mendesOther ? stats[mendesOther] : undefined);
                      return (
                        <FIFAcard
                          card={card}
                          user={member}
                          stats={effectiveStats}
                          isInjured={isInjured}
                          latestMatchOverride={latestOfficialMatch}
                          onClick={() => {
                            setEditingCardUserId(mId);
                          }}
                        />
                      );
                    })()}

                    {/* G/A and Award Badges under card */}
                    <div className="flex flex-col items-center gap-1 w-full">
                      {(() => {
                        const mendesOther = MENDES_UIDS.includes(mId) ? MENDES_UIDS.find((u) => u !== mId) : null;
                        const pStats = periodStatsMap[mId] || (mendesOther ? periodStatsMap[mendesOther] : null) || { goals: 0, assists: 0, totalGa: 0 };
                        const goals = pStats.goals;
                        const assists = pStats.assists;
                        const userGa = pStats.totalGa;
                        return (
                          <div
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-amber-500/20 to-yellow-500/20 border border-amber-500/40 text-[10px] font-black text-amber-300 shadow-sm"
                            title={`${userGa} Participações em gol (${goals} Gols, ${assists} Assistências) • Período: ${targetStatsPeriod.label}`}
                          >
                            <Flame className="w-3 h-3 fill-amber-400 text-amber-400" />
                            <span>{userGa} G/A</span>
                            <span className="text-stone-400 font-normal text-[9px]">
                              ({goals}G / {assists}A)
                            </span>
                            {!targetStatsPeriod.isAll && (
                              <span className="text-amber-400 text-[9px] font-bold">
                                • {targetStatsPeriod.shortLabel}
                              </span>
                            )}
                          </div>
                        );
                      })()}

                      {isAdmin && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreselectedGaPlayerId(mId);
                            setShowAddGaModal(true);
                          }}
                          className="text-[9.5px] font-bold text-amber-300/80 hover:text-amber-200 flex items-center gap-0.5 transition-colors bg-white/5 hover:bg-white/10 px-2 py-0.5 rounded-full border border-amber-400/20 active:scale-95"
                          title="Adicionar gols e assistências para este jogador"
                        >
                          <Plus className="w-2.5 h-2.5" /> Adicionar G/A
                        </button>
                      )}

                      {/* TOTM and TOTW Badges */}
                      <div className="flex flex-wrap items-center justify-center gap-1">
                        {(card?.special === 'totm' || (card?.totmCount || 0) > 0) && (
                          <span
                            className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-400/60 text-[9.5px] font-black text-emerald-200 shadow-sm"
                            title={`Craque do Mês (TOTM) • Conquistou ${card.totmCount || 1}x`}
                          >
                            <span>⚡ TOTM</span>
                            {(card.totmCount || 0) > 1 && <span className="text-[8.5px]">({card.totmCount}x)</span>}
                          </span>
                        )}
                        {(card?.totwCount || 0) > 0 && (
                          <span
                            className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-[9.5px] font-black text-amber-300 shadow-sm"
                            title={`Seleção da Semana (TOTW) • Conquistou ${card.totwCount}x`}
                          >
                            <span>⭐ TOTW</span>
                            <span className="text-[8.5px]">({card.totwCount}x)</span>
                          </span>
                        )}
                        {(card?.isGuest || member?.isGuest) && (
                          <span
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-stone-800 border border-amber-400/40 text-[9.5px] font-black text-amber-300 shadow-sm"
                            title="Atleta Convidado (perfil avulso criado sem login)"
                          >
                            <span>👤 Convidado</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-center gap-1.5 w-full">
                      <span className="font-bold text-xs text-stone-200 truncate max-w-[110px]">
                        {member?.nick || member?.name}
                      </span>

                      {/* Exibição da Ambulância e ativação/desativação para Administradores */}
                      {isInjured ? (
                        isAdmin ? (
                          <button
                            type="button"
                            onClick={async (e) => {
                              e.stopPropagation();
                              await togglePlayerInjury(mId, false);
                              setInjuryToast({
                                name: member?.nick || member?.name || 'Jogador',
                                action: 'deactivated'
                              });
                              setTimeout(() => setInjuryToast(null), 3500);
                            }}
                            className="group/amb relative p-0.5 rounded-lg hover:bg-red-500/20 active:scale-95 transition-all cursor-pointer flex items-center shrink-0"
                            title="Jogador lesionado (no DM). Clique para desativar a lesão (ADM)."
                          >
                            <AmbulanceIcon className="w-5 h-4 sm:w-6 sm:h-5 transition-transform group-hover/amb:scale-110 drop-shadow" animate />
                            <span className="sr-only">Desativar lesão de {member?.nick || member?.name}</span>
                          </button>
                        ) : (
                          <span
                            className="inline-flex items-center shrink-0 cursor-help"
                            title="Jogador lesionado (no Departamento Médico)"
                          >
                            <AmbulanceIcon className="w-5 h-4 sm:w-6 sm:h-5 drop-shadow" />
                          </span>
                        )
                      ) : (
                        isAdmin && (
                          <button
                            type="button"
                            onClick={async (e) => {
                              e.stopPropagation();
                              await togglePlayerInjury(mId, true);
                              setInjuryToast({
                                name: member?.nick || member?.name || 'Jogador',
                                action: 'activated'
                              });
                              setTimeout(() => setInjuryToast(null), 3500);
                            }}
                            className="group/amb p-0.5 rounded-lg opacity-25 hover:opacity-100 hover:bg-white/10 active:scale-95 transition-all cursor-pointer flex items-center shrink-0"
                            title="Ativar lesão (colocar jogador no DM)"
                          >
                            <AmbulanceIcon className="w-5 h-4 sm:w-6 sm:h-5 grayscale group-hover/amb:grayscale-0 transition-all" />
                            <span className="sr-only">Ativar lesão de {member?.nick || member?.name}</span>
                          </button>
                        )
                      )}

                      {(isAdmin || mId === firebaseUser.uid) && (
                        <button
                          type="button"
                          onClick={() => setEditingCardUserId(mId)}
                          className="text-amber-400 hover:text-amber-300 p-0.5 rounded-lg hover:bg-white/5 transition-colors"
                          title={
                            isAdmin
                              ? 'Editar carta completa (ADM)'
                              : 'Editar sua altura, peso e foto'
                          }
                        >
                          <Edit3 className="w-3 h-3" />
                        </button>
                      )}

                      {/* Excluir Perfil de Convidado (ADM) */}
                      {isAdmin && (card?.isGuest || member?.isGuest) && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setGuestToDeleteId(mId);
                          }}
                          className="text-rose-400 hover:text-rose-300 p-0.5 rounded-lg hover:bg-rose-500/20 active:scale-95 transition-all cursor-pointer"
                          title="Apagar este perfil de convidado permanentemente"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    )}

        {/* TAB 3: Hall of Fame (Replaced Escalação) */}
        {activeTab === 'hall_da_fama' && (
          <HallOfFameTab onSelectPlayer={(targetId) => setEditingCardUserId(targetId)} />
        )}

        {/* TAB: Times de Hoje (Temporary) */}
        {activeTab === 'times_hoje' && (
          <TodayTeamsView onGoToMatchFlow={() => handleSelectTab('proxima')} />
        )}

        {/* TAB 4: Próxima Partida */}
        {activeTab === 'proxima' && <SmartMatchFlow />}

        {/* TAB 5: Histórico */}
        {activeTab === 'historico' && <MatchHistory />}

        {/* TAB: Amistosos (Jogos contra times de fora) */}
        {activeTab === 'amistosos' && <FriendlyMatchesTab />}

        {/* TAB 6: Grupo */}
        {activeTab === 'grupo' && (
          <GroupManagement onOpenCardEditor={(targetId) => setEditingCardUserId(targetId)} />
        )}

        {/* TAB 7: ADMs (Only Accessible to Admins) */}
        {activeTab === 'adms' && isAdmin && (
          <AdmsManagementTab onOpenCard={(targetId) => setEditingCardUserId(targetId)} />
        )}

        {/* Fallback to Painel if activeTab is not matched */}
        {!['painel', 'totw', 'jogadores', 'tatica', 'hall_da_fama', 'times_hoje', 'proxima', 'historico', 'amistosos', 'grupo', 'adms'].includes(activeTab) && (
          <HomeGroupDashboard
            onNavigateTab={(tab) => handleSelectTab(tab)}
            onOpenCard={(uId) => setEditingCardUserId(uId)}
            onOpenVotingReminder={() => setVotingReminderDismissed(false)}
            pendingVotesNotice={
              isMatchDay && (needsMvpVote || needsTotwVote)
                ? { hasPendingMvp: needsMvpVote, hasPendingTotw: needsTotwVote }
                : null
            }
          />
        )}
        </ErrorBoundary>
      </main>

      {/* Biometry Prompt for Users Missing Height/Weight */}
      {playerCard && !dismissedBiometry && (
        <BiometryPromptModal
          currentCard={playerCard}
          onClose={() => setDismissedBiometry(true)}
        />
      )}

      {/* MVP Points Distribution Modal */}
      {(() => {
        const userCard = (firebaseUser ? groupCards[firebaseUser.uid] : null) || playerCard;
        const pendingRewards = userCard?.pendingMvpRewards || [];
        const activeReward = pendingRewards.find((r) => r.id !== dismissedRewardId);

        if (!activeReward || !userCard) return null;

        return (
          <MvpRewardClaimModal
            reward={activeReward}
            card={userCard}
            userName={userProfile?.nick || userProfile?.name || 'Jogador'}
            onClaim={distributeMvpReward}
            onClose={() => setDismissedRewardId(activeReward.id)}
          />
        );
      })()}

      {/* Modals */}
      {editingCardUserId && cardToEdit && (
        <CardEditorModal
          userId={editingCardUserId}
          initialCard={cardToEdit}
          userProfile={userProfileOfEditingCard}
          stats={stats[editingCardUserId]}
          isAdmin={isAdmin}
          isOwnCard={editingCardUserId === firebaseUser.uid}
          isCreation={isCreationMode}
          onClose={() => setEditingCardUserId(null)}
          onSave={async (updatedData) => {
            if (editingCardUserId === firebaseUser.uid) {
              await updatePlayerCard(updatedData);
            } else if (isAdmin) {
              await updateMemberCard(editingCardUserId, updatedData);
            }
          }}
        />
      )}

      {showAccountModal && <AccountModal onClose={() => setShowAccountModal(false)} />}

      {/* Voting Reminder Modal (Surges automatically on match day if votes are pending) */}
      <VotingReminderModal
        isOpen={shouldShowVotingReminder}
        onClose={() => {
          sessionStorage.setItem('futsabadao_dismissed_voting_reminder', 'true');
          setVotingReminderDismissed(true);
        }}
        onNavigateToTotw={() => handleSelectTab('totw')}
        latestMatch={activePendingMvpMatch || latestMatch}
        needsMvpVote={needsMvpVote}
        needsTotwVote={needsTotwVote}
      />

      {/* Toast Notification when injury is toggled */}
      {injuryToast && (
        <div className="fixed bottom-6 right-6 z-[9999] flex items-center gap-3 px-4 py-3 rounded-2xl bg-stone-900/95 border border-red-500/50 shadow-2xl backdrop-blur-md animate-bounce">
          <AmbulanceIcon className="w-6 h-5" animate={injuryToast.action === 'activated'} />
          <div>
            <p className="text-xs font-bold text-stone-100">
              {injuryToast.action === 'activated'
                ? `${injuryToast.name} no Departamento Médico`
                : `${injuryToast.name} liberado do DM`}
            </p>
            <p className="text-[11px] text-stone-400">
              {injuryToast.action === 'activated'
                ? 'Lesão ativada • Ambulância exibida ao lado do nome'
                : 'Lesão desativada com sucesso'}
            </p>
          </div>
        </div>
      )}

      {/* Toast Notification when theme was just applied */}
      {themeUpdatedToast && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[9999] px-6 py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500 text-stone-950 font-display font-black text-xs uppercase tracking-wider shadow-2xl shadow-amber-500/50 border border-white/40 flex items-center gap-3 animate-bounce">
          <Sparkles className="w-4 h-4 text-stone-950 shrink-0" />
          <span>Nova estética oficial aplicada e atualizada em tempo real!</span>
        </div>
      )}

      {/* Real-time Theme Sync Overlay for online users */}
      {themeSyncing && (
        <div className="fixed inset-0 z-[99999] bg-black/85 backdrop-blur-md flex flex-col items-center justify-center gap-4 text-center p-6 select-none animate-fadeIn">
          <div className="relative">
            <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-amber-400 via-amber-500 to-amber-700 flex items-center justify-center shadow-2xl shadow-amber-500/50">
              <Sparkles className="w-10 h-10 text-stone-950 animate-pulse" />
            </div>
            <div className="absolute -inset-2 rounded-3xl bg-amber-400/30 blur-lg animate-pulse pointer-events-none" />
          </div>
          <div className="space-y-2 max-w-md">
            <span className="px-3 py-1 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/40 text-[11px] font-black uppercase tracking-wider">
              Controle do Criador • Tempo Real
            </span>
            <h3 className="font-display text-2xl font-black text-white uppercase tracking-wider">
              Estética do Site Atualizada!
            </h3>
            <p className="text-xs text-stone-300 font-medium leading-relaxed">
              O criador aplicou novas cores e degradê ao site. Atualizando sua tela agora mesmo...
            </p>
          </div>
          <div className="w-52 h-1.5 bg-stone-800 rounded-full overflow-hidden mt-2">
            <div className="w-full h-full bg-gradient-to-r from-amber-400 to-amber-200 animate-pulse" />
          </div>
        </div>
      )}

      {showAddGaModal && (
        <AddPlayerGaModal
          isOpen={showAddGaModal}
          onClose={() => {
            setShowAddGaModal(false);
            setPreselectedGaPlayerId(undefined);
          }}
          initialUserId={preselectedGaPlayerId}
        />
      )}

      {/* Modal para Adicionar Convidado */}
      <AddGuestModal
        isOpen={showAddGuestModal}
        onClose={() => setShowAddGuestModal(false)}
      />

      {/* Modal de Confirmação para Excluir Perfil de Convidado */}
      {guestToDeleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-fadeIn">
          <div className="bg-stone-900 border-2 border-rose-500/50 rounded-3xl p-5 sm:p-6 max-w-md w-full space-y-4 shadow-2xl animate-scaleUp">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-rose-500/20 border border-rose-500/40 text-rose-400 flex items-center justify-center shrink-0">
                <Trash2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-display text-base sm:text-lg font-black text-white">
                  Excluir Perfil de Convidado
                </h3>
                <p className="text-xs text-rose-300 font-bold">
                  {groupMembers[guestToDeleteId]?.nick || groupMembers[guestToDeleteId]?.name || 'Atleta Convidado'}
                </p>
              </div>
            </div>

            <p className="text-xs text-stone-300 leading-relaxed">
              Tem certeza que deseja apagar permanentemente o perfil deste atleta convidado? Sua carta e estatísticas vinculadas serão removidas do grupo.
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => setGuestToDeleteId(null)}
                disabled={isDeletingGuest}
                className="px-4 py-2.5 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 text-stone-300 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeletingGuest}
                onClick={async () => {
                  if (!guestToDeleteId) return;
                  setIsDeletingGuest(true);
                  const res = await deleteGuestMember(guestToDeleteId);
                  setIsDeletingGuest(false);
                  setGuestToDeleteId(null);
                  setGuestActionToast(res.message);
                  setTimeout(() => setGuestActionToast(null), 3500);
                }}
                className="px-5 py-2.5 rounded-xl font-display text-xs font-black uppercase tracking-wider bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-950/40 transition-all flex items-center gap-1.5 active:scale-95 disabled:opacity-40 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isDeletingGuest ? 'Apagando...' : 'Sim, Apagar Perfil'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast de Convidado */}
      {guestActionToast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[9999] flex items-center gap-2.5 px-5 py-3 rounded-2xl bg-stone-900/95 border border-amber-500/40 text-xs font-bold text-amber-300 shadow-2xl backdrop-blur-md animate-bounce">
          <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{guestActionToast}</span>
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <GroupProvider>
        <MainAppContent />
      </GroupProvider>
    </AuthProvider>
  );
}

