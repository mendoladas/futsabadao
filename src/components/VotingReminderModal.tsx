import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { useGroup } from '../context/GroupContext';
import { MatchRecord } from '../types';
import { TOTW_FORMATIONS, getTotwFormation } from '../data/totwFormations';
import { MatchMvpVotingView } from './MatchMvpVotingView';
import {
  Trophy,
  Sparkles,
  Clock,
  CheckCircle2,
  AlertCircle,
  X,
  ArrowRight,
  Flame,
  Star,
  ChevronLeft
} from 'lucide-react';

interface VotingReminderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateToTotw: () => void;
  latestMatch: MatchRecord | null;
  needsMvpVote: boolean;
  needsTotwVote: boolean;
}

export const VotingReminderModal: React.FC<VotingReminderModalProps> = ({
  isOpen,
  onClose,
  onNavigateToTotw,
  latestMatch,
  needsMvpVote,
  needsTotwVote
}) => {
  const { firebaseUser } = useAuth();
  const { currentGroup } = useGroup();

  const [activeSubView, setActiveSubView] = useState<'overview' | 'mvp_voting'>('overview');
  const [justVotedMvp, setJustVotedMvp] = useState<boolean>(false);
  const [timeLeftStr, setTimeLeftStr] = useState<string>('');

  // 3-Hour Deadline calculation for active match
  const expiresAt = useMemo(() => {
    if (!latestMatch) return 0;
    return (
      latestMatch.mvpVotingExpiresAt ||
      (latestMatch.createdAt || Date.now()) + 3 * 60 * 60 * 1000
    );
  }, [latestMatch]);

  useEffect(() => {
    if (!expiresAt) return;
    const updateTime = () => {
      const remainingMs = expiresAt - Date.now();
      if (remainingMs <= 0) {
        setTimeLeftStr('Votação Encerrada');
      } else {
        const hours = Math.floor(remainingMs / (1000 * 60 * 60));
        const minutes = Math.floor((remainingMs % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((remainingMs % (1000 * 60)) / 1000);
        setTimeLeftStr(`${hours}h ${minutes}m ${seconds}s restantes`);
      }
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, [expiresAt]);

  if (!isOpen || !currentGroup || !firebaseUser) return null;

  // Active TOTW Formation name
  const activeFormationId =
    currentGroup.currentTotw?.formation || currentGroup.totwFormation || '1-2-2-2';
  const formationDef = getTotwFormation(activeFormationId);
  const totwRound = currentGroup.totwRound || 1;

  const isCampo = latestMatch?.gameMode === 'campo';

  // Real-time vote status
  const mvpDone = !needsMvpVote || justVotedMvp;
  const totwDone = isCampo ? true : !needsTotwVote;
  const bothCompleted = isCampo ? mvpDone : (mvpDone && totwDone);

  // If user is currently voting inside the modal
  if (activeSubView === 'mvp_voting' && latestMatch) {
    return (
      <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md overflow-y-auto animate-fadeIn">
        <div className="w-full max-w-4xl relative">
          <div className="flex items-center justify-between mb-3 px-2">
            <button
              type="button"
              onClick={() => setActiveSubView('overview')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-900 border border-white/10 text-xs font-bold text-stone-300 hover:text-white transition-all"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Voltar ao Lembrete</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl bg-stone-900 border border-white/10 text-stone-400 hover:text-white transition-all"
              title="Fechar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <MatchMvpVotingView
            match={latestMatch}
            onFinishedVoting={() => {
              setJustVotedMvp(true);
              setActiveSubView('overview');
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overflow-y-auto animate-fadeIn">
      <div className="w-full max-w-xl bg-gradient-to-b from-[#1c0d1b] via-[#120a17] to-[#0a050d] border-2 border-amber-500/40 rounded-3xl p-5 sm:p-7 shadow-[0_20px_60px_rgba(0,0,0,0.85)] relative overflow-hidden text-stone-100 flex flex-col gap-5">
        {/* Glow ambient background */}
        <div className="absolute top-0 right-1/4 w-52 h-52 bg-amber-500/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-10 w-40 h-40 bg-purple-600/10 rounded-full blur-3xl pointer-events-none" />

        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-stone-400 hover:text-white transition-all z-20"
          title="Lembrar mais tarde"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-start gap-4 relative z-10 pr-8">
          <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-amber-400 via-amber-500 to-amber-600 flex items-center justify-center text-stone-950 shadow-lg shadow-amber-500/30 shrink-0">
            {isCampo ? (
              <Trophy className="w-7 h-7 fill-stone-950 text-stone-950" />
            ) : (
              <Flame className="w-7 h-7 fill-stone-950 text-stone-950" />
            )}
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-black uppercase tracking-wider mb-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping" />
              {isCampo ? '🌿 Fut 11 (Campo) • Votação de Craques' : 'Dia de Racha • Votação Aberta'}
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-black text-white uppercase tracking-wide">
              {isCampo ? 'Craques da Partida' : 'Não se esqueça do seu voto!'}
            </h2>
            <p className="text-xs text-stone-300 mt-1 leading-relaxed">
              {isCampo
                ? 'A resenha da partida de campo está liberada! Registre seus votos para eleger os Melhores da Partida (1º MVP, 2º e 3º) e a Revelação / Surpresa do jogo.'
                : 'A resenha pós-jogo é sagrada. Registre seus votos para consagrar os destaques da rodada e premiar os companheiros de time com atributos FIFA!'}
            </p>
          </div>
        </div>

        {/* Success Banner if user finished both while modal is open */}
        {bothCompleted && (
          <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 flex items-center gap-3 relative z-10 animate-bounce">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-black text-emerald-300 uppercase tracking-wider">
                Votações 100% Concluídas!
              </p>
              <p className="text-[11px] text-emerald-200">
                Seus votos foram registrados com sucesso. Obrigado por fortalecer a liga!
              </p>
            </div>
          </div>
        )}

        {/* The Voting Cards */}
        <div className="space-y-3 relative z-10">
          {/* Card 1: Melhores da Partida (MVP) */}
          <div
            className={`p-4 rounded-2xl border transition-all ${
              mvpDone
                ? 'bg-stone-900/50 border-white/10 opacity-75'
                : 'bg-gradient-to-br from-amber-500/10 to-stone-950/90 border-amber-500/40 shadow-lg shadow-amber-500/5'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    mvpDone
                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                      : 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                  }`}
                >
                  <Trophy className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-sm font-black uppercase tracking-wider text-white">
                      Melhores da Partida (MVP)
                    </h3>
                    {mvpDone ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.2 rounded-md bg-emerald-500/20 border border-emerald-500/40 text-[9px] font-black text-emerald-300 uppercase">
                        <CheckCircle2 className="w-3 h-3" /> Votado
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.2 rounded-md bg-amber-500/20 border border-amber-500/40 text-[9px] font-black text-amber-300 uppercase animate-pulse">
                        <AlertCircle className="w-3 h-3" /> Pendente
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-stone-400 mt-0.5">
                    {latestMatch
                      ? `${latestMatch.teamAName} ${latestMatch.scoreA} x ${latestMatch.scoreB} ${latestMatch.teamBName}`
                      : 'Último jogo disputado'}
                  </p>
                </div>
              </div>

              {!mvpDone && timeLeftStr && (
                <div className="hidden sm:flex items-center gap-1 text-[10px] font-bold text-amber-300 bg-black/40 px-2 py-1 rounded-lg border border-white/5">
                  <Clock className="w-3 h-3 text-amber-400" />
                  <span>{timeLeftStr}</span>
                </div>
              )}
            </div>

            <div className="mt-3 text-[11px] text-stone-300 space-y-1">
              <p>
                Eleja os <strong>3 Melhores</strong> da partida (+3, +2 e +1 de atributos) e a{' '}
                <strong>Revelação / Surpresa</strong> do jogo.
              </p>
            </div>

            {!mvpDone && latestMatch && (
              <div className="mt-3 pt-3 border-t border-white/5 flex items-center justify-between">
                <span className="text-[10px] text-stone-400 sm:hidden">
                  Prazo: {timeLeftStr}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveSubView('mvp_voting')}
                  className="w-full sm:w-auto px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-stone-950 font-display text-xs font-black uppercase tracking-wider transition-all shadow-md shadow-amber-500/20 flex items-center justify-center gap-2 active:scale-95"
                >
                  <span>Votar nos Melhores da Partida</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Card 2: TOTW (Seleção da Semana) - Totalmente omitido em partidas de Fut 11 (Campo) */}
          {!isCampo && needsTotwVote && (
            <div
              className={`p-4 rounded-2xl border transition-all ${
                totwDone
                  ? 'bg-stone-900/50 border-white/10 opacity-75'
                  : 'bg-gradient-to-br from-amber-500/10 to-stone-950/90 border-amber-500/40 shadow-lg shadow-amber-500/5'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      totwDone
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                        : 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                    }`}
                  >
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-display text-sm font-black uppercase tracking-wider text-white">
                        Seleção da Semana (TOTW #{totwRound})
                      </h3>
                      {totwDone ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.2 rounded-md bg-emerald-500/20 border border-emerald-500/40 text-[9px] font-black text-emerald-300 uppercase">
                          <CheckCircle2 className="w-3 h-3" /> Votado
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.2 rounded-md bg-amber-500/20 border border-amber-500/40 text-[9px] font-black text-amber-300 uppercase animate-pulse">
                          <AlertCircle className="w-3 h-3" /> Pendente
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-stone-400 mt-0.5">
                      Formação tática oficial: {formationDef.name} ({formationDef.shortDesc})
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-3 text-[11px] text-stone-300 space-y-1">
                <p>
                  Escale os <strong>7 craques</strong> que merecem a carta especial TOTW no campinho
                  tático desta semana.
                </p>
              </div>

              {!totwDone && (
                <div className="mt-3 pt-3 border-t border-white/5 flex items-center justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onNavigateToTotw();
                    }}
                    className="w-full sm:w-auto px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-stone-950 font-display text-xs font-black uppercase tracking-wider transition-all shadow-md shadow-amber-500/20 flex items-center justify-center gap-2 active:scale-95"
                  >
                    <span>Montar Meu TOTW da Semana</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-white/10 relative z-10">
          <p className="text-[11px] text-stone-400 text-center sm:text-left">
            {!bothCompleted
              ? 'Todos os atletas contam com você para o fechamento da súmula.'
              : 'Você já contribuiu com todos os votos de hoje. Parabéns!'}
          </p>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            {!bothCompleted && (
              <button
                type="button"
                onClick={onClose}
                className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-stone-900/90 hover:bg-stone-800 border border-white/10 text-stone-400 hover:text-white text-xs font-bold transition-all text-center"
              >
                Lembrar Mais Tarde
              </button>
            )}

            {bothCompleted ? (
              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 font-display text-xs font-black uppercase tracking-wider transition-all shadow-lg shadow-amber-500/20"
              >
                Concluir
              </button>
            ) : !mvpDone && latestMatch ? (
              <button
                type="button"
                onClick={() => setActiveSubView('mvp_voting')}
                className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-display text-xs font-black uppercase tracking-wider transition-all shadow-md shadow-amber-400/20 flex items-center justify-center gap-1.5"
              >
                <span>Votar Agora</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : !totwDone ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigateToTotw();
                }}
                className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-display text-xs font-black uppercase tracking-wider transition-all shadow-md shadow-amber-400/20 flex items-center justify-center gap-1.5"
              >
                <span>Ir para TOTW</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
};
