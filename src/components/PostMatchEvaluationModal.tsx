import React, { useState } from 'react';
import { MatchRecord, PlayerMatchEvaluation, UserProfile, PlayerCard, calculateOVR } from '../types';
import { calculatePlayerStatEvolution, EvolutionResult } from '../lib/statEvolutionEngine';
import { useGroup } from '../context/GroupContext';
import { Star, CheckCircle, Award, Sparkles, TrendingUp, TrendingDown, ArrowRight, X, AlertTriangle, ShieldCheck } from 'lucide-react';
import confetti from 'canvas-confetti';

interface PostMatchEvaluationModalProps {
  match: MatchRecord;
  onClose: () => void;
}

export const PostMatchEvaluationModal: React.FC<PostMatchEvaluationModalProps> = ({
  match,
  onClose
}) => {
  const { groupMembers, groupCards, saveMatchEvaluation } = useGroup();

  // Get all unique players from this match
  const participantIds = Array.from(
    new Set([
      ...(match.teamA || []),
      ...(match.teamB || []),
      ...(match.bench || []),
      ...(match.events || []).map((e) => e.userId)
    ])
  ).filter(Boolean);

  // Initialize evaluations state with existing values if any, or default 3 stars
  const [evaluations, setEvaluations] = useState<Record<string, PlayerMatchEvaluation>>(() => {
    const init: Record<string, PlayerMatchEvaluation> = {};
    participantIds.forEach((pId) => {
      if (match.evaluations && match.evaluations[pId]) {
        init[pId] = { ...match.evaluations[pId] };
      } else {
        init[pId] = {
          dribbleStars: 3,
          defenseStars: 3
        };
      }
    });
    return init;
  });

  const [saving, setSaving] = useState(false);
  const [completedResults, setCompletedResults] = useState<EvolutionResult[] | null>(null);

  // Star selector helper
  const handleStarChange = (userId: string, category: 'dribbleStars' | 'defenseStars', stars: number) => {
    setEvaluations((prev) => ({
      ...prev,
      [userId]: {
        ...(prev[userId] || { dribbleStars: 3, defenseStars: 3 }),
        [category]: stars
      }
    }));
  };

  const handleApplyEvaluations = async () => {
    setSaving(true);
    try {
      const results: EvolutionResult[] = [];
      const evolvedCards: Record<string, PlayerCard> = {};

      participantIds.forEach((pId) => {
        const card = groupCards[pId];
        if (!card) return;

        const evalData = evaluations[pId] || { dribbleStars: 3, defenseStars: 3 };
        const result = calculatePlayerStatEvolution(card, match, evalData);
        results.push(result);
        evolvedCards[pId] = result.updatedCard;
      });

      await saveMatchEvaluation(match.id, evaluations, evolvedCards);

      confetti({
        particleCount: 120,
        spread: 80,
        origin: { y: 0.5 }
      });

      setCompletedResults(results);
    } catch (err) {
      console.error('Error applying post-match evaluations:', err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md overflow-y-auto animate-in fade-in duration-200">
      <div className="relative w-full max-w-4xl bg-stone-900 border border-amber-500/30 rounded-3xl p-6 sm:p-8 shadow-2xl my-8 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex justify-between items-start gap-4 pb-4 border-b border-white/10 shrink-0">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-400/20 text-amber-300 border border-amber-400/40">
                Pós-Partida Oficial
              </span>
              <span className="text-xs text-stone-400">
                {match.date} • {match.scoreA} x {match.scoreB}
              </span>
            </div>
            <h2 className="font-display text-2xl font-black text-amber-300 flex items-center gap-2">
              <Sparkles className="w-6 h-6 text-amber-400" />
              Avaliação de Desempenho & Evolução dos Atributos
            </h2>
            <p className="text-xs text-stone-400 mt-1 max-w-2xl">
              Gols e assistências sobem finalização e passe. Avalie os dribles e desarmes de 1 a 5 estrelas para calcular a evolução objetiva de cada jogador.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-stone-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Results Screen after saving */}
        {completedResults ? (
          <div className="py-6 flex-1 overflow-y-auto flex flex-col gap-6">
            <div className="p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-center">
              <CheckCircle className="w-10 h-10 text-emerald-400 mx-auto mb-2" />
              <h3 className="font-display text-xl font-black text-emerald-300">
                Evoluções Aplicadas com Sucesso!
              </h3>
              <p className="text-xs text-stone-300 mt-1">
                Todas as cartas foram recalculadas e salvas com base nas estatísticas e notas da partida.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {completedResults.map((res) => {
                const member = groupMembers[res.userId];
                const card = res.updatedCard;
                const ovrDiff = res.ovrAfter - res.ovrBefore;

                return (
                  <div
                    key={res.userId}
                    className="p-4 rounded-2xl bg-white/5 border border-white/10 flex flex-col gap-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <img
                          src={card.photo || member?.photo || 'https://api.dicebear.com/7.x/thumbs/svg?seed=avatar'}
                          alt={member?.name || 'Jogador'}
                          className="w-10 h-10 rounded-full object-cover border border-amber-400/40"
                        />
                        <div>
                          <span className="font-bold text-xs text-stone-200 block truncate max-w-[130px]">
                            {member?.nick || member?.name || 'Jogador'}
                          </span>
                          <span className="text-[10px] font-bold text-amber-400">
                            {card.position}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 text-right">
                        <span className="font-display text-xs text-stone-400 line-through">
                          {res.ovrBefore}
                        </span>
                        <ArrowRight className="w-3 h-3 text-stone-500" />
                        <span className="font-display text-base font-black text-amber-300">
                          {res.ovrAfter}
                        </span>
                        {ovrDiff > 0 && (
                          <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                            +{ovrDiff}
                          </span>
                        )}
                        {ovrDiff < 0 && (
                          <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300">
                            {ovrDiff}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="pt-2 border-t border-white/10 flex flex-col gap-1 text-[11px]">
                      {res.changesSummary.length > 0 ? (
                        res.changesSummary.map((sum, i) => (
                          <span key={i} className="text-stone-300 flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                            {sum}
                          </span>
                        ))
                      ) : (
                        <span className="text-stone-400 italic">Desempenho mantido</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-4 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-3 rounded-xl font-bold text-xs bg-amber-400 text-stone-950 hover:bg-amber-300 shadow transition-all"
              >
                Concluir e Voltar
              </button>
            </div>
          </div>
        ) : (
          /* Evaluation Form */
          <div className="py-4 flex-1 overflow-y-auto flex flex-col gap-5">
            {/* Rules Quick Reminder Box */}
            <div className="p-3.5 rounded-2xl bg-amber-400/5 border border-amber-400/20 text-xs flex flex-wrap gap-x-6 gap-y-2 text-stone-300">
              <span className="flex items-center gap-1.5 text-amber-300 font-bold">
                <ShieldCheck className="w-4 h-4 text-amber-400" /> Regras de Estrelas:
              </span>
              <span>⭐ <strong>1 estrela:</strong> -1 stat imediato</span>
              <span>⭐⭐ <strong>2 estrelas:</strong> A cada 2 notas cai -1 stat</span>
              <span>⭐⭐⭐ <strong>3 estrelas:</strong> Neutro (reseta acúmulos negativos)</span>
              <span>⭐⭐⭐⭐ <strong>4 estrelas:</strong> A cada 2 notas sobe +1 stat</span>
              <span>⭐⭐⭐⭐⭐ <strong>5 estrelas:</strong> +1 stat imediato</span>
            </div>

            {/* Players List for evaluation */}
            <div className="flex flex-col gap-3">
              {participantIds.map((pId) => {
                const member = groupMembers[pId];
                const card = groupCards[pId];
                if (!card) return null;

                const playerGoals = (match.events || []).filter(
                  (e) => e.userId === pId && e.type === 'goal'
                ).length;
                const playerAssists = (match.events || []).filter(
                  (e) => e.userId === pId && e.type === 'assist'
                ).length;

                const currentEval = evaluations[pId] || { dribbleStars: 3, defenseStars: 3 };
                const isOffensive = !card.isGK && (card.position === 'MEI' || card.position === 'ATA' || card.position === 'VOL');
                const dryCount = card.consecutiveMatchesWithoutGA || 0;

                return (
                  <div
                    key={pId}
                    className="p-4 rounded-2xl bg-white/5 border border-white/10 hover:border-amber-400/30 transition-all flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4"
                  >
                    {/* Player Info & In-match Stats */}
                    <div className="flex items-center gap-3.5 min-w-[240px]">
                      <img
                        src={card.photo || member?.photo || 'https://api.dicebear.com/7.x/thumbs/svg?seed=avatar'}
                        alt={member?.name || 'Jogador'}
                        className="w-12 h-12 rounded-2xl object-cover border border-amber-400/40 shrink-0"
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-stone-200">
                            {member?.nick || member?.name || 'Jogador'}
                          </span>
                          <span className="px-1.5 py-0.2 rounded bg-amber-400/20 text-amber-300 font-black text-[10px]">
                            {card.position}
                          </span>
                          <span className="font-display font-black text-xs text-stone-400">
                            OVR {calculateOVR(card)}
                          </span>
                        </div>

                        {/* In-match Badges */}
                        <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                          {playerGoals > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold text-[10px] flex items-center gap-1">
                              ⚽ {playerGoals} {playerGoals === 1 ? 'Gol' : 'Gols'} (+{playerGoals} {card.isGK ? 'CHU' : 'SHO'})
                            </span>
                          )}
                          {playerAssists > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 font-bold text-[10px] flex items-center gap-1">
                              👟 {playerAssists} {playerAssists === 1 ? 'Assis.' : 'Assis.'} (+{playerAssists} {card.isGK ? 'POS' : 'PAS'})
                            </span>
                          )}
                          {isOffensive && playerGoals === 0 && playerAssists === 0 && (
                            <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] flex items-center gap-1 ${
                              dryCount + 1 >= 3
                                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                                : 'bg-stone-800 text-stone-400'
                            }`}>
                              <AlertTriangle className="w-3 h-3" /> Seca G/A: {dryCount + 1 >= 3 ? '3/3 (-1 Passe/Chute)' : `${dryCount + 1}/3 jogos`}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Star Rating Controls */}
                    <div className="flex flex-wrap sm:flex-nowrap items-center gap-6 w-full lg:w-auto justify-start lg:justify-end">
                      {/* Dribbles Rating */}
                      <div className="flex flex-col gap-1">
                        <span className="text-[11px] font-bold text-stone-400 flex items-center gap-1">
                          ⚡ Dribles / Criação
                          {card.dribbleAccum?.count4 ? (
                            <span className="text-[9px] text-amber-400 font-black">(Acúmulo 4⭐: {card.dribbleAccum.count4}/2)</span>
                          ) : card.dribbleAccum?.count2 ? (
                            <span className="text-[9px] text-rose-400 font-black">(Acúmulo 2⭐: {card.dribbleAccum.count2}/2)</span>
                          ) : null}
                        </span>
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              onClick={() => handleStarChange(pId, 'dribbleStars', star)}
                              className="p-1 hover:scale-110 active:scale-95 transition-all"
                            >
                              <Star
                                className={`w-5 h-5 ${
                                  star <= currentEval.dribbleStars
                                    ? 'text-amber-400 fill-amber-400'
                                    : 'text-stone-600'
                                }`}
                              />
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Tackles / Defense Rating */}
                      <div className="flex flex-col gap-1">
                        <span className="text-[11px] font-bold text-stone-400 flex items-center gap-1">
                          🛡️ Desarmes / Marcação
                          {card.defenseAccum?.count4 ? (
                            <span className="text-[9px] text-amber-400 font-black">(Acúmulo 4⭐: {card.defenseAccum.count4}/2)</span>
                          ) : card.defenseAccum?.count2 ? (
                            <span className="text-[9px] text-rose-400 font-black">(Acúmulo 2⭐: {card.defenseAccum.count2}/2)</span>
                          ) : null}
                        </span>
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              onClick={() => handleStarChange(pId, 'defenseStars', star)}
                              className="p-1 hover:scale-110 active:scale-95 transition-all"
                            >
                              <Star
                                className={`w-5 h-5 ${
                                  star <= currentEval.defenseStars
                                    ? 'text-amber-400 fill-amber-400'
                                    : 'text-stone-600'
                                }`}
                              />
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Submit Action */}
            <div className="pt-4 border-t border-white/10 flex justify-between items-center flex-wrap gap-4 shrink-0">
              <span className="text-xs text-stone-400">
                {participantIds.length} jogadores avaliados
              </span>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-xl font-bold text-xs text-stone-400 hover:text-white hover:bg-white/10 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleApplyEvaluations}
                  className="px-6 py-3 rounded-xl font-display font-black text-xs bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 shadow-lg shadow-amber-500/20 hover:brightness-110 active:scale-95 transition-all disabled:opacity-50 flex items-center gap-2"
                >
                  {saving ? (
                    'Calculando & Salvando...'
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" /> APLICAR EVOLUÇÕES NAS CARTAS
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
