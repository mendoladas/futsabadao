import React, { useState } from 'react';
import { PendingMvpReward, PlayerCard, OutfieldAttributes, GoalkeeperAttributes, calculateOVR } from '../types';
import { Trophy, Award, Sparkles, Check, ChevronUp, ChevronDown, Flame, Zap, Shield, Crosshair, ArrowRight } from 'lucide-react';

interface MvpRewardClaimModalProps {
  reward: PendingMvpReward;
  card: PlayerCard;
  userName: string;
  onClaim: (
    rewardId: string,
    allocatedAttrs: Partial<OutfieldAttributes>,
    allocatedGkAttrs?: Partial<GoalkeeperAttributes>
  ) => Promise<void>;
  onClose?: () => void;
}

export const MvpRewardClaimModal: React.FC<MvpRewardClaimModalProps> = ({
  reward,
  card,
  userName,
  onClaim,
  onClose
}) => {
  const isGK = card.isGK || card.position === 'GOL';

  const [allocations, setAllocations] = useState<Record<string, number>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [claimedSuccess, setClaimedSuccess] = useState(false);

  const totalPoints = reward.pointsTotal || (reward.rank === 1 ? 3 : reward.rank === 2 ? 2 : 1);
  const usedPoints = (Object.values(allocations) as number[]).reduce((sum: number, val: number) => sum + (val || 0), 0);
  const pointsRemaining = Math.max(0, totalPoints - usedPoints);

  const handleIncrement = (statKey: string) => {
    if (pointsRemaining <= 0) return;
    const currentBase = isGK
      ? (card.gkAttrs?.[statKey as keyof GoalkeeperAttributes] ?? 75)
      : (card.attrs?.[statKey as keyof OutfieldAttributes] ?? 75);
    const currentAlloc = allocations[statKey] || 0;
    if (currentBase + currentAlloc >= 99) return;

    setAllocations((prev) => ({
      ...prev,
      [statKey]: (prev[statKey] || 0) + 1
    }));
  };

  const handleDecrement = (statKey: string) => {
    if (!allocations[statKey] || allocations[statKey] <= 0) return;
    setAllocations((prev) => {
      const next = { ...prev };
      next[statKey] = next[statKey] - 1;
      if (next[statKey] <= 0) delete next[statKey];
      return next;
    });
  };

  // Preview card with allocated attributes
  const previewCard: PlayerCard = {
    ...card,
    attrs: isGK
      ? card.attrs
      : {
          PAC: (card.attrs?.PAC ?? 75) + (allocations.PAC || 0),
          SHO: (card.attrs?.SHO ?? 75) + (allocations.SHO || 0),
          PAS: (card.attrs?.PAS ?? 75) + (allocations.PAS || 0),
          CON: (card.attrs?.CON ?? card.attrs?.DRI ?? 75) + (allocations.CON || allocations.DRI || 0),
          DEF: (card.attrs?.DEF ?? 75) + (allocations.DEF || 0),
          PHY: (card.attrs?.PHY ?? 75) + (allocations.PHY || 0)
        },
    gkAttrs: isGK
      ? {
          DIV: (card.gkAttrs?.DIV ?? 75) + (allocations.DIV || 0),
          REF: (card.gkAttrs?.REF ?? 75) + (allocations.REF || 0),
          HAN: (card.gkAttrs?.HAN ?? 75) + (allocations.HAN || 0),
          POS: (card.gkAttrs?.POS ?? 75) + (allocations.POS || 0),
          KIC: (card.gkAttrs?.KIC ?? 75) + (allocations.KIC || 0),
          SPE: (card.gkAttrs?.SPE ?? 75) + (allocations.SPE || 0)
        }
      : card.gkAttrs
  };

  const oldOvr = calculateOVR(card);
  const newOvr = calculateOVR(previewCard);

  const outfieldStats: { key: keyof OutfieldAttributes; label: string; desc: string; icon: any }[] = [
    { key: 'PAC', label: 'RITMO (PAC)', desc: 'Aceleração & Pique', icon: Zap },
    { key: 'SHO', label: 'CHUTE (SHO)', desc: 'Finalização & Potência', icon: Crosshair },
    { key: 'PAS', label: 'PASSE (PAS)', desc: 'Visão & Lançamentos', icon: Sparkles },
    { key: 'CON', label: 'CONDUÇÃO (CON)', desc: 'Drible & Controle de Bola', icon: Flame },
    { key: 'DEF', label: 'DEFESA (DEF)', desc: 'Marcação & Desarme', icon: Shield },
    { key: 'PHY', label: 'FÍSICO (PHY)', desc: 'Vigor & Força nos Duelos', icon: Trophy }
  ];

  const gkStats: { key: keyof GoalkeeperAttributes; label: string; desc: string; icon: any }[] = [
    { key: 'DIV', label: 'ELASTICIDADE (DIV)', desc: 'Saltos & Pontes', icon: Zap },
    { key: 'REF', label: 'REFLEXOS (REF)', desc: 'Tempo de Reação', icon: Crosshair },
    { key: 'HAN', label: 'MANEJO (HAN)', desc: 'Firmeza nas Mãos', icon: Shield },
    { key: 'POS', label: 'POSICIONAMENTO (POS)', desc: 'Leitura de Área', icon: Trophy },
    { key: 'KIC', label: 'CHUTE COM PÉS (KIC)', desc: 'Reposição & Tiro de Meta', icon: Sparkles },
    { key: 'SPE', label: 'VELOCIDADE (SPE)', desc: 'Saída do Gol', icon: Flame }
  ];

  const statList = isGK ? gkStats : outfieldStats;

  const handleConfirm = async () => {
    if (usedPoints === 0) {
      alert('Distribua seus pontos nos atributos antes de confirmar!');
      return;
    }
    setIsSubmitting(true);
    try {
      if (isGK) {
        await onClaim(reward.id, {}, allocations as Partial<GoalkeeperAttributes>);
      } else {
        await onClaim(reward.id, allocations as Partial<OutfieldAttributes>, {});
      }
      setClaimedSuccess(true);
      setTimeout(() => {
        if (onClose) onClose();
      }, 1800);
    } catch (err) {
      console.error('Error claiming MVP reward:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const isSurprise = reward.rewardType === 'surprise';
  const rankBadge =
    isSurprise
      ? { emoji: '✨', title: 'A SURPRESA DO JOGO • +1 PONTO DE EVOLUÇÃO', color: 'from-fuchsia-400 via-purple-500 to-violet-600', text: 'text-fuchsia-300', bg: 'bg-fuchsia-500/20 border-fuchsia-400/50' }
      : reward.rank === 1
      ? { emoji: '🏆', title: '1º LUGAR • MVP DA PARTIDA', color: 'from-amber-400 via-amber-500 to-amber-600', text: 'text-amber-300', bg: 'bg-amber-500/20 border-amber-400/50' }
      : reward.rank === 2
      ? { emoji: '🥈', title: '2º MELHOR EM CAMPO', color: 'from-slate-200 via-stone-300 to-slate-400', text: 'text-stone-200', bg: 'bg-stone-300/20 border-stone-300/50' }
      : { emoji: '🥉', title: '3º MELHOR EM CAMPO', color: 'from-amber-700 via-amber-600 to-amber-800', text: 'text-amber-500', bg: 'bg-amber-700/20 border-amber-600/50' };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-gradient-to-b from-stone-950 via-[#120e09] to-stone-950 border-2 border-amber-500/60 rounded-3xl p-5 sm:p-8 shadow-2xl shadow-black/90 text-stone-100 animate-scaleUp overflow-hidden">
        {/* Atmospheric Glow Background */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-yellow-500/10 rounded-full blur-3xl pointer-events-none" />

        {claimedSuccess ? (
          <div className="py-12 text-center space-y-4">
            <div className="w-20 h-20 mx-auto rounded-full bg-gradient-to-tr from-amber-400 to-amber-600 p-1 shadow-2xl shadow-amber-500/50 flex items-center justify-center animate-bounce">
              <div className="w-full h-full bg-stone-950 rounded-full flex items-center justify-center">
                <Check className="w-10 h-10 text-amber-400 stroke-[3]" />
              </div>
            </div>
            <h3 className="font-display text-2xl sm:text-3xl font-black text-white uppercase tracking-wider">
              Atributos Atualizados com Sucesso!
            </h3>
            <p className="text-sm text-stone-300 max-w-md mx-auto">
              Sua carta FIFA foi aprimorada e seu novo OVR já está ativo em todos os rachas do Futsabadão!
            </p>
            <div className="inline-flex items-center gap-3 px-5 py-2.5 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-300 font-black font-display text-lg">
              <span>OVR ANTERIOR: {oldOvr}</span>
              <ArrowRight className="w-5 h-5" />
              <span className="text-amber-200">NOVO OVR: {newOvr}</span>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Header / Celebration Title */}
            <div className="text-center space-y-2">
              <div className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full border text-xs font-black uppercase tracking-wider shadow-lg ${rankBadge.bg} ${rankBadge.text}`}>
                <span className="text-base">{rankBadge.emoji}</span>
                <span>{rankBadge.title}</span>
              </div>

              <h2 className="font-display text-2xl sm:text-3xl font-black uppercase text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-400 to-yellow-500">
                Parabéns, {userName}!
              </h2>

              <p className="text-xs sm:text-sm text-stone-300 max-w-lg mx-auto leading-relaxed">
                Você foi eleito um dos destaques do racha e ganhou{' '}
                <strong className="text-amber-300 font-black font-mono">+{totalPoints} {totalPoints === 1 ? 'PONTO' : 'PONTOS'} DE ATRIBUTO</strong>{' '}
                para melhorar a sua carta FIFA!
              </p>
            </div>

            {/* Points Remaining & OVR Preview Banner */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-2xl bg-black/60 border border-amber-500/40 shadow-inner">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 p-0.5 shadow-lg shadow-amber-500/30 flex items-center justify-center shrink-0">
                  <div className="w-full h-full bg-stone-950 rounded-[14px] flex items-center justify-center">
                    <Sparkles className="w-6 h-6 text-amber-400" />
                  </div>
                </div>
                <div>
                  <span className="text-[11px] text-stone-400 font-bold uppercase tracking-wider block">
                    Pontos Disponíveis para Distribuir
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-2xl font-black text-amber-300">
                      {pointsRemaining} <span className="text-stone-500 text-base">/ {totalPoints}</span>
                    </span>
                    {pointsRemaining === 0 && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/40">
                        ✓ Todos Distribuídos
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* OVR Evolution Box */}
              <div className="flex items-center gap-3 bg-stone-900/90 px-4 py-2 rounded-xl border border-white/10">
                <div className="text-right">
                  <span className="text-[10px] text-stone-400 uppercase font-bold block">OVR Atual</span>
                  <span className="font-display text-lg font-black text-stone-300">{oldOvr}</span>
                </div>
                <ArrowRight className="w-4 h-4 text-amber-400" />
                <div className="text-left">
                  <span className="text-[10px] text-amber-400 uppercase font-bold block">Novo OVR</span>
                  <span className={`font-display text-xl font-black ${newOvr > oldOvr ? 'text-amber-300 scale-110' : 'text-stone-100'} transition-all`}>
                    {newOvr}
                  </span>
                </div>
              </div>
            </div>

            {/* Instruction Tip */}
            <div className="text-[11px] text-stone-400 bg-white/5 border border-white/10 p-2.5 rounded-xl text-center">
              💡 Você pode distribuir 1 ponto em stats diferentes (ex: 1 SHO, 1 PAS, 1 FIS) ou colocar todos os pontos em um único atributo!
            </div>

            {/* Attributes Interactive Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[320px] overflow-y-auto pr-1 scrollbar-thin">
              {statList.map((stat) => {
                const Icon = stat.icon;
                const baseVal = isGK
                  ? (card.gkAttrs?.[stat.key as keyof GoalkeeperAttributes] ?? 75)
                  : (card.attrs?.[stat.key as keyof OutfieldAttributes] ?? 75);
                const added = allocations[stat.key] || 0;
                const finalVal = baseVal + added;

                return (
                  <div
                    key={stat.key}
                    className={`p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                      added > 0
                        ? 'bg-amber-500/10 border-amber-400 shadow-md shadow-amber-500/20'
                        : 'bg-stone-900/80 border-white/10 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        added > 0 ? 'bg-amber-400 text-stone-950' : 'bg-white/10 text-stone-400'
                      }`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-display text-xs font-black tracking-wide text-white">
                            {stat.label}
                          </span>
                          {added > 0 && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-400 text-stone-950 text-[10px] font-black font-mono">
                              +{added}
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-stone-400">{stat.desc}</span>
                      </div>
                    </div>

                    {/* Controls */}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={added <= 0}
                        onClick={() => handleDecrement(stat.key)}
                        className="w-8 h-8 rounded-xl bg-stone-800 hover:bg-stone-700 disabled:opacity-30 disabled:cursor-not-allowed text-stone-200 font-black text-sm flex items-center justify-center transition-all active:scale-95"
                      >
                        -
                      </button>

                      <div className="w-10 text-center">
                        <span className={`font-mono text-base font-black ${added > 0 ? 'text-amber-300' : 'text-stone-200'}`}>
                          {finalVal}
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={pointsRemaining <= 0 || finalVal >= 99}
                        onClick={() => handleIncrement(stat.key)}
                        className="w-8 h-8 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:brightness-110 disabled:opacity-30 disabled:cursor-not-allowed text-stone-950 font-black text-sm flex items-center justify-center transition-all active:scale-95 shadow-md shadow-amber-500/20"
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Actions */}
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-amber-500/20">
              <span className="text-xs text-stone-400 text-center sm:text-left">
                {pointsRemaining > 0
                  ? `Faltam ${pointsRemaining} pontos para distribuir.`
                  : 'Pronto! Todos os pontos foram alocados.'}
              </span>

              <div className="flex items-center gap-3 w-full sm:w-auto">
                {onClose && (
                  <button
                    type="button"
                    onClick={onClose}
                    className="w-1/2 sm:w-auto px-4 py-3 rounded-2xl bg-stone-900 hover:bg-stone-800 text-stone-400 text-xs font-bold transition-all"
                  >
                    Distribuir Mais Tarde
                  </button>
                )}

                <button
                  type="button"
                  disabled={usedPoints === 0 || isSubmitting}
                  onClick={handleConfirm}
                  className="w-full sm:w-auto px-8 py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500 hover:brightness-110 active:scale-95 text-stone-950 font-display text-sm font-black uppercase tracking-wider shadow-xl shadow-amber-500/30 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? (
                    <span>Aplicando Evolução...</span>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Confirmar & Evoluir Minha Carta</span>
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
