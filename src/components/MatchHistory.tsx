import React, { useState } from 'react';
import { useGroup } from '../context/GroupContext';
import { useAuth } from '../context/AuthContext';
import { MatchRecord, MatchEvent } from '../types';
import { MatchMvpVotingView } from './MatchMvpVotingView';
import { MatchResultsModal } from './MatchResultsModal';
import { formatMatchDateLabel } from '../lib/periodStats';
import {
  History,
  Calendar,
  Clock,
  ChevronDown,
  ChevronUp,
  Trash2,
  Sparkles,
  CheckCircle,
  AlertCircle,
  Edit3,
  Plus,
  Minus,
  X,
  AlertTriangle,
  Trophy,
  RotateCcw,
  Zap,
  Shield
} from 'lucide-react';

import { GameModality, MODALITY_INFO } from '../data/matchFormations';

interface EditMatchStatsModalProps {
  match: MatchRecord;
  onClose: () => void;
}

const EditMatchStatsModal: React.FC<EditMatchStatsModalProps> = ({ match, onClose }) => {
  const { groupMembers, updateMatchStats } = useGroup();
  const [events, setEvents] = useState<MatchEvent[]>(match.events || []);
  const [scoreA, setScoreA] = useState<number>(match.scoreA);
  const [scoreB, setScoreB] = useState<number>(match.scoreB);
  const [matchDate, setMatchDate] = useState<string>(match.date || '');
  const [matchTime, setMatchTime] = useState<string>(match.time || '');
  const [selectedGameMode, setSelectedGameMode] = useState<GameModality>(match.gameMode || 'fut7');
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>('');
  const [selectedType, setSelectedType] = useState<'goal' | 'assist'>('goal');
  const [selectedTeam, setSelectedTeam] = useState<'A' | 'B'>('A');
  const [saving, setSaving] = useState(false);

  const availablePlayerIds = Array.from(
    new Set([
      ...(match.teamA || []),
      ...(match.teamB || []),
      ...(match.bench || []),
      ...((match as any).benchA || []),
      ...((match as any).benchB || [])
    ])
  );

  const handleAddEvent = () => {
    if (!selectedPlayerId) return;
    const newEvent: MatchEvent = {
      userId: selectedPlayerId,
      type: selectedType,
      team: selectedTeam
    };
    setEvents((prev) => [...prev, newEvent]);

    // Automatically increase the corresponding team's score if it's a goal
    if (selectedType === 'goal') {
      if (selectedTeam === 'A') setScoreA((prev) => prev + 1);
      if (selectedTeam === 'B') setScoreB((prev) => prev + 1);
    }
  };

  const handleRemoveEvent = (index: number) => {
    const ev = events[index];
    if (ev.type === 'goal') {
      if (ev.team === 'A') setScoreA((prev) => Math.max(0, prev - 1));
      if (ev.team === 'B') setScoreB((prev) => Math.max(0, prev - 1));
    }
    setEvents((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateMatchStats(match.id, events, scoreA, scoreB, matchDate, matchTime, selectedGameMode);
      onClose();
    } catch (err) {
      console.error('Error saving match stats:', err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="w-full max-w-xl bg-gradient-to-br from-[#2a0a16] to-[#0b0710] border border-amber-500/30 rounded-3xl p-6 shadow-2xl flex flex-col gap-5 max-h-[90vh] overflow-y-auto">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-amber-500/20 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center text-amber-400">
              <Edit3 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-white">Editar Gols & Assistências (ADM)</h3>
              <p className="text-xs text-stone-400">
                {match.teamAName} vs {match.teamBName} · {match.date}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modalidade / Formato do Racha (ADM) */}
        <div className="p-4 rounded-2xl bg-white/5 border border-white/10 flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-amber-400" /> Formato da Partida
            </span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-400/10 border border-amber-400/30 text-amber-300">
              {MODALITY_INFO[selectedGameMode].badge}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(['futsal', 'fut7', 'campo'] as GameModality[]).map((mode) => {
              const info = MODALITY_INFO[mode];
              const isSelected = selectedGameMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setSelectedGameMode(mode)}
                  className={`py-2.5 px-2 rounded-xl text-xs font-bold transition-all border flex flex-col items-center gap-1 cursor-pointer ${
                    isSelected
                      ? 'bg-amber-400 text-stone-950 border-amber-400 shadow-md font-black ring-2 ring-amber-400/40'
                      : 'bg-black/40 text-stone-300 border-white/10 hover:border-white/30'
                  }`}
                >
                  <span className="text-lg">{info.icon}</span>
                  <span className="text-[11px] uppercase tracking-wider">{info.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Placar Controls */}
        <div className="p-4 rounded-2xl bg-black/40 border border-white/10 flex items-center justify-around">
          <div className="flex flex-col items-center gap-2">
            <span className="text-xs font-bold text-rose-300">{match.teamAName}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setScoreA((prev) => Math.max(0, prev - 1))}
                className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center font-bold"
              >
                -
              </button>
              <span className="font-display text-2xl font-black text-white w-8 text-center">{scoreA}</span>
              <button
                type="button"
                onClick={() => setScoreA((prev) => prev + 1)}
                className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center font-bold"
              >
                +
              </button>
            </div>
          </div>

          <span className="font-display text-xl font-bold text-stone-500">X</span>

          <div className="flex flex-col items-center gap-2">
            <span className="text-xs font-bold text-sky-300">{match.teamBName}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setScoreB((prev) => Math.max(0, prev - 1))}
                className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center font-bold"
              >
                -
              </button>
              <span className="font-display text-2xl font-black text-white w-8 text-center">{scoreB}</span>
              <button
                type="button"
                onClick={() => setScoreB((prev) => prev + 1)}
                className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center font-bold"
              >
                +
              </button>
            </div>
          </div>
        </div>

        {/* Match Date & Time Editing (ADM) */}
        <div className="p-4 rounded-2xl bg-white/5 border border-white/10 flex flex-col gap-2.5">
          <span className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5" />
            Data e Horário da Partida (Histórico)
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] text-stone-400 block mb-1">Data (YYYY-MM-DD ou DD/MM/YYYY)</label>
              <input
                type="text"
                value={matchDate}
                onChange={(e) => setMatchDate(e.target.value)}
                placeholder="ex: 2026-08-31 ou 31/08/2026"
                className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/15 text-white text-xs focus:outline-none focus:border-amber-400 font-mono"
              />
            </div>
            <div>
              <label className="text-[11px] text-stone-400 block mb-1">Horário</label>
              <input
                type="text"
                value={matchTime}
                onChange={(e) => setMatchTime(e.target.value)}
                placeholder="ex: 19:00"
                className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/15 text-white text-xs focus:outline-none focus:border-amber-400 font-mono"
              />
            </div>
          </div>
        </div>

        {/* Add new event form */}
        <div className="p-4 rounded-2xl bg-white/5 border border-white/10 flex flex-col gap-3">
          <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">
            Adicionar Registro
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {/* Player Selection */}
            <select
              value={selectedPlayerId}
              onChange={(e) => setSelectedPlayerId(e.target.value)}
              className="px-3 py-2 rounded-xl bg-black/50 border border-white/15 text-white text-xs focus:outline-none focus:border-amber-400"
            >
              <option value="">Selecione o Jogador...</option>
              {availablePlayerIds.map((pId, idx) => (
                <option key={`player-${pId}-${idx}`} value={pId}>
                  {groupMembers[pId]?.nick || groupMembers[pId]?.name || 'Jogador'}
                </option>
              ))}
            </select>

            {/* Event Type */}
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value as 'goal' | 'assist')}
              className="px-3 py-2 rounded-xl bg-black/50 border border-white/15 text-white text-xs focus:outline-none focus:border-amber-400"
            >
              <option value="goal">⚽ Gol Marcado</option>
              <option value="assist">👟 Assistência</option>
            </select>

            {/* Team Selection */}
            <select
              value={selectedTeam}
              onChange={(e) => setSelectedTeam(e.target.value as 'A' | 'B')}
              className="px-3 py-2 rounded-xl bg-black/50 border border-white/15 text-white text-xs focus:outline-none focus:border-amber-400"
            >
              <option value="A">{match.teamAName} (Time A)</option>
              <option value="B">{match.teamBName} (Time B)</option>
            </select>
          </div>

          <button
            type="button"
            disabled={!selectedPlayerId}
            onClick={handleAddEvent}
            className="w-full py-2 rounded-xl text-xs font-bold bg-amber-400 hover:bg-amber-300 text-stone-950 disabled:opacity-40 transition-all flex items-center justify-center gap-1.5 shadow"
          >
            <Plus className="w-3.5 h-3.5" /> Adicionar à Partida
          </button>
        </div>

        {/* Existing events list */}
        <div className="flex flex-col gap-2">
          <span className="text-xs font-bold text-stone-400 uppercase tracking-wider">
            Gols e Assistências Registrados ({events.length})
          </span>

          {events.length === 0 ? (
            <p className="text-xs text-stone-500 py-3 text-center">Nenhum evento registrado nesta partida.</p>
          ) : (
            <div className="max-h-48 overflow-y-auto flex flex-col gap-1.5 pr-1">
              {events.map((ev, idx) => {
                const member = groupMembers[ev.userId];
                const isTeamA = ev.team === 'A';
                return (
                  <div
                    key={`${ev.userId}-${ev.type}-${idx}`}
                    className="p-2.5 rounded-xl bg-black/40 border border-white/10 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-sm">{ev.type === 'goal' ? '⚽' : '👟'}</span>
                      <span className="font-bold text-white">{member?.nick || member?.name || 'Jogador'}</span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${isTeamA ? 'bg-rose-500/20 text-rose-300' : 'bg-sky-500/20 text-sky-300'}`}>
                        {isTeamA ? match.teamAName : match.teamBName}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveEvent(idx)}
                      className="p-1 text-stone-400 hover:text-rose-400 hover:bg-rose-500/10 rounded transition-colors"
                      title="Remover evento"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Action buttons */}
        <div className="flex gap-3 pt-2 border-t border-white/10">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl font-bold bg-white/10 hover:bg-white/20 text-stone-300 text-xs transition-colors"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="flex-1 py-2.5 rounded-xl font-bold bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 text-xs shadow-lg hover:brightness-110 disabled:opacity-50 transition-all flex items-center justify-center gap-1.5"
          >
            <CheckCircle className="w-4 h-4" /> {saving ? 'Salvando...' : 'Salvar Alterações'}
          </button>
        </div>
      </div>
    </div>
  );
};

export const MatchHistory: React.FC = () => {
  const { currentGroup, matches, groupMembers, deleteMatchRecord, restartMatchMvpVoting, deleteMatchMvp, updateMatchModality } = useGroup();
  const { firebaseUser } = useAuth();

  const [expandedMatchId, setExpandedMatchId] = useState<string | null>(null);
  const [selectedResultsMatch, setSelectedResultsMatch] = useState<MatchRecord | null>(null);
  const [selectedVotingMatch, setSelectedVotingMatch] = useState<MatchRecord | null>(null);
  const [restartingMatch, setRestartingMatch] = useState<MatchRecord | null>(null);
  const [isRestartingMvp, setIsRestartingMvp] = useState<boolean>(false);
  const [matchToDeleteMvp, setMatchToDeleteMvp] = useState<MatchRecord | null>(null);
  const [isDeletingMvp, setIsDeletingMvp] = useState<boolean>(false);
  const [deleteMvpFeedback, setDeleteMvpFeedback] = useState<string | null>(null);
  const [editingStatsMatch, setEditingStatsMatch] = useState<MatchRecord | null>(null);
  const [deletingMatchId, setDeletingMatchId] = useState<string | null>(null);

  if (!currentGroup) return null;

  const isOwner = currentGroup.ownerId === firebaseUser?.uid;
  const isAdmin =
    isOwner || currentGroup.moderators.includes(firebaseUser?.uid || '');

  const handleDeleteMvp = async () => {
    if (!matchToDeleteMvp || !isOwner || isDeletingMvp) return;
    setIsDeletingMvp(true);
    setDeleteMvpFeedback(null);
    try {
      const res = await deleteMatchMvp(matchToDeleteMvp.id);
      if (res.success) {
        setDeleteMvpFeedback(res.message);
        setTimeout(() => {
          setMatchToDeleteMvp(null);
          setDeleteMvpFeedback(null);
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

  const toggleExpand = (id: string) => {
    setExpandedMatchId((prev) => (prev === id ? null : id));
  };

  const formatDate = (d: string, createdAt?: number) => {
    return formatMatchDateLabel(d, createdAt);
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="font-display text-2xl font-black text-amber-300">Histórico de Partidas</h2>
        <p className="text-xs text-stone-400">
          Resultados oficiais, artilharia, garçons e estatísticas acumuladas do grupo.
        </p>
      </div>

      {matches.length === 0 ? (
        <div className="p-12 rounded-3xl bg-white/5 border border-white/10 flex flex-col items-center justify-center text-center gap-3">
          <div className="w-14 h-14 rounded-2xl bg-amber-400/10 border border-amber-400/30 flex items-center justify-center text-amber-400">
            <History className="w-7 h-7" />
          </div>
          <h3 className="font-display text-lg text-stone-300">Nenhuma partida registrada</h3>
          <p className="text-xs text-stone-400 max-w-sm">
            Inicie um novo jogo na aba "Próxima Partida" para começar a computar estatísticas e gols do seu grupo.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {matches.map((match, idx) => {
            const isExpanded = expandedMatchId === match.id;
            const isDraw = match.scoreA === match.scoreB;
            const teamAWon = match.scoreA > match.scoreB;
            const isImprovised = Boolean(match.isImprovised || match.matchType === 'improvised');

            const goalScorers = (match.events || [])
              .filter((e) => e.type === 'goal')
              .map((e) => groupMembers[e.userId]?.nick || groupMembers[e.userId]?.name || 'Jogador');

            const assistMakers = (match.events || [])
              .filter((e) => e.type === 'assist')
              .map((e) => groupMembers[e.userId]?.nick || groupMembers[e.userId]?.name || 'Jogador');

            return (
              <div
                key={match.id ? `${match.id}-${idx}` : `match-${match.createdAt || idx}`}
                className="rounded-2xl bg-white/5 border border-amber-500/20 hover:border-amber-500/40 transition-all overflow-hidden"
              >
                {/* Accordion Head */}
                <div
                  onClick={() => toggleExpand(match.id)}
                  className="p-4 sm:p-5 flex items-center justify-between gap-4 cursor-pointer select-none"
                >
                  <div className="flex-1 flex items-center gap-4 flex-wrap sm:flex-nowrap">
                    {/* Score Summary */}
                    <div className="flex items-center gap-3 flex-wrap">
                      <span
                        className={`font-display text-lg font-bold ${
                          teamAWon ? 'text-amber-400' : 'text-stone-300'
                        }`}
                      >
                        {match.teamAName}
                      </span>
                      <span className="font-display text-2xl font-black text-white px-2.5 py-0.5 rounded-xl bg-black/50 border border-white/10">
                        {match.scoreA} x {match.scoreB}
                      </span>
                      <span
                        className={`font-display text-lg font-bold ${
                          !teamAWon && !isDraw ? 'text-amber-400' : 'text-stone-300'
                        }`}
                      >
                        {match.teamBName}
                      </span>

                      {/* Modality Tag (Clickable for ADM to toggle) */}
                      {match.gameMode === 'campo' ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            if (!isAdmin) return;
                            e.stopPropagation();
                            updateMatchModality(match.id, 'fut7');
                          }}
                          className={`px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] font-black uppercase flex items-center gap-1 shadow-sm ${
                            isAdmin ? 'cursor-pointer hover:brightness-125' : ''
                          }`}
                          title={isAdmin ? 'Clique para alternar modalidade (ADM)' : ''}
                        >
                          <span>🌿</span> Fut 11 (Campo)
                        </button>
                      ) : match.gameMode === 'futsal' ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            if (!isAdmin) return;
                            e.stopPropagation();
                            updateMatchModality(match.id, 'campo');
                          }}
                          className={`px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-black uppercase flex items-center gap-1 ${
                            isAdmin ? 'cursor-pointer hover:brightness-125' : ''
                          }`}
                          title={isAdmin ? 'Clique para alternar modalidade (ADM)' : ''}
                        >
                          <span>⚡</span> Futsal
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            if (!isAdmin) return;
                            e.stopPropagation();
                            updateMatchModality(match.id, 'campo');
                          }}
                          className={`px-2 py-0.5 rounded-md bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 text-[10px] font-black uppercase flex items-center gap-1 ${
                            isAdmin ? 'cursor-pointer hover:brightness-125' : ''
                          }`}
                          title={isAdmin ? 'Clique para alternar modalidade (ADM)' : ''}
                        >
                          <span>🏆</span> Fut 7
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedResultsMatch(match);
                      }}
                      className={`px-2.5 py-1 rounded-xl text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 shadow-sm active:scale-95 transition-all ${
                        isImprovised
                          ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-stone-950 hover:brightness-110'
                          : 'bg-gradient-to-r from-amber-400 to-amber-500 hover:brightness-110 text-stone-950'
                      }`}
                      title={isImprovised ? 'Abrir Súmula da Partida Improvisada' : 'Abrir Súmula e Ver Premiação do MVP'}
                    >
                      {isImprovised ? (
                        <Zap className="w-3.5 h-3.5 fill-stone-950 text-stone-950" />
                      ) : (
                        <Trophy className="w-3.5 h-3.5 fill-stone-950 text-stone-950" />
                      )}
                      <span>{isImprovised ? 'Ver Súmula' : 'Ver Súmula & Craques'}</span>
                    </button>

                    {isImprovised ? (
                      <span className="hidden sm:flex px-2.5 py-0.5 rounded-full bg-orange-500/20 text-orange-300 font-bold text-[10px] items-center gap-1 border border-orange-500/30">
                        <Zap className="w-3 h-3 text-orange-400 fill-orange-400" /> Improvisada
                      </span>
                    ) : !match.mvpFinalized && !match.mvpVotingClosed ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedVotingMatch(match);
                        }}
                        className="hidden sm:flex px-2.5 py-0.5 rounded-full bg-gradient-to-r from-amber-500/25 to-yellow-500/25 text-amber-300 font-black text-[10px] items-center gap-1 border border-amber-400/50 animate-pulse hover:brightness-110 active:scale-95 transition-all shadow-sm"
                        title="Toque para votar nos Craques da Partida"
                      >
                        <Trophy className="w-3 h-3 text-amber-400" /> Votação de Craques Aberta
                      </button>
                    ) : match.isEvaluated ? (
                      <span className="hidden sm:flex px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold text-[10px] items-center gap-1 border border-emerald-500/30">
                        <CheckCircle className="w-3 h-3 text-emerald-400" /> Avaliado
                      </span>
                    ) : (
                      <span className="hidden sm:flex px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold text-[10px] items-center gap-1 border border-amber-500/30">
                        <AlertCircle className="w-3 h-3 text-amber-400" /> Avaliação Pendente
                      </span>
                    )}

                    <div className="hidden sm:flex flex-col text-right text-xs text-stone-400 font-medium">
                      <span className="flex items-center justify-end gap-1">
                        <Calendar className="w-3.5 h-3.5 text-amber-400" /> {formatDate(match.date)}
                      </span>
                      <span className="flex items-center justify-end gap-1">
                        <Clock className="w-3.5 h-3.5 text-amber-400" /> {match.time}
                      </span>
                    </div>

                    {isExpanded ? (
                      <ChevronUp className="w-5 h-5 text-stone-400" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-stone-400" />
                    )}
                  </div>
                </div>

                {/* Accordion Details */}
                {isExpanded && (
                  <div className="px-5 pb-5 pt-2 border-t border-white/10 bg-black/30 flex flex-col gap-4 text-xs">
                    {/* Fut 11 Info Notice */}
                    {match.gameMode === 'campo' && (
                      <div className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-500/30 flex items-center gap-2.5 text-xs text-emerald-200">
                        <span className="text-base shrink-0">🌿</span>
                        <span>
                          <strong>Partida de Futebol (Campo 11x11):</strong> Esta partida está registrada no histórico oficial e a votação para os Craques da Partida foi liberada a todos os participantes. (Partidas de campo temporariamente não participam da votação TOTW).
                        </span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {/* Goals */}
                      <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
                        <span className="font-bold text-amber-300 block mb-1.5 flex items-center gap-1.5">
                          ⚽ Gols Marcados ({goalScorers.length})
                        </span>
                        <p className="text-stone-300">
                          {goalScorers.length > 0 ? goalScorers.join(', ') : 'Nenhum gol registrado'}
                        </p>
                      </div>

                      {/* Assists */}
                      <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
                        <span className="font-bold text-amber-300 block mb-1.5 flex items-center gap-1.5">
                          👟 Assistências ({assistMakers.length})
                        </span>
                        <p className="text-stone-300">
                          {assistMakers.length > 0 ? assistMakers.join(', ') : 'Nenhuma assistência registrada'}
                        </p>
                      </div>
                    </div>

                    {/* Bench reserves if any */}
                    {match.bench && match.bench.length > 0 && (
                      <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
                        <span className="font-bold text-stone-400 block mb-1">Reservas:</span>
                        <p className="text-stone-300">
                          {match.bench.map((bId) => groupMembers[bId]?.nick || 'Jogador').join(', ')}
                        </p>
                      </div>
                    )}

                    {/* Actions Row */}
                    <div className="flex justify-between items-center pt-2 flex-wrap gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => setSelectedResultsMatch(match)}
                          className="px-3.5 py-1.5 rounded-xl text-xs font-black bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 shadow-md hover:brightness-110 active:scale-95 transition-all flex items-center gap-1.5"
                        >
                          {isImprovised ? (
                            <Zap className="w-3.5 h-3.5 fill-stone-950" />
                          ) : (
                            <Trophy className="w-3.5 h-3.5 fill-stone-950" />
                          )}
                          <span>{isImprovised ? 'Ver Súmula (Gols & Assistências)' : 'Ver Súmula & Craques'}</span>
                        </button>

                        {/* Votação dos Craques da Partida - acessível a participantes */}
                        {!isImprovised && (
                          <button
                            type="button"
                            onClick={() => setSelectedVotingMatch(match)}
                            className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-amber-400/15 hover:bg-amber-400/25 text-amber-300 border border-amber-400/40 transition-all flex items-center gap-1.5 active:scale-95 shadow-sm"
                          >
                            <Trophy className="w-3.5 h-3.5 text-amber-400" />
                            <span>
                              {!match.mvpFinalized && !match.mvpVotingClosed
                                ? '⭐ Votar nos Craques da Partida'
                                : 'Ver Votos dos Craques'}
                            </span>
                          </button>
                        )}

                        {isAdmin && (
                          <>
                            <div className="flex items-center gap-1.5 p-1 rounded-xl bg-black/50 border border-white/10 shrink-0">
                              <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider pl-1.5 flex items-center gap-1">
                                <Shield className="w-3 h-3 text-amber-400" /> Formato:
                              </span>
                              {(['futsal', 'fut7', 'campo'] as GameModality[]).map((mode) => (
                                <button
                                  key={mode}
                                  type="button"
                                  onClick={() => updateMatchModality(match.id, mode)}
                                  className={`px-2 py-1 rounded-lg text-[10px] font-black uppercase transition-all ${
                                    (match.gameMode || 'fut7') === mode
                                      ? 'bg-amber-400 text-stone-950 font-black shadow-sm'
                                      : 'bg-white/5 hover:bg-white/10 text-stone-400 hover:text-white'
                                  }`}
                                >
                                  {mode === 'futsal' && '⚡ Futsal'}
                                  {mode === 'fut7' && '🏆 Fut 7'}
                                  {mode === 'campo' && '🌿 Campo'}
                                </button>
                              ))}
                            </div>

                            <button
                              type="button"
                              onClick={() => setEditingStatsMatch(match)}
                              className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-amber-400/15 hover:bg-amber-400/25 text-amber-300 border border-amber-400/30 transition-colors flex items-center gap-1.5"
                            >
                              <Edit3 className="w-3.5 h-3.5" /> Editar Gols & Assistências (ADM)
                            </button>

                            {!isImprovised && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setRestartingMatch(match)}
                                  className="px-3.5 py-1.5 rounded-xl text-xs font-black bg-gradient-to-r from-amber-400/20 to-amber-500/20 hover:from-amber-400/30 hover:to-amber-500/30 text-amber-300 border border-amber-500/40 transition-all flex items-center gap-1.5"
                                  title="Zera votos, reabre por 3h e notifica os participantes"
                                >
                                  <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                                  <span>Reiniciar Votação MVP</span>
                                </button>

                                {isOwner && (match.motmWinners?.length > 0 || match.mvpFinalized || Object.keys(match.mvpVotes || {}).length > 0) && (
                                  <button
                                    type="button"
                                    onClick={() => setMatchToDeleteMvp(match)}
                                    className="px-3.5 py-1.5 rounded-xl text-xs font-black bg-rose-950/70 hover:bg-rose-900 text-rose-300 border border-rose-500/40 transition-all flex items-center gap-1.5 cursor-pointer shadow-md"
                                    title="Exclusivo para o Criador: Excluir permanentemente os Craques (MVP) desta partida"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>Excluir Craques (Criador)</span>
                                  </button>
                                )}
                              </>
                            )}
                          </>
                        )}
                      </div>

                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => setDeletingMatchId(match.id)}
                          className="px-3.5 py-1.5 rounded-lg text-xs font-bold text-rose-400 hover:bg-rose-500/10 border border-rose-500/30 transition-colors flex items-center gap-1.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Excluir Partida
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Confirm Delete Match */}
      {deletingMatchId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-gradient-to-br from-[#2a0a16] to-[#0b0710] border border-rose-500/30 rounded-3xl p-6 shadow-2xl flex flex-col gap-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/20 border border-rose-500/40 text-rose-400 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-white">Confirmar Exclusão de Partida</h3>
              <p className="text-xs text-stone-300 mt-1">
                Deseja realmente apagar esta partida do histórico? Todas as estatísticas associadas serão excluídas.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setDeletingMatchId(null)}
                className="flex-1 py-2.5 rounded-xl font-bold bg-white/10 hover:bg-white/20 text-stone-300 text-xs transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteMatchRecord(deletingMatchId);
                  setDeletingMatchId(null);
                }}
                className="flex-1 py-2.5 rounded-xl font-bold bg-rose-600 hover:bg-rose-500 text-white text-xs shadow-lg transition-colors"
              >
                Sim, Excluir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Match Stats Modal */}
      {editingStatsMatch && (
        <EditMatchStatsModal
          match={editingStatsMatch}
          onClose={() => setEditingStatsMatch(null)}
        />
      )}

      {/* Match MVP Voting Modal */}
      {selectedVotingMatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md overflow-y-auto">
          <div className="relative w-full max-w-4xl max-h-[92vh] overflow-y-auto my-auto">
            <button
              type="button"
              onClick={() => setSelectedVotingMatch(null)}
              className="absolute top-4 right-4 z-50 p-2 rounded-xl bg-stone-900/90 border border-white/10 text-stone-400 hover:text-white transition-all shadow-lg"
              title="Fechar"
            >
              <X className="w-5 h-5" />
            </button>
            <MatchMvpVotingView
              match={selectedVotingMatch}
              onFinishedVoting={() => setSelectedVotingMatch(null)}
            />
          </div>
        </div>
      )}

      {/* Confirmation Modal to Restart MVP Voting */}
      {restartingMatch && (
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
                Deseja reiniciar a votação de MVP da partida de <strong>{restartingMatch.date}</strong>?
                Todos os votos já computados serão zerados, uma nova janela de 3 horas será reaberta e os participantes receberão uma notificação no app e no chat para votar novamente.
              </p>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                disabled={isRestartingMvp}
                onClick={() => setRestartingMatch(null)}
                className="flex-1 py-2.5 rounded-xl font-bold bg-white/10 hover:bg-white/20 text-stone-300 text-xs transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isRestartingMvp}
                onClick={async () => {
                  setIsRestartingMvp(true);
                  try {
                    const res = await restartMatchMvpVoting(restartingMatch.id);
                    if (res.success) {
                      alert(res.message);
                      setRestartingMatch(null);
                    } else {
                      alert(res.message);
                    }
                  } catch (err) {
                    console.error(err);
                    alert('Erro ao reiniciar votação.');
                  } finally {
                    setIsRestartingMvp(false);
                  }
                }}
                className="flex-1 py-2.5 rounded-xl font-bold bg-gradient-to-r from-amber-500 to-amber-600 hover:brightness-110 text-stone-950 text-xs uppercase tracking-wider font-display shadow-lg shadow-amber-500/20 flex items-center justify-center gap-1.5 transition-all"
              >
                {isRestartingMvp ? (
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
      {matchToDeleteMvp && isOwner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
          <div className="w-full max-w-md bg-stone-950 border-2 border-rose-500/60 rounded-3xl p-6 shadow-2xl space-y-4 animate-scaleUp">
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
                  {matchToDeleteMvp.date ? formatMatchDateLabel(matchToDeleteMvp.date) : 'Partida'} • {matchToDeleteMvp.teamAName} vs {matchToDeleteMvp.teamBName}
                </span>
              </div>
            </div>

            {deleteMvpFeedback && (
              <div className="p-3 bg-rose-500/15 border border-rose-500/40 rounded-xl text-rose-200 text-xs font-bold text-center">
                {deleteMvpFeedback}
              </div>
            )}

            <div className="space-y-2 text-xs text-stone-300 leading-relaxed bg-black/40 p-3.5 rounded-2xl border border-white/5">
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
                  setMatchToDeleteMvp(null);
                  setDeleteMvpFeedback(null);
                }}
                className="w-1/2 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-stone-300 text-xs font-bold transition-all cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeletingMvp}
                onClick={handleDeleteMvp}
                className="w-1/2 py-2.5 rounded-xl bg-gradient-to-r from-rose-600 via-rose-500 to-red-600 hover:brightness-110 text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-rose-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isDeletingMvp ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Excluindo...</span>
                  </>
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

      {/* Match Results & MVP Celebration Modal */}
      {selectedResultsMatch && (
        <MatchResultsModal
          match={selectedResultsMatch}
          onClose={() => setSelectedResultsMatch(null)}
        />
      )}
    </div>
  );
};
