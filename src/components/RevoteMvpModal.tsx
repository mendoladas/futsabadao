import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useGroup } from '../context/GroupContext';
import { MatchRecord, calculateOVR } from '../types';
import {
  Trophy,
  Sparkles,
  X,
  Check,
  RotateCcw,
  AlertCircle,
  HelpCircle,
  Clock,
  ShieldAlert
} from 'lucide-react';

interface RevoteMvpModalProps {
  isOpen: boolean;
  match: MatchRecord | null;
  onClose: () => void;
  onSuccess?: () => void;
}

export const RevoteMvpModal: React.FC<RevoteMvpModalProps> = ({
  isOpen,
  match,
  onClose,
  onSuccess
}) => {
  const { firebaseUser } = useAuth();
  const { groupMembers, groupCards, submitMatchMvpVote } = useGroup();

  const [top1, setTop1] = useState<string>('');
  const [top2, setTop2] = useState<string>('');
  const [top3, setTop3] = useState<string>('');
  const [surpriseChoice, setSurpriseChoice] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Existing user vote for this match
  const userVote = match && firebaseUser ? match.mvpVotes?.[firebaseUser.uid] : null;
  const hasAlreadyRevoted = Boolean(
    userVote?.hasRevoted || (match && firebaseUser && match.revotedVoterIds?.includes(firebaseUser.uid))
  );

  // Pre-fill existing vote when opening modal
  useEffect(() => {
    if (isOpen && match && firebaseUser) {
      const existing = match.mvpVotes?.[firebaseUser.uid];
      if (existing) {
        setTop1(existing.top1 || '');
        setTop2(existing.top2 || '');
        setTop3(existing.top3 || '');
        setSurpriseChoice(existing.surprise || 'none');
      } else {
        setTop1('');
        setTop2('');
        setTop3('');
        setSurpriseChoice('none');
      }
      setErrorMessage(null);
    }
  }, [isOpen, match, firebaseUser]);

  if (!isOpen || !match) return null;

  // Match participants (athletes in team A, team B, and bench)
  const participantIds = Array.from(
    new Set([...(match.teamA || []), ...(match.teamB || []), ...(match.bench || [])])
  ).filter(Boolean);

  const isUserParticipant = firebaseUser ? participantIds.includes(firebaseUser.uid) : false;
  const isVotingClosed = Boolean(match.mvpFinalized || match.mvpVotingClosed);

  const getPlayerLabel = (pId: string) => {
    const u = groupMembers[pId];
    const c = groupCards[pId];
    const ovr = c ? calculateOVR(c) : '--';
    const pos = c?.position || 'JOG';
    return `${u?.nick || u?.name || 'Jogador'} (${pos} • OVR ${ovr})`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (isVotingClosed) {
      setErrorMessage('A apuração dos Craques desta partida já foi oficialmente finalizada.');
      return;
    }

    if (!isUserParticipant) {
      setErrorMessage('Apenas atletas que participaram desta partida têm direito a votar.');
      return;
    }

    if (hasAlreadyRevoted) {
      setErrorMessage('Você já utilizou sua única chance (1x) de alterar seus votos nesta partida.');
      return;
    }

    if (!top1 || !top2 || !top3) {
      setErrorMessage('Por favor, selecione os 3 melhores em campo (1º, 2º e 3º lugar).');
      return;
    }

    if (top1 === top2 || top1 === top3 || top2 === top3) {
      setErrorMessage('Os 3 indicados devem ser atletas diferentes!');
      return;
    }

    if (!surpriseChoice) {
      setErrorMessage('Por favor, selecione a Surpresa do Jogo ou a opção "SEM SURPRESAS".');
      return;
    }

    setIsSubmitting(true);
    try {
      await submitMatchMvpVote(match.id, top1, top2, top3, surpriseChoice);
      if (onSuccess) onSuccess();
      onClose();
    } catch (err: any) {
      console.error('Error submitting vote change:', err);
      setErrorMessage(err?.message || 'Erro ao salvar novo voto.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-fadeIn">
      <div className="relative w-full max-w-xl max-h-[92vh] overflow-y-auto bg-gradient-to-b from-stone-900 via-stone-950 to-black border-2 border-amber-500/40 rounded-3xl p-5 sm:p-7 shadow-2xl flex flex-col gap-5 text-white">
        
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-400/20 border border-amber-400/40 flex items-center justify-center text-amber-400 shrink-0">
              <RotateCcw className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-display text-base sm:text-lg font-black uppercase text-amber-300 tracking-wider">
                  {userVote ? 'Refazer Votos da Partida' : 'Votar nos Craques e Surpresa'}
                </h3>
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-400 text-stone-950 uppercase">
                  {hasAlreadyRevoted ? '0 Chances' : '1 Chance Permitida'}
                </span>
              </div>
              <p className="text-xs text-stone-400">
                {match.teamAName} {match.scoreA} x {match.scoreB} {match.teamBName} • {match.date}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Warning / Notice Rule Banner */}
        <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs space-y-1">
          <div className="flex items-center gap-2 text-amber-300 font-bold">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>Regra de Alteração de Voto:</span>
          </div>
          <p className="text-stone-300 leading-relaxed text-[11px]">
            Você pode refazer seus votos de <strong>MVPs (1º, 2º e 3º)</strong> e da <strong>Surpresa do Jogo</strong> exatamente <strong>1 (UMA) vez</strong>. Após confirmar, a alteração será definitiva e contabilizada imediatamente no Pódio do Hall.
          </p>
        </div>

        {/* Error Feedback */}
        {errorMessage && (
          <div className="p-3 rounded-xl bg-rose-500/20 border border-rose-500/40 text-xs text-rose-300 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Already Revoted Notice */}
        {hasAlreadyRevoted ? (
          <div className="py-8 text-center space-y-3 bg-stone-900/50 rounded-2xl border border-white/5 p-4">
            <div className="w-12 h-12 mx-auto rounded-full bg-stone-800 border border-amber-400/30 flex items-center justify-center text-amber-400">
              <Check className="w-6 h-6" />
            </div>
            <h4 className="font-display text-sm font-black text-amber-300 uppercase">
              Limite de Alteração Atingido
            </h4>
            <p className="text-xs text-stone-400 max-w-md mx-auto">
              Você já utilizou sua única chance (1x) de alterar seus votos nesta partida. Suas escolhas finais já estão registradas e apuradas no Hall.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs"
            >
              Fechar
            </button>
          </div>
        ) : !isUserParticipant ? (
          <div className="py-8 text-center space-y-2 bg-stone-900/50 rounded-2xl border border-white/5 p-4">
            <p className="text-xs text-stone-400">
              Apenas os atletas que jogaram nesta partida ({match.date}) podem votar.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-xl bg-white/10 text-white font-bold text-xs"
            >
              Voltar
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Top 1 Pick */}
            <div className="p-4 bg-stone-950/80 border-2 border-amber-500/60 rounded-2xl space-y-2 shadow-sm">
              <div className="flex items-center justify-between">
                <label className="text-xs sm:text-sm font-black text-amber-400 flex items-center gap-2">
                  <span>🥇</span>
                  <span>1º Lugar • Craque da Partida (MVP)</span>
                </label>
                <span className="text-[10px] font-mono font-black px-2 py-0.5 rounded-full bg-amber-400 text-stone-950">
                  +3 ATRIBUTOS (5 PTS)
                </span>
              </div>
              <select
                value={top1}
                onChange={(e) => setTop1(e.target.value)}
                required
                className="w-full px-3 py-2.5 bg-stone-900 border border-stone-700 rounded-xl text-stone-100 font-bold focus:outline-none focus:border-amber-400 text-xs sm:text-sm"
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
            <div className="p-4 bg-stone-950/80 border-2 border-stone-400/40 rounded-2xl space-y-2 shadow-sm">
              <div className="flex items-center justify-between">
                <label className="text-xs sm:text-sm font-black text-stone-300 flex items-center gap-2">
                  <span>🥈</span>
                  <span>2º Melhor em Campo</span>
                </label>
                <span className="text-[10px] font-mono font-black px-2 py-0.5 rounded-full bg-stone-300 text-stone-950">
                  +2 ATRIBUTOS (3 PTS)
                </span>
              </div>
              <select
                value={top2}
                onChange={(e) => setTop2(e.target.value)}
                required
                className="w-full px-3 py-2.5 bg-stone-900 border border-stone-700 rounded-xl text-stone-100 font-bold focus:outline-none focus:border-stone-400 text-xs sm:text-sm"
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
            <div className="p-4 bg-stone-950/80 border-2 border-amber-800/40 rounded-2xl space-y-2 shadow-sm">
              <div className="flex items-center justify-between">
                <label className="text-xs sm:text-sm font-black text-amber-500 flex items-center gap-2">
                  <span>🥉</span>
                  <span>3º Melhor em Campo</span>
                </label>
                <span className="text-[10px] font-mono font-black px-2 py-0.5 rounded-full bg-amber-700 text-stone-100">
                  +1 ATRIBUTO (1 PT)
                </span>
              </div>
              <select
                value={top3}
                onChange={(e) => setTop3(e.target.value)}
                required
                className="w-full px-3 py-2.5 bg-stone-900 border border-stone-700 rounded-xl text-stone-100 font-bold focus:outline-none focus:border-amber-600 text-xs sm:text-sm"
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
            <div className="p-4 bg-gradient-to-br from-[#1b0d2a] via-[#150920] to-stone-950 border-2 border-fuchsia-500/50 rounded-2xl space-y-2 shadow-sm">
              <div className="flex items-center justify-between">
                <label className="text-xs sm:text-sm font-black text-fuchsia-300 flex items-center gap-2">
                  <span>✨</span>
                  <span>A Surpresa do Jogo (Revelação)</span>
                </label>
                <span className="text-[10px] font-mono font-black px-2 py-0.5 rounded-full bg-fuchsia-600 text-white shadow">
                  CARTA SURPRESA
                </span>
              </div>
              <p className="text-[11px] text-fuchsia-200/70">
                Eleja aquele atleta que surpreendeu positivamente no jogo ou vote "Sem Surpresas".
              </p>
              <select
                value={surpriseChoice}
                onChange={(e) => setSurpriseChoice(e.target.value)}
                required
                className="w-full px-3 py-2.5 bg-stone-900 border border-fuchsia-500/40 rounded-xl text-fuchsia-100 font-bold focus:outline-none focus:border-fuchsia-400 text-xs sm:text-sm"
              >
                <option value="">Selecione a Surpresa...</option>
                <option value="none">❌ SEM SURPRESAS (Ninguém se destacou de forma inesperada)</option>
                {participantIds.map((pId) => (
                  <option key={pId} value={pId}>
                    ⭐ {getPlayerLabel(pId)}
                  </option>
                ))}
              </select>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-3 pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="flex-1 py-2.5 px-4 rounded-xl font-bold bg-white/5 hover:bg-white/10 text-stone-300 border border-white/10 transition-colors text-xs uppercase"
              >
                Cancelar
              </button>

              <button
                type="submit"
                disabled={isSubmitting || isVotingClosed}
                className="flex-[2] py-2.5 px-4 rounded-xl font-display text-xs font-black uppercase tracking-wider bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500 hover:brightness-110 text-stone-950 shadow-lg shadow-amber-500/25 flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-stone-950 border-t-transparent rounded-full animate-spin" />
                    <span>Salvando Novo Voto...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4 stroke-[3]" />
                    <span>Confirmar Voto Único (1/1)</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}

      </div>
    </div>
  );
};
