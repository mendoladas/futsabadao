import React, { useState, useMemo } from 'react';
import { useGroup } from '../context/GroupContext';
import { useAuth } from '../context/AuthContext';
import { X, Plus, Minus, Flame, Sparkles, CheckCircle2, AlertCircle, Calendar } from 'lucide-react';

interface AddPlayerGaModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialUserId?: string;
  onSuccess?: () => void;
}

export const AddPlayerGaModal: React.FC<AddPlayerGaModalProps> = ({
  isOpen,
  onClose,
  initialUserId,
  onSuccess
}) => {
  const { currentGroup, groupMembers, groupCards, stats, matches, addPlayerGa } = useGroup();
  const { firebaseUser } = useAuth();

  const memberIds = useMemo(() => {
    return currentGroup?.memberIds || [];
  }, [currentGroup?.memberIds]);

  const [selectedUserId, setSelectedUserId] = useState<string>(() => {
    return initialUserId || (memberIds.length > 0 ? memberIds[0] : '');
  });

  const [goalsToAdd, setGoalsToAdd] = useState<number>(1);
  const [assistsToAdd, setAssistsToAdd] = useState<number>(0);
  const [selectedMatchId, setSelectedMatchId] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Sync initialUserId when it changes
  React.useEffect(() => {
    if (initialUserId) {
      setSelectedUserId(initialUserId);
    } else if (memberIds.length > 0 && !selectedUserId) {
      setSelectedUserId(memberIds[0]);
    }
  }, [initialUserId, memberIds]);

  if (!isOpen) return null;

  const currentMember = groupMembers[selectedUserId];
  const currentCard = groupCards[selectedUserId];
  const currentStats = stats[selectedUserId] || { goals: 0, assists: 0 };
  const currentGoals = Number(currentStats.goals || 0);
  const currentAssists = Number(currentStats.assists || 0);
  const currentGa = currentGoals + currentAssists;

  const newGoals = currentGoals + goalsToAdd;
  const newAssists = currentAssists + assistsToAdd;
  const newGa = newGoals + newAssists;
  const deltaGa = goalsToAdd + assistsToAdd;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId) {
      setFeedback({ type: 'error', message: 'Selecione um jogador.' });
      return;
    }
    if (goalsToAdd === 0 && assistsToAdd === 0) {
      setFeedback({ type: 'error', message: 'Informe ao menos 1 gol ou 1 assistência para adicionar.' });
      return;
    }

    setIsSubmitting(true);
    setFeedback(null);

    try {
      const res = await addPlayerGa({
        userId: selectedUserId,
        goals: goalsToAdd,
        assists: assistsToAdd,
        matchId: selectedMatchId || undefined,
        note: note.trim() || undefined
      });

      if (res.success) {
        setFeedback({ type: 'success', message: res.message });
        setTimeout(() => {
          onSuccess?.();
          onClose();
        }, 1200);
      } else {
        setFeedback({ type: 'error', message: res.message });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || 'Erro inesperado ao adicionar G/A.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div className="relative w-full max-w-lg bg-gradient-to-b from-stone-900 via-stone-950 to-black border-2 border-amber-500/40 rounded-3xl p-6 shadow-2xl space-y-5 overflow-hidden">
        {/* Glow */}
        <div className="absolute -top-16 -right-16 w-44 h-44 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-amber-400/20 border border-amber-400/30 flex items-center justify-center text-amber-300 text-lg shadow-inner">
              ⚽
            </div>
            <div>
              <h3 className="font-display text-base font-black text-white flex items-center gap-2">
                Adicionar G/A
                <span className="text-[10px] uppercase font-black px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30">
                  👑 Criador
                </span>
              </h3>
              <p className="text-[11px] text-stone-400">Atribua gols e assistências para qualquer atleta do grupo</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-stone-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {feedback && (
          <div
            className={`p-3 rounded-2xl border text-xs flex items-center gap-2 ${
              feedback.type === 'success'
                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Seleção do Jogador */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-stone-300 uppercase tracking-wider block">
              Selecione o Atleta
            </label>
            <select
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
              className="w-full bg-stone-900 border border-white/20 rounded-xl px-3.5 py-2.5 text-xs text-white font-bold focus:outline-none focus:border-amber-400 cursor-pointer"
            >
              {memberIds.map((uId, idx) => {
                const m = groupMembers[uId];
                const c = groupCards[uId];
                const st = stats[uId] || { goals: 0, assists: 0 };
                const name = m?.nick || m?.name || 'Jogador';
                const pos = c?.position || 'LINHA';
                return (
                  <option key={`opt-player-${uId}-${idx}`} value={uId}>
                    {name} ({pos} • {Number(st.goals || 0)}G / {Number(st.assists || 0)}A = {Number(st.goals || 0) + Number(st.assists || 0)} G/A)
                  </option>
                );
              })}
            </select>
          </div>

          {/* Card Preview do Atleta com Status */}
          {currentMember && (
            <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {currentCard?.photo || currentMember?.photo ? (
                  <img
                    src={currentCard?.photo || currentMember?.photo}
                    alt={currentMember.name}
                    className="w-11 h-11 rounded-xl object-cover border border-amber-400/40 shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-xl bg-amber-400/20 border border-amber-400/30 flex items-center justify-center font-black text-amber-300 text-sm shrink-0">
                    {(currentMember.nick || currentMember.name || 'J').slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="truncate">
                  <div className="text-xs font-black text-white truncate">
                    {currentMember.nick || currentMember.name}
                  </div>
                  <div className="text-[10px] text-stone-400">
                    Posição: <strong className="text-amber-300">{currentCard?.position || 'LINHA'}</strong>
                  </div>
                </div>
              </div>

              {/* Status Atual e Projetado */}
              <div className="text-right shrink-0">
                <span className="text-[10px] text-stone-400 uppercase tracking-wider block font-bold">
                  Novo Total:
                </span>
                <span className="text-xs font-black text-amber-300 flex items-center gap-1 justify-end">
                  <Flame className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  {newGa} G/A <span className="text-emerald-400 text-[10px] font-bold">+{deltaGa}</span>
                </span>
                <span className="text-[9px] text-stone-400 block">
                  ({newGoals}G / {newAssists}A)
                </span>
              </div>
            </div>
          )}

          {/* Controles de Gols e Assistências */}
          <div className="grid grid-cols-2 gap-3">
            {/* Gols */}
            <div className="p-3.5 rounded-2xl bg-stone-900/90 border border-amber-500/30 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-amber-300 uppercase flex items-center gap-1">
                  ⚽ Gols
                </span>
                <span className="text-[10px] font-bold text-stone-400">
                  Atual: {currentGoals}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setGoalsToAdd((v) => Math.max(0, v - 1))}
                  className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center font-black transition-colors"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <input
                  type="number"
                  min="0"
                  max="50"
                  value={goalsToAdd}
                  onChange={(e) => setGoalsToAdd(Math.max(0, parseInt(e.target.value, 10) || 0))}
                  className="w-14 text-center bg-black border border-white/20 rounded-xl py-1 text-sm font-black text-amber-300 focus:outline-none focus:border-amber-400"
                />
                <button
                  type="button"
                  onClick={() => setGoalsToAdd((v) => v + 1)}
                  className="w-8 h-8 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 flex items-center justify-center font-black transition-colors border border-amber-400/30"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Assistências */}
            <div className="p-3.5 rounded-2xl bg-stone-900/90 border border-sky-500/30 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-sky-300 uppercase flex items-center gap-1">
                  👟 Assistências
                </span>
                <span className="text-[10px] font-bold text-stone-400">
                  Atual: {currentAssists}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setAssistsToAdd((v) => Math.max(0, v - 1))}
                  className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center font-black transition-colors"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <input
                  type="number"
                  min="0"
                  max="50"
                  value={assistsToAdd}
                  onChange={(e) => setAssistsToAdd(Math.max(0, parseInt(e.target.value, 10) || 0))}
                  className="w-14 text-center bg-black border border-white/20 rounded-xl py-1 text-sm font-black text-sky-300 focus:outline-none focus:border-sky-400"
                />
                <button
                  type="button"
                  onClick={() => setAssistsToAdd((v) => v + 1)}
                  className="w-8 h-8 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 flex items-center justify-center font-black transition-colors border border-sky-400/30"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Vincular à Partida (Opcional) */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-stone-300 uppercase tracking-wider flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-amber-400" />
              Vincular a uma Partida Específica (Opcional)
            </label>
            <select
              value={selectedMatchId}
              onChange={(e) => setSelectedMatchId(e.target.value)}
              className="w-full bg-stone-900 border border-white/20 rounded-xl px-3.5 py-2 text-xs text-stone-200 font-bold focus:outline-none focus:border-amber-400 cursor-pointer"
            >
              <option value="">⚡ Partida Mais Recente (Padrão Automático)</option>
              {matches.map((m, idx) => (
                <option key={`m-ga-${m.id || idx}-${idx}`} value={m.id}>
                  {m.date || 'Data'} • {m.teamAName || 'Time A'} ({m.scoreA ?? 0}) x ({m.scoreB ?? 0}) {m.teamBName || 'Time B'} (#{matches.length - idx})
                </option>
              ))}
            </select>
          </div>

          {/* Observação / Justificativa */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-stone-300 uppercase tracking-wider block">
              Motivo ou Observação (Opcional)
            </label>
            <input
              type="text"
              placeholder="Ex: Gols do racha de sábado, correção de súmula..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full bg-stone-900 border border-white/20 rounded-xl px-3.5 py-2 text-xs text-stone-200 placeholder-stone-500 focus:outline-none focus:border-amber-400"
            />
          </div>

          {/* Botões de Ação */}
          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-stone-300 text-xs font-bold transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting || (goalsToAdd === 0 && assistsToAdd === 0)}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:from-amber-300 hover:to-yellow-300 text-stone-950 font-black text-xs transition-all flex items-center gap-1.5 shadow-lg shadow-amber-500/25 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {isSubmitting ? 'Salvando...' : `Confirmar +${deltaGa} G/A`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
