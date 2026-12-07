import React, { useState } from 'react';
import { useGroup } from '../context/GroupContext';
import { useAuth } from '../context/AuthContext';
import { isGroupOwner, isGroupAdmin } from '../utils/groupPermissions';
import { calculateOVR } from '../types';
import { FIFAcard } from './FIFAcard';
import { Fifa19SquadBuilder } from './Fifa19SquadBuilder';
import { Users, Shield, Award, LayoutGrid, Sparkles, XCircle, AlertTriangle, Trash2, ArrowLeftRight, UserPlus, CheckCircle, Search, X, Zap } from 'lucide-react';

interface TodayTeamsViewProps {
  onGoToMatchFlow?: () => void;
}

export const TodayTeamsView: React.FC<TodayTeamsViewProps> = ({ onGoToMatchFlow }) => {
  const { currentGroup, activeMatchDraft, groupMembers, groupCards, groupLineup, updateDraftLineup, cancelActiveMatchDraft } = useGroup();
  const { firebaseUser } = useAuth();
  const [viewMode, setViewMode] = useState<'fifa19' | 'grid'>('fifa19');
  const [selectedFifaTeam, setSelectedFifaTeam] = useState<'A' | 'B'>('A');
  const [selectedTeamFilter, setSelectedTeamFilter] = useState<'all' | 'A' | 'B'>('all');
  const [showCancelModal, setShowCancelModal] = useState<boolean>(false);
  const [cancelReason, setCancelReason] = useState<string>('');
  const [isCancelling, setIsCancelling] = useState<boolean>(false);

  // Redireciona automaticamente quando a partida for finalizada ou cancelada
  React.useEffect(() => {
    if (!activeMatchDraft && onGoToMatchFlow) {
      onGoToMatchFlow();
    }
  }, [activeMatchDraft, onGoToMatchFlow]);

  // Player Swapping & Addition State
  const [swapSelected, setSwapSelected] = useState<{
    id: string;
    slot: 'teamA' | 'teamB' | 'benchA' | 'benchB';
  } | null>(null);
  const [swapFeedback, setSwapFeedback] = useState<string | null>(null);
  const [showAddPlayerModal, setShowAddPlayerModal] = useState<boolean>(false);
  const [selectedAddPlayerId, setSelectedAddPlayerId] = useState<string>('');
  const [targetTeamToAdd, setTargetTeamToAdd] = useState<'teamA' | 'teamB' | 'benchA' | 'benchB'>('teamA');
  const [selectedRoleToAdd, setSelectedRoleToAdd] = useState<'LINHA' | 'GOL'>('LINHA');
  const [addPlayerSearch, setAddPlayerSearch] = useState<string>('');

  const isOwner = isGroupOwner(currentGroup, firebaseUser);
  const isCreator = isOwner;
  const isAdmin = isGroupAdmin(currentGroup, firebaseUser);

  // Formations state for FUT7 per team
  const defaultFormation = groupLineup?.formation || '1-2-3-1';
  const formationA = activeMatchDraft?.formationA || defaultFormation;
  const formationB = activeMatchDraft?.formationB || defaultFormation;

  const handleFormationChange = (team: 'A' | 'B', newForm: string) => {
    if (team === 'A') {
      updateDraftLineup({ formationA: newForm });
    } else {
      updateDraftLineup({ formationB: newForm });
    }
  };

  const computeAvg = (ids: string[]) => {
    if (!ids || ids.length === 0) return 70;
    const sum = ids.reduce((acc, id) => {
      const card = groupCards[id];
      return acc + (card ? calculateOVR(card) : 70);
    }, 0);
    return Math.round(sum / ids.length);
  };

  const executePlayerSwap = async (
    first: { id: string; slot: 'teamA' | 'teamB' | 'benchA' | 'benchB' },
    second: { id: string; slot: 'teamA' | 'teamB' | 'benchA' | 'benchB' }
  ) => {
    if (!activeMatchDraft) return;
    if (first.id === second.id) {
      setSwapSelected(null);
      return;
    }

    const newTeamA = [...(activeMatchDraft.teamA || [])];
    const newTeamB = [...(activeMatchDraft.teamB || [])];
    const newBenchA = [
      ...(activeMatchDraft.benchA ||
        (activeMatchDraft.bench || []).filter((_, idx) => idx % 2 === 0))
    ];
    const newBenchB = [
      ...(activeMatchDraft.benchB ||
        (activeMatchDraft.bench || []).filter((_, idx) => idx % 2 === 1))
    ];

    const getList = (slot: string) => {
      if (slot === 'teamA') return newTeamA;
      if (slot === 'teamB') return newTeamB;
      if (slot === 'benchA') return newBenchA;
      return newBenchB;
    };

    const list1 = getList(first.slot);
    const list2 = getList(second.slot);

    const idx1 = list1.indexOf(first.id);
    const idx2 = list2.indexOf(second.id);

    if (first.slot === second.slot) {
      if (idx1 !== -1 && idx2 !== -1) {
        list1[idx1] = second.id;
        list1[idx2] = first.id;
      }
    } else {
      if (idx1 !== -1) list1.splice(idx1, 1);
      if (idx2 !== -1) list2.splice(idx2, 1);
      list1.push(second.id);
      list2.push(first.id);
    }

    const newAvgA = computeAvg([...newTeamA, ...newBenchA]);
    const newAvgB = computeAvg([...newTeamB, ...newBenchB]);

    const name1 = groupMembers[first.id]?.nick || groupMembers[first.id]?.name || 'Jogador 1';
    const name2 = groupMembers[second.id]?.nick || groupMembers[second.id]?.name || 'Jogador 2';

    try {
      await updateDraftLineup({
        teamA: newTeamA,
        teamB: newTeamB,
        benchA: newBenchA,
        benchB: newBenchB,
        avgA: newAvgA,
        avgB: newAvgB
      });
      setSwapFeedback(`🔄 Troca realizada com sucesso: ${name1} ⇄ ${name2}!`);
      setTimeout(() => setSwapFeedback(null), 4000);
    } catch (err) {
      console.error('Error executing player swap:', err);
    } finally {
      setSwapSelected(null);
    }
  };

  const handlePlayerCardClick = (id: string, slot: 'teamA' | 'teamB' | 'benchA' | 'benchB') => {
    if (!isAdmin) return;
    if (!swapSelected) {
      setSwapSelected({ id, slot });
      return;
    }
    if (swapSelected.id === id) {
      setSwapSelected(null);
      return;
    }
    executePlayerSwap(swapSelected, { id, slot });
  };

  const handleAddPlayerToTeam = async () => {
    if (!selectedAddPlayerId || !activeMatchDraft) return;

    const currentTotal =
      (activeMatchDraft.teamA?.length || 0) +
      (activeMatchDraft.teamB?.length || 0) +
      (activeMatchDraft.benchA?.length || 0) +
      (activeMatchDraft.benchB?.length || 0);

    if (currentTotal >= 18 && !isCreator) {
      alert('Limite de 18 jogadores atingido! Apenas o Criador do grupo tem permissão para exceder 18 jogadores na partida.');
      return;
    }

    const newTeamA = [...(activeMatchDraft.teamA || [])];
    const newTeamB = [...(activeMatchDraft.teamB || [])];
    const newBenchA = [
      ...(activeMatchDraft.benchA ||
        (activeMatchDraft.bench || []).filter((_, idx) => idx % 2 === 0))
    ];
    const newBenchB = [
      ...(activeMatchDraft.benchB ||
        (activeMatchDraft.bench || []).filter((_, idx) => idx % 2 === 1))
    ];

    // Remove if already in any team
    [newTeamA, newTeamB, newBenchA, newBenchB].forEach((list) => {
      const idx = list.indexOf(selectedAddPlayerId);
      if (idx !== -1) list.splice(idx, 1);
    });

    if (targetTeamToAdd === 'teamA') newTeamA.push(selectedAddPlayerId);
    else if (targetTeamToAdd === 'teamB') newTeamB.push(selectedAddPlayerId);
    else if (targetTeamToAdd === 'benchA') newBenchA.push(selectedAddPlayerId);
    else if (targetTeamToAdd === 'benchB') newBenchB.push(selectedAddPlayerId);

    const newAvgA = computeAvg([...newTeamA, ...newBenchA]);
    const newAvgB = computeAvg([...newTeamB, ...newBenchB]);

    const playerName = groupMembers[selectedAddPlayerId]?.nick || groupMembers[selectedAddPlayerId]?.name || 'Jogador';

    try {
      await updateDraftLineup({
        teamA: newTeamA,
        teamB: newTeamB,
        benchA: newBenchA,
        benchB: newBenchB,
        bench: [...newBenchA, ...newBenchB],
        avgA: newAvgA,
        avgB: newAvgB
      });
      setShowAddPlayerModal(false);
      setSelectedAddPlayerId('');
      setSwapFeedback(`✅ ${playerName} adicionado com sucesso à partida!`);
      setTimeout(() => setSwapFeedback(null), 4000);
    } catch (err) {
      console.error('Error adding player to match:', err);
    }
  };

  const handleConfirmCancelMatch = async () => {
    setIsCancelling(true);
    try {
      await cancelActiveMatchDraft(cancelReason.trim() || undefined);
      setShowCancelModal(false);
      setCancelReason('');
      if (onGoToMatchFlow) {
        onGoToMatchFlow();
      }
    } catch (err) {
      console.error('Error cancelling match:', err);
    } finally {
      setIsCancelling(false);
    }
  };

  if (!activeMatchDraft) {
    return (
      <div className="w-full max-w-4xl mx-auto p-8 text-center bg-stone-900/80 border border-stone-800 rounded-3xl text-stone-300">
        <span className="text-4xl block mb-2">⚽</span>
        <h2 className="text-xl font-bold font-display text-stone-100">
          Nenhuma Partida em Andamento
        </h2>
        <p className="text-xs text-stone-400 mt-1">
          Assim que os times forem sorteados na aba Próxima Partida, eles aparecerão aqui com os OVERs e detalhes completos.
        </p>
      </div>
    );
  }

  const {
    teamAName: rawTeamAName,
    teamBName: rawTeamBName,
    teamA,
    teamB,
    bench = [],
    avgA,
    avgB,
    scoreA = 0,
    scoreB = 0,
    events = [],
    step,
    date,
    time
  } = activeMatchDraft;

  const teamAName = rawTeamAName || 'Time Vinho';
  const teamBName =
    !rawTeamBName || rawTeamBName === 'Time Ouro' ? 'Time Azul Mais Claro' : rawTeamBName;

  // Distribute bench players to Team A and Team B if not already assigned in draft
  const benchA: string[] =
    activeMatchDraft.benchA && activeMatchDraft.benchA.length > 0
      ? activeMatchDraft.benchA
      : bench.filter((_, idx) => idx % 2 === 0);

  const benchB: string[] =
    activeMatchDraft.benchB && activeMatchDraft.benchB.length > 0
      ? activeMatchDraft.benchB
      : bench.filter((_, idx) => idx % 2 === 1);

  const totalPlayersA = teamA.length + benchA.length;
  const totalPlayersB = teamB.length + benchB.length;

  const displayAvgA = computeAvg([...teamA, ...benchA]);
  const displayAvgB = computeAvg([...teamB, ...benchB]);

  return (
    <div className="w-full max-w-6xl mx-auto space-y-6 animate-fade-in pb-12">
      {/* Top Banner / Match Info Header */}
      <div className="bg-gradient-to-r from-stone-900 via-stone-800 to-stone-900 border border-stone-700/80 rounded-3xl p-4 sm:p-6 shadow-2xl relative overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4 pb-4 border-b border-stone-700/50">
          <div>
            <div className="flex items-center gap-2">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
              </span>
              <span className="text-xs font-black text-emerald-400 tracking-wider uppercase">
                {step === 4 ? 'Partida Ao Vivo' : 'Times Sorteados (Pré-Jogo)'}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black font-display text-stone-100 mt-0.5 flex items-center gap-2 flex-wrap">
              <span>Times de Hoje</span>
              <span className="text-[11px] font-black uppercase tracking-wider px-2 py-0.5 rounded-lg bg-sky-500/20 text-sky-300 border border-sky-400/30">
                MODO FIFA FUT7
              </span>
              {(activeMatchDraft.isImprovised || activeMatchDraft.matchType === 'improvised') && (
                <span className="text-[11px] font-black uppercase tracking-wider px-2 py-0.5 rounded-lg bg-orange-500/20 text-orange-300 border border-orange-500/40 flex items-center gap-1 shadow-sm">
                  <Zap className="w-3 h-3 text-orange-400 fill-orange-400" />
                  Partida Improvisada
                </span>
              )}
            </h1>
            <p className="text-xs text-stone-400">
              {date} {time ? `• ${time}` : ''}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* View Mode Toggle: CAMPO vs Grade de Cartas */}
            <div className="flex items-center bg-black/50 p-1 rounded-2xl border border-white/10">
              <button
                type="button"
                onClick={() => setViewMode('fifa19')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 ${
                  viewMode === 'fifa19'
                    ? 'bg-gradient-to-r from-sky-400 to-blue-600 text-stone-950 shadow-md scale-105'
                    : 'text-stone-400 hover:text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>CAMPO</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 ${
                  viewMode === 'grid'
                    ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 shadow-md scale-105'
                    : 'text-stone-400 hover:text-white'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Grade de Cartas</span>
              </button>
            </div>

            {onGoToMatchFlow && (
              <button
                onClick={onGoToMatchFlow}
                className="py-2 px-4 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-black rounded-xl text-xs shadow-lg transition-all transform active:scale-95 flex items-center gap-1.5"
              >
                <span>🎮</span>
                <span>Painel da Partida</span>
              </button>
            )}

            {/* ADICIONAR JOGADOR (Only Creator can exceed 18) */}
            <button
              type="button"
              onClick={() => {
                const total = totalPlayersA + totalPlayersB;
                if (total >= 18 && !isCreator) {
                  alert('Limite de 18 atingido! Apenas o Criador do grupo tem permissão para exceder 18 jogadores na partida.');
                  return;
                }
                setShowAddPlayerModal(true);
              }}
              className={`py-2 px-3.5 rounded-xl font-bold text-xs shadow-md transition-all flex items-center gap-1.5 active:scale-95 ${
                totalPlayersA + totalPlayersB >= 18 && !isCreator
                  ? 'bg-stone-800 text-stone-500 border border-stone-700 cursor-not-allowed'
                  : totalPlayersA + totalPlayersB >= 18 && isCreator
                  ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white border border-purple-400/40 shadow-purple-900/30 hover:brightness-110'
                  : 'bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300'
              }`}
              title={totalPlayersA + totalPlayersB >= 18 && !isCreator ? 'Apenas o Criador pode exceder 18' : 'Adicionar jogador aos times'}
            >
              <UserPlus className="w-3.5 h-3.5 text-amber-400" />
              <span>{totalPlayersA + totalPlayersB >= 18 && isCreator ? 'Adicionar Jogador (Criador) 👑' : 'Adicionar Jogador'}</span>
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowCancelModal(true)}
                className="py-2 px-3 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 font-bold rounded-xl text-xs shadow-sm transition-all flex items-center gap-1.5 active:scale-95"
                title="Cancelar partida em andamento para fazer novos ajustes"
              >
                <XCircle className="w-3.5 h-3.5 text-rose-400" />
                <span>Cancelar Partida</span>
              </button>
            )}
          </div>
        </div>

        {/* Dica de troca rápida para admins */}
        {isAdmin && (
          <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-400/25 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-amber-200">
              <ArrowLeftRight className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                <strong>Troca Rápida de Time:</strong> No modo Grade de Cartas, clique em um jogador e depois em outro para inverter os times.
              </span>
            </div>
            {swapSelected && (
              <span className="text-[11px] font-bold text-amber-400 bg-amber-500/20 px-2.5 py-1 rounded-full border border-amber-400/30 animate-pulse">
                1 Selecionado!
              </span>
            )}
          </div>
        )}

        {/* Feedback toast */}
        {swapFeedback && (
          <div className="p-3 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-bold flex items-center gap-2 animate-fadeIn">
            <CheckCircle className="w-4 h-4 text-emerald-400" />
            <span>{swapFeedback}</span>
          </div>
        )}

        {/* Live Score & Team OVRs Display */}
        <div className="grid grid-cols-3 items-center gap-2 max-w-2xl mx-auto bg-stone-950/70 p-4 rounded-2xl border border-stone-800">
          {/* Team A (Vinho) */}
          <div className="text-center">
            <h3 className="text-sm sm:text-lg font-black font-display text-rose-400 truncate">
              {teamAName}
            </h3>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-rose-500/10 border border-rose-500/30 rounded-full mt-1" title="Overall geral calculado incluindo titulares e reservas">
              <span className="text-[10px] text-stone-400 font-bold">OVR GERAL</span>
              <span className="text-xs font-black text-rose-300 font-display">
                {displayAvgA}
              </span>
            </div>
          </div>

          {/* Score / Center */}
          <div className="text-center">
            {step === 4 ? (
              <div className="flex items-center justify-center gap-3">
                <span className="text-3xl sm:text-4xl font-black font-display text-white">
                  {scoreA}
                </span>
                <span className="text-lg font-black text-stone-500 font-display">:</span>
                <span className="text-3xl sm:text-4xl font-black font-display text-white">
                  {scoreB}
                </span>
              </div>
            ) : (
              <div className="text-sm font-black font-display text-stone-500 uppercase tracking-widest">
                VS
              </div>
            )}
            <span className="text-[10px] text-stone-400 font-bold block mt-1">
              {totalPlayersA} vs {totalPlayersB} atletas
            </span>
          </div>

          {/* Team B (Azul Mais Claro) */}
          <div className="text-center">
            <h3 className="text-sm sm:text-lg font-black font-display text-sky-400 truncate">
              {teamBName}
            </h3>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-sky-500/10 border border-sky-500/30 rounded-full mt-1" title="Overall geral calculado incluindo titulares e reservas">
              <span className="text-[10px] text-stone-400 font-bold">OVR GERAL</span>
              <span className="text-xs font-black text-sky-300 font-display">
                {displayAvgB}
              </span>
            </div>
          </div>
        </div>

        {/* Live Match Events */}
        {events && events.length > 0 && (
          <div className="mt-4 pt-3 border-t border-stone-800 text-center">
            <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block mb-2">
              Lances e Gols da Partida
            </span>
            <div className="flex flex-wrap justify-center gap-2">
              {events.map((e, idx) => {
                const u = groupMembers[e.userId];
                return (
                  <span
                    key={idx}
                    className={`text-xs px-2.5 py-1 rounded-lg border font-semibold flex items-center gap-1.5 ${
                      e.team === 'A'
                        ? 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                        : 'bg-sky-500/10 border-sky-500/30 text-sky-200'
                    }`}
                  >
                    <span>{e.type === 'goal' ? '⚽ Gol:' : '👟 Assist:'}</span>
                    <span className="font-bold">{u?.nick || u?.name || 'Jogador'}</span>
                  </span>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* VIEW MODE 1: CAMPO FIFA SQUAD BUILDER INTERFACE */}
      {viewMode === 'fifa19' ? (
        <div className="space-y-6">
          {/* Team Switcher Tabs for FIFA Mode */}
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setSelectedFifaTeam('A')}
              className={`px-5 py-2.5 rounded-2xl font-display font-black text-xs sm:text-sm transition-all flex items-center gap-2 shadow-lg ${
                selectedFifaTeam === 'A'
                  ? 'bg-gradient-to-r from-rose-600 to-rose-700 text-white border-2 border-rose-400 scale-105 ring-4 ring-rose-500/20'
                  : 'bg-stone-900 text-rose-300 border border-rose-500/30 hover:bg-rose-950/40'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-rose-400 shadow-sm" />
              <span>{teamAName}</span>
              <span className="text-[11px] font-normal opacity-80">({totalPlayersA})</span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedFifaTeam('B')}
              className={`px-5 py-2.5 rounded-2xl font-display font-black text-xs sm:text-sm transition-all flex items-center gap-2 shadow-lg ${
                selectedFifaTeam === 'B'
                  ? 'bg-gradient-to-r from-sky-500 to-sky-600 text-white border-2 border-sky-300 scale-105 ring-4 ring-sky-500/20'
                  : 'bg-stone-900 text-sky-300 border border-sky-500/30 hover:bg-sky-950/40'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-sky-400 shadow-sm" />
              <span>{teamBName}</span>
              <span className="text-[11px] font-normal opacity-80">({totalPlayersB})</span>
            </button>
          </div>

          {/* Active FIFA Squad Builder Component */}
          {selectedFifaTeam === 'A' ? (
            <Fifa19SquadBuilder
              teamKey="A"
              teamName={teamAName}
              playerIds={teamA}
              benchIds={benchA}
              formation={formationA}
              onFormationChange={(newForm) => handleFormationChange('A', newForm)}
            />
          ) : (
            <Fifa19SquadBuilder
              teamKey="B"
              teamName={teamBName}
              playerIds={teamB}
              benchIds={benchB}
              formation={formationB}
              onFormationChange={(newForm) => handleFormationChange('B', newForm)}
            />
          )}
        </div>
      ) : (
        /* VIEW MODE 2: CLASSIC CARDS GRID */
        <div className="space-y-6">
          {/* Filter Tabs for Grid Mode */}
          <div className="flex items-center justify-center gap-2">
            <button
              onClick={() => setSelectedTeamFilter('all')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                selectedTeamFilter === 'all'
                  ? 'bg-amber-400 text-stone-950 shadow font-black'
                  : 'bg-white/5 text-stone-400 hover:text-white'
              }`}
            >
              Ambos os Times
            </button>
            <button
              onClick={() => setSelectedTeamFilter('A')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                selectedTeamFilter === 'A'
                  ? 'bg-rose-500 text-white shadow font-black'
                  : 'bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-rose-400" />
              <span>{teamAName} ({totalPlayersA})</span>
            </button>
            <button
              onClick={() => setSelectedTeamFilter('B')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                selectedTeamFilter === 'B'
                  ? 'bg-sky-500 text-white shadow font-black'
                  : 'bg-sky-500/10 text-sky-300 hover:bg-sky-500/20'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-sky-400" />
              <span>{teamBName} ({totalPlayersB})</span>
            </button>
          </div>

          <div className="grid gap-6 grid-cols-1">
            {/* TEAM A SECTION (Vinho) */}
            {(selectedTeamFilter === 'all' || selectedTeamFilter === 'A') && (
              <div className="bg-stone-900/90 border-2 border-rose-500/40 rounded-3xl p-4 sm:p-6 shadow-xl space-y-5">
                <div className="flex items-center justify-between pb-3 border-b border-rose-500/20">
                  <div className="flex items-center gap-2.5">
                    <span className="w-3.5 h-3.5 rounded-full bg-rose-500 shadow-sm" />
                    <h2 className="text-xl sm:text-2xl font-black font-display text-rose-400">
                      {teamAName}
                    </h2>
                    <span className="text-xs font-bold text-stone-400 bg-black/40 px-2.5 py-1 rounded-lg">
                      {totalPlayersA} atletas
                    </span>
                  </div>
                  <div className="px-3.5 py-1.5 bg-rose-500/20 rounded-xl text-rose-300 font-black text-xs sm:text-sm font-display border border-rose-500/40 shadow-sm" title="OVR geral com titulares e reservas">
                    OVR GERAL {displayAvgA}
                  </div>
                </div>

                {/* Titulares Time A */}
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <Shield className="w-4 h-4 text-rose-400" />
                    <span className="text-xs font-black uppercase tracking-wider text-rose-300">
                      Titulares em Campo ({teamA.length})
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4 justify-items-center">
                    {teamA.map((pId) => {
                      const card = groupCards[pId];
                      const user = groupMembers[pId];
                      if (!card) return null;
                      const ovr = calculateOVR(card);
                      const isSelectedForSwap = swapSelected?.id === pId;
                      return (
                        <div
                          key={pId}
                          onClick={() => handlePlayerCardClick(pId, 'teamA')}
                          className={`flex flex-col items-center w-full max-w-[230px] rounded-2xl p-1 transition-all relative ${
                            isAdmin ? 'cursor-pointer' : ''
                          } ${
                            isSelectedForSwap
                              ? 'ring-4 ring-amber-400 bg-amber-400/20 scale-105 shadow-2xl shadow-amber-500/50 z-20'
                              : swapSelected
                              ? 'hover:ring-2 hover:ring-amber-300/60 hover:bg-white/5 hover:scale-[1.02]'
                              : 'hover:scale-[1.02]'
                          }`}
                        >
                          {isSelectedForSwap && (
                            <span className="absolute -top-2 bg-amber-400 text-stone-950 font-black text-[9px] uppercase px-2 py-0.5 rounded-full shadow-md z-30 animate-pulse">
                              1º Selecionado
                            </span>
                          )}
                          <FIFAcard card={card} user={user} className="w-full pointer-events-none" />
                          <div className="mt-1.5 text-center w-full">
                            <span className="text-xs font-bold text-rose-200 block truncate max-w-[120px] mx-auto">
                              {user?.nick || user?.name || 'Jogador'}
                            </span>
                            <span className="text-[10px] font-black text-stone-400">
                              OVR <span className="text-rose-400">{ovr}</span> • {card.position}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Reservas Time A */}
                {benchA && benchA.length > 0 && (
                  <div className="pt-4 border-t border-rose-500/20">
                    <div className="flex items-center gap-2 mb-3">
                      <span className="text-sm">🪑</span>
                      <span className="text-xs font-black uppercase tracking-wider text-rose-300/80">
                        Banco de Reservas — {teamAName} ({benchA.length})
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4 justify-items-center">
                      {benchA.map((pId) => {
                        const card = groupCards[pId];
                        const user = groupMembers[pId];
                        if (!card) return null;
                        const ovr = calculateOVR(card);
                        const isSelectedForSwap = swapSelected?.id === pId;
                        return (
                          <div
                            key={pId}
                            onClick={() => handlePlayerCardClick(pId, 'benchA')}
                            className={`flex flex-col items-center w-full max-w-[230px] rounded-2xl p-1 transition-all relative ${
                              isAdmin ? 'cursor-pointer' : ''
                            } ${
                              isSelectedForSwap
                                ? 'ring-4 ring-amber-400 bg-amber-400/20 scale-105 shadow-2xl shadow-amber-500/50 z-20'
                                : swapSelected
                                ? 'hover:ring-2 hover:ring-amber-300/60 hover:bg-white/5 hover:scale-[1.02]'
                                : 'hover:scale-[1.02]'
                            }`}
                          >
                            {isSelectedForSwap && (
                              <span className="absolute -top-2 bg-amber-400 text-stone-950 font-black text-[9px] uppercase px-2 py-0.5 rounded-full shadow-md z-30 animate-pulse">
                                1º Selecionado
                              </span>
                            )}
                            <FIFAcard card={card} user={user} className="w-full pointer-events-none opacity-95" />
                            <div className="mt-1.5 text-center w-full">
                              <span className="text-xs font-bold text-rose-300 block truncate max-w-[120px] mx-auto">
                                {user?.nick || user?.name || 'Jogador'}
                              </span>
                              <span className="text-[10px] font-black text-rose-400/80">
                                Reserva • OVR {ovr} • {card.position}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TEAM B SECTION (Azul Mais Claro) */}
            {(selectedTeamFilter === 'all' || selectedTeamFilter === 'B') && (
              <div className="bg-stone-900/90 border-2 border-sky-500/40 rounded-3xl p-4 sm:p-6 shadow-xl space-y-5">
                <div className="flex items-center justify-between pb-3 border-b border-sky-500/20">
                  <div className="flex items-center gap-2.5">
                    <span className="w-3.5 h-3.5 rounded-full bg-sky-500 shadow-sm" />
                    <h2 className="text-xl sm:text-2xl font-black font-display text-sky-400">
                      {teamBName}
                    </h2>
                    <span className="text-xs font-bold text-stone-400 bg-black/40 px-2.5 py-1 rounded-lg">
                      {totalPlayersB} atletas
                    </span>
                  </div>
                  <div className="px-3.5 py-1.5 bg-sky-500/20 rounded-xl text-sky-300 font-black text-xs sm:text-sm font-display border border-sky-500/40 shadow-sm" title="OVR geral com titulares e reservas">
                    OVR GERAL {displayAvgB}
                  </div>
                </div>

                {/* Titulares Time B */}
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <Shield className="w-4 h-4 text-sky-400" />
                    <span className="text-xs font-black uppercase tracking-wider text-sky-300">
                      Titulares em Campo ({teamB.length})
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4 justify-items-center">
                    {teamB.map((pId) => {
                      const card = groupCards[pId];
                      const user = groupMembers[pId];
                      if (!card) return null;
                      const ovr = calculateOVR(card);
                      const isSelectedForSwap = swapSelected?.id === pId;
                      return (
                        <div
                          key={pId}
                          onClick={() => handlePlayerCardClick(pId, 'teamB')}
                          className={`flex flex-col items-center w-full max-w-[230px] rounded-2xl p-1 transition-all relative ${
                            isAdmin ? 'cursor-pointer' : ''
                          } ${
                            isSelectedForSwap
                              ? 'ring-4 ring-amber-400 bg-amber-400/20 scale-105 shadow-2xl shadow-amber-500/50 z-20'
                              : swapSelected
                              ? 'hover:ring-2 hover:ring-amber-300/60 hover:bg-white/5 hover:scale-[1.02]'
                              : 'hover:scale-[1.02]'
                          }`}
                        >
                          {isSelectedForSwap && (
                            <span className="absolute -top-2 bg-amber-400 text-stone-950 font-black text-[9px] uppercase px-2 py-0.5 rounded-full shadow-md z-30 animate-pulse">
                              1º Selecionado
                            </span>
                          )}
                          <FIFAcard card={card} user={user} className="w-full pointer-events-none" />
                          <div className="mt-1.5 text-center w-full">
                            <span className="text-xs font-bold text-sky-200 block truncate max-w-[120px] mx-auto">
                              {user?.nick || user?.name || 'Jogador'}
                            </span>
                            <span className="text-[10px] font-black text-stone-400">
                              OVR <span className="text-sky-400">{ovr}</span> • {card.position}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Reservas Time B */}
                {benchB && benchB.length > 0 && (
                  <div className="pt-4 border-t border-sky-500/20">
                    <div className="flex items-center gap-2 mb-3">
                      <span className="text-sm">🪑</span>
                      <span className="text-xs font-black uppercase tracking-wider text-sky-300/80">
                        Banco de Reservas — {teamBName} ({benchB.length})
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4 justify-items-center">
                      {benchB.map((pId) => {
                        const card = groupCards[pId];
                        const user = groupMembers[pId];
                        if (!card) return null;
                        const ovr = calculateOVR(card);
                        const isSelectedForSwap = swapSelected?.id === pId;
                        return (
                          <div
                            key={pId}
                            onClick={() => handlePlayerCardClick(pId, 'benchB')}
                            className={`flex flex-col items-center w-full max-w-[230px] rounded-2xl p-1 transition-all relative ${
                              isAdmin ? 'cursor-pointer' : ''
                            } ${
                              isSelectedForSwap
                                ? 'ring-4 ring-amber-400 bg-amber-400/20 scale-105 shadow-2xl shadow-amber-500/50 z-20'
                                : swapSelected
                                ? 'hover:ring-2 hover:ring-amber-300/60 hover:bg-white/5 hover:scale-[1.02]'
                                : 'hover:scale-[1.02]'
                            }`}
                          >
                            {isSelectedForSwap && (
                              <span className="absolute -top-2 bg-amber-400 text-stone-950 font-black text-[9px] uppercase px-2 py-0.5 rounded-full shadow-md z-30 animate-pulse">
                                1º Selecionado
                              </span>
                            )}
                            <FIFAcard card={card} user={user} className="w-full pointer-events-none opacity-95" />
                            <div className="mt-1.5 text-center w-full">
                              <span className="text-xs font-bold text-sky-300 block truncate max-w-[120px] mx-auto">
                                {user?.nick || user?.name || 'Jogador'}
                              </span>
                              <span className="text-[10px] font-black text-sky-400/80">
                                Reserva • OVR {ovr} • {card.position}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
      {/* Barra Flutuante de Troca de Jogador */}
      {swapSelected && (
        <div className="fixed bottom-6 left-1/2 transform -translate-x-1/2 z-50 w-11/12 max-w-xl bg-stone-900/95 border-2 border-amber-500/60 rounded-3xl p-4 shadow-2xl backdrop-blur-md animate-bounce-short">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-amber-500/20 border border-amber-400/40 text-amber-400 flex items-center justify-center shrink-0">
                <ArrowLeftRight className="w-5 h-5 animate-pulse" />
              </div>
              <div className="text-left">
                <div className="text-xs font-black text-amber-300">
                  {groupMembers[swapSelected.id]?.nick || groupMembers[swapSelected.id]?.name || 'Jogador'} Selecionado
                </div>
                <div className="text-[10px] text-stone-400">
                  Clique em outro jogador na grade para inverter, ou mova diretamente:
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap justify-center">
              <button
                type="button"
                onClick={() => {
                  const targetSlot = swapSelected.slot.startsWith('teamA') || swapSelected.slot.startsWith('benchA') ? 'teamB' : 'teamA';
                  executePlayerSwap(swapSelected, { id: swapSelected.id, slot: targetSlot });
                }}
                className="px-2.5 py-1.5 rounded-xl bg-amber-500 text-stone-950 font-black text-[11px] shadow hover:bg-amber-400 transition-all flex items-center gap-1"
              >
                <span>Mudar de Time</span>
              </button>
              <button
                type="button"
                onClick={() => setSwapSelected(null)}
                className="px-2.5 py-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 font-bold text-[11px] transition-colors"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Adicionar Jogador na Partida */}
      {showAddPlayerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
          <div className="relative w-full max-w-lg bg-stone-900 border-2 border-amber-500/40 rounded-3xl p-6 shadow-2xl space-y-5 max-h-[90vh] flex flex-col">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-400/30 text-amber-400 flex items-center justify-center">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-black text-white">
                    Adicionar Jogador à Partida
                  </h3>
                  <p className="text-xs text-stone-400">
                    {totalPlayersA + totalPlayersB >= 18 ? (
                      <span className="text-purple-300 font-bold">
                        👑 Modo Criador: Adicionando além dos 18 jogadores!
                      </span>
                    ) : (
                      'Adicione um membro diretamente ao time ou banco'
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowAddPlayerModal(false);
                  setSelectedAddPlayerId('');
                }}
                className="text-stone-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Total Atual */}
            <div className="p-3 rounded-2xl bg-stone-950/60 border border-white/5 flex items-center justify-between text-xs">
              <span className="text-stone-400">Jogadores na partida:</span>
              <span className="font-bold text-amber-300">
                {totalPlayersA + totalPlayersB} atletas {totalPlayersA + totalPlayersB >= 18 && '(Limite Padrão Excedido)'}
              </span>
            </div>

            {/* Escolha do Time Destino */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
                Destino do Jogador:
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => setTargetTeamToAdd('teamA')}
                  className={`py-2 px-2.5 rounded-xl text-xs font-black border transition-all ${
                    targetTeamToAdd === 'teamA'
                      ? 'bg-rose-500/30 border-rose-500 text-rose-300 shadow'
                      : 'bg-stone-800 border-transparent text-stone-400 hover:text-white'
                  }`}
                >
                  Titular {teamAName}
                </button>
                <button
                  type="button"
                  onClick={() => setTargetTeamToAdd('benchA')}
                  className={`py-2 px-2.5 rounded-xl text-xs font-black border transition-all ${
                    targetTeamToAdd === 'benchA'
                      ? 'bg-rose-500/20 border-rose-400/50 text-rose-300 shadow'
                      : 'bg-stone-800 border-transparent text-stone-400 hover:text-white'
                  }`}
                >
                  Reserva {teamAName}
                </button>
                <button
                  type="button"
                  onClick={() => setTargetTeamToAdd('teamB')}
                  className={`py-2 px-2.5 rounded-xl text-xs font-black border transition-all ${
                    targetTeamToAdd === 'teamB'
                      ? 'bg-sky-500/30 border-sky-500 text-sky-300 shadow'
                      : 'bg-stone-800 border-transparent text-stone-400 hover:text-white'
                  }`}
                >
                  Titular {teamBName}
                </button>
                <button
                  type="button"
                  onClick={() => setTargetTeamToAdd('benchB')}
                  className={`py-2 px-2.5 rounded-xl text-xs font-black border transition-all ${
                    targetTeamToAdd === 'benchB'
                      ? 'bg-sky-500/20 border-sky-400/50 text-sky-300 shadow'
                      : 'bg-stone-800 border-transparent text-stone-400 hover:text-white'
                  }`}
                >
                  Reserva {teamBName}
                </button>
              </div>
            </div>

            {/* Busca de Jogadores */}
            <div className="relative">
              <Search className="w-4 h-4 text-stone-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={addPlayerSearch}
                onChange={(e) => setAddPlayerSearch(e.target.value)}
                placeholder="Buscar membro do grupo..."
                className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-black/50 border border-white/10 text-xs text-white placeholder-stone-500 focus:outline-none focus:border-amber-400"
              />
            </div>

            {/* Lista de Membros */}
            <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 max-h-56">
              {currentGroup?.memberIds
                ?.filter((mId) => {
                  const m = groupMembers[mId];
                  if (!m) return false;
                  const query = addPlayerSearch.toLowerCase();
                  return (
                    (m.name || '').toLowerCase().includes(query) ||
                    (m.nick || '').toLowerCase().includes(query)
                  );
                })
                .map((mId) => {
                  const m = groupMembers[mId];
                  const card = groupCards[mId];
                  const ovr = card ? calculateOVR(card) : 70;
                  const isInMatch =
                    teamA.includes(mId) ||
                    teamB.includes(mId) ||
                    (benchA || []).includes(mId) ||
                    (benchB || []).includes(mId);
                  const isSelected = selectedAddPlayerId === mId;

                  return (
                    <div
                      key={mId}
                      onClick={() => setSelectedAddPlayerId(mId)}
                      className={`p-2.5 rounded-xl flex items-center justify-between cursor-pointer border transition-all ${
                        isSelected
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : 'bg-black/30 border-white/5 hover:bg-stone-800 text-stone-300'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-7 h-7 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400 font-bold text-xs flex items-center justify-center shrink-0">
                          {ovr}
                        </div>
                        <div className="truncate">
                          <span className="text-xs font-bold block truncate">
                            {m?.nick || m?.name || 'Membro'}
                          </span>
                          <span className="text-[10px] text-stone-500">
                            {card?.position || 'LINHA'} • {typeof card?.playstyles?.[0] === 'object' ? ((card.playstyles[0] as any)?.name || (card.playstyles[0] as any)?.id || 'Equilibrado') : (card?.playstyles?.[0] || 'Equilibrado')}
                          </span>
                        </div>
                      </div>

                      {isInMatch ? (
                        <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
                          Já na partida (Remanejar)
                        </span>
                      ) : (
                        <span className="text-[10px] text-stone-400 bg-white/5 px-2 py-0.5 rounded-md">
                          Disponível
                        </span>
                      )}
                    </div>
                  );
                })}
            </div>

            {/* Botão de Confirmação */}
            <div className="flex items-center justify-end gap-3 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => {
                  setShowAddPlayerModal(false);
                  setSelectedAddPlayerId('');
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 text-stone-300 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!selectedAddPlayerId}
                onClick={handleAddPlayerToTeam}
                className="px-5 py-2 rounded-xl text-xs font-black bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 shadow-lg shadow-amber-500/20 transition-all disabled:opacity-40 active:scale-95 flex items-center gap-1.5"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Adicionar ao Time</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal to Cancel Match for Adjustments */}
      {showCancelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
          <div className="relative w-full max-w-lg bg-stone-900 border-2 border-rose-500/40 rounded-3xl p-6 shadow-2xl space-y-5">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-rose-500/20 border border-rose-500/40 text-rose-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-display text-xl font-black text-white">
                  Cancelar Partida para Ajustes?
                </h3>
                <p className="text-xs text-stone-400 mt-1">
                  Função exclusiva de administradores para redefinir o sorteio e permitir novos ajustes.
                </p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-rose-950/30 border border-rose-500/20 space-y-2 text-xs text-stone-300">
              <div className="flex items-start gap-2">
                <span className="text-rose-400 font-bold">•</span>
                <span>
                  O sorteio atual, o placar ({scoreA} x {scoreB}) e os eventos registrados serão <strong>descartados</strong> sem salvar no histórico.
                </span>
              </div>
              <div className="flex items-start gap-2">
                <span className="text-amber-400 font-bold">•</span>
                <span>
                  A aba <strong>Próxima Partida</strong> retornará ao início, permitindo alterar a lista de presença, funções (Gol/Linha) e sortear novamente.
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
                Motivo do cancelamento (opcional):
              </label>
              <input
                type="text"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Ex: Mudança de horário / Ajuste de lista / Faltou jogador"
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/10 text-xs text-white placeholder-stone-500 focus:outline-none focus:border-rose-400"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={isCancelling}
                onClick={() => {
                  setShowCancelModal(false);
                  setCancelReason('');
                }}
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 text-stone-300 transition-colors disabled:opacity-50"
              >
                Não, Continuar Partida
              </button>

              <button
                type="button"
                disabled={isCancelling}
                onClick={handleConfirmCancelMatch}
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white shadow-lg shadow-rose-600/30 transition-all flex items-center gap-2 active:scale-95 disabled:opacity-50"
              >
                {isCancelling ? (
                  <span className="inline-block w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
                <span>Sim, Cancelar e Ajustar</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
