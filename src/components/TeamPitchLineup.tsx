import React, { useState, useMemo } from 'react';
import { PlayerCard, calculateOVR } from '../types';
import {
  GameModality,
  MatchFormationDef,
  getMatchFormation,
  getFormationsForModality,
  mapPlayersToTacticalSlots,
  ATTACK_TACTICS,
  DEFENSE_TACTICS,
  getAttackTactic,
  getDefenseTactic
} from '../data/matchFormations';
import { Trophy, ChevronDown, Check, User, ArrowLeftRight, Layers, Shield, Swords, Sparkles } from 'lucide-react';

interface TeamPitchLineupProps {
  teamKey: 'A' | 'B';
  teamName: string;
  onRenameTeam?: (newName: string) => void;
  teamColor: 'rose' | 'sky';
  playerIds: string[]; // Starters
  benchIds: string[]; // Reserves
  modality: GameModality;
  formationId: string;
  onChangeFormation: (newFormationId: string) => void;
  attackTactic?: string;
  defenseTactic?: string;
  onChangeAttackTactic?: (tacticId: string) => void;
  onChangeDefenseTactic?: (tacticId: string) => void;
  slots?: Record<string, string>;
  onUpdateSlots?: (newSlots: Record<string, string>) => void;
  groupMembers: Record<string, any>;
  groupCards: Record<string, PlayerCard>;
  stats: Record<string, any>;
  avgOVR: number;
  swapSelected: { id: string; slot: 'teamA' | 'teamB' | 'benchA' | 'benchB' } | null;
  onPlayerCardClick: (id: string, slot: 'teamA' | 'teamB' | 'benchA' | 'benchB') => void;
  isAdmin: boolean;
}

export const TeamPitchLineup: React.FC<TeamPitchLineupProps> = ({
  teamKey,
  teamName,
  onRenameTeam,
  teamColor,
  playerIds,
  benchIds,
  modality,
  formationId,
  onChangeFormation,
  attackTactic = 'contra_ataque',
  defenseTactic = 'bloco_medio',
  onChangeAttackTactic,
  onChangeDefenseTactic,
  slots: propSlots,
  onUpdateSlots,
  groupMembers,
  groupCards,
  stats,
  avgOVR,
  swapSelected,
  onPlayerCardClick,
  isAdmin
}) => {
  const [showFormationPicker, setShowFormationPicker] = useState(false);
  const [showAttackPicker, setShowAttackPicker] = useState(false);
  const [showDefensePicker, setShowDefensePicker] = useState(false);

  const currentAttackTactic = useMemo(() => getAttackTactic(attackTactic), [attackTactic]);
  const currentDefenseTactic = useMemo(() => getDefenseTactic(defenseTactic), [defenseTactic]);

  const formationDef = useMemo(() => {
    return getMatchFormation(formationId, modality);
  }, [formationId, modality]);

  const availableFormations = useMemo(() => {
    return getFormationsForModality(modality);
  }, [modality]);

  // Map players to slots
  const activeSlots = useMemo(() => {
    return mapPlayersToTacticalSlots(playerIds, formationDef, groupCards, propSlots);
  }, [playerIds, formationDef, groupCards, propSlots]);

  const isRose = teamColor === 'rose';
  const slotPrefix = teamKey === 'A' ? 'teamA' : 'teamB';
  const benchSlotPrefix = teamKey === 'A' ? 'benchA' : 'benchB';

  return (
    <div
      className={`rounded-3xl p-4 sm:p-5 flex flex-col gap-4 border shadow-2xl transition-all ${
        isRose
          ? 'bg-gradient-to-br from-[#2a0e14]/90 via-[#180a0e]/95 to-[#0f0508]/95 border-rose-500/30 shadow-rose-950/40'
          : 'bg-gradient-to-br from-[#0c2a42]/90 via-[#071929]/95 to-[#030e17]/95 border-sky-500/30 shadow-sky-950/40'
      }`}
    >
      {/* Team Header & Formation Selector */}
      <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10 relative ${showFormationPicker ? 'z-50' : 'z-20'}`}>
        <div className="flex items-center gap-2.5">
          <div
            className={`w-9 h-9 rounded-2xl flex items-center justify-center font-display font-black text-xs uppercase shadow-md ${
              isRose
                ? 'bg-rose-500/25 text-rose-300 border border-rose-400/40'
                : 'bg-sky-500/25 text-sky-300 border border-sky-400/40'
            }`}
          >
            {teamKey}
          </div>
          <div>
            {onRenameTeam && isAdmin ? (
              <input
                type="text"
                value={teamName}
                onChange={(e) => onRenameTeam(e.target.value)}
                className={`font-display text-lg sm:text-xl font-black bg-transparent border-b focus:outline-none pb-0.5 max-w-[200px] sm:max-w-[240px] ${
                  isRose
                    ? 'text-rose-200 border-rose-400/40 focus:border-rose-400'
                    : 'text-sky-200 border-sky-400/40 focus:border-sky-400'
                }`}
              />
            ) : (
              <h3
                className={`font-display text-lg sm:text-xl font-black ${
                  isRose ? 'text-rose-200' : 'text-sky-200'
                }`}
              >
                {teamName}
              </h3>
            )}
            <div className="flex items-center gap-2 text-[11px] text-stone-400">
              <span>{playerIds.length} Titulares</span>
              {benchIds.length > 0 && <span>• {benchIds.length} Reservas</span>}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={`font-display text-xs font-bold px-3 py-1 rounded-full border shadow-sm ${
              isRose
                ? 'bg-rose-500/20 text-rose-300 border-rose-400/30'
                : 'bg-sky-500/20 text-sky-300 border-sky-400/30'
            }`}
          >
            OVR Geral: {avgOVR}
          </span>

          {/* Formation Button */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowFormationPicker(!showFormationPicker);
                setShowAttackPicker(false);
                setShowDefensePicker(false);
              }}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-md ${
                isRose
                  ? 'bg-rose-950/80 hover:bg-rose-900/80 text-rose-300 border-rose-400/40'
                  : 'bg-sky-950/80 hover:bg-sky-900/80 text-sky-300 border-sky-400/40'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{formationDef.name.split(' ')[0]}</span>
              <ChevronDown className="w-3 h-3 opacity-70" />
            </button>

            {/* Formation Picker Dropdown */}
            {showFormationPicker && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowFormationPicker(false)}
                />
                <div
                  className="absolute right-0 top-full mt-2 z-50 w-72 sm:w-80 p-2.5 rounded-2xl bg-stone-950 border-2 border-amber-500/60 shadow-2xl shadow-black space-y-1.5 animate-fadeIn"
                >
                <div className="px-2 py-1 border-b border-white/10 flex items-center justify-between">
                  <span className="text-[11px] font-black uppercase text-amber-300">
                    Formações ({modality.toUpperCase()})
                  </span>
                  <span className="text-[10px] text-stone-400">
                    {availableFormations.length} opções
                  </span>
                </div>
                <div className="max-h-60 overflow-y-auto space-y-1 pr-1">
                  {availableFormations.map((f) => {
                    const isSelected = f.id === formationDef.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          onChangeFormation(f.id);
                          setShowFormationPicker(false);
                          if (onUpdateSlots) {
                            const newMapped = mapPlayersToTacticalSlots(playerIds, f, groupCards);
                            onUpdateSlots(newMapped);
                          }
                        }}
                        className={`w-full p-2.5 rounded-xl text-left transition-all flex flex-col gap-0.5 cursor-pointer ${
                          isSelected
                            ? 'bg-amber-400 text-stone-950 font-bold shadow-md'
                            : 'bg-stone-900/80 hover:bg-stone-850 text-stone-200 border border-white/5'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-display font-black text-xs">{f.name}</span>
                          <span
                            className={`text-[9px] font-mono px-1.5 py-0.5 rounded ${
                              isSelected
                                ? 'bg-stone-950/20 text-stone-950 font-black'
                                : 'bg-black/50 text-amber-400'
                            }`}
                          >
                            {f.counts.DEF}D-{f.counts.MEI}M-{f.counts.ATA}A
                          </span>
                        </div>
                        <span
                          className={`text-[10px] line-clamp-1 ${
                            isSelected ? 'text-stone-900' : 'text-stone-400'
                          }`}
                        >
                          {f.shortDesc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
          </div>
        </div>
      </div>

      {/* Tactical Strategy Row: Attack & Defense Tactics */}
      <div
        className={`grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-black/40 p-2.5 rounded-2xl border border-white/5 backdrop-blur-sm relative transition-all ${
          showAttackPicker || showDefensePicker ? 'z-40' : 'z-10'
        }`}
      >
        {/* Attack Tactic Control */}
        <div className={`relative ${showAttackPicker ? 'z-50' : 'z-10'}`}>
          <div className="flex items-center justify-between mb-1 px-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
              <Swords className="w-3.5 h-3.5 text-amber-400" />
              Tática de Ataque
            </span>
            <span className="text-[9px] px-1.5 py-0.5 rounded font-black uppercase bg-amber-500/20 text-amber-300 border border-amber-400/30">
              {currentAttackTactic.tag}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowAttackPicker(!showAttackPicker);
              setShowDefensePicker(false);
              setShowFormationPicker(false);
            }}
            className="w-full px-3 py-2 rounded-xl bg-stone-900/90 hover:bg-stone-850 border border-amber-500/30 text-left flex items-center justify-between transition-all cursor-pointer shadow-md group"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-lg leading-none">{currentAttackTactic.icon}</span>
              <div className="min-w-0">
                <p className="text-xs font-black text-amber-200 truncate group-hover:text-amber-100">
                  {currentAttackTactic.name}
                </p>
                <p className="text-[10px] text-stone-400 truncate">
                  {currentAttackTactic.tag}
                </p>
              </div>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-amber-400/70 shrink-0 ml-1 group-hover:text-amber-300" />
          </button>

          {/* Attack Tactic Dropdown Menu */}
          {showAttackPicker && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setShowAttackPicker(false)}
              />
              <div className="absolute left-0 right-0 sm:right-auto sm:w-80 top-full mt-2 z-50 p-2.5 rounded-2xl bg-stone-950 border-2 border-amber-500/60 shadow-2xl shadow-black space-y-1.5 animate-fadeIn">
                <div className="px-2 py-1 border-b border-white/10 flex items-center justify-between">
                  <span className="text-[11px] font-black uppercase text-amber-300 flex items-center gap-1.5">
                    <Swords className="w-3.5 h-3.5" /> Estilos de Ataque
                  </span>
                  <span className="text-[10px] text-stone-400">
                    {ATTACK_TACTICS.length} opções
                  </span>
                </div>
                <div className="max-h-64 overflow-y-auto space-y-1 pr-1">
                  {ATTACK_TACTICS.map((atk) => {
                    const isSelected = atk.id === attackTactic;
                    return (
                      <button
                        key={atk.id}
                        type="button"
                        onClick={() => {
                          onChangeAttackTactic?.(atk.id);
                          setShowAttackPicker(false);
                        }}
                        className={`w-full p-2.5 rounded-xl text-left transition-all flex flex-col gap-1 cursor-pointer ${
                          isSelected
                            ? 'bg-amber-400 text-stone-950 font-bold shadow-md'
                            : 'bg-stone-900/85 hover:bg-stone-800 text-stone-200 border border-white/5'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="text-base">{atk.icon}</span>
                            <span className="font-display font-black text-xs">{atk.name}</span>
                          </div>
                          <span
                            className={`text-[9px] font-mono px-1.5 py-0.5 rounded ${
                              isSelected
                                ? 'bg-stone-950/20 text-stone-950 font-black'
                                : 'bg-black/50 text-amber-400'
                            }`}
                          >
                            {atk.tag}
                          </span>
                        </div>
                        <span
                          className={`text-[10px] leading-tight ${
                            isSelected ? 'text-stone-900' : 'text-stone-400'
                          }`}
                        >
                          {atk.description}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Defense Tactic Control */}
        <div className={`relative ${showDefensePicker ? 'z-50' : 'z-10'}`}>
          <div className="flex items-center justify-between mb-1 px-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-emerald-400" />
              Tática de Defesa
            </span>
            <span className="text-[9px] px-1.5 py-0.5 rounded font-black uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
              {currentDefenseTactic.tag}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowDefensePicker(!showDefensePicker);
              setShowAttackPicker(false);
              setShowFormationPicker(false);
            }}
            className="w-full px-3 py-2 rounded-xl bg-stone-900/90 hover:bg-stone-850 border border-emerald-500/30 text-left flex items-center justify-between transition-all cursor-pointer shadow-md group"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-lg leading-none">{currentDefenseTactic.icon}</span>
              <div className="min-w-0">
                <p className="text-xs font-black text-emerald-200 truncate group-hover:text-emerald-100">
                  {currentDefenseTactic.name}
                </p>
                <p className="text-[10px] text-stone-400 truncate">
                  {currentDefenseTactic.tag}
                </p>
              </div>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-emerald-400/70 shrink-0 ml-1 group-hover:text-emerald-300" />
          </button>

          {/* Defense Tactic Dropdown Menu */}
          {showDefensePicker && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setShowDefensePicker(false)}
              />
              <div className="absolute left-0 right-0 sm:left-auto sm:right-0 sm:w-80 top-full mt-2 z-50 p-2.5 rounded-2xl bg-stone-950 border-2 border-emerald-500/60 shadow-2xl shadow-black space-y-1.5 animate-fadeIn">
                <div className="px-2 py-1 border-b border-white/10 flex items-center justify-between">
                  <span className="text-[11px] font-black uppercase text-emerald-300 flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5" /> Estilos de Defesa
                  </span>
                  <span className="text-[10px] text-stone-400">
                    {DEFENSE_TACTICS.length} opções
                  </span>
                </div>
                <div className="max-h-64 overflow-y-auto space-y-1 pr-1">
                  {DEFENSE_TACTICS.map((def) => {
                    const isSelected = def.id === defenseTactic;
                    return (
                      <button
                        key={def.id}
                        type="button"
                        onClick={() => {
                          onChangeDefenseTactic?.(def.id);
                          setShowDefensePicker(false);
                        }}
                        className={`w-full p-2.5 rounded-xl text-left transition-all flex flex-col gap-1 cursor-pointer ${
                          isSelected
                            ? 'bg-emerald-400 text-stone-950 font-bold shadow-md'
                            : 'bg-stone-900/85 hover:bg-stone-800 text-stone-200 border border-white/5'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="text-base">{def.icon}</span>
                            <span className="font-display font-black text-xs">{def.name}</span>
                          </div>
                          <span
                            className={`text-[9px] font-mono px-1.5 py-0.5 rounded ${
                              isSelected
                                ? 'bg-stone-950/20 text-stone-950 font-black'
                                : 'bg-black/50 text-emerald-400'
                            }`}
                          >
                            {def.tag}
                          </span>
                        </div>
                        <span
                          className={`text-[10px] leading-tight ${
                            isSelected ? 'text-stone-900' : 'text-stone-400'
                          }`}
                        >
                          {def.description}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Visual Tactical Pitch */}
      <div className="relative z-0 w-full aspect-[4/5] sm:aspect-[3/4] max-h-[580px] rounded-3xl overflow-hidden border-2 border-white/10 shadow-inner flex flex-col justify-between p-2 select-none">
        {/* Tactical Badges Overlay on Pitch */}
        <div className="absolute top-2 left-2 right-2 z-20 flex items-center justify-between pointer-events-none px-2.5 py-1.5 bg-black/70 backdrop-blur-md rounded-xl border border-white/10 shadow-lg text-[10px]">
          <div className="flex items-center gap-1.5 text-amber-300 font-bold truncate max-w-[48%]">
            <span className="text-xs">{currentAttackTactic.icon}</span>
            <span className="truncate">{currentAttackTactic.name}</span>
          </div>
          <div className="h-3 w-px bg-white/20 shrink-0" />
          <div className="flex items-center gap-1.5 text-emerald-300 font-bold truncate max-w-[48%]">
            <span className="text-xs">{currentDefenseTactic.icon}</span>
            <span className="truncate">{currentDefenseTactic.name}</span>
          </div>
        </div>

        {/* Pitch Turf Background with authentic striping and lines */}
        <div
          className={`absolute inset-0 pointer-events-none ${
            modality === 'futsal'
              ? 'bg-gradient-to-b from-[#18392b] via-[#102d21] to-[#0c241a]'
              : 'bg-gradient-to-b from-[#143d26] via-[#0d2e1c] to-[#082414]'
          }`}
        >
          {/* Subtle grass/turf horizontal stripes */}
          <div
            className="w-full h-full opacity-20"
            style={{
              backgroundImage:
                'repeating-linear-gradient(0deg, rgba(255,255,255,0.08) 0px, rgba(255,255,255,0.08) 32px, transparent 32px, transparent 64px)'
            }}
          />

          {/* Pitch Markings (SVG overlay) */}
          <svg className="absolute inset-0 w-full h-full stroke-white/20 fill-none" strokeWidth="1.8">
            {/* Outer Boundary */}
            <rect x="4%" y="3%" width="92%" height="94%" rx="8" />
            {/* Halfway Line */}
            <line x1="4%" y1="50%" x2="96%" y2="50%" />
            {/* Center Circle */}
            <circle cx="50%" cy="50%" r="14%" />
            <circle cx="50%" cy="50%" r="1.5%" className="fill-white/30" />

            {/* Bottom Penalty Box (Our Goal) */}
            <rect x="22%" y="78%" width="56%" height="19%" />
            {/* Goal Area */}
            <rect x="34%" y="89%" width="32%" height="8%" />
            {/* Penalty Arc */}
            <path d="M 40% 78% A 12% 12% 0 0 1 60% 78%" />
            {/* Penalty Spot */}
            <circle cx="50%" cy="84%" r="1.2%" className="fill-white/30" />

            {/* Top Penalty Box (Opponent Goal / Target) */}
            <rect x="22%" y="3%" width="56%" height="19%" />
            <rect x="34%" y="3%" width="32%" height="8%" />
            <path d="M 40% 22% A 12% 12% 0 0 0 60% 22%" />
          </svg>
        </div>

        {/* Tactical Slots on the Pitch */}
        <div className="relative w-full h-full z-10">
          {formationDef.slots.map((slot) => {
            const userId = activeSlots[slot.id];
            const member = userId ? groupMembers[userId] : null;
            const card = userId ? groupCards[userId] : null;
            const ovr = card ? calculateOVR(card, stats[userId]) : 75;
            const isSelectedForSwap = userId && swapSelected?.id === userId;

            return (
              <div
                key={slot.id}
                style={{
                  left: `${slot.x}%`,
                  top: `${slot.y}%`,
                  transform: 'translate(-50%, -50%)'
                }}
                onClick={() => {
                  if (userId) {
                    onPlayerCardClick(userId, slotPrefix);
                  }
                }}
                className={`absolute flex flex-col items-center group cursor-pointer transition-all duration-200 z-10 ${
                  isSelectedForSwap ? 'scale-110 z-30' : 'hover:scale-105'
                }`}
              >
                {/* 1º Selecionado badge */}
                {isSelectedForSwap && (
                  <span className="absolute -top-4 bg-amber-400 text-stone-950 font-black text-[9px] uppercase px-2 py-0.5 rounded-full shadow-lg z-30 animate-pulse whitespace-nowrap">
                    1º Para Trocar
                  </span>
                )}

                {/* Tactical Role Tag */}
                <div
                  className={`px-1.5 py-0.2 rounded-md font-mono text-[9px] font-black uppercase tracking-wider mb-0.5 border shadow-sm ${
                    slot.role === 'GOL'
                      ? 'bg-amber-500/90 text-stone-950 border-amber-300'
                      : slot.role === 'DEF'
                      ? 'bg-blue-600/90 text-white border-blue-400'
                      : slot.role === 'MEI'
                      ? 'bg-emerald-600/90 text-white border-emerald-400'
                      : 'bg-rose-600/90 text-white border-rose-400'
                  }`}
                >
                  {slot.label}
                </div>

                {/* Player Disc / Token */}
                <div
                  className={`relative w-11 h-11 sm:w-13 sm:h-13 rounded-full flex items-center justify-center p-0.5 transition-all shadow-xl ${
                    isSelectedForSwap
                      ? 'ring-4 ring-amber-400 bg-amber-400 shadow-amber-500/60 animate-bounce'
                      : swapSelected
                      ? 'ring-2 ring-white/60 hover:ring-amber-300 hover:scale-105'
                      : isRose
                      ? 'ring-2 ring-rose-400/80 bg-gradient-to-br from-rose-500 to-rose-700'
                      : 'ring-2 ring-sky-400/80 bg-gradient-to-br from-sky-500 to-sky-700'
                  }`}
                >
                  <div className="w-full h-full rounded-full overflow-hidden bg-stone-950 flex items-center justify-center relative">
                    {card?.photo || member?.photo ? (
                      <img
                        src={card?.photo || member?.photo}
                        alt={member?.nick || member?.name || 'Jogador'}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <User className="w-5 h-5 text-stone-400" />
                    )}

                    {/* Overall Tag */}
                    <div className="absolute bottom-0 right-0 px-1 py-0.2 bg-stone-950/90 border border-white/20 rounded-tl font-mono text-[9px] font-black text-amber-300">
                      {ovr}
                    </div>
                  </div>
                </div>

                {/* Player Name */}
                <span className="mt-0.5 font-bold text-[10px] sm:text-[11px] text-white bg-black/75 px-1.5 py-0.5 rounded-md truncate max-w-[85px] sm:max-w-[105px] text-center shadow-md">
                  {member?.nick || member?.name || 'Vazio'}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Reserves / Bench Row */}
      {benchIds.length > 0 && (
        <div className="pt-2 border-t border-white/10 space-y-2">
          <div className="flex items-center justify-between">
            <span
              className={`text-xs font-black uppercase tracking-wider flex items-center gap-1.5 ${
                isRose ? 'text-rose-300' : 'text-sky-300'
              }`}
            >
              <span>🪑</span> Reservas ({benchIds.length})
            </span>
            <span className="text-[10px] text-stone-400">
              Toque para inverter com qualquer titular
            </span>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1.5 pt-1">
            {benchIds.map((id) => {
              const member = groupMembers[id];
              const card = groupCards[id];
              const ovr = card ? calculateOVR(card, stats[id]) : 70;
              const isSelectedForSwap = swapSelected?.id === id;

              return (
                <div
                  key={id}
                  onClick={() => onPlayerCardClick(id, benchSlotPrefix)}
                  className={`flex items-center gap-2 p-1.5 pr-3 rounded-2xl border transition-all cursor-pointer shrink-0 ${
                    isSelectedForSwap
                      ? 'ring-2 ring-amber-400 bg-amber-400/25 border-amber-400 scale-105 shadow-lg'
                      : 'bg-stone-900/80 hover:bg-stone-800 border-white/10'
                  }`}
                >
                  <div className="w-8 h-8 rounded-full overflow-hidden bg-stone-950 border border-white/20 shrink-0 flex items-center justify-center">
                    {card?.photo || member?.photo ? (
                      <img
                        src={card?.photo || member?.photo}
                        alt="Reserva"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <User className="w-3.5 h-3.5 text-stone-400" />
                    )}
                  </div>
                  <div className="flex flex-col text-left">
                    <span className="font-bold text-xs text-white truncate max-w-[90px]">
                      {member?.nick || member?.name || 'Jogador'}
                    </span>
                    <span className="text-[10px] text-amber-300 font-mono font-bold">
                      {card?.position || 'MEI'} • OVR {ovr}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
