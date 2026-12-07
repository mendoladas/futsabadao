import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useGroup } from '../context/GroupContext';
import { isGroupOwner, isGroupAdmin } from '../utils/groupPermissions';
import { MatchRecord, PlayerCard, UserProfile, calculateOVR } from '../types';
import { FIFAcard } from './FIFAcard';
import { Trophy, Award, Clock, Sparkles, Check, ChevronRight, Crown, Lock, Trash2 } from 'lucide-react';

interface MatchMvpVotingViewProps {
  match: MatchRecord;
  onFinishedVoting: () => void;
}

export const MatchMvpVotingView: React.FC<MatchMvpVotingViewProps> = ({
  match,
  onFinishedVoting
}) => {
  const { firebaseUser } = useAuth();
  const { currentGroup, groupMembers, groupCards, submitMatchMvpVote, finalizeMatchMvpVoting, deleteMatchMvp } = useGroup();

  const [top1, setTop1] = useState<string>('');
  const [top2, setTop2] = useState<string>('');
  const [top3, setTop3] = useState<string>('');
  const [surpriseChoice, setSurpriseChoice] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isFinalizing, setIsFinalizing] = useState<boolean>(false);
  const [showDeleteMvpConfirm, setShowDeleteMvpConfirm] = useState<boolean>(false);
  const [isDeletingMvp, setIsDeletingMvp] = useState<boolean>(false);
  const [deleteMvpFeedback, setDeleteMvpFeedback] = useState<string | null>(null);
  const [hasSubmitted, setHasSubmitted] = useState<boolean>(
    Boolean(firebaseUser && match.mvpVotes?.[firebaseUser.uid])
  );
  const [winnerIds, setWinnerIds] = useState<string[]>(
    match.mvpFinalized && match.motmWinners && match.motmWinners.length > 0 ? match.motmWinners.slice(0, 3) : []
  );

  const handleDeleteMvpDirect = async () => {
    if (!isOwner || isDeletingMvp) return;
    setIsDeletingMvp(true);
    setDeleteMvpFeedback(null);
    try {
      const res = await deleteMatchMvp(match.id);
      if (res.success) {
        setDeleteMvpFeedback(res.message);
        setWinnerIds([]);
        setTimeout(() => {
          setShowDeleteMvpConfirm(false);
          setDeleteMvpFeedback(null);
          onFinishedVoting();
        }, 1200);
      } else {
        setDeleteMvpFeedback(res.message);
      }
    } catch (e: any) {
      setDeleteMvpFeedback(e?.message || 'Erro ao excluir Craques da Partida.');
    } finally {
      setIsDeletingMvp(false);
    }
  };

  useEffect(() => {
    if (match.mvpFinalized && match.motmWinners && match.motmWinners.length > 0) {
      setWinnerIds(match.motmWinners.slice(0, 3));
    }
  }, [match.mvpFinalized, match.motmWinners]);
  const [timeLeftStr, setTimeLeftStr] = useState<string>('');
  const [isExpired, setIsExpired] = useState<boolean>(false);

  // A apuração e concessão de recompensas aguardam estritamente a finalização manual pelo Criador/ADM
  const isVotingFinalized = Boolean(match.mvpFinalized);
  const isVotingClosed = Boolean(match.mvpFinalized || match.mvpVotingClosed);
  const isOwner = isGroupOwner(currentGroup, firebaseUser);
  const isCreatorOrAdmin = isGroupAdmin(currentGroup, firebaseUser);

  // 3-hour deadline calculation
  const expiresAt = match.mvpVotingExpiresAt || ((match.createdAt || Date.now()) + 3 * 60 * 60 * 1000);

  useEffect(() => {
    const updateCountdown = () => {
      const remainingMs = expiresAt - Date.now();
      if (remainingMs <= 0) {
        setIsExpired(true);
        setTimeLeftStr('Votação Encerrada');
      } else {
        const hours = Math.floor(remainingMs / (1000 * 60 * 60));
        const minutes = Math.floor((remainingMs % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((remainingMs % (1000 * 60)) / 1000);
        setTimeLeftStr(`${hours}h ${minutes}m ${seconds}s restantes`);
      }
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [expiresAt]);

  // All distinct participants from the match
  const participantIds = Array.from(
    new Set([...(match.teamA || []), ...(match.teamB || []), ...(match.bench || [])])
  ).filter(Boolean);

  const isUserParticipant = firebaseUser ? participantIds.includes(firebaseUser.uid) : false;

  // Calculate vote scores if votes exist: 1º=5 pts, 2º=3 pts, 3º=1 pt
  const voteScores: Record<string, number> = {};
  const top1Counts: Record<string, number> = {};
  const top2Counts: Record<string, number> = {};
  const top3Counts: Record<string, number> = {};

  if (match.mvpVotes) {
    Object.values(match.mvpVotes).forEach((v: any) => {
      if (v && v.top1) {
        voteScores[v.top1] = (voteScores[v.top1] || 0) + 5;
        top1Counts[v.top1] = (top1Counts[v.top1] || 0) + 1;
      }
      if (v && v.top2) {
        voteScores[v.top2] = (voteScores[v.top2] || 0) + 3;
        top2Counts[v.top2] = (top2Counts[v.top2] || 0) + 1;
      }
      if (v && v.top3) {
        voteScores[v.top3] = (voteScores[v.top3] || 0) + 1;
        top3Counts[v.top3] = (top3Counts[v.top3] || 0) + 1;
      }
    });
  }

  const sortedLeaderboard = Object.entries(voteScores)
    .sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1];
      if ((top1Counts[b[0]] || 0) !== (top1Counts[a[0]] || 0)) {
        return (top1Counts[b[0]] || 0) - (top1Counts[a[0]] || 0);
      }
      if ((top2Counts[b[0]] || 0) !== (top2Counts[a[0]] || 0)) {
        return (top2Counts[b[0]] || 0) - (top2Counts[a[0]] || 0);
      }
      return (top3Counts[b[0]] || 0) - (top3Counts[a[0]] || 0);
    })
    .map(([pId, pts]) => ({
      userId: pId,
      points: pts,
      user: groupMembers[pId],
      card: groupCards[pId]
    }));

  // Calculate surprise votes tally
  const surpriseTally: Record<string, number> = {};
  if (match.mvpVotes) {
    Object.values(match.mvpVotes).forEach((v: any) => {
      if (v && v.surprise) {
        surpriseTally[v.surprise] = (surpriseTally[v.surprise] || 0) + 1;
      }
    });
  }

  const sortedSurprise = Object.entries(surpriseTally).sort((a, b) => b[1] - a[1]);
  const noneVotes = surpriseTally['none'] || 0;
  const surpriseWinnerId =
    match.surpriseWinner ||
    (sortedSurprise.length > 0
      ? sortedSurprise[0][0] !== 'none' && sortedSurprise[0][1] > noneVotes
        ? sortedSurprise[0][0]
        : sortedSurprise[0][0] === 'none'
        ? 'none'
        : null
      : null);

  const [voteError, setVoteError] = useState<string | null>(null);

  const handleVoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setVoteError(null);

    if (isExpired) {
      setVoteError('O prazo de 3 horas para esta votação já se encerrou.');
      return;
    }
    if (!top1 || !top2 || !top3) {
      setVoteError('Por favor selecione os 3 melhores em campo (1º, 2º e 3º lugar).');
      return;
    }
    if (top1 === top2 || top1 === top3 || top2 === top3) {
      setVoteError('Os 3 indicados devem ser atletas diferentes!');
      return;
    }
    if (!surpriseChoice) {
      setVoteError('Por favor selecione a Surpresa do Jogo ou a opção "SEM SURPRESAS".');
      return;
    }

    setIsSubmitting(true);
    try {
      await submitMatchMvpVote(match.id, top1, top2, top3, surpriseChoice);
      setHasSubmitted(true);
    } catch (err: any) {
      console.error('Error submitting vote:', err);
      setVoteError(err?.message || 'Ocorreu um erro ao registrar seu voto. Tente novamente.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const getPlayerLabel = (pId: string) => {
    const u = groupMembers[pId];
    const c = groupCards[pId];
    const ovr = c ? calculateOVR(c) : '--';
    const pos = c?.position || 'JOG';
    return `${u?.nick || u?.name || 'Jogador'} (${pos} • ${ovr})`;
  };

  if (match.isImprovised || match.matchType === 'improvised') {
    return (
      <div className="w-full max-w-xl mx-auto p-6 bg-stone-900 border border-amber-500/30 rounded-3xl text-center space-y-3 shadow-2xl">
        <span className="text-3xl block">⚡</span>
        <h3 className="text-base font-black text-amber-300 uppercase tracking-wide">Partida Improvisada</h3>
        <p className="text-xs text-stone-300 leading-relaxed max-w-md mx-auto">
          Partidas improvisadas não possuem votação para Melhores da Partida (MVP) nem TOTW. Seus gols e assistências foram contabilizados diretamente nas estatísticas individuais.
        </p>
        <button
          type="button"
          onClick={onFinishedVoting}
          className="px-5 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold transition-colors cursor-pointer"
        >
          Fechar
        </button>
      </div>
    );
  }

  return (
    <div className="w-full max-w-4xl mx-auto p-4 sm:p-6 bg-stone-900/90 border border-stone-800 rounded-3xl shadow-2xl backdrop-blur-xl animate-fade-in text-stone-100">
      {/* Header */}
      <div className="text-center mb-6 space-y-2">
        <div className="inline-flex items-center justify-center p-3 bg-gradient-to-tr from-amber-500/20 to-yellow-500/10 rounded-2xl border border-amber-500/30 shadow-inner">
          <Trophy className="w-8 h-8 text-amber-400 animate-pulse" />
        </div>
        <h2 className="text-2xl sm:text-3xl font-black font-display text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400 uppercase">
          Votação dos Craques da Partida (MVP)
        </h2>
        <p className="text-xs sm:text-sm text-stone-400 max-w-lg mx-auto">
          {match.teamAName} {match.scoreA} x {match.scoreB} {match.teamBName} • {match.date}
        </p>

        {/* 3-Hour Deadline & Reward Rules Banner */}
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-stone-950 border border-amber-500/40 rounded-full text-[11px] font-bold text-amber-300">
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            <span>Prazo: {timeLeftStr}</span>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-500/10 border border-amber-500/30 rounded-full text-[11px] font-bold text-amber-200">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>1º MVP: +3 pts | 2º: +2 pts | 3º: +1 pt para evoluir atributos</span>
          </div>
        </div>
      </div>

      {!hasSubmitted && !isExpired && isUserParticipant ? (
        <form onSubmit={handleVoteSubmit} className="space-y-5 max-w-xl mx-auto">
          {/* Top 1 Pick */}
          <div className="p-4 bg-stone-950/70 border-2 border-amber-500/60 rounded-2xl shadow-lg relative overflow-hidden">
            <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/10 rounded-bl-full pointer-events-none" />
            <label className="flex items-center justify-between text-sm font-black text-amber-400 mb-2">
              <span className="flex items-center gap-2">
                <span className="text-lg">🏆</span>
                <span>1º Lugar • Craque da Partida (MVP)</span>
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-400 text-stone-950 font-mono font-black">
                +3 ATRIBUTOS
              </span>
            </label>
            <select
              value={top1}
              onChange={(e) => setTop1(e.target.value)}
              required
              className="w-full px-3 py-2.5 bg-stone-900 border border-stone-700 rounded-xl text-stone-100 font-bold focus:outline-none focus:border-amber-400 text-sm"
            >
              <option value="">Selecione o 1º Craque (MVP)...</option>
              {participantIds.map((pId) => (
                <option key={pId} value={pId} disabled={pId === top2 || pId === top3}>
                  {getPlayerLabel(pId)}
                </option>
              ))}
            </select>
          </div>

          {/* Top 2 Pick */}
          <div className="p-4 bg-stone-950/70 border-2 border-stone-300/40 rounded-2xl shadow-lg relative overflow-hidden">
            <label className="flex items-center justify-between text-sm font-black text-stone-300 mb-2">
              <span className="flex items-center gap-2">
                <span className="text-lg">🥈</span>
                <span>2º Melhor em Campo</span>
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-stone-300 text-stone-950 font-mono font-black">
                +2 ATRIBUTOS
              </span>
            </label>
            <select
              value={top2}
              onChange={(e) => setTop2(e.target.value)}
              required
              className="w-full px-3 py-2.5 bg-stone-900 border border-stone-700 rounded-xl text-stone-100 font-bold focus:outline-none focus:border-stone-400 text-sm"
            >
              <option value="">Selecione o 2º Craque...</option>
              {participantIds.map((pId) => (
                <option key={pId} value={pId} disabled={pId === top1 || pId === top3}>
                  {getPlayerLabel(pId)}
                </option>
              ))}
            </select>
          </div>

          {/* Top 3 Pick */}
          <div className="p-4 bg-stone-950/70 border-2 border-amber-800/40 rounded-2xl shadow-lg relative overflow-hidden">
            <label className="flex items-center justify-between text-sm font-black text-amber-500 mb-2">
              <span className="flex items-center gap-2">
                <span className="text-lg">🥉</span>
                <span>3º Melhor em Campo</span>
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-700 text-stone-100 font-mono font-black">
                +1 ATRIBUTO
              </span>
            </label>
            <select
              value={top3}
              onChange={(e) => setTop3(e.target.value)}
              required
              className="w-full px-3 py-2.5 bg-stone-900 border border-stone-700 rounded-xl text-stone-100 font-bold focus:outline-none focus:border-amber-600 text-sm"
            >
              <option value="">Selecione o 3º Craque...</option>
              {participantIds.map((pId) => (
                <option key={pId} value={pId} disabled={pId === top1 || pId === top2}>
                  {getPlayerLabel(pId)}
                </option>
              ))}
            </select>
          </div>

          {/* A Surpresa do Jogo Pick */}
          <div className="p-4 bg-gradient-to-br from-[#1b0d2a] via-[#150920] to-stone-950 border-2 border-fuchsia-500/60 rounded-2xl shadow-lg relative overflow-hidden">
            <div className="absolute top-0 right-0 w-28 h-28 bg-fuchsia-500/15 rounded-bl-full pointer-events-none" />
            <label className="flex items-center justify-between text-sm font-black text-fuchsia-300 mb-2">
              <span className="flex items-center gap-2">
                <span className="text-lg">✨</span>
                <span>A Surpresa do Jogo</span>
              </span>
              <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-gradient-to-r from-fuchsia-500 to-purple-600 text-white font-mono font-black shadow">
                +1 ATRIBUTO • CARTA DA SURPRESA
              </span>
            </label>
            <p className="text-[11px] text-stone-400 mb-2.5 leading-relaxed">
              Aquele jogador que surpreendeu a todos em campo! Se o jogo não teve surpresas, selecione a opção <strong>SEM SURPRESAS</strong>.
            </p>
            <select
              value={surpriseChoice}
              onChange={(e) => setSurpriseChoice(e.target.value)}
              required
              className="w-full px-3 py-2.5 bg-stone-900 border border-fuchsia-500/40 rounded-xl text-stone-100 font-bold focus:outline-none focus:border-fuchsia-400 text-sm"
            >
              <option value="">Selecione a Surpresa do Jogo...</option>
              <option value="none">🚫 SEM SURPRESAS (Jogo normal sem destaques inesperados)</option>
              {participantIds.map((pId) => (
                <option key={pId} value={pId}>
                  ⭐ {getPlayerLabel(pId)}
                </option>
              ))}
            </select>
          </div>

          {voteError && (
            <div className="p-3 bg-rose-500/15 border border-rose-500/40 rounded-xl text-rose-300 text-xs font-bold flex items-center gap-2">
              <span>⚠️</span>
              <span>{voteError}</span>
            </div>
          )}

          <div className="pt-2 flex flex-col sm:flex-row gap-3">
            <button
              type="submit"
              disabled={isSubmitting || !top1 || !top2 || !top3}
              className="flex-1 py-3 px-6 bg-gradient-to-r from-amber-500 via-amber-400 to-amber-600 hover:brightness-110 text-stone-950 font-black rounded-xl shadow-xl transition-all transform active:scale-95 disabled:opacity-50 text-sm uppercase tracking-wider font-display flex items-center justify-center gap-2"
            >
              <Check className="w-4 h-4" />
              {isSubmitting ? 'Registrando Voto...' : 'Registrar Meu Voto'}
            </button>
            <button
              type="button"
              onClick={onFinishedVoting}
              className="py-3 px-4 bg-stone-800 hover:bg-stone-700 text-stone-300 font-bold rounded-xl text-sm transition-colors"
            >
              Avançar
            </button>
          </div>

          <p className="text-[11px] text-stone-400 text-center">
            ℹ️ Seu voto será registrado na súmula. As recompensas e as cartas de Craque só serão aplicadas após o Criador ou ADM finalizar a votação manualmente.
          </p>
        </form>
      ) : (
        <div className="space-y-6 max-w-xl mx-auto">
          {/* Status Banner when voting is still pending */}
          {!isVotingFinalized && (
            <div className="bg-gradient-to-br from-amber-500/15 via-stone-900 to-stone-950 border-2 border-amber-500/40 rounded-2xl p-5 text-center shadow-xl space-y-3">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-300">
                <Clock className="w-6 h-6 animate-pulse" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-black text-amber-300 font-display uppercase tracking-wide">
                  {hasSubmitted ? 'Voto Registrado com Sucesso!' : 'Votação em Andamento'}
                </h3>
                <p className="text-xs text-stone-300 max-w-md mx-auto leading-relaxed">
                  {hasSubmitted
                    ? 'Seu voto foi salvo na apuração! As cartas de Craque da Partida e os bônus de atributos serão liberados assim que a votação for finalizada manualmente pelo Criador.'
                    : 'A votação dos Craques está em andamento. Os vencedores serão coroados e receberão seus bônus após a finalização da apuração.'}
                </p>
              </div>

              {/* Fast Finalization Button for Creator / Admin */}
              {isCreatorOrAdmin && (
                <div className="pt-3 border-t border-amber-500/20 max-w-md mx-auto">
                  <p className="text-[11px] text-amber-200/80 mb-2">
                    👑 <strong>Controle do Criador / ADM:</strong> Quando desejar encerrar a coleta de votos, clique abaixo para apurar e consagrar os Melhores da Partida.
                  </p>
                  <button
                    type="button"
                    disabled={isFinalizing}
                    onClick={async () => {
                      setIsFinalizing(true);
                      try {
                        const res = await finalizeMatchMvpVoting(match.id);
                        if (res?.winners && res.winners.length > 0) {
                          setWinnerIds(res.winners);
                        }
                      } catch (err: any) {
                        console.error('Error finalizing voting:', err);
                        setVoteError(err?.message || 'Erro ao finalizar votação.');
                      } finally {
                        setIsFinalizing(false);
                      }
                    }}
                    className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:brightness-110 text-stone-950 font-display text-xs font-black uppercase tracking-wider shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
                  >
                    {isFinalizing ? (
                      <>
                        <div className="w-3.5 h-3.5 border-2 border-stone-950 border-t-transparent rounded-full animate-spin" />
                        <span>Finalizando Votação...</span>
                      </>
                    ) : (
                      <>
                        <Trophy className="w-4 h-4" />
                        <span>Finalizar Votação e Consagrar Melhores da Partida</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Winner / MVP Podium Announcement (Strictly ONLY after voting is manually finalized) */}
          {isVotingFinalized && winnerIds.length > 0 && (
            <div className="bg-gradient-to-br from-amber-500/20 via-yellow-600/10 to-transparent border-2 border-amber-500/40 rounded-2xl p-5 text-center shadow-xl space-y-4">
              <div>
                <span className="text-3xl block mb-1">👑</span>
                <h3 className="text-lg font-black text-amber-300 font-display uppercase tracking-wide">
                  Melhores da Partida Consagrados
                </h3>
                <p className="text-xs text-stone-300">
                  Os eleitos receberam a nova <strong>Carta Melhores da Partida</strong> e os pontos de evolução!
                </p>
              </div>

              {/* Highlight 1º MVP FIFA Card with Golden Celebration Particles */}
              {winnerIds[0] && groupCards[winnerIds[0]] && (
                <div className="flex justify-center py-2">
                  <div className="scale-95 sm:scale-100">
                    <FIFAcard
                      card={{
                        ...groupCards[winnerIds[0]],
                        special: 'motm',
                        motmRank: 1
                      }}
                      user={groupMembers[winnerIds[0]]}
                      latestMatchOverride={match}
                      showMvpCelebration={true}
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-col sm:flex-row items-center justify-center gap-2">
                {winnerIds.slice(0, 3).map((wId, idx) => {
                  const u = groupMembers[wId];
                  const rankName =
                    idx === 0
                      ? '🏆 1º MVP (+3 pts • Ouro MOTM)'
                      : idx === 1
                      ? '🥈 2º Lugar (+2 pts • Prata MOTM)'
                      : '🥉 3º Lugar (+1 pt • Bronze MOTM)';
                  return (
                    <div
                      key={wId}
                      className="w-full sm:w-auto px-4 py-2 bg-black/70 border border-amber-400/50 rounded-xl text-amber-200 text-xs font-bold shadow flex flex-col items-center"
                    >
                      <span className="text-[10px] text-amber-400 font-black uppercase">{rankName}</span>
                      <span className="text-white font-black">{u?.nick || u?.name || 'Jogador'}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Surprise Winner Announcement (Only after voting is finalized) */}
          {isVotingClosed && surpriseWinnerId && (
            <div className="bg-gradient-to-br from-fuchsia-950/70 via-purple-950/40 to-stone-950 border-2 border-fuchsia-500/50 rounded-2xl p-5 text-center shadow-xl relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-fuchsia-500/10 rounded-full blur-2xl pointer-events-none" />
              <div className="flex items-center justify-center gap-2 mb-1.5">
                <Sparkles className="w-5 h-5 text-fuchsia-400 animate-pulse" />
                <h3 className="text-base font-black text-transparent bg-clip-text bg-gradient-to-r from-fuchsia-300 via-purple-200 to-violet-300 font-display uppercase tracking-wide">
                  A Surpresa do Jogo
                </h3>
                <Sparkles className="w-5 h-5 text-fuchsia-400 animate-pulse" />
              </div>

              {surpriseWinnerId === 'none' ? (
                <div className="py-2 space-y-1">
                  <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-stone-900/90 border border-stone-700 text-stone-300 text-xs font-bold shadow">
                    <span className="text-base">🚫</span>
                    <span>O racha foi equilibrado: a maioria votou em <strong>SEM SURPRESAS</strong>!</span>
                  </div>
                  {noneVotes > 0 && isOwner && (
                    <p className="text-[11px] text-stone-400 font-mono">
                      ({noneVotes} {noneVotes === 1 ? 'voto registrado' : 'votos registrados'})
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-3 py-1">
                  <p className="text-xs text-stone-300 max-w-md mx-auto leading-relaxed">
                    Eleito pela galera como a grande revelação inesperada da partida!
                  </p>
                  <div className="inline-flex flex-col sm:flex-row items-center gap-3 px-5 py-3 rounded-2xl bg-black/75 border-2 border-fuchsia-500/60 shadow-2xl text-xs">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-fuchsia-600 to-purple-600 flex items-center justify-center shadow-lg shadow-fuchsia-500/30">
                      <Sparkles className="w-6 h-6 text-white" />
                    </div>
                    <div className="text-center sm:text-left">
                      <span className="text-[10px] text-fuchsia-400 font-black uppercase tracking-widest block">
                        CARTA DA SURPRESA • +1 ATRIBUTO
                      </span>
                      <span className="text-white font-black text-base font-display">
                        {groupMembers[surpriseWinnerId]?.nick || groupMembers[surpriseWinnerId]?.name || 'Jogador'}
                      </span>
                    </div>
                    {surpriseTally[surpriseWinnerId] && isOwner && (
                      <span className="px-3 py-1 rounded-full bg-fuchsia-500/20 border border-fuchsia-500/50 text-fuchsia-300 font-bold font-mono text-xs shadow-inner">
                        {surpriseTally[surpriseWinnerId]} {surpriseTally[surpriseWinnerId] === 1 ? 'voto' : 'votos'}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Voting Leaderboard & Detailed Transparency (Exclusive for Creator) */}
          {isOwner ? (
            <div className="space-y-4 pt-1">
              <div className="flex items-center justify-between px-1">
                <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 text-[10px] font-black uppercase border border-amber-400/40 flex items-center gap-1">
                  <Crown className="w-3 h-3 text-amber-400" />
                  Transparência de Votos • Exclusivo do Criador
                </span>
              </div>

              {/* Voting Leaderboard */}
              <div className="bg-stone-950/80 rounded-2xl p-4 border border-stone-800">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-xs font-black text-stone-400 uppercase tracking-wider">
                    Votação Final dos Atletas
                  </h4>
                  <span className="text-[10px] text-amber-400/80 font-mono">
                    {isExpired ? 'Prazo Encerrado' : 'Prazo de 3h Ativo'}
                  </span>
                </div>
                {sortedLeaderboard.length === 0 ? (
                  <p className="text-xs text-stone-500 text-center py-4">
                    Ainda não há votos computados para esta partida.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {sortedLeaderboard.map((item, idx) => {
                      const isTop1 = idx === 0;
                      const isTop2 = idx === 1;
                      const isTop3 = idx === 2;
                      return (
                        <div
                          key={item.userId}
                          className={`flex items-center justify-between p-2.5 rounded-xl border ${
                            isTop1
                              ? 'bg-amber-500/15 border-amber-400 text-amber-200 shadow-sm'
                              : isTop2
                              ? 'bg-stone-300/10 border-stone-400/40 text-stone-200'
                              : isTop3
                              ? 'bg-amber-800/15 border-amber-700/40 text-amber-300'
                              : 'bg-stone-900 border-stone-800 text-stone-300'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <span className="text-sm font-black w-6 text-center text-stone-400">
                              {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}º`}
                            </span>
                            <div className="flex flex-col">
                              <span className="text-sm font-bold">
                                {item.user?.nick || item.user?.name || 'Jogador'}
                              </span>
                              <span className="text-[10px] text-stone-400">
                                {item.card?.position || 'JOG'} • OVR{' '}
                                {item.card ? calculateOVR(item.card) : '--'}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {isTop1 && (
                              <span className="text-[9px] px-2 py-0.5 bg-amber-400 text-stone-950 rounded font-black font-mono">
                                +3 PTS
                              </span>
                            )}
                            {isTop2 && (
                              <span className="text-[9px] px-2 py-0.5 bg-stone-300 text-stone-950 rounded font-black font-mono">
                                +2 PTS
                              </span>
                            )}
                            {isTop3 && (
                              <span className="text-[9px] px-2 py-0.5 bg-amber-700 text-stone-100 rounded font-black font-mono">
                                +1 PT
                              </span>
                            )}
                            <span className="text-sm font-black font-display text-amber-400">
                              {item.points} pts
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Surprise Votes Breakdown */}
              {sortedSurprise.length > 0 && (
                <div className="bg-stone-950/80 rounded-2xl p-4 border border-fuchsia-950/80">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-xs font-black text-fuchsia-400 uppercase tracking-wider flex items-center gap-1.5">
                      <span>✨</span>
                      <span>Votação: A Surpresa do Jogo</span>
                    </h4>
                  </div>
                  <div className="space-y-1.5">
                    {sortedSurprise.map(([candidateId, count]) => {
                      const isNone = candidateId === 'none';
                      const isWinner = candidateId === surpriseWinnerId;
                      return (
                        <div
                          key={candidateId}
                          className={`flex items-center justify-between p-2 rounded-xl border text-xs ${
                            isWinner
                              ? 'bg-fuchsia-950/40 border-fuchsia-500/50 text-fuchsia-200 font-bold'
                              : 'bg-stone-900/60 border-stone-800 text-stone-300'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span>{isNone ? '🚫' : '⭐'}</span>
                            <span className={isNone ? 'text-stone-400 font-semibold' : 'text-white font-bold'}>
                              {isNone ? 'SEM SURPRESAS' : groupMembers[candidateId]?.nick || groupMembers[candidateId]?.name || 'Jogador'}
                            </span>
                            {isWinner && (
                              <span className="text-[9px] px-1.5 py-0.5 rounded bg-fuchsia-500 text-black font-black uppercase">
                                Vencedor
                              </span>
                            )}
                          </div>
                          <span className="font-mono font-bold text-fuchsia-300">
                            {count} {count === 1 ? 'voto' : 'votos'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-stone-900/50 border border-white/5 text-center text-xs text-stone-400 flex items-center justify-center gap-2">
              <Lock className="w-3.5 h-3.5 text-amber-400/80" />
              <span>A apuração detalhada e transparência de votos é restrita ao Criador do grupo.</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            {isOwner && (match.motmWinners?.length > 0 || match.mvpFinalized || Object.keys(match.mvpVotes || {}).length > 0) && (
              <button
                type="button"
                onClick={() => setShowDeleteMvpConfirm(true)}
                className="py-3 px-6 bg-rose-950/80 hover:bg-rose-900 border border-rose-500/50 text-rose-300 font-black rounded-xl shadow-lg transition-all transform active:scale-95 text-xs uppercase tracking-wide font-display flex items-center justify-center gap-2 cursor-pointer"
                title="Exclusivo para o Criador: Excluir permanentemente os Craques desta partida"
              >
                <Trash2 className="w-4 h-4" />
                <span>Excluir Craques (Criador)</span>
              </button>
            )}
            <button
              type="button"
              onClick={onFinishedVoting}
              className="py-3 px-8 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black rounded-xl shadow-lg transition-all transform active:scale-95 text-sm uppercase tracking-wide font-display flex items-center justify-center gap-2"
            >
              <span>Continuar</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Confirmation Modal to Delete Match MVP (Strictly Creator Only) */}
      {showDeleteMvpConfirm && isOwner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
          <div className="w-full max-w-md bg-stone-950 border-2 border-rose-500/60 rounded-3xl p-6 shadow-2xl space-y-4 text-center animate-scaleUp">
            <div className="flex items-center gap-3 pb-3 border-b border-rose-500/20">
              <div className="w-10 h-10 rounded-2xl bg-rose-500/20 text-rose-400 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-display text-base font-black text-white uppercase">
                    Excluir Craques da Partida?
                  </h3>
                  <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/40 text-[9px] font-black uppercase">
                    👑 Criador
                  </span>
                </div>
                <span className="text-[11px] text-rose-400 font-bold">
                  {match.date} • {match.teamAName} vs {match.teamBName}
                </span>
              </div>
            </div>

            {deleteMvpFeedback && (
              <div className="p-3 bg-rose-500/15 border border-rose-500/40 rounded-xl text-rose-200 text-xs font-bold text-center">
                {deleteMvpFeedback}
              </div>
            )}

            <div className="space-y-2 text-xs text-stone-300 leading-relaxed bg-black/40 p-3.5 rounded-2xl border border-white/5 text-left">
              <p>
                Você está prestes a excluir permanentemente a premiação de <strong>Craques (1º MVP, 2º, 3º e Revelação)</strong> desta partida.
              </p>
              <ul className="list-disc pl-4 space-y-1 text-stone-400 text-[11px]">
                <li>Os pontos de evolução concedidos aos eleitos serão removidos.</li>
                <li>As cartas especiais Melhores da Partida (MOTM) desta partida serão revertidas.</li>
                <li>Os gols, assistências e estatísticas do jogo permanecerão intactos no histórico.</li>
              </ul>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                disabled={isDeletingMvp}
                onClick={() => {
                  setShowDeleteMvpConfirm(false);
                  setDeleteMvpFeedback(null);
                }}
                className="flex-1 py-2.5 rounded-xl font-bold bg-white/10 hover:bg-white/20 text-stone-300 text-xs transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeletingMvp}
                onClick={handleDeleteMvpDirect}
                className="flex-1 py-2.5 rounded-xl font-bold bg-gradient-to-r from-rose-600 via-rose-500 to-red-600 hover:brightness-110 text-white text-xs uppercase tracking-wider font-display shadow-lg shadow-rose-600/30 flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
              >
                {isDeletingMvp ? (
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
  );
};

