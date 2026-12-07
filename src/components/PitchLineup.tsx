import React, { useState, useMemo } from 'react';
import {
  FORMATIONS,
  TacticalSlot,
  PitchPosition,
  calculateOVR
} from '../types';
import { useGroup } from '../context/GroupContext';
import { useAuth } from '../context/AuthContext';
import { Shield, UserPlus, X, Sparkles, Sliders, RefreshCw, Star } from 'lucide-react';
import { generateTacticalProximityLinks, TacticalProximityLink } from '../lib/chemistry';

export type PitchChemLink = TacticalProximityLink;

export const PitchLineup: React.FC = () => {
  const { currentGroup, groupMembers, groupCards, groupLineup, setFormation, assignLineupSlot } = useGroup();
  const { firebaseUser } = useAuth();

  const [activeSlotPicker, setActiveSlotPicker] = useState<{ id: string; pos: PitchPosition } | null>(null);

  if (!currentGroup) return null;

  const isAdmin =
    currentGroup.ownerId === firebaseUser?.uid ||
    currentGroup.moderators.includes(firebaseUser?.uid || '');

  const currentFormation = groupLineup?.formation || '1-2-3-1';
  const formationRows = FORMATIONS[currentFormation] || FORMATIONS['1-2-3-1'];

  // Build slot positions on the pitch
  const slots: TacticalSlot[] = [{ id: 'GOL1', pos: 'GOL', x: 50, y: 88 }];
  const yMap: Record<PitchPosition, number> = { DEF: 68, LAT: 68, VOL: 55, MEI: 42, ATA: 16, GOL: 88 };
  const usedCounts: Record<string, number> = {};

  formationRows.forEach((r) => {
    usedCounts[r.p] = usedCounts[r.p] || 0;
    const y = yMap[r.p];
    for (let i = 0; i < r.n; i++) {
      const x = r.n === 1 ? 50 : 15 + i * (70 / (r.n - 1));
      usedCounts[r.p]++;
      slots.push({ id: `${r.p}${usedCounts[r.p]}`, pos: r.p, x, y });
    }
  });

  // Base proximity links generated dynamically from formation slots
  const defaultBaseLinks = useMemo(() => generateTacticalProximityLinks(slots), [slots]);

  const [colorOverrides, setColorOverrides] = useState<Record<string, 'green' | 'yellow' | 'red'>>(() => {
    try {
      const saved = localStorage.getItem(`fifa19_pitch_color_overrides_${currentFormation}`);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const chemLinks = useMemo<PitchChemLink[]>(() => {
    return defaultBaseLinks.map((link) => ({
      ...link,
      type: colorOverrides[link.id] || link.type
    }));
  }, [defaultBaseLinks, colorOverrides]);

  const handleToggleLink = (linkId: string) => {
    if (!isAdmin) return;
    const currentLink = chemLinks.find((l) => l.id === linkId);
    const nextType: 'green' | 'yellow' | 'red' =
      !currentLink || currentLink.type === 'green'
        ? 'yellow'
        : currentLink.type === 'yellow'
        ? 'red'
        : 'green';

    setColorOverrides((prev) => {
      const updated = { ...prev, [linkId]: nextType };
      localStorage.setItem(`fifa19_pitch_color_overrides_${currentFormation}`, JSON.stringify(updated));
      return updated;
    });
  };

  const handleSetAllLinks = (type: 'green' | 'yellow' | 'red') => {
    if (!isAdmin) return;
    const updated: Record<string, 'green' | 'yellow' | 'red'> = {};
    chemLinks.forEach((l) => {
      updated[l.id] = type;
    });
    setColorOverrides(updated);
    localStorage.setItem(`fifa19_pitch_color_overrides_${currentFormation}`, JSON.stringify(updated));
  };

  // Squad Chemistry Score - Purely line-based
  const totalChemistry = useMemo(() => {
    if (chemLinks.length === 0) return 100;
    const g = chemLinks.filter((l) => l.type === 'green').length;
    const y = chemLinks.filter((l) => l.type === 'yellow').length;
    const r = chemLinks.filter((l) => l.type === 'red').length;
    const score = (g * 1.0 + y * 0.65 + r * 0.25) / chemLinks.length;
    return Math.min(100, Math.max(10, Math.round(score * 100)));
  }, [chemLinks]);

  // Filter players for picker
  const eligiblePlayers = (currentGroup.memberIds || []).filter((mId) => {
    if (!activeSlotPicker) return true;
    const card = groupCards[mId];
    if (!card) return true;
    const p1 = card.isGK ? 'GOL' : card.position;
    const p2 = card.secondaryPosition;
    return p1 === activeSlotPicker.pos || p2 === activeSlotPicker.pos;
  });

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-stone-900/90 border border-stone-800 p-4 sm:p-5 rounded-3xl">
        <div>
          <h2 className="font-display text-2xl font-black text-amber-300 flex items-center gap-2">
            <span>Escalação Tática FUT 19</span>
            <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-400/30">
              FUT7
            </span>
          </h2>
          <p className="text-xs text-stone-400 mt-1">
            {isAdmin
              ? 'Selecione a formação, clique nas posições para escalar e clique nas linhas para ajustar o entrosamento.'
              : 'Visualização da tática e entrosamento de elenco do grupo.'}
          </p>
        </div>

        {/* Squad Chem Badge */}
        <div className="flex items-center gap-2 bg-black/50 px-4 py-2 rounded-2xl border border-white/10">
          <Sparkles className="w-4 h-4 text-sky-400" />
          <div className="flex flex-col">
            <span className="text-[9px] font-black uppercase text-stone-400">Entrosamento</span>
            <span className="font-display text-xl font-black text-sky-300">
              {totalChemistry}/100
            </span>
          </div>
        </div>
      </div>

      {/* Formation Picker Chips */}
      <div className="flex gap-2 flex-wrap items-center">
        <span className="text-xs font-bold uppercase text-stone-400 mr-2 flex items-center gap-1">
          <Shield className="w-3.5 h-3.5 text-amber-400" /> Esquemas FUT7:
        </span>
        {Object.keys(FORMATIONS).map((f) => (
          <button
            key={f}
            type="button"
            disabled={!isAdmin}
            onClick={() => setFormation(f)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all ${
              currentFormation === f
                ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 shadow-md scale-105'
                : 'bg-white/5 text-stone-400 hover:text-white hover:bg-white/10 border border-white/10'
            } ${!isAdmin ? 'opacity-70 cursor-default' : 'cursor-pointer'}`}
          >
            {f}
          </button>
        ))}
      </div>

      {/* Admin Quick Chem Controls */}
      {isAdmin && (
        <div className="w-full bg-stone-900/90 border border-stone-800 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-amber-400" />
            <span className="text-xs font-bold text-stone-300">
              Ajuste de Entrosamento das Linhas (ADM):
            </span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => handleSetAllLinks('green')}
              className="px-2.5 py-1 bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 rounded-xl text-xs font-bold transition-all"
            >
              🟢 Tudo Forte
            </button>
            <button
              type="button"
              onClick={() => handleSetAllLinks('yellow')}
              className="px-2.5 py-1 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 rounded-xl text-xs font-bold transition-all"
            >
              🟡 Tudo Médio
            </button>
            <button
              type="button"
              onClick={() => handleSetAllLinks('red')}
              className="px-2.5 py-1 bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 rounded-xl text-xs font-bold transition-all"
            >
              🔴 Tudo Fraco
            </button>
            <button
              type="button"
              onClick={() => {
                setColorOverrides({});
                localStorage.removeItem(`fifa19_pitch_color_overrides_${currentFormation}`);
              }}
              className="px-2 py-1 bg-white/5 hover:bg-white/10 text-stone-400 rounded-xl text-xs font-bold transition-all flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3" />
              Resetar
            </button>
          </div>
        </div>
      )}

      {/* Football Pitch Graphic with FIFA 19 Chemistry Lines */}
      <div className="relative w-full max-w-lg mx-auto aspect-[2/3] rounded-3xl soccer-pitch border-4 border-white/70 shadow-2xl overflow-hidden p-3">
        {/* Pitch Outer Line */}
        <div className="absolute inset-2 border-2 border-white/60 rounded-2xl pointer-events-none" />

        {/* Center Line & Circle */}
        <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-0.5 bg-white/60 pointer-events-none" />
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-28 h-28 rounded-full border-2 border-white/60 pointer-events-none" />
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-white/70 pointer-events-none" />

        {/* Top Penalty Area */}
        <div className="absolute left-1/2 top-2 -translate-x-1/2 w-48 h-24 border-b-2 border-x-2 border-white/60 pointer-events-none" />
        <div className="absolute left-1/2 top-2 -translate-x-1/2 w-24 h-10 border-b-2 border-x-2 border-white/60 pointer-events-none" />

        {/* Bottom Penalty Area */}
        <div className="absolute left-1/2 bottom-2 -translate-x-1/2 w-48 h-24 border-t-2 border-x-2 border-white/60 pointer-events-none" />
        <div className="absolute left-1/2 bottom-2 -translate-x-1/2 w-24 h-10 border-t-2 border-x-2 border-white/60 pointer-events-none" />

        {/* SVG Chemistry Lines */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none z-10">
          <defs>
            <filter id="pitchGreenGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="0" stdDeviation="3" floodColor="#22c55e" floodOpacity="0.9" />
            </filter>
            <filter id="pitchYellowGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="0" stdDeviation="3" floodColor="#eab308" floodOpacity="0.9" />
            </filter>
            <filter id="pitchRedGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="0" stdDeviation="3" floodColor="#ef4444" floodOpacity="0.9" />
            </filter>
          </defs>

          {chemLinks.map((link) => {
            const fromSlot = slots.find((s) => s.id === link.from);
            const toSlot = slots.find((s) => s.id === link.to);
            if (!fromSlot || !toSlot) return null;

            const strokeColor =
              link.type === 'green' ? '#22c55e' : link.type === 'yellow' ? '#f59e0b' : '#ef4444';
            const filterId =
              link.type === 'green'
                ? 'url(#pitchGreenGlow)'
                : link.type === 'yellow'
                ? 'url(#pitchYellowGlow)'
                : 'url(#pitchRedGlow)';

            return (
              <g key={link.id} className="pointer-events-auto cursor-pointer">
                <line
                  x1={`${fromSlot.x}%`}
                  y1={`${fromSlot.y}%`}
                  x2={`${toSlot.x}%`}
                  y2={`${toSlot.y}%`}
                  stroke="transparent"
                  strokeWidth="20"
                  onClick={() => handleToggleLink(link.id)}
                />
                <line
                  x1={`${fromSlot.x}%`}
                  y1={`${fromSlot.y}%`}
                  x2={`${toSlot.x}%`}
                  y2={`${toSlot.y}%`}
                  stroke={strokeColor}
                  strokeWidth={link.type === 'green' ? '4' : '3'}
                  strokeLinecap="round"
                  filter={filterId}
                  className="transition-all"
                  onClick={() => handleToggleLink(link.id)}
                />
              </g>
            );
          })}
        </svg>

        {/* Interactive Tactical Slots */}
        {slots.map((slot) => {
          const assignedUserId = groupLineup?.slots?.[slot.id];
          const playerProfile = assignedUserId ? groupMembers[assignedUserId] : null;
          const playerCard = assignedUserId ? groupCards[assignedUserId] : null;
          const ovr = playerCard ? calculateOVR(playerCard) : null;

          return (
            <div
              key={slot.id}
              onClick={() => {
                if (isAdmin) {
                  setActiveSlotPicker({ id: slot.id, pos: slot.pos });
                }
              }}
              style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 w-14 h-14 rounded-full flex flex-col items-center justify-center transition-all duration-200 z-20 ${
                isAdmin ? 'cursor-pointer hover:scale-110 active:scale-95' : 'cursor-default'
              } ${
                playerProfile
                  ? 'bg-gradient-to-br from-amber-300 to-amber-500 text-stone-950 border-2 border-white shadow-lg'
                  : 'bg-black/50 border-2 border-dashed border-white/80 text-white hover:bg-amber-400/20'
              }`}
            >
              {playerProfile ? (
                <>
                  <div className="relative w-8 h-8 rounded-full overflow-hidden border border-stone-950 flex items-center justify-center bg-stone-800 shrink-0">
                    {playerCard?.photo || playerProfile.photo ? (
                      <img
                        src={playerCard?.photo || playerProfile.photo}
                        alt={playerProfile.nick}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-[10px] font-bold text-amber-300">
                        {(playerProfile.nick || playerProfile.name || 'J').slice(0, 2).toUpperCase()}
                      </span>
                    )}
                  </div>
                  <span className="text-[9px] font-black leading-tight max-w-[50px] truncate text-stone-950">
                    {playerProfile.nick}
                  </span>
                  {ovr !== null && (
                    <span className="absolute -top-1 -right-1 font-display text-[10px] font-black bg-stone-950 text-amber-400 px-1 rounded-full border border-amber-400/50">
                      {ovr}
                    </span>
                  )}
                </>
              ) : (
                <>
                  <span className="font-display text-xs font-black tracking-wide">{slot.pos}</span>
                  {isAdmin && <UserPlus className="w-3 h-3 opacity-70" />}
                </>
              )}
            </div>
          );
        })}
      </div>

      {/* Slot Picker Modal */}
      {activeSlotPicker && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="relative w-full max-w-md bg-gradient-to-br from-[#2a0a16] to-[#0b0710] border border-amber-500/30 rounded-3xl p-6 shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <div>
                <h3 className="font-display text-lg text-amber-300">
                  Escalar Posição: {activeSlotPicker.pos}
                </h3>
                <p className="text-xs text-stone-400">Escolha o jogador para essa vaga</p>
              </div>
              <button
                onClick={() => setActiveSlotPicker(null)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-col gap-2 max-h-80 overflow-y-auto pr-1">
              {eligiblePlayers.length > 0 ? (
                eligiblePlayers.map((mId) => {
                  const pUser = groupMembers[mId];
                  const pCard = groupCards[mId];
                  const ovr = pCard ? calculateOVR(pCard) : 60;

                  return (
                    <button
                      key={mId}
                      type="button"
                      onClick={async () => {
                        await assignLineupSlot(activeSlotPicker.id, mId);
                        setActiveSlotPicker(null);
                      }}
                      className="flex items-center gap-3 p-2.5 rounded-xl bg-white/5 hover:bg-amber-400/20 border border-white/10 hover:border-amber-400/50 transition-all text-left"
                    >
                      {pCard?.photo || pUser?.photo ? (
                        <img
                          src={pCard?.photo || pUser?.photo}
                          alt={pUser?.nick || ''}
                          className="w-10 h-10 rounded-full object-cover border border-amber-400/50"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-stone-800 border border-amber-400/50 flex items-center justify-center font-bold text-xs text-amber-300 shrink-0">
                          {(pUser?.nick || pUser?.name || 'J').slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="font-bold text-sm text-white truncate">{pUser?.nick || pUser?.name}</div>
                        <div className="text-xs text-stone-400">
                          Posição: {pCard?.isGK ? 'GOL' : pCard?.position}
                          {pCard?.secondaryPosition ? ` / ${pCard.secondaryPosition}` : ''}
                        </div>
                      </div>
                      <div className="font-display text-base text-amber-400 font-bold px-2 py-0.5 rounded bg-black/40">
                        {ovr} OVR
                      </div>
                    </button>
                  );
                })
              ) : (
                <div className="text-center py-8 text-stone-400 text-sm">
                  Nenhum jogador encontrado com a posição {activeSlotPicker.pos}.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

