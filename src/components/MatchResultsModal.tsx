import React, { useEffect, useMemo, useState } from 'react';
import { MatchRecord, PlayerCard, UserProfile, calculateOVR } from '../types';
import { useGroup } from '../context/GroupContext';
import { useAuth } from '../context/AuthContext';
import { FIFAcard } from './FIFAcard';
import {
  Trophy,
  X,
  Sparkles,
  Calendar,
  Clock,
  Award,
  Medal,
  ChevronRight,
  Flame,
  ShieldCheck,
  CheckCircle2,
  RotateCcw,
  Zap,
  Trash2
} from 'lucide-react';
import confetti from 'canvas-confetti';

interface MatchResultsModalProps {
  match: MatchRecord;
  onClose: () => void;
  onSelectPlayer?: (userId: string) => void;
  onOpenVoting?: () => void;
}

export const MatchResultsModal: React.FC<MatchResultsModalProps> = ({
  match,
  onClose,
  onSelectPlayer,
  onOpenVoting
}) => {
  const { currentGroup, groupMembers, groupCards, stats, restartMatchMvpVoting, deleteMatchMvp } = useGroup();
  const { firebaseUser } = useAuth();
  const [isRestarting, setIsRestarting] = useState<boolean>(false);
  const [showRestartConfirm, setShowRestartConfirm] = useState<boolean>(false);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<boolean>(false);
  const [deleteMvpFeedback, setDeleteMvpFeedback] = useState<string | null>(null);

  const isImprovisedMatch = Boolean(match.isImprovised || match.matchType === 'improvised');
  const isCampoFut11 = match.gameMode === 'campo';

  const isOwner = Boolean(
    currentGroup && firebaseUser && currentGroup.ownerId === firebaseUser.uid
  );

  const isAdmin = Boolean(
    currentGroup &&
      firebaseUser &&
      (isOwner || currentGroup.moderators?.includes(firebaseUser.uid))
  );

  const handleDeleteMvpInModal = async () => {
    if (!isOwner || isDeleting) return;
    setIsDeleting(true);
    setDeleteMvpFeedback(null);
    try {
      const res = await deleteMatchMvp(match.id);
      if (res.success) {
        setDeleteMvpFeedback(res.message);
        setTimeout(() => {
          setShowDeleteConfirm(false);
          setDeleteMvpFeedback(null);
          onClose();
        }, 1200);
      } else {
        setDeleteMvpFeedback(res.message);
      }
    } catch (e: any) {
      setDeleteMvpFeedback(e?.message || 'Erro ao excluir Craques da Partida.');
    } finally {
      setIsDeleting(false);
    }
  };

  // Trigger double golden confetti celebration upon opening modal
  useEffect(() => {
    // 1. Central golden burst
    confetti({
      particleCount: 90,
      spread: 70,
      origin: { y: 0.45 },
      colors: ['#ffd700', '#f59e0b', '#fbbf24', '#fffbeb', '#ca8a04', '#ffffff'],
      zIndex: 99999
    });

    // 2. Lateral burst cannons for elevated impact
    const timer1 = setTimeout(() => {
      confetti({
        particleCount: 45,
        angle: 60,
        spread: 55,
        origin: { x: 0.1, y: 0.55 },
        colors: ['#ffd700', '#f59e0b', '#fbbf24', '#fffbeb']
      });
      confetti({
        particleCount: 45,
        angle: 120,
        spread: 55,
        origin: { x: 0.9, y: 0.55 },
        colors: ['#ffd700', '#f59e0b', '#fbbf24', '#fffbeb']
      });
    }, 280);

    return () => clearTimeout(timer1);
  }, [match.id]);

  const isFinalized = Boolean(match.mvpFinalized || match.mvpVotingClosed);

  // Determine the MVP (1º Lugar), 2º, 3º and Surprise Winner - STRICTLY FINALIZED
  const podiumData = useMemo(() => {
    if (!isFinalized) {
      return {
        firstId: null,
        secondId: null,
        thirdId: null,
        surpriseId: null
      };
    }

    let firstId: string | null = null;
    let secondId: string | null = null;
    let thirdId: string | null = null;

    if (match.motmWinners && match.motmWinners.length > 0) {
      firstId = match.motmWinners[0] || null;
      secondId = match.motmWinners[1] || null;
      thirdId = match.motmWinners[2] || null;
    } else if (
      match.tieBreakDecision?.orderedWinnerIds &&
      match.tieBreakDecision.orderedWinnerIds.length > 0
    ) {
      firstId = match.tieBreakDecision.orderedWinnerIds[0] || null;
      secondId = match.tieBreakDecision.orderedWinnerIds[1] || null;
      thirdId = match.tieBreakDecision.orderedWinnerIds[2] || null;
    }

    const surpriseId =
      match.surpriseWinner && match.surpriseWinner !== 'none'
        ? match.surpriseWinner
        : null;

    return {
      firstId,
      secondId,
      thirdId,
      surpriseId
    };
  }, [match, isFinalized]);

  const mvpUser = podiumData.firstId ? groupMembers[podiumData.firstId] : null;
  const mvpCard = podiumData.firstId ? groupCards[podiumData.firstId] : null;
  const mvpName = mvpUser?.nick || mvpUser?.name || 'Craque da Partida';

  // Goals and Assists analysis
  const goalsList = useMemo(() => {
    return (match.events || [])
      .filter((e) => e.type === 'goal')
      .map((e) => ({
        userId: e.userId,
        team: e.team,
        user: groupMembers[e.userId]
      }));
  }, [match.events, groupMembers]);

  const assistsList = useMemo(() => {
    return (match.events || [])
      .filter((e) => e.type === 'assist')
      .map((e) => ({
        userId: e.userId,
        team: e.team,
        user: groupMembers[e.userId]
      }));
  }, [match.events, groupMembers]);

  const isTeamAWinner = match.scoreA > match.scoreB;
  const isDraw = match.scoreA === match.scoreB;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-md overflow-y-auto animate-in fade-in duration-200">
      <div className="relative w-full max-w-4xl bg-gradient-to-b from-[#1c0d16] via-[#120814] to-[#09050d] border-2 border-amber-500/50 rounded-3xl p-5 sm:p-8 shadow-[0_25px_80px_rgba(0,0,0,0.9)] text-stone-100 my-auto max-h-[92vh] flex flex-col overflow-hidden">
        {/* Glow Ambiance */}
        <div className="absolute top-0 right-1/4 w-80 h-80 bg-amber-500/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-10 w-72 h-72 bg-purple-600/10 rounded-full blur-3xl pointer-events-none" />

        {/* Modal Header */}
        <div className="flex items-start justify-between pb-4 border-b border-white/10 shrink-0 relative z-10">
          <div>
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              <span className="px-3 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-1.5">
                {isImprovisedMatch ? (
                  <Zap className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                ) : (
                  <Trophy className="w-3.5 h-3.5 text-amber-400" />
                )}
                {isImprovisedMatch ? 'Partida Improvisada • Súmula' : 'Súmula Oficial & Premiação da Partida'}
              </span>
              {isCampoFut11 && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                  🌿 Fut 11 (Campo)
                </span>
              )}
              {match.gameMode === 'fut7' && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-purple-500/20 text-purple-300 border border-purple-500/40">
                  🏆 Fut 7
                </span>
              )}
              {match.gameMode === 'futsal' && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-sky-500/20 text-sky-300 border border-sky-500/40">
                  ⚡ Futsal
                </span>
              )}
              <span className="text-xs text-stone-400 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-amber-400" />
                {match.date}
                {match.time ? ` • ${match.time}` : ''}
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-yellow-200 to-amber-400 uppercase tracking-wide">
              Resultados da Partida
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-stone-400 hover:text-white transition-all"
            title="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Scrollable Content */}
        <div className="py-5 overflow-y-auto flex-1 space-y-6 pr-1 custom-scrollbar relative z-10">
          {/* Match Score Board Banner */}
          <div className="p-4 sm:p-5 rounded-2xl bg-black/50 border border-amber-500/30 flex items-center justify-between gap-4 text-center">
            {/* Team A */}
            <div className="flex-1 text-center">
              <span
                className={`font-display text-base sm:text-xl font-black uppercase block truncate ${
                  isTeamAWinner ? 'text-amber-300' : 'text-stone-300'
                }`}
              >
                {match.teamAName || 'Time A'}
              </span>
              {isTeamAWinner && (
                <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400">
                  Vencedor
                </span>
              )}
            </div>

            {/* Score */}
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <span className="font-mono text-3xl sm:text-5xl font-black text-white px-3 sm:px-4 py-1 rounded-2xl bg-white/5 border border-white/10 shadow-inner">
                {match.scoreA}
              </span>
              <span className="text-stone-500 font-bold text-lg">x</span>
              <span className="font-mono text-3xl sm:text-5xl font-black text-white px-3 sm:px-4 py-1 rounded-2xl bg-white/5 border border-white/10 shadow-inner">
                {match.scoreB}
              </span>
            </div>

            {/* Team B */}
            <div className="flex-1 text-center">
              <span
                className={`font-display text-base sm:text-xl font-black uppercase block truncate ${
                  !isTeamAWinner && !isDraw ? 'text-amber-300' : 'text-stone-300'
                }`}
              >
                {match.teamBName || 'Time B'}
              </span>
              {!isTeamAWinner && !isDraw && (
                <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400">
                  Vencedor
                </span>
              )}
            </div>
          </div>

          {/* === THE MVP HERO CELEBRATION SECTION OR VOTING IN PROGRESS BANNER OR IMPROVISED BANNER === */}
          {isImprovisedMatch ? (
            <div className="p-5 sm:p-6 rounded-3xl bg-gradient-to-r from-orange-500/15 via-amber-500/10 to-orange-500/15 border-2 border-amber-500/40 text-center space-y-3 shadow-xl">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shadow-md">
                <Zap className="w-6 h-6 fill-amber-400 text-amber-400" />
              </div>
              <div className="space-y-1">
                <h3 className="font-display text-lg font-black text-amber-300 uppercase tracking-wide">
                  Partida Improvisada Finalizada
                </h3>
                <p className="text-xs text-stone-200 max-w-lg mx-auto leading-relaxed">
                  Esta partida foi registrada no histórico com sucesso! Os gols e assistências marcados foram contabilizados diretamente nas estatísticas individuais dos atletas.
                </p>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/40 border border-amber-500/30 text-[11px] font-bold text-amber-200 mt-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  Sem votação de Melhores da Partida (MVP) nem premiação de Seleção da Rodada (TOTW)
                </div>
              </div>
            </div>
          ) : !isFinalized ? (
            <div className="p-6 rounded-3xl bg-black/60 border border-amber-500/30 text-center space-y-3">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shadow-lg">
                <Clock className="w-7 h-7 animate-pulse" />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-display text-lg font-black text-amber-300 uppercase tracking-wide">
                  {isCampoFut11
                    ? 'Partida Fut 11 (Campo) Finalizada • Votação de Craques Aberta'
                    : 'Votação de Melhores da Partida em Andamento'}
                </h3>
                <p className="text-xs text-stone-300 max-w-md mx-auto leading-relaxed">
                  {isCampoFut11
                    ? 'A partida foi salva com sucesso no Histórico Oficial! A votação dos Craques da Partida (1º MVP, 2º e 3º Lugar e Surpresa do Jogo) já está aberta para todos os atletas participantes.'
                    : 'A votação dos 3 Melhores da Partida (1º MVP, 2º e 3º) e A Surpresa do Jogo desta rodada está aberta.'}
                </p>
                {isCampoFut11 && (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-950/70 border border-emerald-500/40 text-[11px] font-bold text-emerald-300 mt-1">
                    🌿 Partidas de campo (Fut 11) não participam da votação TOTW
                  </div>
                )}
                <p className="text-[11px] text-stone-400">
                  O Craque da Partida e as premiações oficiais (Carta Melhores da Partida e pontos de evolução) serão revelados e concedidos após a finalização da apuração.
                </p>

                {onOpenVoting && (
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenVoting();
                      }}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 text-xs shadow-lg hover:brightness-110 active:scale-95 transition-all"
                    >
                      <Trophy className="w-4 h-4 fill-stone-950" />
                      <span>⭐ Votar nos Craques da Partida</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="p-5 sm:p-6 rounded-3xl bg-gradient-to-b from-amber-500/15 via-[#231206]/40 to-black/60 border-2 border-amber-500/50 shadow-2xl relative overflow-hidden">
              {/* Background radiant aura */}
              <div className="absolute inset-0 bg-gradient-to-t from-transparent via-amber-500/5 to-amber-500/10 pointer-events-none" />

              {/* Section Tag */}
              <div className="text-center mb-5 space-y-1">
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 text-stone-950 font-display text-xs font-black uppercase tracking-widest shadow-lg shadow-amber-500/40 animate-pulse">
                  <span>👑</span>
                  <span>CRAQUE DA PARTIDA (1º MVP)</span>
                  <span>👑</span>
                </div>
                <p className="text-xs text-amber-200/90 font-medium">
                  Eleito o jogador mais impactante da partida • Recebeu a Carta Ouro MOTM e +3 pontos de atributos!
                </p>
              </div>

              {/* MVP Card & Impact Stats Container */}
              <div className="flex flex-col md:flex-row items-center justify-center gap-6 sm:gap-8">
                {/* Highlighted MVP Card with Golden Particles Animation */}
                <div
                  onClick={() => podiumData.firstId && onSelectPlayer && onSelectPlayer(podiumData.firstId)}
                  className={`flex flex-col items-center cursor-pointer transition-transform hover:scale-105 ${
                    podiumData.firstId ? '' : 'pointer-events-none'
                  }`}
                >
                  {mvpCard ? (
                    <div className="relative">
                      <FIFAcard
                        card={{
                          ...mvpCard,
                          special: 'motm',
                          motmRank: 1
                        }}
                        user={mvpUser}
                        stats={podiumData.firstId ? stats[podiumData.firstId] : undefined}
                        latestMatchOverride={match}
                        showMvpCelebration={true}
                      />
                    </div>
                  ) : (
                    <div className="w-52 h-72 rounded-3xl bg-gradient-to-b from-[#291b08] to-stone-950 border-2 border-amber-400 p-4 flex flex-col items-center justify-center text-center shadow-2xl">
                      <Trophy className="w-12 h-12 text-amber-400 mb-2 animate-bounce" />
                      <span className="font-display font-black text-base text-white uppercase">
                        {mvpName}
                      </span>
                      <span className="text-xs text-amber-300 font-bold mt-1">1º Lugar da Rodada</span>
                    </div>
                  )}
                </div>

                {/* MVP Details & Performance Breakdown */}
                <div className="flex-1 max-w-md space-y-3.5 text-center md:text-left">
                  <div className="space-y-1">
                    <span className="text-[10px] font-black uppercase tracking-widest text-amber-400 block">
                      HOMENAGEM OFICIAL DO RACHA
                    </span>
                    <h3 className="font-display text-2xl font-black text-white uppercase">
                      {mvpName}
                    </h3>
                    <p className="text-xs text-stone-300 leading-relaxed">
                      Comandou o ritmo da equipe em quadra com liderança, jogadas decisivas e técnica diferenciada.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="p-3 rounded-xl bg-black/60 border border-amber-500/30">
                      <span className="text-[10px] font-bold text-stone-400 uppercase block">Upgrade</span>
                      <span className="font-display text-base font-black text-amber-300">+3 Atributos</span>
                    </div>
                    <div className="p-3 rounded-xl bg-black/60 border border-amber-500/30">
                      <span className="text-[10px] font-bold text-stone-400 uppercase block">Premiação</span>
                      <span className="font-display text-base font-black text-amber-300">Carta MOTM Ouro</span>
                    </div>
                  </div>

                  {/* Additional Awards in this match */}
                  {(podiumData.secondId || podiumData.thirdId || podiumData.surpriseId) && (
                    <div className="pt-2 border-t border-white/10 space-y-1.5">
                      <span className="text-[10px] font-black uppercase tracking-wider text-stone-400 block">
                        Outros Destaques Consagrados:
                      </span>
                      <div className="flex flex-wrap gap-2 justify-center md:justify-start">
                        {podiumData.secondId && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-300/10 border border-stone-300/30 text-stone-200 text-xs font-bold">
                            🥈 2º: {groupMembers[podiumData.secondId]?.nick || groupMembers[podiumData.secondId]?.name || 'Jogador'} (+2)
                          </span>
                        )}
                        {podiumData.thirdId && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-800/15 border border-amber-700/40 text-amber-300 text-xs font-bold">
                            🥉 3º: {groupMembers[podiumData.thirdId]?.nick || groupMembers[podiumData.thirdId]?.name || 'Jogador'} (+1)
                          </span>
                        )}
                        {podiumData.surpriseId && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-fuchsia-500/20 border border-fuchsia-500/40 text-fuchsia-300 text-xs font-bold">
                            ✨ Revelação: {groupMembers[podiumData.surpriseId]?.nick || groupMembers[podiumData.surpriseId]?.name || 'Jogador'}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Goals & Assists Columns */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Goals */}
            <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-display text-xs font-black uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                  ⚽ Gols Marcados ({goalsList.length})
                </span>
              </div>
              {goalsList.length === 0 ? (
                <p className="text-xs text-stone-500 italic py-2">Nenhum gol registrado.</p>
              ) : (
                <div className="space-y-1.5">
                  {goalsList.map((g, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-2 rounded-xl bg-black/40 border border-white/5 text-xs font-bold"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-amber-400">⚽</span>
                        <span className="text-stone-200">
                          {g.user?.nick || g.user?.name || 'Jogador'}
                        </span>
                      </div>
                      <span className="text-[10px] text-stone-400 font-mono">
                        Time {g.team || 'A'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Assists */}
            <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-display text-xs font-black uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                  👟 Garçons / Assistências ({assistsList.length})
                </span>
              </div>
              {assistsList.length === 0 ? (
                <p className="text-xs text-stone-500 italic py-2">Nenhuma assistência registrada.</p>
              ) : (
                <div className="space-y-1.5">
                  {assistsList.map((a, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-2 rounded-xl bg-black/40 border border-white/5 text-xs font-bold"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-amber-400">👟</span>
                        <span className="text-stone-200">
                          {a.user?.nick || a.user?.name || 'Jogador'}
                        </span>
                      </div>
                      <span className="text-[10px] text-stone-400 font-mono">
                        Time {a.team || 'A'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="pt-4 border-t border-white/10 shrink-0 flex flex-col sm:flex-row items-center justify-between gap-3 relative z-10">
          <p className="text-[11px] text-stone-400 hidden sm:block">
            {isImprovisedMatch
              ? 'Partida improvisada finalizada • Gols e assistências computados com sucesso no Histórico.'
              : isFinalized
              ? 'Os pontos e premiações desta partida já foram consolidados no Hall da Fama.'
              : 'A votação dos Melhores da Partida desta rodada está aberta. As premiações serão entregues após o encerramento da apuração.'}
          </p>
          <div className="flex items-center gap-2 w-full sm:w-auto justify-end flex-wrap">
            {isAdmin && !isImprovisedMatch && (
              <button
                type="button"
                disabled={isRestarting}
                onClick={() => setShowRestartConfirm(true)}
                className="px-4 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-amber-300 border border-amber-500/30 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all active:scale-95"
                title="Zerar votos, reabrir votação por 3h e notificar participantes"
              >
                <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                <span>Reiniciar Votação MVP</span>
              </button>
            )}
            {isOwner && !isImprovisedMatch && (match.motmWinners?.length > 0 || match.mvpFinalized || Object.keys(match.mvpVotes || {}).length > 0) && (
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(true)}
                className="px-4 py-2.5 rounded-xl bg-rose-950/80 hover:bg-rose-900 text-rose-300 border border-rose-500/40 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer shadow-md"
                title="Exclusivo para o Criador: Excluir permanentemente os Craques desta partida"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Excluir Craques (Criador)</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-stone-950 font-display text-xs font-black uppercase tracking-wider shadow-lg shadow-amber-500/20 transition-all active:scale-95"
            >
              Concluir e Fechar
            </button>
          </div>
        </div>

        {/* Confirmation Modal to Restart MVP Voting */}
        {showRestartConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
            <div className="w-full max-w-md bg-stone-900 border border-amber-500/40 rounded-3xl p-6 shadow-2xl text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center mx-auto">
                <RotateCcw className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-display text-lg font-black text-amber-300">
                  Reiniciar Votação dos Craques?
                </h3>
                <p className="text-xs text-stone-300 mt-2 leading-relaxed">
                  Deseja reiniciar a votação de MVP desta partida ({match.date})?
                  Todos os votos computados serão zerados, uma nova janela de 3h será reaberta e os participantes receberão uma notificação para votar novamente.
                </p>
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  disabled={isRestarting}
                  onClick={() => setShowRestartConfirm(false)}
                  className="flex-1 py-2.5 rounded-xl font-bold bg-white/10 hover:bg-white/20 text-stone-300 text-xs transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={isRestarting}
                  onClick={async () => {
                    setIsRestarting(true);
                    try {
                      const res = await restartMatchMvpVoting(match.id);
                      if (res.success) {
                        alert(res.message);
                        setShowRestartConfirm(false);
                        onClose();
                      } else {
                        alert(res.message);
                      }
                    } catch (err) {
                      console.error(err);
                      alert('Erro ao reiniciar votação.');
                    } finally {
                      setIsRestarting(false);
                    }
                  }}
                  className="flex-1 py-2.5 rounded-xl font-bold bg-gradient-to-r from-amber-500 to-amber-600 hover:brightness-110 text-stone-950 text-xs uppercase tracking-wider font-display shadow-lg shadow-amber-500/20 flex items-center justify-center gap-1.5 transition-all"
                >
                  {isRestarting ? (
                    <div className="w-4 h-4 border-2 border-stone-950 border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Sim, Reiniciar</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Confirmation Modal to Delete Match MVP (Strictly Creator Only) */}
        {showDeleteConfirm && isOwner && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
            <div className="w-full max-w-md bg-stone-950 border-2 border-rose-500/60 rounded-3xl p-6 shadow-2xl space-y-4 text-center animate-scaleUp">
              <div className="w-12 h-12 rounded-2xl bg-rose-500/20 border border-rose-500/40 text-rose-400 flex items-center justify-center mx-auto">
                <Trash2 className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-center gap-2">
                  <h3 className="font-display text-base font-black text-white uppercase">
                    Excluir Craques da Partida?
                  </h3>
                  <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/40 text-[9px] font-black uppercase">
                    👑 Criador
                  </span>
                </div>
                <p className="text-xs text-stone-300 leading-relaxed">
                  Esta ação excluirá permanentemente a consagração dos <strong>Craques (1º MVP, 2º, 3º e Revelação)</strong> desta partida e estornará os bônus e cartas concedidas.
                </p>
              </div>

              {deleteMvpFeedback && (
                <div className="p-3 bg-rose-500/15 border border-rose-500/40 rounded-xl text-rose-200 text-xs font-bold text-center">
                  {deleteMvpFeedback}
                </div>
              )}

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => {
                    setShowDeleteConfirm(false);
                    setDeleteMvpFeedback(null);
                  }}
                  className="flex-1 py-2.5 rounded-xl font-bold bg-white/10 hover:bg-white/20 text-stone-300 text-xs transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={handleDeleteMvpInModal}
                  className="flex-1 py-2.5 rounded-xl font-bold bg-gradient-to-r from-rose-600 via-rose-500 to-red-600 hover:brightness-110 text-white text-xs uppercase tracking-wider font-display shadow-lg shadow-rose-600/30 flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
                >
                  {isDeleting ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Sim, Excluir</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
