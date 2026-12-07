import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useGroup } from '../context/GroupContext';
import { isGroupOwner, isGroupAdmin } from '../utils/groupPermissions';
import { calculateOVR, OutfieldAttributes, GoalkeeperAttributes, CustomRole, SiteThemeSettings, MatchMvpVote } from '../types';
import {
  Shield,
  ShieldCheck,
  ShieldAlert,
  UserPlus,
  UserMinus,
  RotateCcw,
  RefreshCw,
  Users,
  UserCheck,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Sparkles,
  Search,
  FileText,
  Trash2,
  Crown,
  Gavel,
  Vote,
  Mail,
  Palette,
  Sliders,
  Check,
  X,
  Lock,
  ChevronRight,
  Eye,
  Settings,
  Flame,
  Activity,
  Layers,
  Award,
  Medal,
  Plus,
  Minus,
  ToggleLeft,
  ToggleRight,
  Smile,
  Trophy,
  Star
} from 'lucide-react';

interface AdmsManagementTabProps {
  onOpenCard?: (userId: string) => void;
}

type AdminSubTab = 'conselho' | 'usuarios' | 'votos' | 'premiacoes' | 'moderacao' | 'criador';

export const AdmsManagementTab: React.FC<AdmsManagementTabProps> = ({ onOpenCard }) => {
  const { firebaseUser, userProfile } = useAuth();
  const {
    currentGroup,
    groupMembers,
    groupCards,
    updateMemberCard,
    promoteModerator,
    demoteModerator,
    toggleRotatingGk,
    setRotatingGkMembers,
    clearWeeklyRsvps,
    auditLogs,
    clearAllAuditLogs,
    occupyCouncilChair,
    leaveCouncilChair,
    startCouncilDiscussion,
    resetCouncilSession,
    submitCouncilReview,
    applyCouncilJudgmentsDirectly,
    updateCustomRoles,
    updateSiteThemeSettings,
    updatePlayerManualAwards,
    realignTotmCardsWithTiebreak,
    createCustomAward,
    updateCustomAward,
    deleteCustomAward,
    assignCustomAward,
    setAllowModeratorsCustomAwards,
    setTotwRound,
    restoreRound4AndOpenRound5,
    matches,
    finalizeMatchMvpVoting
  } = useGroup();

  const [restoringRound4, setRestoringRound4] = useState(false);
  const [activeSubTab, setActiveSubTab] = useState<AdminSubTab>(() => {
    const saved = sessionStorage.getItem('futsabadao_active_admin_subtab') as AdminSubTab | null;
    return saved || 'conselho';
  });

  useEffect(() => {
    sessionStorage.setItem('futsabadao_active_admin_subtab', activeSubTab);
  }, [activeSubTab]);

  // Creator Voting Transparency State
  const [transparencyVotingType, setTransparencyVotingType] = useState<'totw' | 'mvp'>('totw');
  const [selectedTranspMatchId, setSelectedTranspMatchId] = useState<string>('');

  // Creator Voting Finalization State
  const [selectedVotingMatchId, setSelectedVotingMatchId] = useState<string>('');
  const [finalizingMvp, setFinalizingMvp] = useState(false);
  const [finalizeSuccessMsg, setFinalizeSuccessMsg] = useState<string | null>(null);

  const [searchMember, setSearchMember] = useState('');
  const [selectedMemberToPromote, setSelectedMemberToPromote] = useState('');
  const [clearingList, setClearingList] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  // Manual Awards & Custom Awards State
  const [searchAwardPlayer, setSearchAwardPlayer] = useState('');
  const [newAwardName, setNewAwardName] = useState('');
  const [newAwardEmoji, setNewAwardEmoji] = useState('🏆');
  const [newAwardDesc, setNewAwardDesc] = useState('');
  const [creatingAward, setCreatingAward] = useState(false);
  const [selectedRecipientByAward, setSelectedRecipientByAward] = useState<Record<string, string>>({});
  const [awardFeedbackMsg, setAwardFeedbackMsg] = useState<string | null>(null);

  // Council evaluation state
  const [selectedPlayerForReview, setSelectedPlayerForReview] = useState<string>('');
  const [reviewAttributes, setReviewAttributes] = useState<Partial<OutfieldAttributes>>({
    PAC: 75,
    SHO: 75,
    PAS: 75,
    CON: 75,
    DEF: 75,
    PHY: 75
  });
  const [reviewGkAttributes, setReviewGkAttributes] = useState<Partial<GoalkeeperAttributes>>({
    DIV: 75,
    REF: 75,
    HAN: 75,
    POS: 75,
    KIC: 75,
    SPE: 75
  });
  const [isApplyingCouncil, setIsApplyingCouncil] = useState(false);
  const [councilSuccessMsg, setCouncilSuccessMsg] = useState<string | null>(null);
  const [realigningTotm, setRealigningTotm] = useState(false);

  // Creator theme state
  const [themeStartColor, setThemeStartColor] = useState(currentGroup?.siteThemeSettings?.primaryBg || '#2a0815');
  const [themeEndColor, setThemeEndColor] = useState(currentGroup?.siteThemeSettings?.cardBg || '#07243d');
  const [themeAccentColor, setThemeAccentColor] = useState(currentGroup?.siteThemeSettings?.accentColor || '#f59e0b');
  const [savingTheme, setSavingTheme] = useState(false);
  const [themeSuccessMsg, setThemeSuccessMsg] = useState<string | null>(null);

  // Sync color pickers when currentGroup theme changes
  useEffect(() => {
    if (currentGroup?.siteThemeSettings) {
      if (currentGroup.siteThemeSettings.primaryBg) setThemeStartColor(currentGroup.siteThemeSettings.primaryBg);
      if (currentGroup.siteThemeSettings.cardBg) setThemeEndColor(currentGroup.siteThemeSettings.cardBg);
      if (currentGroup.siteThemeSettings.accentColor) setThemeAccentColor(currentGroup.siteThemeSettings.accentColor);
    }
  }, [currentGroup?.siteThemeSettings]);

  // Custom Roles state
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleColor, setNewRoleColor] = useState('#eab308');
  const [newRoleDesc, setNewRoleDesc] = useState('');

  if (!currentGroup || !firebaseUser) return null;

  const isOwner = isGroupOwner(currentGroup, firebaseUser);
  const isMod = isGroupAdmin(currentGroup, firebaseUser);
  const isAdmin = isOwner || isMod;

  // Garantir que a transparência de votos seja visível exclusivamente para o Criador do grupo
  useEffect(() => {
    if (!isOwner && activeSubTab === 'votos') {
      setActiveSubTab('conselho');
    }
  }, [isOwner, activeSubTab]);

  if (!isAdmin) {
    return (
      <div className="w-full max-w-2xl mx-auto py-16 text-center space-y-4">
        <div className="w-16 h-16 rounded-3xl bg-red-950/60 border border-red-500/30 flex items-center justify-center mx-auto text-red-400">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="font-display text-2xl font-black text-white uppercase">Acesso Restrito</h2>
        <p className="text-sm text-stone-400">
          Esta área é exclusiva para o <strong>Criador</strong> e a <strong>Moderação</strong> do clube.
        </p>
      </div>
    );
  }

  const memberIds = currentGroup.memberIds || [];
  const moderators = currentGroup.moderators || [];
  const rotatingGkEnabled = currentGroup.rotatingGkEnabled ?? false;
  const rotatingGkUserIds = currentGroup.rotatingGkUserIds || [];
  const councilSession = (currentGroup as any).adminCouncilSession || {
    id: 'default',
    status: 'lobby',
    seats: {}
  };

  const chair1 = councilSession.seats?.chair1;
  const chair2 = councilSession.seats?.chair2;
  const chair3 = councilSession.seats?.chair3;

  const occupiedChairsCount = (chair1 ? 1 : 0) + (chair2 ? 1 : 0) + (chair3 ? 1 : 0);
  const isUserSeated = chair1?.userId === firebaseUser.uid || chair2?.userId === firebaseUser.uid || chair3?.userId === firebaseUser.uid;
  const isCouncilReady = occupiedChairsCount === 3;

  // Toggle player participation in rotating GK queue
  const handleToggleRotatingGkMember = async (userId: string) => {
    const currentList = rotatingGkUserIds;
    let nextList: string[];
    if (currentList.includes(userId)) {
      nextList = currentList.filter((id) => id !== userId);
    } else {
      nextList = [...currentList, userId];
    }
    await setRotatingGkMembers(nextList);
  };

  const handlePromote = async () => {
    if (!selectedMemberToPromote || !isOwner) return;
    await promoteModerator(selectedMemberToPromote);
    setSelectedMemberToPromote('');
  };

  const handleDemote = async (targetId: string) => {
    if (!isOwner) return;
    await demoteModerator(targetId);
  };

  const handleClearRsvps = async () => {
    setClearingList(true);
    await clearWeeklyRsvps();
    setClearingList(false);
    setShowClearConfirm(false);
  };

  // Council Chair click handler
  const handleChairClick = async (chairIndex: 1 | 2 | 3) => {
    const seat = councilSession.seats?.[`chair${chairIndex}` as keyof typeof councilSession.seats];
    if (seat && seat.userId === firebaseUser.uid) {
      await leaveCouncilChair(chairIndex);
    } else if (!seat) {
      await occupyCouncilChair(chairIndex);
    }
  };

  // Start discussion
  const handleStartDiscussion = async () => {
    if (!isCouncilReady) return;
    await startCouncilDiscussion();
  };

  // Apply Council Judgment to card
  const handleApplyCouncilReviewToPlayer = async () => {
    if (!selectedPlayerForReview) return;
    setIsApplyingCouncil(true);
    try {
      const targetCard = groupCards[selectedPlayerForReview];
      const isGK = targetCard?.isGK || targetCard?.position === 'GOL';

      if (isGK) {
        await updateMemberCard(selectedPlayerForReview, {
          gkAttrs: {
            ...((targetCard as any)?.gkAttrs || {}),
            ...reviewGkAttributes
          } as any
        });
      } else {
        await updateMemberCard(selectedPlayerForReview, {
          attrs: {
            ...((targetCard as any)?.attrs || {}),
            ...reviewAttributes
          } as any
        });
      }

      setCouncilSuccessMsg(`Avaliação do Conselho aplicada com sucesso para ${groupMembers[selectedPlayerForReview]?.name || 'o jogador'}!`);
      setTimeout(() => setCouncilSuccessMsg(null), 4000);
    } catch (e) {
      console.error(e);
    } finally {
      setIsApplyingCouncil(false);
    }
  };

  // Save Theme
  const handleSaveTheme = async () => {
    setSavingTheme(true);
    setThemeSuccessMsg(null);
    try {
      const now = Date.now();
      const newSettings = {
        primaryBg: themeStartColor,
        cardBg: themeEndColor,
        accentColor: themeAccentColor,
        updatedAt: now
      };

      // Store in session and local storage so this browser has the latest timestamp
      sessionStorage.setItem(`futsabadao_applied_theme_ts_${currentGroup.id}`, String(now));
      sessionStorage.setItem('futsabadao_theme_just_updated', 'true');
      sessionStorage.setItem('futsabadao_active_admin_subtab', 'criador');
      sessionStorage.setItem('futsabadao_active_tab', 'adms');
      localStorage.setItem('futsabadao_active_theme', JSON.stringify(newSettings));

      // Apply locally immediately so the creator's browser shows the colors instantly
      document.documentElement.style.setProperty('--theme-bg-start', themeStartColor);
      document.documentElement.style.setProperty('--theme-bg-end', themeEndColor);
      document.documentElement.style.setProperty('--theme-accent', themeAccentColor);

      // Push to Firestore (this notifies all online users in real-time via onSnapshot)
      await updateSiteThemeSettings(newSettings);

      setThemeSuccessMsg('Estética oficial salva com sucesso! Sincronizando com todos online e atualizando a página...');

      // Refresh page for creator after saving to guarantee fresh reload
      setTimeout(() => {
        window.location.reload();
      }, 500);
    } catch (e) {
      console.error(e);
      setSavingTheme(false);
    }
  };

  // Add Custom Role
  const handleAddCustomRole = async () => {
    if (!newRoleName.trim()) return;
    const existingRoles = currentGroup.customRoles || [];
    const newRole: CustomRole = {
      id: `role_${Date.now()}`,
      name: newRoleName.trim(),
      color: newRoleColor,
      description: newRoleDesc.trim(),
      permissions: {
        canRecordMatches: true,
        canRatePlayers: true,
        canEditCards: false,
        canManageTotw: true
      }
    };
    await updateCustomRoles([...existingRoles, newRole]);
    setNewRoleName('');
    setNewRoleDesc('');
  };

  // Delete Custom Role
  const handleDeleteCustomRole = async (roleId: string) => {
    const existingRoles = currentGroup.customRoles || [];
    await updateCustomRoles(existingRoles.filter((r) => r.id !== roleId));
  };

  return (
    <div className="w-full max-w-7xl mx-auto space-y-8 animate-fadeIn pb-16">
      {/* 1. TOP HEADER & SUB-TABS NAVIGATION */}
      <div className="rounded-3xl p-6 sm:p-8 bg-gradient-to-r from-stone-950 via-[#190915] to-[#0a1526] border border-amber-500/30 shadow-2xl space-y-6">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 text-stone-950 flex items-center justify-center font-black shadow-lg shadow-amber-500/30">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-2xl sm:text-3xl font-black uppercase text-white tracking-wide">
                  PAINEL DA DIRETORIA
                </h1>
                <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/40 text-amber-300 text-[10px] font-black uppercase">
                  {isOwner ? '👑 CRIADOR' : '🛡️ MODERAÇÃO'}
                </span>
              </div>
              <p className="text-xs text-stone-400">
                Gestão integrada de regras, conselho de julgamento de atributos, votos e controle do clube
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-stone-400 font-mono">
              Online: <strong className="text-emerald-400">{memberIds.length} Atletas</strong>
            </span>
          </div>
        </div>

        {/* SUB-TABS SELECTOR */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          <button
            type="button"
            onClick={() => setActiveSubTab('conselho')}
            className={`px-4 py-2.5 rounded-2xl text-xs font-bold transition-all whitespace-nowrap flex items-center gap-2 ${
              activeSubTab === 'conselho'
                ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 font-black shadow-lg shadow-amber-500/25 scale-[1.02]'
                : 'bg-white/5 text-stone-300 hover:text-white hover:bg-white/10 border border-white/10'
            }`}
          >
            <Gavel className="w-4 h-4" /> Tribunal dos 3 ADMs
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('usuarios')}
            className={`px-4 py-2.5 rounded-2xl text-xs font-bold transition-all whitespace-nowrap flex items-center gap-2 ${
              activeSubTab === 'usuarios'
                ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 font-black shadow-lg shadow-amber-500/25 scale-[1.02]'
                : 'bg-white/5 text-stone-300 hover:text-white hover:bg-white/10 border border-white/10'
            }`}
          >
            <Users className="w-4 h-4" /> Usuários & Emails ({memberIds.length})
          </button>

          {isOwner && (
            <button
              type="button"
              onClick={() => setActiveSubTab('votos')}
              className={`px-4 py-2.5 rounded-2xl text-xs font-bold transition-all whitespace-nowrap flex items-center gap-2 ${
                activeSubTab === 'votos'
                  ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 font-black shadow-lg shadow-amber-500/25 scale-[1.02]'
                  : 'bg-white/5 text-stone-300 hover:text-white hover:bg-white/10 border border-white/10'
              }`}
            >
              <Vote className="w-4 h-4" /> Transparência de Votos
              <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-amber-400/20 text-amber-300 font-mono font-bold">Criador</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveSubTab('moderacao')}
            className={`px-4 py-2.5 rounded-2xl text-xs font-bold transition-all whitespace-nowrap flex items-center gap-2 ${
              activeSubTab === 'moderacao'
                ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 font-black shadow-lg shadow-amber-500/25 scale-[1.02]'
                : 'bg-white/5 text-stone-300 hover:text-white hover:bg-white/10 border border-white/10'
            }`}
          >
            <RotateCcw className="w-4 h-4" /> Revezamento & Moderação
          </button>

          {(isOwner || currentGroup.allowModeratorsCustomAwards) && (
            <button
              type="button"
              onClick={() => setActiveSubTab('premiacoes')}
              className={`px-4 py-2.5 rounded-2xl text-xs font-bold transition-all whitespace-nowrap flex items-center gap-2 ${
                activeSubTab === 'premiacoes'
                  ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 font-black shadow-lg shadow-amber-500/25 scale-[1.02]'
                  : 'bg-amber-500/10 text-amber-300 hover:text-amber-200 hover:bg-amber-500/20 border border-amber-500/30'
              }`}
            >
              <Award className="w-4 h-4 text-amber-400" /> Premiações & Títulos
            </button>
          )}

          {isOwner && (
            <button
              type="button"
              onClick={() => setActiveSubTab('criador')}
              className={`px-4 py-2.5 rounded-2xl text-xs font-bold transition-all whitespace-nowrap flex items-center gap-2 ${
                activeSubTab === 'criador'
                  ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 font-black shadow-lg shadow-amber-500/25 scale-[1.02]'
                : 'bg-amber-500/10 text-amber-300 hover:text-amber-200 hover:bg-amber-500/20 border border-amber-500/30'
              }`}
            >
              <Crown className="w-4 h-4 text-amber-400" /> Controle do Criador
            </button>
          )}
        </div>
      </div>

      {/* ======================================================== */}
      {/* SUB-TAB 1: TRIBUNAL DOS 3 ADMs (3-ADMIN JUDGMENT SYSTEM) */}
      {/* ======================================================== */}
      {activeSubTab === 'conselho' && (
        <div className="space-y-6">
          {/* Chic Council Chamber Box */}
          <div className="rounded-3xl p-6 sm:p-8 bg-gradient-to-b from-[#1c1209]/95 via-stone-950 to-stone-950 border-2 border-amber-500/50 shadow-2xl relative overflow-hidden space-y-6">
            <div className="absolute top-0 right-0 w-80 h-80 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-amber-500/20 pb-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 rounded-full bg-amber-400/20 border border-amber-400/40 text-amber-300 text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5">
                    <Gavel className="w-3.5 h-3.5 text-amber-400" />
                    CONSELHO SUPREMO DE NOTAS
                  </span>
                  <span className="text-xs font-mono font-bold text-amber-400">
                    {occupiedChairsCount}/3 Cadeiras Ocupadas
                  </span>
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-black uppercase text-white">
                  Mesa de Julgamento dos 3 Administradores
                </h2>
                <p className="text-xs text-stone-300 max-w-2xl leading-relaxed">
                  Para calibrar ou revisar atributos oficiais de qualquer jogador, <strong>3 administradores</strong> devem sentar nas cadeiras executivas. Quando todos estiverem presentes, a sessão de debate e média ponderada é destravada!
                </p>
              </div>

              {councilSession.status === 'discussing' && (
                <button
                  type="button"
                  onClick={resetCouncilSession}
                  className="px-4 py-2 rounded-xl bg-red-950/60 hover:bg-red-900/80 border border-red-500/40 text-red-300 text-xs font-bold transition-all"
                >
                  Reiniciar Mesa
                </button>
              )}
            </div>

            {/* 3 CHIC EXECUTIVE CHAIRS UI */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 py-4">
              {[1, 2, 3].map((chairNum) => {
                const seat = chairNum === 1 ? chair1 : chairNum === 2 ? chair2 : chair3;
                const isCurrentSittingHere = seat?.userId === firebaseUser.uid;

                return (
                  <div
                    key={chairNum}
                    onClick={() => handleChairClick(chairNum as 1 | 2 | 3)}
                    className={`group relative rounded-3xl p-6 border-2 transition-all cursor-pointer flex flex-col items-center text-center gap-4 select-none ${
                      seat
                        ? 'bg-gradient-to-b from-[#2e1c0c]/90 to-[#120a04] border-amber-400 shadow-xl shadow-amber-500/20'
                        : 'bg-stone-900/40 hover:bg-amber-500/5 border-dashed border-stone-700 hover:border-amber-400/60'
                    }`}
                  >
                    {/* Seat Number Tag */}
                    <div className="absolute top-3 left-4 text-[10px] font-mono font-black uppercase tracking-wider text-stone-400">
                      Cadeira #{chairNum}
                    </div>

                    {/* Chic Executive Chair Visual */}
                    <div
                      className={`w-24 h-24 rounded-3xl flex items-center justify-center transition-all duration-300 ${
                        seat
                          ? 'bg-gradient-to-br from-amber-400 via-amber-500 to-amber-700 text-stone-950 shadow-xl shadow-amber-500/40 scale-105'
                          : 'bg-stone-800 text-stone-500 group-hover:text-amber-400 group-hover:scale-105 border border-white/10'
                      }`}
                    >
                      {/* Stylized High-Back Luxurious Chair Icon */}
                      <span className="text-4xl filter drop-shadow-md">🪑</span>
                    </div>

                    <div className="space-y-1">
                      <h4 className="font-display text-base font-black text-white uppercase">
                        {seat ? seat.userName : `Assento Vago`}
                      </h4>
                      <p className="text-xs text-stone-400">
                        {seat ? (
                          <span className="text-amber-300 font-bold flex items-center justify-center gap-1">
                            <Check className="w-3.5 h-3.5" /> Administrador Conectado
                          </span>
                        ) : (
                          <span className="text-stone-500">Clique para ocupar este lugar</span>
                        )}
                      </p>
                    </div>

                    <button
                      type="button"
                      className={`w-full py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                        isCurrentSittingHere
                          ? 'bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/40'
                          : seat
                          ? 'bg-amber-400/20 text-amber-300 border border-amber-400/40 cursor-default'
                          : 'bg-white/10 hover:bg-amber-400 hover:text-stone-950 text-stone-200 border border-white/10'
                      }`}
                    >
                      {isCurrentSittingHere ? 'Levantar da Cadeira' : seat ? 'Ocupado' : 'Sentar na Cadeira'}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* INICIAR DISCUSSÃO GLOWING BUTTON */}
            <div className="flex flex-col items-center gap-3 pt-2">
              <button
                type="button"
                disabled={!isCouncilReady}
                onClick={handleStartDiscussion}
                className={`w-full max-w-md py-4 rounded-2xl font-display text-lg font-black uppercase tracking-wider transition-all flex items-center justify-center gap-3 shadow-2xl ${
                  isCouncilReady
                    ? 'bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500 text-stone-950 shadow-amber-500/40 hover:brightness-110 active:scale-[0.98] animate-pulse cursor-pointer'
                    : 'bg-stone-800 text-stone-500 border border-white/10 cursor-not-allowed opacity-60'
                }`}
              >
                <Gavel className="w-6 h-6" />
                {councilSession.status === 'discussing'
                  ? 'SESSÃO EM ANDAMENTO • DISCUTIR ATRIBUTOS'
                  : 'INICIAR DISCUSSÃO DO CONSELHO'}
              </button>

              {!isCouncilReady && (
                <span className="text-xs text-stone-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                  Aguardando os 3 administradores ocuparem as cadeiras para liberar a mesa de notas.
                </span>
              )}
            </div>
          </div>

          {/* SESSÃO CONJUNTA DOS 3 ADMs PARA ALTERAÇÃO DE CARTAS */}
          <div className="rounded-3xl p-6 sm:p-8 bg-stone-950 border border-white/10 space-y-6 shadow-2xl">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h3 className="font-display text-xl font-black text-white uppercase flex items-center gap-2">
                  <Gavel className="w-5 h-5 text-amber-400" />
                  Sessão Conjunta de Alteração de Cartas (3 ADMs)
                </h3>
                <p className="text-xs text-stone-400">
                  Com as 3 cadeiras ocupadas, os administradores deliberam e aplicam alterações oficiais nas cartas dos atletas em tempo real.
                </p>
              </div>

              {/* Player Selector */}
              <select
                value={selectedPlayerForReview}
                onChange={(e) => {
                  const targetId = e.target.value;
                  setSelectedPlayerForReview(targetId);
                }}
                className="px-4 py-2.5 rounded-xl bg-stone-900 border border-white/15 text-white font-bold text-xs focus:outline-none focus:border-amber-400 min-w-[260px]"
              >
                <option value="">-- Escolha um Atleta para Alterar --</option>
                {memberIds.map((id) => (
                  <option key={id} value={id}>
                    {groupMembers[id]?.nick || groupMembers[id]?.name} ({groupCards[id]?.position || 'MEI'} - OVR {groupCards[id] ? calculateOVR(groupCards[id]) : 75})
                  </option>
                ))}
              </select>
            </div>

            {selectedPlayerForReview ? (
              <div className="space-y-6">
                {councilSuccessMsg && (
                  <div className="p-4 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                    {councilSuccessMsg}
                  </div>
                )}

                {(() => {
                  const card = groupCards[selectedPlayerForReview];
                  const member = groupMembers[selectedPlayerForReview];
                  const ovr = card ? calculateOVR(card) : 75;

                  return (
                    <div className="p-6 rounded-2xl bg-stone-900/90 border border-white/10 flex flex-col md:flex-row items-center justify-between gap-6">
                      <div className="flex items-center gap-4">
                        <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-amber-500/30 to-amber-700/20 border border-amber-400/40 flex items-center justify-center text-amber-300 font-display text-2xl font-black">
                          {ovr}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="text-lg font-black text-white uppercase font-display">
                              {member?.nick || member?.name || 'Jogador'}
                            </h4>
                            <span className="px-2 py-0.5 rounded bg-amber-400/20 border border-amber-400/30 text-amber-300 text-[10px] font-black uppercase">
                              {card?.position || 'MEI'}
                            </span>
                          </div>
                          <p className="text-xs text-stone-400 mt-0.5">
                            Modo da Carta: {card?.special === 'totw' ? '⭐ Seleção da Semana (TOTW)' : card?.special === 'totm' ? '⚡ Team of the Moments (TOTM)' : card?.special === 'motm' ? '🏆 Melhores da Partida' : card?.special === 'surprise' ? '✨ Carta da Surpresa' : card?.special === 'icon' ? '👑 Ícone' : 'Padrão'}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            if (onOpenCard) {
                              onOpenCard(selectedPlayerForReview);
                            }
                          }}
                          className="px-6 py-3 rounded-xl bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500 hover:brightness-110 text-stone-950 font-display text-xs font-black uppercase tracking-wider shadow-lg shadow-amber-500/25 flex items-center gap-2 transition-all transform active:scale-95 cursor-pointer"
                        >
                          <Gavel className="w-4 h-4" />
                          <span>Abrir Editor Completo da Carta</span>
                        </button>
                      </div>
                    </div>
                  );
                })()}

                <div className="p-4 rounded-xl bg-amber-500/5 border border-amber-500/20 text-xs text-stone-300 flex items-center gap-2.5">
                  <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    Todas as edições feitas na carta deste atleta durante a sessão são salvas instantaneamente e registradas no Registro de Auditoria do Conselho dos 3 ADMs.
                  </span>
                </div>
              </div>
            ) : (
              <div className="py-12 text-center text-stone-500 text-xs">
                Selecione um atleta no menu acima para iniciar a deliberação e alteração conjunta da carta pelos administradores.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* SUB-TAB 2: USUÁRIOS LOGADOS & EMAILS                    */}
      {/* ======================================================== */}
      {activeSubTab === 'usuarios' && (
        <div className="rounded-3xl p-6 sm:p-8 bg-stone-950 border border-white/10 space-y-6 shadow-2xl">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
            <div>
              <h2 className="font-display text-xl font-black text-white uppercase flex items-center gap-2">
                <Users className="w-5 h-5 text-amber-400" />
                Usuários Registrados & Emails de Acesso
              </h2>
              <p className="text-xs text-stone-400">
                Lista de todos os membros que acessam o Futsabadão com seus respectivos emails e papéis no clube.
              </p>
            </div>

            <div className="relative min-w-[240px]">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Buscar usuário ou email..."
                value={searchMember}
                onChange={(e) => setSearchMember(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-stone-900 border border-white/10 text-xs text-stone-200 placeholder-stone-500 focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
            {memberIds
              .filter((id) => {
                if (!searchMember.trim()) return true;
                const m = groupMembers[id];
                const q = searchMember.toLowerCase();
                return m?.name?.toLowerCase().includes(q) || m?.nick?.toLowerCase().includes(q) || (m as any)?.email?.toLowerCase().includes(q);
              })
              .map((id) => {
                const member = groupMembers[id];
                const card = groupCards[id];
                const isCurrentOwner = currentGroup.ownerId === id;
                const isCurrentMod = moderators.includes(id);

                return (
                  <div
                    key={id}
                    className="p-3.5 rounded-2xl bg-stone-900/70 border border-white/5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 hover:border-white/15 transition-all"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl overflow-hidden border border-amber-400/40 bg-stone-800 shrink-0">
                        {member?.photo ? (
                          <img src={member.photo} alt={member.name} className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-xs font-bold text-amber-300 flex items-center justify-center h-full">
                            {member?.name?.slice(0, 2).toUpperCase() || 'JG'}
                          </span>
                        )}
                      </div>

                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-stone-100">
                            {member?.nick || member?.name}
                          </span>
                          {isCurrentOwner && (
                            <span className="px-2 py-0.5 rounded-md bg-amber-400/20 text-amber-300 text-[10px] font-black uppercase">
                              Criador
                            </span>
                          )}
                          {isCurrentMod && !isCurrentOwner && (
                            <span className="px-2 py-0.5 rounded-md bg-sky-400/20 text-sky-300 text-[10px] font-black uppercase">
                              Moderador
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 text-xs text-stone-400 font-mono mt-0.5">
                          <Mail className="w-3.5 h-3.5 text-stone-500" />
                          <span>{(member as any)?.email || (id === firebaseUser.uid ? firebaseUser.email : `${member?.name?.toLowerCase().replace(/\s+/g, '') || 'atleta'}@futsabadao.app`)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                      <span className="text-xs font-mono font-bold text-amber-400 bg-black/40 px-2.5 py-1 rounded-lg border border-amber-500/20">
                        OVR {card ? calculateOVR(card) : 75}
                      </span>

                      {onOpenCard && (
                        <button
                          type="button"
                          onClick={() => onOpenCard(id)}
                          className="px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-stone-200 text-xs font-bold transition-all"
                        >
                          Editar Carta
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* SUB-TAB 3: TRANSPARÊNCIA DE VOTOS (EXCLUSIVO DO CRIADOR) */}
      {/* ======================================================== */}
      {activeSubTab === 'votos' && isOwner && (
        <div className="rounded-3xl p-6 sm:p-8 bg-stone-950 border border-amber-500/30 space-y-6 shadow-2xl">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 text-[10px] font-black uppercase border border-amber-400/40">
                  👑 EXCLUSIVO DO CRIADOR DO GRUPO
                </span>
              </div>
              <h2 className="font-display text-xl font-black text-white uppercase mt-1">
                Auditoria e Transparência das Votações
              </h2>
              <p className="text-xs text-stone-400">
                Painel confidencial exclusivo do Criador para visualizar quem votou em quem em cada votação do clube.
              </p>
            </div>

            {/* Switcher: TOTW vs MVP */}
            <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-stone-900 border border-white/10 shrink-0">
              <button
                type="button"
                onClick={() => setTransparencyVotingType('totw')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                  transparencyVotingType === 'totw'
                    ? 'bg-amber-400 text-stone-950 font-black shadow-md'
                    : 'text-stone-400 hover:text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>TOTW (Seleção)</span>
              </button>
              <button
                type="button"
                onClick={() => setTransparencyVotingType('mvp')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                  transparencyVotingType === 'mvp'
                    ? 'bg-amber-400 text-stone-950 font-black shadow-md'
                    : 'text-stone-400 hover:text-white'
                }`}
              >
                <Trophy className="w-3.5 h-3.5" />
                <span>MVP (Partida)</span>
              </button>
            </div>
          </div>

          {/* SECTION 1: TOTW TRANSPARENCY */}
          {transparencyVotingType === 'totw' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 rounded-2xl bg-stone-900/60 border border-white/10">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold text-amber-400">
                    Rodada / Semana Ativa da Seleção:
                  </span>
                  <div className="flex items-center gap-1 bg-stone-900 px-2 py-0.5 rounded-lg border border-amber-500/20">
                    <button
                      type="button"
                      disabled={(currentGroup.totwRound || 1) <= 1}
                      onClick={() => setTotwRound(Math.max(1, (currentGroup.totwRound || 1) - 1))}
                      title="Diminuir rodada/semana"
                      className="w-5 h-5 rounded flex items-center justify-center bg-stone-800 hover:bg-amber-500/20 text-stone-300 hover:text-amber-300 disabled:opacity-25"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="text-xs font-mono font-bold text-white px-1">
                      #{currentGroup.totwRound || 1} (Semana {(((currentGroup.totwRound || 1) - 1) % 4) + 1}/4)
                    </span>
                    <button
                      type="button"
                      onClick={() => setTotwRound((currentGroup.totwRound || 1) + 1)}
                      title="Aumentar rodada/semana"
                      className="w-5 h-5 rounded flex items-center justify-center bg-stone-800 hover:bg-amber-500/20 text-stone-300 hover:text-amber-300"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={restoringRound4}
                  onClick={async () => {
                    setRestoringRound4(true);
                    try {
                      await restoreRound4AndOpenRound5();
                    } finally {
                      setRestoringRound4(false);
                    }
                  }}
                  title="Restaura a Rodada #4 no histórico oficial e abre a votação para a Rodada #5"
                  className="px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 font-bold text-xs flex items-center gap-1.5 transition-all shadow active:scale-95 disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>{restoringRound4 ? 'Restaurando...' : 'Restaurar #4 e Abrir #5'}</span>
                </button>
              </div>

              {currentGroup.totwVotes && Object.keys(currentGroup.totwVotes).length > 0 ? (
                <div className="space-y-4">
                  {Object.entries(currentGroup.totwVotes).map(([voterId, ballot]) => {
                    const voter = groupMembers[voterId];
                    const slots = (ballot as any).slots || {};

                    return (
                      <div
                        key={voterId}
                        className="p-4 rounded-2xl bg-stone-900/80 border border-white/10 space-y-3"
                      >
                        <div className="flex items-center justify-between border-b border-white/5 pb-2">
                          <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-lg overflow-hidden border border-amber-400 bg-stone-800">
                              {voter?.photo ? (
                                <img src={voter.photo} alt={voter.name} className="w-full h-full object-cover" />
                              ) : (
                                <span className="text-[10px] font-bold text-amber-300 flex items-center justify-center h-full">
                                  {voter?.name?.slice(0, 2).toUpperCase()}
                                </span>
                              )}
                            </div>
                            <span className="font-bold text-xs sm:text-sm text-stone-200">
                              {voter?.nick || voter?.name || 'Eleitor'}
                            </span>
                          </div>

                          <span className="text-[10px] font-mono text-stone-500">
                            {(ballot as any).updatedAt ? new Date((ballot as any).updatedAt).toLocaleString('pt-BR') : 'Voto Registrado'}
                          </span>
                        </div>

                        {/* Voted Slots Breakdown */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-7 gap-2">
                          {Object.entries(slots).map(([slotKey, votedPlayerId]) => {
                            const targetPlayer = groupMembers[votedPlayerId as string];
                            return (
                              <div key={slotKey} className="p-2 rounded-xl bg-black/40 border border-white/5 text-center">
                                <span className="text-[9px] uppercase font-bold text-amber-400/80 block">
                                  {slotKey}
                                </span>
                                <span className="text-xs font-bold text-stone-200 truncate block mt-0.5">
                                  {targetPlayer?.nick || targetPlayer?.name || '—'}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="py-12 text-center text-stone-500 text-xs">
                  Nenhuma cédula de votação da Seleção da Semana enviada nesta rodada até o momento.
                </div>
              )}
            </div>
          )}

          {/* SECTION 2: MVP VOTING TRANSPARENCY */}
          {transparencyVotingType === 'mvp' && (() => {
            const availableMatches = matches || [];
            const targetMatch =
              (selectedTranspMatchId && availableMatches.find((m) => m.id === selectedTranspMatchId)) ||
              availableMatches.find((m) => m.mvpVotes && Object.keys(m.mvpVotes).length > 0) ||
              availableMatches[0];

            if (!targetMatch) {
              return (
                <div className="py-12 text-center text-stone-500 text-xs">
                  Nenhuma partida registrada até o momento.
                </div>
              );
            }

            const votesMap = (targetMatch.mvpVotes as Record<string, MatchMvpVote>) || {};
            const votesCount = Object.keys(votesMap).length;

            // Calculate candidate scores
            const scores: Record<string, { top1: number; top2: number; top3: number; points: number }> = {};
            Object.values(votesMap).forEach((v) => {
              if (v.top1) {
                if (!scores[v.top1]) scores[v.top1] = { top1: 0, top2: 0, top3: 0, points: 0 };
                scores[v.top1].top1 += 1;
                scores[v.top1].points += 5;
              }
              if (v.top2) {
                if (!scores[v.top2]) scores[v.top2] = { top1: 0, top2: 0, top3: 0, points: 0 };
                scores[v.top2].top2 += 1;
                scores[v.top2].points += 3;
              }
              if (v.top3) {
                if (!scores[v.top3]) scores[v.top3] = { top1: 0, top2: 0, top3: 0, points: 0 };
                scores[v.top3].top3 += 1;
                scores[v.top3].points += 1;
              }
            });

            const sortedCandidates = Object.entries(scores)
              .map(([userId, data]) => ({ userId, ...data }))
              .sort((a, b) => b.points - a.points || b.top1 - a.top1 || b.top2 - a.top2);

            return (
              <div className="space-y-6">
                {/* Match Selector */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-stone-900/80 border border-white/10">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                    <span className="text-xs font-bold text-stone-200">Selecionar Partida:</span>
                  </div>
                  <select
                    value={targetMatch.id}
                    onChange={(e) => setSelectedTranspMatchId(e.target.value)}
                    className="bg-stone-950 border border-white/20 rounded-xl px-3 py-2 text-xs text-amber-300 font-bold focus:outline-none focus:border-amber-400 max-w-md w-full sm:w-auto"
                  >
                    {availableMatches.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.date || 'Jogo'} • {m.teamAName || 'Time A'} ({m.scoreA ?? 0}) x ({m.scoreB ?? 0}) {m.teamBName || 'Time B'}{' '}
                        {m.mvpFinalized || m.mvpVotingClosed ? '[Finalizada]' : '[Em Votação]'} • ({Object.keys(m.mvpVotes || {}).length} votos)
                      </option>
                    ))}
                  </select>
                </div>

                {/* Score Tally Table */}
                <div className="bg-stone-900/60 border border-white/10 rounded-2xl p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-display text-xs font-black text-amber-200 uppercase tracking-wide flex items-center gap-2">
                      <Trophy className="w-4 h-4 text-amber-400" />
                      Apuração da Pontuação Geral (5 / 3 / 1 PONTOS)
                    </h4>
                    <span className="text-[11px] font-mono text-stone-400">
                      {votesCount} {votesCount === 1 ? 'votante' : 'votantes'}
                    </span>
                  </div>

                  {sortedCandidates.length === 0 ? (
                    <p className="text-xs text-stone-500 italic py-3 text-center">
                      Nenhum voto de MVP computado para esta partida ainda.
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
                          {sortedCandidates.map((c, idx) => {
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

                {/* Individual Ballots */}
                <div className="space-y-3">
                  <h4 className="font-display text-xs font-black text-white uppercase tracking-wide flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-amber-400" />
                    Votos Individuais dos Participantes ({votesCount})
                  </h4>

                  {votesCount === 0 ? (
                    <div className="p-8 rounded-2xl bg-stone-900/40 border border-white/5 text-center text-stone-500 text-xs">
                      Nenhum participante votou nesta partida ainda.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {Object.entries(votesMap).map(([voterId, vote]) => {
                        const voter = groupMembers[voterId];
                        const voterCard = groupCards[voterId];
                        const voterName = voter?.nick || voter?.name || 'Votante';

                        const p1 = groupMembers[vote.top1];
                        const p1Name = p1?.nick || p1?.name || 'Não indicado';

                        const p2 = groupMembers[vote.top2];
                        const p2Name = p2?.nick || p2?.name || 'Não indicado';

                        const p3 = groupMembers[vote.top3];
                        const p3Name = p3?.nick || p3?.name || 'Não indicado';

                        const surp = vote.surprise && groupMembers[vote.surprise];
                        const surpName = surp ? (surp.nick || surp.name) : vote.surprise === 'none' ? 'Sem Surpresas' : null;

                        return (
                          <div
                            key={voterId}
                            className="p-4 rounded-2xl bg-stone-900/80 border border-white/10 hover:border-amber-500/30 transition-all space-y-3"
                          >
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
                                  <span className="text-xs font-black text-white block">{voterName}</span>
                                  <span className="text-[10px] text-stone-400">Votou no Racha</span>
                                </div>
                              </div>

                              <span className="text-[10px] font-mono text-stone-500">
                                {vote.votedAt ? new Date(vote.votedAt).toLocaleDateString('pt-BR') : ''}
                              </span>
                            </div>

                            <div className="space-y-1.5 text-xs">
                              <div className="flex items-center justify-between p-2 rounded-xl bg-amber-500/10 border border-amber-400/30">
                                <div className="flex items-center gap-2">
                                  <span>🥇</span>
                                  <span className="font-bold text-amber-200">{p1Name}</span>
                                </div>
                                <span className="text-[10px] font-black uppercase text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded">
                                  +5 PTS
                                </span>
                              </div>

                              <div className="flex items-center justify-between p-2 rounded-xl bg-stone-500/10 border border-stone-400/30">
                                <div className="flex items-center gap-2">
                                  <span>🥈</span>
                                  <span className="font-bold text-stone-200">{p2Name}</span>
                                </div>
                                <span className="text-[10px] font-black uppercase text-stone-300 bg-stone-400/10 px-2 py-0.5 rounded">
                                  +3 PTS
                                </span>
                              </div>

                              <div className="flex items-center justify-between p-2 rounded-xl bg-amber-800/10 border border-amber-700/30">
                                <div className="flex items-center gap-2">
                                  <span>🥉</span>
                                  <span className="font-bold text-amber-300/90">{p3Name}</span>
                                </div>
                                <span className="text-[10px] font-black uppercase text-amber-500 bg-amber-600/10 px-2 py-0.5 rounded">
                                  +1 PT
                                </span>
                              </div>

                              {surpName && (
                                <div className="flex items-center justify-between p-2 rounded-xl bg-fuchsia-950/40 border border-fuchsia-500/30">
                                  <div className="flex items-center gap-2">
                                    <span>⭐</span>
                                    <span className="font-bold text-fuchsia-200">{surpName}</span>
                                  </div>
                                  <span className="text-[10px] font-black uppercase text-fuchsia-400 bg-fuchsia-500/10 px-2 py-0.5 rounded">
                                    Revelação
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
            );
          })()}
        </div>
      )}

      {/* ======================================================== */}
      {/* SUB-TAB 4: REVEZAMENTO NO GOL & MODERAÇÃO & AUDIT LOGS  */}
      {/* ======================================================== */}
      {activeSubTab === 'moderacao' && (
        <div className="space-y-6">
          {/* Rotating GK toggle */}
          <div className="rounded-3xl p-6 sm:p-8 bg-stone-950 border border-white/10 space-y-6 shadow-2xl">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h3 className="font-display text-lg font-black text-white uppercase flex items-center gap-2">
                  <RotateCcw className="w-5 h-5 text-amber-400" />
                  Sistema de Revezamento no Gol
                </h3>
                <p className="text-xs text-stone-400">
                  Quando ativado, os jogadores selecionados revezam na posição de Goleiro em partidas e podem participar da votação TOTW como GOL e LINHA.
                </p>
              </div>

              <button
                type="button"
                onClick={() => toggleRotatingGk(!rotatingGkEnabled)}
                className={`px-5 py-2.5 rounded-2xl font-bold text-xs transition-all flex items-center gap-2 shadow-lg ${
                  rotatingGkEnabled
                    ? 'bg-emerald-500 text-stone-950 font-black shadow-emerald-500/20'
                    : 'bg-stone-800 text-stone-400 border border-white/10'
                }`}
              >
                {rotatingGkEnabled ? '✓ Revezamento Ativado' : '✕ Revezamento Desativado'}
              </button>
            </div>

            {rotatingGkEnabled && (
              <div className="space-y-3">
                <span className="text-xs font-bold text-amber-400 uppercase tracking-wider block">
                  Selecione quem participa da escala de revezamento no gol:
                </span>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 max-h-60 overflow-y-auto pr-1">
                  {memberIds.map((id) => {
                    const isSelected = rotatingGkUserIds.includes(id);
                    const member = groupMembers[id];
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => handleToggleRotatingGkMember(id)}
                        className={`p-2.5 rounded-xl border text-xs font-bold transition-all text-left flex items-center justify-between ${
                          isSelected
                            ? 'bg-amber-500/20 border-amber-400/60 text-amber-300'
                            : 'bg-stone-900 border-white/5 text-stone-400 hover:border-white/20'
                        }`}
                      >
                        <span className="truncate max-w-[130px]">{member?.nick || member?.name}</span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Moderators Management */}
          {isOwner && (
            <div className="rounded-3xl p-6 sm:p-8 bg-stone-950 border border-white/10 space-y-6 shadow-2xl">
              <div className="border-b border-white/10 pb-4">
                <h3 className="font-display text-lg font-black text-white uppercase flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-amber-400" />
                  Cargos de Moderação do Clube
                </h3>
                <p className="text-xs text-stone-400">
                  Promova membros de confiança para gerenciar sorteios, partidas e deliberar no tribunal de notas.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <select
                  value={selectedMemberToPromote}
                  onChange={(e) => setSelectedMemberToPromote(e.target.value)}
                  className="px-4 py-2.5 rounded-xl bg-stone-900 border border-white/15 text-white font-bold text-xs focus:outline-none focus:border-amber-400 flex-1"
                >
                  <option value="">-- Selecione um membro para promover a Moderador --</option>
                  {memberIds
                    .filter((id) => id !== currentGroup.ownerId && !moderators.includes(id))
                    .map((id) => (
                      <option key={id} value={id}>
                        {groupMembers[id]?.nick || groupMembers[id]?.name}
                      </option>
                    ))}
                </select>

                <button
                  type="button"
                  disabled={!selectedMemberToPromote}
                  onClick={handlePromote}
                  className="px-6 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-stone-950 font-black text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow"
                >
                  <UserPlus className="w-4 h-4" /> Promover Moderador
                </button>
              </div>

              {/* Moderators List */}
              <div className="space-y-2 pt-2">
                <span className="text-xs font-bold uppercase text-stone-400 block">Moderadores Atuais:</span>
                {moderators.length === 0 ? (
                  <p className="text-xs text-stone-500 italic">Nenhum moderador nomeado além do criador.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {moderators.map((modId) => (
                      <div
                        key={modId}
                        className="p-3 rounded-2xl bg-stone-900/80 border border-white/10 flex items-center justify-between gap-2"
                      >
                        <span className="text-xs font-bold text-stone-200">
                          {groupMembers[modId]?.nick || groupMembers[modId]?.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDemote(modId)}
                          className="text-xs text-red-400 hover:text-red-300 font-bold p-1 rounded hover:bg-red-500/10 transition-colors"
                        >
                          Revogar Cargo
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Audit Logs */}
          <div className="rounded-3xl p-6 sm:p-8 bg-stone-950 border border-white/10 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <h3 className="font-display text-lg font-black text-white uppercase flex items-center gap-2">
                  <FileText className="w-5 h-5 text-amber-400" />
                  Registro de Auditoria (Logs)
                </h3>
                <p className="text-xs text-stone-400">
                  Histórico de todas as ações administrativas executadas no grupo.
                </p>
              </div>

              {auditLogs.length > 0 && isOwner && (
                <button
                  type="button"
                  onClick={clearAllAuditLogs}
                  className="text-xs text-stone-400 hover:text-red-400 flex items-center gap-1 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Limpar Logs
                </button>
              )}
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {auditLogs.length === 0 ? (
                <p className="text-xs text-stone-500 italic text-center py-6">Nenhum log registrado ainda.</p>
              ) : (
                auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-2.5 rounded-xl bg-stone-900/60 border border-white/5 flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-bold text-amber-400 mr-2">[{log.actionTitle || log.actionType}]</span>
                      <span className="text-stone-300">{log.details || log.entityName || 'Ação registrada'}</span>
                    </div>
                    <span className="text-[10px] font-mono text-stone-500 shrink-0">
                      {new Date(log.timestamp).toLocaleTimeString('pt-BR')}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* SUB-TAB: PREMIAÇÕES, TÍTULOS E HONRARIAS PERSONALIZADAS  */}
      {/* ======================================================== */}
      {activeSubTab === 'premiacoes' && (isOwner || currentGroup.allowModeratorsCustomAwards) && (
        <div className="space-y-6 animate-fadeIn">
          {/* Creator Visibility Controller */}
          {isOwner && (
            <div className="rounded-3xl p-5 sm:p-6 bg-stone-950 border border-amber-500/40 shadow-2xl space-y-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center shrink-0">
                    <Lock className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-base sm:text-lg font-black text-white uppercase tracking-wide">
                      Controle de Visibilidade da Aba de Premiações
                    </h3>
                    <p className="text-xs text-stone-400">
                      Como Criador, decida se os Moderadores podem visualizar e gerenciar títulos, TOTW, MVP e premiações manuais.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setAllowModeratorsCustomAwards(!currentGroup.allowModeratorsCustomAwards)}
                  className={`px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center gap-2.5 transition-all shadow-lg ${
                    currentGroup.allowModeratorsCustomAwards
                      ? 'bg-emerald-500/20 border border-emerald-500/50 text-emerald-300 hover:bg-emerald-500/30'
                      : 'bg-stone-900 border border-white/15 text-stone-400 hover:text-white'
                  }`}
                >
                  {currentGroup.allowModeratorsCustomAwards ? (
                    <>
                      <ToggleRight className="w-5 h-5 text-emerald-400" />
                      <span>Liberado para Moderadores</span>
                    </>
                  ) : (
                    <>
                      <ToggleLeft className="w-5 h-5 text-stone-500" />
                      <span>Exclusivo do Criador (Oculto aos Mods)</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Feedback banner */}
          {awardFeedbackMsg && (
            <div className="p-4 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-2 animate-fadeIn">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{awardFeedbackMsg}</span>
            </div>
          )}

          {/* SECTION 1: MANUAL TOTW, TOTS & MVP CONTROLS */}
          <div className="rounded-3xl p-6 sm:p-8 bg-stone-950 border border-amber-500/30 shadow-2xl space-y-6">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-amber-400" />
                  <h3 className="font-display text-lg sm:text-xl font-black text-white uppercase tracking-wide">
                    Gestão Manual de TOTW, TOTM e MVP
                  </h3>
                </div>
                <p className="text-xs text-stone-400 mt-0.5">
                  Adicione ou remova manualmente seleções da semana (TOTW), seleções dos momentos (TOTM) e MVPs dos jogadores para corrigir divergências.
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap w-full md:w-auto">
                <button
                  type="button"
                  disabled={realigningTotm}
                  onClick={async () => {
                    setRealigningTotm(true);
                    try {
                      const res = await realignTotmCardsWithTiebreak();
                      if (res.revokedUserIds.length > 0 || res.awardedUserIds.length > 0) {
                        setAwardFeedbackMsg(`Critérios de desempate aplicados! ${res.revokedUserIds.length} carta(s) corrigida(s) e ${res.awardedUserIds.length} nova(s) carta(s) TOTM concedida(s) aos verdadeiros classificados.`);
                      } else {
                        setAwardFeedbackMsg('Cartas TOTM já estão 100% corretas pelo critério oficial de desempate (MVPs > Gols + Assistências)!');
                      }
                      setTimeout(() => setAwardFeedbackMsg(null), 5000);
                    } catch (err) {
                      console.error(err);
                    } finally {
                      setRealigningTotm(false);
                    }
                  }}
                  className="px-3 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 text-xs font-bold flex items-center gap-1.5 transition-all shadow disabled:opacity-50"
                  title="Aplica o critério de desempate justo (MVPs e Gols/Assists) e reatribui a carta TOTM a quem tem direito"
                >
                  <Sparkles className={`w-3.5 h-3.5 ${realigningTotm ? 'animate-spin' : ''}`} />
                  <span>{realigningTotm ? 'Reclassificando...' : 'Reclassificar TOTM'}</span>
                </button>

                {/* Search Player */}
                <div className="relative w-full md:w-56">
                  <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Buscar jogador..."
                    value={searchAwardPlayer}
                    onChange={(e) => setSearchAwardPlayer(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-stone-900 border border-white/10 text-xs text-white placeholder-stone-500 focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>
            </div>

            {/* Members Manual Award Cards List */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[540px] overflow-y-auto pr-1">
              {memberIds
                .filter((id) => {
                  const m = groupMembers[id];
                  const q = searchAwardPlayer.toLowerCase();
                  return !q || (m?.name && m.name.toLowerCase().includes(q)) || (m?.nick && m.nick.toLowerCase().includes(q));
                })
                .map((id) => {
                  const m = groupMembers[id];
                  const c = groupCards[id];
                  const ovr = c ? calculateOVR(c) : 75;
                  const name = m?.nick || m?.name || 'Jogador';
                  const photo = c?.photo || m?.photo;
                  const isTotwActive = c?.special === 'totw';
                  const isTotmActive = c?.special === 'totm';
                  const isSurpriseActive = c?.special === 'surprise';

                  return (
                    <div
                      key={id}
                      className="p-4 rounded-2xl bg-stone-900/80 border border-white/10 hover:border-amber-500/30 transition-all space-y-3.5"
                    >
                      {/* Player Row */}
                      <div className="flex items-center justify-between gap-3 border-b border-white/5 pb-2.5">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full overflow-hidden border border-amber-400/50 bg-stone-950 flex items-center justify-center shrink-0">
                            {photo ? (
                              <img src={photo} alt={name} className="w-full h-full object-cover" />
                            ) : (
                              <Users className="w-4 h-4 text-amber-300" />
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-display text-sm font-black text-white">{name}</span>
                              <span className="px-1.5 py-0.5 rounded bg-amber-400/10 border border-amber-400/30 text-[9px] font-mono font-bold text-amber-300">
                                {c?.position || 'MEI'} • OVR {ovr}
                              </span>
                            </div>
                            <span className="text-[10px] text-stone-400 block">{m?.email || 'Membro do grupo'}</span>
                          </div>
                        </div>

                        {onOpenCard && (
                          <button
                            type="button"
                            onClick={() => onOpenCard(id)}
                            className="px-2.5 py-1 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-stone-300 hover:text-white text-[10px] font-bold transition-all"
                          >
                            Ver Carta
                          </button>
                        )}
                      </div>

                      {/* Manual Trophies Adjusters */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {/* TOTW */}
                        <div className="p-2.5 rounded-xl bg-stone-950/80 border border-amber-500/20 flex flex-col items-center justify-between gap-1.5 text-center">
                          <span className="text-[9px] font-black uppercase tracking-wider text-amber-400 flex items-center gap-1">
                            <Star className="w-3 h-3 fill-amber-400" /> TOTW
                          </span>
                          <span className="font-display text-sm font-black text-amber-200">
                            {c?.totwCount || 0}x
                          </span>
                          <div className="flex items-center gap-1 w-full justify-center">
                            <button
                              type="button"
                              onClick={async () => {
                                await updatePlayerManualAwards(id, { totwCountDelta: -1 });
                                setAwardFeedbackMsg(`TOTW de ${name} reduzido.`);
                                setTimeout(() => setAwardFeedbackMsg(null), 3000);
                              }}
                              className="w-6 h-6 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white flex items-center justify-center transition-all text-xs font-black"
                              title="Remover 1 TOTW"
                            >
                              -
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await updatePlayerManualAwards(id, { totwCountDelta: 1 });
                                setAwardFeedbackMsg(`+1 TOTW adicionado para ${name}!`);
                                setTimeout(() => setAwardFeedbackMsg(null), 3000);
                              }}
                              className="w-6 h-6 rounded-lg bg-amber-400 hover:bg-amber-300 text-stone-950 flex items-center justify-center transition-all text-xs font-black"
                              title="Adicionar 1 TOTW"
                            >
                              +
                            </button>
                          </div>
                        </div>

                        {/* TOTM (Team of the Moments) */}
                        <div className="p-2.5 rounded-xl bg-stone-950/80 border border-emerald-500/30 flex flex-col items-center justify-between gap-1.5 text-center">
                          <span className="text-[9px] font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1">
                            <Sparkles className="w-3 h-3 text-emerald-400" /> TOTM
                          </span>
                          <span className="font-display text-sm font-black text-emerald-300">
                            {c?.totmCount || 0}x
                          </span>
                          <div className="flex items-center gap-1 w-full justify-center">
                            <button
                              type="button"
                              onClick={async () => {
                                await updatePlayerManualAwards(id, { totmCountDelta: -1 });
                                setAwardFeedbackMsg(`TOTM de ${name} reduzido.`);
                                setTimeout(() => setAwardFeedbackMsg(null), 3000);
                              }}
                              className="w-6 h-6 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white flex items-center justify-center transition-all text-xs font-black"
                              title="Remover 1 TOTM"
                            >
                              -
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await updatePlayerManualAwards(id, { totmCountDelta: 1 });
                                setAwardFeedbackMsg(`+1 TOTM adicionado para ${name}!`);
                                setTimeout(() => setAwardFeedbackMsg(null), 3000);
                              }}
                              className="w-6 h-6 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-stone-950 flex items-center justify-center transition-all text-xs font-black"
                              title="Adicionar 1 TOTM"
                            >
                              +
                            </button>
                          </div>
                        </div>

                        {/* MVP */}
                        <div className="p-2.5 rounded-xl bg-stone-950/80 border border-purple-500/20 flex flex-col items-center justify-between gap-1.5 text-center">
                          <span className="text-[9px] font-black uppercase tracking-wider text-purple-400 flex items-center gap-1">
                            <Crown className="w-3 h-3 text-purple-400" /> MVP
                          </span>
                          <span className="font-display text-sm font-black text-purple-200">
                            {c?.mvpCount || 0}x
                          </span>
                          <div className="flex items-center gap-1 w-full justify-center">
                            <button
                              type="button"
                              onClick={async () => {
                                await updatePlayerManualAwards(id, { mvpCountDelta: -1 });
                                setAwardFeedbackMsg(`MVP de ${name} reduzido.`);
                                setTimeout(() => setAwardFeedbackMsg(null), 3000);
                              }}
                              className="w-6 h-6 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white flex items-center justify-center transition-all text-xs font-black"
                              title="Remover 1 MVP"
                            >
                              -
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await updatePlayerManualAwards(id, { mvpCountDelta: 1 });
                                setAwardFeedbackMsg(`+1 MVP adicionado para ${name}!`);
                                setTimeout(() => setAwardFeedbackMsg(null), 3000);
                              }}
                              className="w-6 h-6 rounded-lg bg-purple-400 hover:bg-purple-300 text-stone-950 flex items-center justify-center transition-all text-xs font-black"
                              title="Adicionar 1 MVP"
                            >
                              +
                            </button>
                          </div>
                        </div>

                        {/* Surpresa */}
                        <div className="p-2.5 rounded-xl bg-stone-950/80 border border-fuchsia-500/20 flex flex-col items-center justify-between gap-1.5 text-center">
                          <span className="text-[9px] font-black uppercase tracking-wider text-fuchsia-400 flex items-center gap-1">
                            <Sparkles className="w-3 h-3 text-fuchsia-400" /> Surpresa
                          </span>
                          <span className="font-display text-sm font-black text-fuchsia-200">
                            {c?.surpriseCount || 0}x
                          </span>
                          <div className="flex items-center gap-1 w-full justify-center">
                            <button
                              type="button"
                              onClick={async () => {
                                await updatePlayerManualAwards(id, { surpriseCountDelta: -1 });
                                setAwardFeedbackMsg(`Surpresa de ${name} reduzido.`);
                                setTimeout(() => setAwardFeedbackMsg(null), 3000);
                              }}
                              className="w-6 h-6 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white flex items-center justify-center transition-all text-xs font-black"
                              title="Remover 1 Surpresa"
                            >
                              -
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await updatePlayerManualAwards(id, { surpriseCountDelta: 1 });
                                setAwardFeedbackMsg(`+1 Surpresa adicionado para ${name}!`);
                                setTimeout(() => setAwardFeedbackMsg(null), 3000);
                              }}
                              className="w-6 h-6 rounded-lg bg-fuchsia-500 hover:bg-fuchsia-400 text-white flex items-center justify-center transition-all text-xs font-black"
                              title="Adicionar 1 Surpresa"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Card Special Skin Toggles */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => updatePlayerManualAwards(id, { toggleTotwCard: true })}
                          className={`py-1.5 px-2 rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all border ${
                            isTotwActive
                              ? 'bg-amber-400 text-stone-950 border-amber-300 shadow-md shadow-amber-400/20'
                              : 'bg-stone-950/80 text-stone-400 border-white/10 hover:border-amber-400/40 hover:text-amber-300'
                          }`}
                        >
                          <Star className="w-3 h-3 fill-current" />
                          <span>{isTotwActive ? 'Carta TOTW Ativa' : 'Ativar Carta TOTW'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => updatePlayerManualAwards(id, { toggleTotmCard: true })}
                          className={`py-1.5 px-2 rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all border ${
                            isTotmActive
                              ? 'bg-emerald-500 text-stone-950 border-emerald-400 shadow-md shadow-emerald-500/25 font-black'
                              : 'bg-stone-950/80 text-stone-400 border-white/10 hover:border-emerald-400/40 hover:text-emerald-300'
                          }`}
                        >
                          <Sparkles className="w-3 h-3 fill-current" />
                          <span>{isTotmActive ? 'Carta TOTM Ativa' : 'Ativar Carta TOTM'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => updatePlayerManualAwards(id, { toggleSurpriseCard: true })}
                          className={`py-1.5 px-2 rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all border ${
                            isSurpriseActive
                              ? 'bg-fuchsia-600 text-white border-fuchsia-400 shadow-md shadow-fuchsia-600/30'
                              : 'bg-stone-950/80 text-stone-400 border-white/10 hover:border-fuchsia-400/40 hover:text-fuchsia-300'
                          }`}
                        >
                          <Sparkles className="w-3 h-3 fill-current" />
                          <span>{isSurpriseActive ? 'Carta Surpresa Ativa' : 'Ativar Carta Surpresa'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>

          {/* SECTION 2: CREATE CUSTOM HONORS & AWARDS */}
          <div className="rounded-3xl p-6 sm:p-8 bg-stone-950 border border-amber-500/30 shadow-2xl space-y-6">
            <div className="border-b border-white/10 pb-4">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-400" />
                <h3 className="font-display text-lg sm:text-xl font-black text-white uppercase tracking-wide">
                  Criar Nova Premiação Personalizada
                </h3>
              </div>
              <p className="text-xs text-stone-400 mt-0.5">
                Crie premiações e troféus exclusivos com emojis customizados (ex: Craque do Mês, Artilheiro de Ouro, Paredão da Rodada, Golaço Puskás, Rei da Resenha).
              </p>
            </div>

            {/* New Award Form */}
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Award Name */}
                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-[11px] font-bold text-stone-300 uppercase block">
                    Nome da Premiação / Honraria:
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Craque do Mês, Artilheiro de Ouro, Paredão da Rodada..."
                    value={newAwardName}
                    onChange={(e) => setNewAwardName(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-stone-900 border border-white/15 text-white text-xs font-bold focus:outline-none focus:border-amber-400 placeholder-stone-500"
                  />
                </div>

                {/* Emoji Selector */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-stone-300 uppercase block">
                    Emoji do Troféu:
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newAwardEmoji}
                      onChange={(e) => setNewAwardEmoji(e.target.value)}
                      className="w-16 text-center text-xl py-1.5 rounded-xl bg-stone-900 border border-white/15 text-white font-bold focus:outline-none focus:border-amber-400"
                      maxLength={4}
                    />
                    <span className="text-xs text-stone-400">Escolha abaixo ou digite</span>
                  </div>
                </div>
              </div>

              {/* Quick Emojis Selection Bar */}
              <div className="space-y-1.5">
                <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider block">
                  Sugestões Rápidas de Emojis:
                </span>
                <div className="flex flex-wrap gap-2">
                  {['🏆', '👑', '🧤', '🎯', '🔥', '💎', '⚡', '🎩', '⚽', '🌟', '🛡️', '🥇', '🥈', '🥉', '🚀', '🏅', '👟', '🎪', '🐐'].map(
                    (em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => setNewAwardEmoji(em)}
                        className={`w-9 h-9 rounded-xl text-lg flex items-center justify-center transition-all ${
                          newAwardEmoji === em
                            ? 'bg-amber-400 text-stone-950 scale-110 shadow-lg shadow-amber-400/20'
                            : 'bg-stone-900 border border-white/10 hover:border-amber-400/40'
                        }`}
                      >
                        {em}
                      </button>
                    )
                  )}
                </div>
              </div>

              {/* Description */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-stone-300 uppercase block">
                  Critério / Descrição da Premiação (Opcional):
                </label>
                <input
                  type="text"
                  placeholder="Ex: Eleito por aclamação como o maior destaque técnico do mês de agosto."
                  value={newAwardDesc}
                  onChange={(e) => setNewAwardDesc(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-stone-900 border border-white/15 text-white text-xs focus:outline-none focus:border-amber-400 placeholder-stone-500"
                />
              </div>

              {/* Create Award Button */}
              <button
                type="button"
                disabled={!newAwardName.trim() || creatingAward}
                onClick={async () => {
                  if (!newAwardName.trim()) return;
                  setCreatingAward(true);
                  try {
                    await createCustomAward({
                      name: newAwardName,
                      emoji: newAwardEmoji || '🏆',
                      description: newAwardDesc,
                      recipients: {}
                    });
                    setNewAwardName('');
                    setNewAwardDesc('');
                    setNewAwardEmoji('🏆');
                    setAwardFeedbackMsg(`Premiação criada com sucesso!`);
                    setTimeout(() => setAwardFeedbackMsg(null), 3000);
                  } finally {
                    setCreatingAward(false);
                  }
                }}
                className="px-6 py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-amber-500 hover:brightness-110 disabled:opacity-40 text-stone-950 font-display text-xs font-black uppercase tracking-wider shadow-lg shadow-amber-500/25 flex items-center gap-2"
              >
                <Plus className="w-4 h-4 stroke-[3]" />
                {creatingAward ? 'Criando Premiação...' : 'Criar Premiação'}
              </button>
            </div>
          </div>

          {/* SECTION 3: LIST OF CUSTOM HONORS & ASSIGNMENT */}
          <div className="rounded-3xl p-6 sm:p-8 bg-stone-950 border border-white/10 shadow-2xl space-y-6">
            <div className="border-b border-white/10 pb-4">
              <div className="flex items-center gap-2">
                <Crown className="w-5 h-5 text-amber-400" />
                <h3 className="font-display text-lg sm:text-xl font-black text-white uppercase tracking-wide">
                  Premiações Ativas no Clube & Atribuição de Troféus
                </h3>
              </div>
              <p className="text-xs text-stone-400 mt-0.5">
                Distribua os troféus para os atletas e gerencie quem detém cada honraria do grupo.
              </p>
            </div>

            {(!currentGroup.customAwards || currentGroup.customAwards.length === 0) ? (
              <div className="p-8 text-center bg-stone-900/50 rounded-2xl border border-dashed border-white/10 space-y-2">
                <span className="text-3xl">🏆</span>
                <p className="text-sm font-bold text-white">Nenhuma premiação personalizada criada ainda</p>
                <p className="text-xs text-stone-400 max-w-md mx-auto">
                  Crie sua primeira honraria acima para premiar os jogadores com títulos customizados!
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {currentGroup.customAwards.map((award) => {
                  const recipients = award.recipients || {};
                  const totalDistributed = Object.values(recipients).reduce((acc, v) => acc + v, 0);
                  const selectedUser = selectedRecipientByAward[award.id] || '';

                  return (
                    <div
                      key={award.id}
                      className="p-5 rounded-2xl bg-stone-900/90 border border-amber-500/20 shadow-xl space-y-4 flex flex-col justify-between"
                    >
                      {/* Top Row */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span className="text-3xl p-2 rounded-2xl bg-amber-400/10 border border-amber-400/20 shrink-0">
                            {award.emoji}
                          </span>
                          <div>
                            <h4 className="font-display text-base font-black text-white">
                              {award.name}
                            </h4>
                            {award.description && (
                              <p className="text-xs text-stone-400 mt-0.5">{award.description}</p>
                            )}
                            <span className="text-[10px] text-amber-300/80 font-bold block mt-1">
                              {totalDistributed}x troféus distribuídos
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={async () => {
                            if (window.confirm(`Tem certeza que deseja excluir a premiação "${award.name}"?`)) {
                              await deleteCustomAward(award.id);
                            }
                          }}
                          className="p-1.5 rounded-lg text-stone-500 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                          title="Excluir premiação"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Assign Award to Player Controller */}
                      <div className="p-3 rounded-xl bg-stone-950/80 border border-white/10 space-y-2">
                        <span className="text-[10px] font-bold text-stone-300 uppercase block">
                          Atribuir Troféu a um Jogador:
                        </span>
                        <div className="flex items-center gap-2">
                          <select
                            value={selectedUser}
                            onChange={(e) =>
                              setSelectedRecipientByAward((prev) => ({
                                ...prev,
                                [award.id]: e.target.value
                              }))
                            }
                            className="flex-1 bg-stone-900 border border-white/15 rounded-xl px-3 py-1.5 text-xs text-white font-bold focus:outline-none focus:border-amber-400"
                          >
                            <option value="">-- Selecionar Jogador --</option>
                            {memberIds.map((id) => (
                              <option key={id} value={id}>
                                {groupMembers[id]?.nick || groupMembers[id]?.name}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            disabled={!selectedUser}
                            onClick={async () => {
                              if (!selectedUser) return;
                              await assignCustomAward(award.id, selectedUser, 1);
                              setAwardFeedbackMsg(`Troféu ${award.emoji} concedido para ${groupMembers[selectedUser]?.name || 'o jogador'}!`);
                              setTimeout(() => setAwardFeedbackMsg(null), 3000);
                            }}
                            className="px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-stone-950 font-black text-xs uppercase transition-all whitespace-nowrap"
                          >
                            + Conceder
                          </button>
                        </div>
                      </div>

                      {/* Recipients Chips List */}
                      {Object.keys(recipients).length > 0 && (
                        <div className="space-y-1.5 pt-1">
                          <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider block">
                            Detentores da Premiação:
                          </span>
                          <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto pr-1">
                            {Object.entries(recipients).map(([uId, count]) => {
                              const m = groupMembers[uId];
                              const name = m?.nick || m?.name || 'Jogador';
                              return (
                                <div
                                  key={uId}
                                  className="px-2.5 py-1 rounded-xl bg-white/5 border border-white/10 flex items-center gap-2 text-xs"
                                >
                                  <span className="font-bold text-stone-200">
                                    {name}: <strong className="text-amber-300">{count}x {award.emoji}</strong>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await assignCustomAward(award.id, uId, -1);
                                    }}
                                    className="text-stone-500 hover:text-red-400 text-xs font-black px-1"
                                    title="Remover 1 troféu deste jogador"
                                  >
                                    -
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* SUB-TAB 5: CONTROLE DO CRIADOR (VOTAÇÃO, THEME & ROLES) */}
      {/* ======================================================== */}
      {activeSubTab === 'criador' && isOwner && (
        <div className="space-y-6">
          {/* Controle de Votação Pós-Jogo (Finalizar Melhores da Partida) */}
          <div className="rounded-3xl p-6 sm:p-8 bg-stone-950 border border-amber-500/40 space-y-6 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-72 h-72 bg-gradient-to-bl from-amber-500/10 to-transparent rounded-bl-full pointer-events-none" />

            <div className="border-b border-white/10 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-amber-400" />
                  <h3 className="font-display text-xl font-black text-white uppercase tracking-wide">
                    Encerramento da Votação de Melhores da Partida
                  </h3>
                </div>
                <p className="text-xs text-stone-300 mt-1 max-w-2xl leading-relaxed">
                  Encerre a votação pós-jogo a qualquer momento caso nem todos os jogadores tenham votado. Ao finalizar, o sistema apura os votos, distribui os pontos de evolução de atributos (+3, +2, +1), concede as novas cartas <strong>Melhores da Partida</strong> ao 1º, 2º e 3º colocados e a carta da Revelação!
                </p>
              </div>
              <span className="px-3 py-1 rounded-full bg-amber-400/10 border border-amber-400/30 text-amber-300 text-[10px] font-black uppercase tracking-wider self-start sm:self-auto flex items-center gap-1.5 shrink-0">
                <Crown className="w-3.5 h-3.5 text-amber-400" />
                Exclusivo do Criador
              </span>
            </div>

            {(() => {
              const availableMatches = matches || [];
              const activeVotingMatch =
                (selectedVotingMatchId && availableMatches.find((m) => m.id === selectedVotingMatchId)) ||
                availableMatches.find((m) => !m.mvpFinalized || !m.mvpVotingClosed) ||
                availableMatches[0];

              if (!activeVotingMatch) {
                return (
                  <div className="p-6 rounded-2xl bg-stone-900/60 border border-dashed border-white/10 text-center text-xs text-stone-400">
                    Nenhuma partida registrada ainda para finalizar votação.
                  </div>
                );
              }

              const votesCount = Object.keys(activeVotingMatch.mvpVotes || {}).length;
              const isClosed = Boolean(activeVotingMatch.mvpFinalized || activeVotingMatch.mvpVotingClosed);

              // Calculate current provisional top 3
              const scores: Record<string, number> = {};
              if (activeVotingMatch.mvpVotes) {
                Object.values(activeVotingMatch.mvpVotes).forEach((v: any) => {
                  if (v?.top1) scores[v.top1] = (scores[v.top1] || 0) + 5;
                  if (v?.top2) scores[v.top2] = (scores[v.top2] || 0) + 3;
                  if (v?.top3) scores[v.top3] = (scores[v.top3] || 0) + 1;
                });
              }
              const ranked = Object.entries(scores)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 3)
                .map(([uId, pts]) => ({
                  userId: uId,
                  pts,
                  name: groupMembers[uId]?.nick || groupMembers[uId]?.name || 'Jogador'
                }));

              return (
                <div className="space-y-4">
                  {/* Match Selector */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-stone-900/80 border border-white/10">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                      <span className="text-xs font-bold text-stone-200">Selecionar Partida:</span>
                    </div>
                    <select
                      value={activeVotingMatch.id}
                      onChange={(e) => setSelectedVotingMatchId(e.target.value)}
                      className="bg-stone-950 border border-white/20 rounded-xl px-3 py-2 text-xs text-white font-bold focus:outline-none focus:border-amber-400 max-w-md"
                    >
                      {availableMatches.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.date || 'Jogo'} • {m.teamAName || 'Time A'} ({m.scoreA ?? 0}) x ({m.scoreB ?? 0}) {m.teamBName || 'Time B'}{' '}
                          {m.mvpFinalized || m.mvpVotingClosed ? '[Finalizada]' : '[Em Votação]'}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Status Card */}
                  <div className="p-4 rounded-2xl bg-stone-900/60 border border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                    <div>
                      <span className="text-stone-400 font-bold block mb-1">Status da Votação:</span>
                      {isClosed ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-black">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Finalizada & Premiada
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 font-black animate-pulse">
                          <Clock className="w-3.5 h-3.5" />
                          Votação em Aberto
                        </span>
                      )}
                    </div>

                    <div>
                      <span className="text-stone-400 font-bold block mb-1">Votos Registrados:</span>
                      <span className="font-mono text-white font-black text-sm">
                        {votesCount} {votesCount === 1 ? 'voto registrado' : 'votos registrados'}
                      </span>
                    </div>

                    <div>
                      <span className="text-stone-400 font-bold block mb-1">Líderes Atuais dos Votos:</span>
                      {ranked.length > 0 ? (
                        <span className="text-stone-200 font-medium truncate block">
                          1º {ranked[0].name} ({ranked[0].pts}pts)
                          {ranked[1] ? `, 2º ${ranked[1].name}` : ''}
                          {ranked[2] ? `, 3º ${ranked[2].name}` : ''}
                        </span>
                      ) : (
                        <span className="text-stone-500 italic">Nenhum voto recebido ainda</span>
                      )}
                    </div>
                  </div>

                  {/* Action Button */}
                  <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <button
                      type="button"
                      disabled={finalizingMvp}
                      onClick={async () => {
                        if (!activeVotingMatch.id) return;
                        setFinalizingMvp(true);
                        setFinalizeSuccessMsg(null);
                        try {
                          const res = await finalizeMatchMvpVoting(activeVotingMatch.id);
                          const w1 = res.winners[0]
                            ? groupMembers[res.winners[0]]?.nick || groupMembers[res.winners[0]]?.name || '1º Lugar'
                            : '';
                          const w2 = res.winners[1]
                            ? groupMembers[res.winners[1]]?.nick || groupMembers[res.winners[1]]?.name || '2º Lugar'
                            : '';
                          const w3 = res.winners[2]
                            ? groupMembers[res.winners[2]]?.nick || groupMembers[res.winners[2]]?.name || '3º Lugar'
                            : '';
                          const surp =
                            res.surpriseWinner && res.surpriseWinner !== 'none'
                              ? groupMembers[res.surpriseWinner]?.nick || groupMembers[res.surpriseWinner]?.name || 'Revelação'
                              : null;

                          let msg = `✨ Votação encerrada com sucesso! Melhores da Partida definidos: 1º ${w1}, 2º ${w2}, 3º ${w3}. As cartas Melhores da Partida e os atributos foram concedidos!`;
                          if (surp) msg += ` Revelação da rodada: ${surp}!`;
                          setFinalizeSuccessMsg(msg);
                          setTimeout(() => setFinalizeSuccessMsg(null), 8000);
                        } catch (err) {
                          console.error(err);
                          setFinalizeSuccessMsg('Erro ao finalizar a votação. Tente novamente.');
                          setTimeout(() => setFinalizeSuccessMsg(null), 4000);
                        } finally {
                          setFinalizingMvp(false);
                        }
                      }}
                      className="px-8 py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500 hover:brightness-110 text-stone-950 font-display text-xs font-black uppercase tracking-wider shadow-lg shadow-amber-500/25 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                    >
                      {finalizingMvp ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin text-stone-950" />
                          <span>Finalizando e Distribuindo Cartas...</span>
                        </>
                      ) : (
                        <>
                          <Trophy className="w-4 h-4 stroke-[2.5]" />
                          <span>
                            {isClosed
                              ? 'Re-Apurar e Atualizar Melhores da Partida'
                              : 'Finalizar Votação e Consagrar Melhores da Partida'}
                          </span>
                        </>
                      )}
                    </button>
                  </div>

                  {finalizeSuccessMsg && (
                    <div className="p-4 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-start gap-3">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{finalizeSuccessMsg}</span>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>

          {/* Custom Theme Color Settings */}
          <div className="rounded-3xl p-6 sm:p-8 bg-stone-950 border border-amber-500/30 space-y-6 shadow-2xl">
            <div className="border-b border-white/10 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <Palette className="w-5 h-5 text-amber-400" />
                  <h3 className="font-display text-xl font-black text-white uppercase">
                    Personalização de Cores e Estética do App
                  </h3>
                </div>
                <p className="text-xs text-stone-400 mt-1">
                  Ajuste o degradê de fundo oficial do grupo (Fade Base para Fade Final) e as cores de destaque da interface.
                </p>
              </div>
              <span className="px-3 py-1 rounded-full bg-amber-400/10 border border-amber-400/30 text-amber-300 text-[10px] font-black uppercase tracking-wider self-start sm:self-auto flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                Sincronização Ativa em Tempo Real
              </span>
            </div>

            {/* Presets Rápidos */}
            <div className="space-y-2">
              <label className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block">
                Paletas Prontas Recomendadas
              </label>
              <div className="flex flex-wrap gap-2">
                {[
                  {
                    name: '⚽ Gramado Noturno (Verde Campo & Ouro)',
                    start: '#052e16',
                    end: '#021e0f',
                    accent: '#22c55e',
                  },
                  {
                    name: '🏆 Noite de Champions (Azul Estádio & Estrelas)',
                    start: '#0a192f',
                    end: '#020c1b',
                    accent: '#38bdf8',
                  },
                  {
                    name: '🏟️ Arena Futsal (Grafite Asfalto & Ouro)',
                    start: '#141416',
                    end: '#090a0c',
                    accent: '#f59e0b',
                  },
                  {
                    name: '🟢 Esmeralda Clássico (Futebol Raiz)',
                    start: '#064e3b',
                    end: '#022c22',
                    accent: '#10b981',
                  },
                  {
                    name: '🔥 Pelada Noturna (Azul Petróleo & Laranja Bola)',
                    start: '#042f2e',
                    end: '#081726',
                    accent: '#f97316',
                  },
                  {
                    name: '🍷 Vinho & Azul Oficial',
                    start: '#2a0815',
                    end: '#07243d',
                    accent: '#f59e0b',
                  },
                  {
                    name: '🖤 Obsidiana & Ouro Nobre',
                    start: '#18181b',
                    end: '#09090b',
                    accent: '#eab308',
                  },
                  {
                    name: '🔴 Rubro-Negro Imponente',
                    start: '#450a0a',
                    end: '#140306',
                    accent: '#ef4444',
                  },
                ].map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => {
                      setThemeStartColor(preset.start);
                      setThemeEndColor(preset.end);
                      setThemeAccentColor(preset.accent);
                    }}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-stone-900 border border-white/10 hover:border-amber-400/50 text-xs font-semibold text-stone-300 hover:text-white transition-all shadow-sm"
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-white/20 shadow-inner"
                      style={{
                        background: `linear-gradient(135deg, ${preset.start}, ${preset.end})`,
                      }}
                    />
                    <span>{preset.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Seletores de Cores */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-2xl bg-stone-900/80 border border-white/10 space-y-2">
                <label className="text-xs font-bold text-stone-300 uppercase block">
                  Cor Inicial do Fade (Base)
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={themeStartColor}
                    onChange={(e) => setThemeStartColor(e.target.value)}
                    className="w-10 h-10 rounded-xl cursor-pointer bg-transparent border-0"
                  />
                  <input
                    type="text"
                    value={themeStartColor}
                    onChange={(e) => setThemeStartColor(e.target.value)}
                    className="px-3 py-1.5 rounded-lg bg-black/50 border border-white/10 text-xs font-mono text-white flex-1"
                  />
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-stone-900/80 border border-white/10 space-y-2">
                <label className="text-xs font-bold text-stone-300 uppercase block">
                  Cor Final do Fade (Claro / Topo)
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={themeEndColor}
                    onChange={(e) => setThemeEndColor(e.target.value)}
                    className="w-10 h-10 rounded-xl cursor-pointer bg-transparent border-0"
                  />
                  <input
                    type="text"
                    value={themeEndColor}
                    onChange={(e) => setThemeEndColor(e.target.value)}
                    className="px-3 py-1.5 rounded-lg bg-black/50 border border-white/10 text-xs font-mono text-white flex-1"
                  />
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-stone-900/80 border border-white/10 space-y-2">
                <label className="text-xs font-bold text-stone-300 uppercase block">
                  Destaque Principal (Acento / Botões)
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={themeAccentColor}
                    onChange={(e) => setThemeAccentColor(e.target.value)}
                    className="w-10 h-10 rounded-xl cursor-pointer bg-transparent border-0"
                  />
                  <input
                    type="text"
                    value={themeAccentColor}
                    onChange={(e) => setThemeAccentColor(e.target.value)}
                    className="px-3 py-1.5 rounded-lg bg-black/50 border border-white/10 text-xs font-mono text-white flex-1"
                  />
                </div>
              </div>
            </div>

            {/* Prévia ao Vivo da Estética */}
            <div className="p-4 sm:p-5 rounded-2xl border border-white/10 bg-black/40 space-y-3">
              <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block">
                Prévia ao Vivo do Gradiente do Site
              </span>
              <div
                className="w-full h-24 rounded-2xl border border-white/20 p-4 flex items-center justify-between shadow-inner relative overflow-hidden transition-all duration-300"
                style={{
                  background: `
                    radial-gradient(120% 120% at 20% 20%, ${themeEndColor} 0%, transparent 70%),
                    radial-gradient(100% 100% at 80% 80%, ${themeStartColor} 0%, transparent 60%),
                    linear-gradient(135deg, ${themeEndColor} 0%, #100a1c 50%, ${themeStartColor} 100%)
                  `,
                }}
              >
                <div>
                  <div className="text-xs font-black uppercase text-white tracking-wider drop-shadow">
                    FUTSABADÃO • VISUAL OFICIAL
                  </div>
                  <div className="text-[11px] text-stone-200 opacity-90 drop-shadow">
                    Degradê Base: {themeStartColor} → {themeEndColor}
                  </div>
                </div>

                <div
                  className="px-4 py-1.5 rounded-xl font-display text-xs font-black uppercase tracking-wider shadow-lg flex items-center gap-1.5"
                  style={{
                    backgroundColor: themeAccentColor,
                    color: '#0a0a0a',
                  }}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Botão de Acento
                </div>
              </div>
            </div>

            {/* Aviso de Sincronização em Tempo Real */}
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-200/90 leading-relaxed flex items-start gap-3">
              <RefreshCw className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <strong className="text-amber-300 font-bold block mb-0.5">
                  Atualização Imediata para Todos Online:
                </strong>
                Ao salvar, a mudança é gravada no banco de dados do grupo. Todos os membros que estiverem com o site aberto terão a página atualizada automaticamente em tempo real com o novo degradê e cores!
              </div>
            </div>

            {themeSuccessMsg && (
              <div className="p-4 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{themeSuccessMsg}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <button
                type="button"
                disabled={savingTheme}
                onClick={handleSaveTheme}
                className="px-8 py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500 hover:brightness-110 text-stone-950 font-display text-xs font-black uppercase tracking-wider shadow-lg shadow-amber-500/25 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
              >
                {savingTheme ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-stone-950" />
                    <span>Sincronizando e Atualizando...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4 stroke-[3]" />
                    <span>Salvar Estética e Atualizar Todos Online</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Custom Roles & Badges Manager */}
          <div className="rounded-3xl p-6 sm:p-8 bg-stone-950 border border-white/10 space-y-6 shadow-2xl">
            <div className="border-b border-white/10 pb-4">
              <div className="flex items-center gap-2">
                <Crown className="w-5 h-5 text-amber-400" />
                <h3 className="font-display text-xl font-black text-white uppercase">
                  Criação de Cargos Personalizados & Permissões
                </h3>
              </div>
              <p className="text-xs text-stone-400">
                Defina cargos exclusivos (Ex: Presidente de Honra, Capitão, Scout) com cores e insígnias personalizadas.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                placeholder="Nome do novo cargo (Ex: Capitão de Ouro)"
                value={newRoleName}
                onChange={(e) => setNewRoleName(e.target.value)}
                className="px-4 py-2.5 rounded-xl bg-stone-900 border border-white/15 text-white text-xs font-bold focus:outline-none focus:border-amber-400 flex-1"
              />
              <input
                type="color"
                value={newRoleColor}
                onChange={(e) => setNewRoleColor(e.target.value)}
                className="w-12 h-10 rounded-xl cursor-pointer bg-stone-900 border border-white/10"
              />
              <button
                type="button"
                disabled={!newRoleName.trim()}
                onClick={handleAddCustomRole}
                className="px-6 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-stone-950 font-black text-xs uppercase tracking-wider transition-all"
              >
                + Criar Cargo
              </button>
            </div>

            {/* List of Custom Roles */}
            {currentGroup.customRoles && currentGroup.customRoles.length > 0 && (
              <div className="space-y-2 pt-2">
                <span className="text-xs font-bold text-stone-400 uppercase block">Cargos Existentes:</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {currentGroup.customRoles.map((role) => (
                    <div
                      key={role.id}
                      className="p-3 rounded-2xl bg-stone-900/80 border border-white/10 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="w-3.5 h-3.5 rounded-full shrink-0"
                          style={{ backgroundColor: role.color }}
                        />
                        <span className="font-bold text-xs text-white">{role.name}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomRole(role.id)}
                        className="text-stone-500 hover:text-red-400 text-xs p-1"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
