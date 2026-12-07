import React, { useState, useMemo, useEffect } from 'react';
import {
  FORMATIONS,
  TacticalSlot,
  PitchPosition,
  PlayerCard,
  UserProfile,
  calculateOVR,
  CLUB_LOGO_DEFAULT,
  getCardTier
} from '../types';
import { useGroup } from '../context/GroupContext';
import { useAuth } from '../context/AuthContext';
import {
  Shield,
  Sparkles,
  RefreshCw,
  Sliders,
  Users,
  Star,
  Repeat,
  Info,
  Check
} from 'lucide-react';
import { FIFAcard } from './FIFAcard';
import {
  calculatePairSynergy,
  synergyToLinkType,
  generateTacticalProximityLinks,
  TacticalProximityLink
} from '../lib/chemistry';

export type ChemLink = TacticalProximityLink;

interface FifaSquadBuilderProps {
  teamKey: 'A' | 'B';
  teamName: string;
  playerIds: string[];
  benchIds: string[];
  formation: string;
  onFormationChange: (newFormation: string) => void;
}

export const Fifa19SquadBuilder: React.FC<FifaSquadBuilderProps> = ({
  teamKey,
  teamName,
  playerIds,
  benchIds,
  formation,
  onFormationChange
}) => {
  const {
    currentGroup,
    groupMembers,
    groupCards,
    matches,
    activeMatchDraft,
    updateDraftLineup,
    updatePairSynergy
  } = useGroup();
  const { firebaseUser } = useAuth();

  const isAdmin = Boolean(
    currentGroup &&
      (currentGroup.ownerId === firebaseUser?.uid ||
        currentGroup.moderators?.includes(firebaseUser?.uid || ''))
  );

  const isVinho = teamKey === 'A';

  // Formation slots calculation
  const formationRows = FORMATIONS[formation] || FORMATIONS['1-2-3-1'];

  const slots = useMemo<TacticalSlot[]>(() => {
    const s: TacticalSlot[] = [{ id: 'GOL1', pos: 'GOL', x: 50, y: 88 }];
    const yMap: Record<PitchPosition, number> = { DEF: 68, LAT: 68, VOL: 55, MEI: 42, ATA: 16, GOL: 88 };
    const usedCounts: Record<string, number> = {};

    formationRows.forEach((r) => {
      usedCounts[r.p] = usedCounts[r.p] || 0;
      const y = yMap[r.p];
      for (let i = 0; i < r.n; i++) {
        const x = r.n === 1 ? 50 : 15 + i * (70 / (r.n - 1));
        usedCounts[r.p]++;
        s.push({ id: `${r.p}${usedCounts[r.p]}`, pos: r.p, x, y });
      }
    });
    return s;
  }, [formationRows]);

  // Read saved slot assignments from activeMatchDraft or compute default mapping
  const draftSlots = isVinho ? activeMatchDraft?.slotsA : activeMatchDraft?.slotsB;

  const slotAssignments = useMemo<Record<string, string | null>>(() => {
    const assignments: Record<string, string | null> = {};
    const available = [...playerIds];

    // If draftSlots exist and are valid for the current player pool, prioritize them
    if (draftSlots) {
      const usedInDraft = new Set<string>();
      slots.forEach((s) => {
        const pId = draftSlots[s.id];
        if (pId && available.includes(pId)) {
          assignments[s.id] = pId;
          usedInDraft.add(pId);
        } else {
          assignments[s.id] = null;
        }
      });

      // Fill any remaining unassigned slots
      const unusedPlayers = available.filter((p) => !usedInDraft.has(p));
      let unusedIdx = 0;
      slots.forEach((s) => {
        if (!assignments[s.id] && unusedIdx < unusedPlayers.length) {
          assignments[s.id] = unusedPlayers[unusedIdx++];
        }
      });

      return assignments;
    }

    // Default intelligent mapping by position
    const used = new Set<string>();
    slots.forEach((slot) => {
      let match = available.find((pId) => {
        if (used.has(pId)) return false;
        const card = groupCards[pId];
        if (!card) return false;
        const pos = card.isGK ? 'GOL' : card.position;
        return pos === slot.pos;
      });

      if (!match) {
        match = available.find((pId) => {
          if (used.has(pId)) return false;
          const card = groupCards[pId];
          return card && card.secondaryPosition === slot.pos;
        });
      }

      if (!match) {
        match = available.find((pId) => !used.has(pId));
      }

      if (match) {
        used.add(match);
        assignments[slot.id] = match;
      } else {
        assignments[slot.id] = null;
      }
    });

    return assignments;
  }, [slots, playerIds, draftSlots, groupCards]);

  // Chemistry Link state (persisted per group & calculated dynamically from match synergy)
  const defaultBaseLinks = useMemo(() => generateTacticalProximityLinks(slots), [slots]);

  const [chemOverrides, setChemOverrides] = useState<Record<string, 'green' | 'yellow' | 'red'>>({});
  const [activeCustomLinks, setActiveCustomLinks] = useState<TacticalProximityLink[]>([]);
  const [isLinkCreationMode, setIsLinkCreationMode] = useState(false);
  const [linkSourceSlotId, setLinkSourceSlotId] = useState<string | null>(null);
  const [selectedLinkForEdit, setSelectedLinkForEdit] = useState<ChemLink | null>(null);
  const [lineCreationToast, setLineCreationToast] = useState<string | null>(null);

  // Sync custom chemistry links from Firestore draft
  useEffect(() => {
    const savedLinks = isVinho ? activeMatchDraft?.chemLinksA : activeMatchDraft?.chemLinksB;
    if (savedLinks && savedLinks.length > 0) {
      const customOnes = savedLinks.filter((l) => l.id.startsWith('custom_'));
      if (customOnes.length > 0) {
        setActiveCustomLinks(customOnes.map((l) => ({ id: l.id, from: l.from, to: l.to, type: l.type })));
      }
      const overrides: Record<string, 'green' | 'yellow' | 'red'> = {};
      savedLinks.forEach((l) => {
        overrides[l.id] = l.type;
      });
      setChemOverrides((prev) => ({ ...prev, ...overrides }));
    }
  }, [activeMatchDraft?.chemLinksA, activeMatchDraft?.chemLinksB, isVinho]);

  // Compute live links based on base links + custom added links - removed links
  const chemLinks = useMemo<ChemLink[]>(() => {
    const allLinksMap = new Map<string, TacticalProximityLink>();
    
    defaultBaseLinks.forEach((l) => allLinksMap.set(l.id, l));
    activeCustomLinks.forEach((l) => allLinksMap.set(l.id, l));

    const result: ChemLink[] = [];
    allLinksMap.forEach((link) => {
      // Check if removed (override set to 'removed' or in removed list)
      if (chemOverrides[link.id] === ('removed' as any)) return;

      if (chemOverrides[link.id]) {
        result.push({ ...link, type: chemOverrides[link.id] });
        return;
      }
      // Calculate dynamic synergy between the two players assigned to these slots
      const p1 = slotAssignments[link.from];
      const p2 = slotAssignments[link.to];

      if (p1 && p2) {
        const syn = calculatePairSynergy(p1, p2, matches, currentGroup?.synergyMatrix);
        result.push({ ...link, type: synergyToLinkType(syn) });
      } else {
        result.push(link);
      }
    });

    return result;
  }, [defaultBaseLinks, activeCustomLinks, chemOverrides, slotAssignments, matches, currentGroup]);

  // Handle creating a new link between two slots
  const handleConnectSlots = (slot1Id: string, slot2Id: string) => {
    if (slot1Id === slot2Id) {
      setLinkSourceSlotId(null);
      return;
    }
    const linkId = `custom_${slot1Id}_${slot2Id}`;
    const reverseId = `custom_${slot2Id}_${slot1Id}`;
    
    // Check if already exists
    const exists = chemLinks.some(
      (l) => (l.from === slot1Id && l.to === slot2Id) || (l.from === slot2Id && l.to === slot1Id)
    );

    const slot1PlayerName = groupMembers[slotAssignments[slot1Id] || '']?.nick || slot1Id;
    const slot2PlayerName = groupMembers[slotAssignments[slot2Id] || '']?.nick || slot2Id;

    if (!exists) {
      const newLink: TacticalProximityLink = {
        id: linkId,
        from: slot1Id,
        to: slot2Id,
        type: 'green'
      };
      setActiveCustomLinks((prev) => [...prev, newLink]);
      setChemOverrides((prev) => ({ ...prev, [linkId]: 'green' }));

      // Persist to activeMatchDraft in Firestore
      updateDraftLineup((prev) => {
        const field = isVinho ? 'chemLinksA' : 'chemLinksB';
        const existing = prev[field] || [];
        const nextLinks = [
          ...existing.filter((l) => l.id !== linkId && l.id !== reverseId),
          { id: linkId, from: slot1Id, to: slot2Id, type: 'green' as const }
        ];
        return {
          ...prev,
          [field]: nextLinks
        };
      });

      // Learn pairwise synergy
      const p1 = slotAssignments[slot1Id];
      const p2 = slotAssignments[slot2Id];
      if (p1 && p2) {
        updatePairSynergy(p1, p2, 90);
      }

      setLineCreationToast(`⚡ Linha conectada entre ${slot1PlayerName} e ${slot2PlayerName}!`);
      setTimeout(() => setLineCreationToast(null), 3500);
    } else {
      setLineCreationToast(`ℹ️ Linha entre ${slot1PlayerName} e ${slot2PlayerName} já existe.`);
      setTimeout(() => setLineCreationToast(null), 3000);
    }

    // Reset origin slot so user can pull more lines without any positional swapping!
    setLinkSourceSlotId(null);
  };

  // Drag-and-Drop / Swap selection state
  interface DragItem {
    location: 'pitch' | 'bench';
    id: string; // slotId if pitch, playerId if bench
    playerId: string | null;
  }

  const [draggedItem, setDraggedItem] = useState<DragItem | null>(null);
  const [dragOverTarget, setDragOverTarget] = useState<DragItem | null>(null);
  const [selectedForSwap, setSelectedForSwap] = useState<DragItem | null>(null);
  const [inspectedPlayerId, setInspectedPlayerId] = useState<string | null>(null);

  // Execute Live Real-time Swap in Firestore
  const handleExecuteSwap = async (item1: DragItem, item2: DragItem) => {
    // STRICT GUARD: If in link creation mode, NEVER swap players
    if (isLinkCreationMode) return;

    if (!activeMatchDraft || (item1.id === item2.id && item1.location === item2.location)) {
      setSelectedForSwap(null);
      setDraggedItem(null);
      setDragOverTarget(null);
      return;
    }

    const currentStarters = isVinho ? [...activeMatchDraft.teamA] : [...activeMatchDraft.teamB];
    const resolvedBenchA =
      activeMatchDraft.benchA && activeMatchDraft.benchA.length > 0
        ? activeMatchDraft.benchA
        : (activeMatchDraft.bench || []).filter((_, idx) => idx % 2 === 0);
    const resolvedBenchB =
      activeMatchDraft.benchB && activeMatchDraft.benchB.length > 0
        ? activeMatchDraft.benchB
        : (activeMatchDraft.bench || []).filter((_, idx) => idx % 2 === 1);

    const currentBench = isVinho
      ? [...(resolvedBenchA.length ? resolvedBenchA : benchIds)]
      : [...(resolvedBenchB.length ? resolvedBenchB : benchIds)];
    const currentSlots = { ...slotAssignments };

    const p1Id = item1.playerId;
    const p2Id = item2.playerId;

    // Case 1: Pitch slot <-> Pitch slot
    if (item1.location === 'pitch' && item2.location === 'pitch') {
      currentSlots[item1.id] = p2Id;
      currentSlots[item2.id] = p1Id;
    }
    // Case 2: Pitch slot <-> Bench
    else if (item1.location === 'pitch' && item2.location === 'bench') {
      currentSlots[item1.id] = p2Id;
      // update team starters list and bench list
      if (p1Id && p2Id) {
        const starIdx = currentStarters.indexOf(p1Id);
        const benchIdx = currentBench.indexOf(p2Id);
        if (starIdx !== -1 && benchIdx !== -1) {
          currentStarters[starIdx] = p2Id;
          currentBench[benchIdx] = p1Id;
        }
      }
    }
    // Case 3: Bench <-> Pitch slot
    else if (item1.location === 'bench' && item2.location === 'pitch') {
      currentSlots[item2.id] = p1Id;
      if (p1Id && p2Id) {
        const benchIdx = currentBench.indexOf(p1Id);
        const starIdx = currentStarters.indexOf(p2Id);
        if (benchIdx !== -1 && starIdx !== -1) {
          currentBench[benchIdx] = p2Id;
          currentStarters[starIdx] = p1Id;
        }
      }
    }
    // Case 4: Bench <-> Bench
    else if (item1.location === 'bench' && item2.location === 'bench') {
      if (p1Id && p2Id) {
        const idx1 = currentBench.indexOf(p1Id);
        const idx2 = currentBench.indexOf(p2Id);
        if (idx1 !== -1 && idx2 !== -1) {
          currentBench[idx1] = p2Id;
          currentBench[idx2] = p1Id;
        }
      }
    }

    // Prepare updated global bench
    const allOtherBench = (activeMatchDraft.bench || []).filter(
      (id) => !currentBench.includes(id) && !(isVinho ? activeMatchDraft.benchA : activeMatchDraft.benchB)?.includes(id)
    );

    // Compute updated OVR average (counting both starters and bench)
    const allSquadCards = [...currentStarters, ...currentBench].map((id) => groupCards[id]).filter(Boolean);
    const newAvg = allSquadCards.length
      ? Math.round(allSquadCards.reduce((acc, c) => acc + calculateOVR(c), 0) / allSquadCards.length)
      : 70;

    await updateDraftLineup((prev) => {
      const prevBenchA =
        prev.benchA && prev.benchA.length > 0
          ? prev.benchA
          : (prev.bench || []).filter((_, idx) => idx % 2 === 0);
      const prevBenchB =
        prev.benchB && prev.benchB.length > 0
          ? prev.benchB
          : (prev.bench || []).filter((_, idx) => idx % 2 === 1);

      if (isVinho) {
        return {
          ...prev,
          teamA: currentStarters,
          benchA: currentBench,
          benchB: prevBenchB,
          slotsA: currentSlots,
          avgA: newAvg,
          bench: [...currentBench, ...prevBenchB]
        };
      } else {
        return {
          ...prev,
          teamB: currentStarters,
          benchA: prevBenchA,
          benchB: currentBench,
          slotsB: currentSlots,
          avgB: newAvg,
          bench: [...prevBenchA, ...currentBench]
        };
      }
    });

    setSelectedForSwap(null);
    setDraggedItem(null);
    setDragOverTarget(null);
  };

  // Toggle chemistry link manually and save synergy learning
  const handleToggleLink = async (link: ChemLink) => {
    if (!isAdmin) return;
    const nextType: 'green' | 'yellow' | 'red' =
      link.type === 'green' ? 'yellow' : link.type === 'yellow' ? 'red' : 'green';

    setChemOverrides((prev) => ({ ...prev, [link.id]: nextType }));

    // Learn and persist synergy between the pair in Firestore
    const p1 = slotAssignments[link.from];
    const p2 = slotAssignments[link.to];
    if (p1 && p2) {
      const numericScore = nextType === 'green' ? 90 : nextType === 'yellow' ? 65 : 35;
      await updatePairSynergy(p1, p2, numericScore);
    }
  };

  const handleSetAllLinks = (type: 'green' | 'yellow' | 'red') => {
    if (!isAdmin) return;
    const overrides: Record<string, 'green' | 'yellow' | 'red'> = {};
    chemLinks.forEach((l) => {
      overrides[l.id] = type;
    });
    setChemOverrides(overrides);
  };

  // Squad Rating (OVR) - Includes Starters + Bench for true competitive balance
  const squadOvr = useMemo(() => {
    const allSquadIds = [
      ...Object.values(slotAssignments).filter((id): id is string => Boolean(id)),
      ...benchIds
    ];
    const activeCards = allSquadIds
      .map((id) => groupCards[id])
      .filter(Boolean);

    if (activeCards.length === 0) return 75;
    const sum = activeCards.reduce((acc, card) => acc + calculateOVR(card), 0);
    return Math.round(sum / activeCards.length);
  }, [slotAssignments, benchIds, groupCards]);

  // Squad Chemistry (0-100) - Purely based on tactical line chemistry (entrosamento das linhas)
  const squadChemistry = useMemo(() => {
    if (chemLinks.length === 0) return 100;
    const greenCount = chemLinks.filter((l) => l.type === 'green').length;
    const yellowCount = chemLinks.filter((l) => l.type === 'yellow').length;
    const redCount = chemLinks.filter((l) => l.type === 'red').length;

    const totalPoints = greenCount * 1.0 + yellowCount * 0.65 + redCount * 0.25;
    const maxPoints = chemLinks.length * 1.0;
    const score = (totalPoints / maxPoints) * 100;

    return Math.min(100, Math.max(10, Math.round(score)));
  }, [chemLinks]);

  return (
    <div className="w-full flex flex-col items-center space-y-6">
      {/* FIFA TOP HUD */}
      <div
        className={`w-full max-w-4xl border rounded-3xl p-4 sm:p-5 shadow-2xl relative overflow-hidden transition-all duration-500 ${
          isVinho
            ? 'bg-gradient-to-b from-[#2d0915] via-[#1c060d] to-[#120409] border-rose-500/40 shadow-rose-950/40'
            : 'bg-gradient-to-b from-[#0c2f49] via-[#082033] to-[#04121d] border-sky-400/40 shadow-sky-950/40'
        }`}
      >
        {/* Diamond Grid Pattern Accent */}
        <div
          className={`absolute top-0 right-0 w-64 h-full opacity-15 pointer-events-none ${
            isVinho
              ? 'bg-[radial-gradient(#f43f5e_1px,transparent_1px)] [background-size:12px_12px]'
              : 'bg-[radial-gradient(#38bdf8_1px,transparent_1px)] [background-size:12px_12px]'
          }`}
        />

        <div className="flex flex-wrap items-center justify-between gap-4 relative z-10">
          {/* Left: Squad Name & Badges */}
          <div className="flex items-center gap-3">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center border-2 shadow-lg ${
                isVinho
                  ? 'bg-rose-900/60 border-rose-400 text-rose-300'
                  : 'bg-sky-900/60 border-sky-400 text-sky-300'
              }`}
            >
              <Shield className="w-7 h-7 drop-shadow" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3
                  className={`font-display font-black text-xl sm:text-2xl tracking-wide ${
                    isVinho ? 'text-rose-200' : 'text-sky-200'
                  }`}
                >
                  {teamName}
                </h3>
                <span
                  className={`text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded border ${
                    isVinho
                      ? 'bg-rose-500/20 text-rose-300 border-rose-400/30'
                      : 'bg-sky-500/20 text-sky-300 border-sky-400/30'
                  }`}
                >
                  FIFA FUT7
                </span>
              </div>
              <div className="flex items-center gap-1 text-amber-400 mt-0.5">
                {[...Array(5)].map((_, i) => (
                  <Star
                    key={i}
                    className={`w-3.5 h-3.5 ${
                      i < Math.floor(squadOvr / 17)
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-stone-600'
                    }`}
                  />
                ))}
                <span className="text-xs font-bold text-stone-400 ml-1.5 font-display">
                  Escalação Tática
                </span>
              </div>
            </div>
          </div>

          {/* Center / Right: Rating & Chemistry Badges */}
          <div className="flex items-center gap-3 sm:gap-6">
            {/* Squad Rating */}
            <div className="flex flex-col items-center bg-black/50 px-3.5 py-1.5 rounded-2xl border border-white/10">
              <span className="text-[10px] font-black uppercase tracking-wider text-stone-400">
                Classificação
              </span>
              <div className="flex items-baseline gap-1">
                <span className="font-display text-2xl sm:text-3xl font-black text-amber-300 drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
                  {squadOvr}
                </span>
                <span className="text-xs font-bold text-stone-400">OVR</span>
              </div>
            </div>

            {/* Squad Chemistry */}
            <div className="flex flex-col items-center bg-black/50 px-3.5 py-1.5 rounded-2xl border border-white/10 relative">
              <span
                className={`text-[10px] font-black uppercase tracking-wider flex items-center gap-1 ${
                  isVinho ? 'text-rose-300' : 'text-sky-300'
                }`}
              >
                <Sparkles className="w-3 h-3" /> Entrosamento
              </span>
              <div className="flex items-baseline gap-1">
                <span
                  className={`font-display text-2xl sm:text-3xl font-black drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)] ${
                    squadChemistry >= 80
                      ? 'text-emerald-400'
                      : squadChemistry >= 60
                      ? 'text-amber-400'
                      : 'text-rose-400'
                  }`}
                >
                  {squadChemistry}
                </span>
                <span className="text-xs font-bold text-stone-400">/ 100</span>
              </div>
            </div>
          </div>
        </div>

        {/* Formation Picker Bar */}
        <div className="mt-4 pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase text-stone-400 flex items-center gap-1.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  isVinho ? 'bg-rose-400' : 'bg-sky-400'
                }`}
              />{' '}
              Formação FUT7:
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {Object.keys(FORMATIONS).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => onFormationChange(f)}
                  className={`px-3 py-1 rounded-xl text-xs font-black transition-all ${
                    formation === f
                      ? isVinho
                        ? 'bg-gradient-to-r from-rose-500 to-rose-700 text-white shadow-md scale-105 border border-rose-300'
                        : 'bg-gradient-to-r from-sky-400 to-blue-600 text-stone-950 shadow-md scale-105 border border-sky-200'
                      : 'bg-white/5 text-stone-400 hover:text-white hover:bg-white/10 border border-white/10'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {/* Quick Swap Hint */}
          <div className="text-[11px] font-bold text-stone-300 bg-white/5 border border-white/10 px-3 py-1 rounded-xl flex items-center gap-1.5">
            <Repeat className={`w-3.5 h-3.5 ${isLinkCreationMode ? 'text-stone-500' : 'text-amber-400'}`} />
            <span>
              {isLinkCreationMode
                ? 'Modo Puxar Linha ativo: Troca de posições pausada'
                : 'Arraste ou clique para trocar jogadores de posição (Ao Vivo)'}
            </span>
          </div>
        </div>
      </div>

      {/* ADMIN CONTROLS */}
      {isAdmin && (
        <div className="w-full max-w-4xl bg-stone-900/90 border border-stone-800 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3 shadow-lg">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-stone-300 flex items-center gap-1.5">
              <span>🎛️</span>
              <span>Entrosamento & Linhas (ADM):</span>
            </span>

            {/* PULL / CONNECT NEW LINE BUTTON */}
            <button
              type="button"
              onClick={() => {
                const nextMode = !isLinkCreationMode;
                setIsLinkCreationMode(nextMode);
                setLinkSourceSlotId(null);
                // ALWAYS cancel any pending player swap selection
                setSelectedForSwap(null);
                setDraggedItem(null);
                setDragOverTarget(null);
              }}
              className={`px-3 py-1 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 shadow cursor-pointer ${
                isLinkCreationMode
                  ? 'bg-amber-400 text-stone-950 ring-2 ring-amber-300 shadow-amber-400/40 animate-pulse'
                  : 'bg-white/10 hover:bg-white/20 text-amber-300 border border-amber-400/40'
              }`}
            >
              <span>{isLinkCreationMode ? '✓ Concluir / Sair do Modo Linha' : '+ Puxar Nova Linha'}</span>
            </button>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => handleSetAllLinks('green')}
              className="px-3 py-1 bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
              Tudo Verde
            </button>
            <button
              type="button"
              onClick={() => handleSetAllLinks('yellow')}
              className="px-3 py-1 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
              Tudo Laranja
            </button>
            <button
              type="button"
              onClick={() => handleSetAllLinks('red')}
              className="px-3 py-1 bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
              Tudo Vermelho
            </button>
            <button
              type="button"
              onClick={() => setChemOverrides({})}
              className="px-2.5 py-1 bg-white/5 hover:bg-white/10 text-stone-400 hover:text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
              title="Calcular automaticamente com IA"
            >
              <RefreshCw className="w-3 h-3" />
              Auto IA
            </button>
          </div>
        </div>
      )}

      {/* BANNER FOR PULLING / CONNECTING LINES */}
      {isLinkCreationMode && (
        <div className="w-full max-w-4xl bg-amber-500/20 border-2 border-amber-400 rounded-2xl p-3 flex items-center justify-between shadow-xl animate-fade-in">
          <div className="flex items-center gap-3">
            <span className="text-2xl animate-bounce">⚡</span>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs sm:text-sm font-black text-amber-200">
                  Modo Traçar Linha Ativo
                </span>
                <span className="px-2 py-0.5 rounded-full bg-red-600/90 text-white font-black text-[9px] uppercase tracking-wider shadow">
                  Troca de posições desativada
                </span>
              </div>
              <p className="text-[11px] text-amber-100 font-medium mt-0.5">
                {linkSourceSlotId ? (
                  <>
                    Origem selecionada:{' '}
                    <strong className="text-white underline">
                      {groupMembers[slotAssignments[linkSourceSlotId] || '']?.nick ||
                        linkSourceSlotId}
                    </strong>
                    . Agora clique na <strong className="text-white">2ª posição</strong> para conectar a linha!
                  </>
                ) : (
                  'Clique no 1º jogador e em seguida no 2º jogador no campo para traçar a linha de conexão.'
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setIsLinkCreationMode(false);
              setLinkSourceSlotId(null);
              setSelectedForSwap(null);
            }}
            className="px-3.5 py-1.5 bg-amber-400 hover:bg-amber-300 text-stone-950 font-black text-xs rounded-xl shadow cursor-pointer transition-all active:scale-95 shrink-0"
          >
            Concluir
          </button>
        </div>
      )}

      {/* SWAP BANNER WHEN A PLAYER IS SELECTED VIA TAP (ONLY WHEN NOT IN LINK CREATION MODE) */}
      {!isLinkCreationMode && selectedForSwap && (
        <div className="w-full max-w-4xl bg-amber-500/20 border-2 border-amber-400 rounded-2xl p-3 flex items-center justify-between animate-pulse">
          <div className="flex items-center gap-2">
            <Repeat className="w-5 h-5 text-amber-400 animate-spin" />
            <span className="text-xs sm:text-sm font-black text-amber-200">
              Jogador selecionado: clique em outra posição no campo ou no banco para trocar de lugar!
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSelectedForSwap(null)}
            className="px-3 py-1 bg-amber-400 text-stone-950 font-black text-xs rounded-xl cursor-pointer"
          >
            Cancelar
          </button>
        </div>
      )}

      {/* THE PITCH WITH THEMED GRASS BACKGROUND & STADIUM FLOODLIGHTS */}
      <div className="w-full max-w-4xl [perspective:1400px]">
        <div
          style={{ transform: 'rotateX(2deg) translateZ(0)' }}
          className={`relative w-full aspect-[16/17] sm:aspect-[16/15] md:aspect-[16/14] rounded-3xl overflow-hidden border-4 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.95)] select-none transition-all duration-700 transform-gpu ${
            isVinho
              ? 'border-rose-400/80 shadow-rose-950/60'
              : 'border-sky-300/80 shadow-sky-950/60'
          }`}
        >
          {/* CUSTOM COLOR PITCH BACKGROUND: Vinho for Team A, Light Blue for Team B */}
          <div
            className={`absolute inset-0 w-full h-full transition-all duration-700 ${
              isVinho
                ? 'bg-gradient-to-b from-[#2a0813] via-[#480d1e] to-[#22060f]'
                : 'bg-gradient-to-b from-[#0c314d] via-[#0369a1] to-[#082f49]'
            }`}
            style={{
              backgroundImage: isVinho
                ? `
                  radial-gradient(ellipse at 50% 35%, rgba(244,63,94,0.32) 0%, rgba(0,0,0,0.65) 100%),
                  repeating-linear-gradient(0deg, rgba(0,0,0,0.22) 0px, rgba(0,0,0,0.22) 48px, transparent 48px, transparent 96px)
                `
                : `
                  radial-gradient(ellipse at 50% 35%, rgba(56,189,248,0.38) 0%, rgba(0,0,0,0.65) 100%),
                  repeating-linear-gradient(0deg, rgba(0,0,0,0.22) 0px, rgba(0,0,0,0.22) 48px, transparent 48px, transparent 96px)
                `
            }}
          />

          {/* Micro Turf Grain Overlay */}
          <div
            className="absolute inset-0 opacity-[0.12] pointer-events-none mix-blend-overlay"
            style={{
              backgroundImage: `radial-gradient(#ffffff 1px, transparent 1px), radial-gradient(#ffffff 1px, transparent 1px)`,
              backgroundSize: '16px 16px',
              backgroundPosition: '0 0, 8px 8px'
            }}
          />

          {/* Stadium Spotlights: Top-Left & Top-Right */}
          <div
            className="absolute -top-10 -left-10 w-80 h-80 pointer-events-none z-10 opacity-70 mix-blend-screen"
            style={{
              background: 'radial-gradient(circle at 20% 20%, rgba(255,255,255,0.4) 0%, rgba(186,230,253,0.25) 30%, transparent 70%)'
            }}
          />
          <div
            className="absolute -top-10 -right-10 w-80 h-80 pointer-events-none z-10 opacity-70 mix-blend-screen"
            style={{
              background: 'radial-gradient(circle at 80% 20%, rgba(255,255,255,0.4) 0%, rgba(186,230,253,0.25) 30%, transparent 70%)'
            }}
          />

          {/* Stadium Corner Floodlight Fixtures Graphic */}
          <div className="absolute top-2 left-2 z-20 pointer-events-none flex gap-1 p-1 bg-stone-900/90 rounded-lg border border-white/20 shadow-lg opacity-75">
            <span className="w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_8px_#ffffff]" />
            <span className="w-1.5 h-1.5 rounded-full bg-sky-200 shadow-[0_0_8px_#38bdf8]" />
            <span className="w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_8px_#ffffff]" />
          </div>
          <div className="absolute top-2 right-2 z-20 pointer-events-none flex gap-1 p-1 bg-stone-900/90 rounded-lg border border-white/20 shadow-lg opacity-75">
            <span className="w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_8px_#ffffff]" />
            <span className="w-1.5 h-1.5 rounded-full bg-sky-200 shadow-[0_0_8px_#38bdf8]" />
            <span className="w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_8px_#ffffff]" />
          </div>

          {/* Stadium Perimeter Night Vignette */}
          <div
            className="absolute inset-0 pointer-events-none z-10"
            style={{
              background: 'radial-gradient(ellipse at 50% 50%, transparent 50%, rgba(0,0,0,0.65) 100%)'
            }}
          />

          {/* Pitch Lines */}
          <div
            className={`absolute inset-4 sm:inset-6 border-2 rounded-2xl pointer-events-none transition-colors duration-500 z-10 ${
              isVinho ? 'border-rose-200/80' : 'border-sky-100/90'
            }`}
          />

        {/* Center Line & Circle */}
        <div
          className={`absolute left-0 right-0 top-1/2 -translate-y-1/2 h-0.5 pointer-events-none ${
            isVinho ? 'bg-rose-200/80' : 'bg-sky-100/90'
          }`}
        />
        <div
          className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-32 sm:w-44 h-32 sm:h-44 rounded-full border-2 pointer-events-none ${
            isVinho ? 'border-rose-200/80' : 'border-sky-100/90'
          }`}
        />
        <div
          className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-3 h-3 rounded-full pointer-events-none ${
            isVinho ? 'bg-rose-200' : 'bg-sky-100'
          }`}
        />

        {/* Top Penalty Area */}
        <div
          className={`absolute left-1/2 top-4 sm:top-6 -translate-x-1/2 w-56 sm:w-72 h-24 sm:h-32 border-b-2 border-x-2 pointer-events-none ${
            isVinho ? 'border-rose-200/80' : 'border-sky-100/90'
          }`}
        />
        <div
          className={`absolute left-1/2 top-4 sm:top-6 -translate-x-1/2 w-28 sm:w-36 h-10 sm:h-14 border-b-2 border-x-2 pointer-events-none ${
            isVinho ? 'border-rose-200/80' : 'border-sky-100/90'
          }`}
        />

        {/* Bottom Penalty Area (Goalkeeper Box) */}
        <div
          className={`absolute left-1/2 bottom-4 sm:bottom-6 -translate-x-1/2 w-56 sm:w-72 h-24 sm:h-32 border-t-2 border-x-2 pointer-events-none ${
            isVinho ? 'border-rose-200/80' : 'border-sky-100/90'
          }`}
        />
        <div
          className={`absolute left-1/2 bottom-4 sm:bottom-6 -translate-x-1/2 w-28 sm:w-36 h-10 sm:h-14 border-t-2 border-x-2 pointer-events-none ${
            isVinho ? 'border-rose-200/80' : 'border-sky-100/90'
          }`}
        />

        {/* SVG CHEMISTRY LINES OVERLAY */}
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none z-10"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <filter id="chemGreenGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="0" stdDeviation="4" floodColor="#22c55e" floodOpacity="0.9" />
            </filter>
            <filter id="chemYellowGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="0" stdDeviation="4" floodColor="#eab308" floodOpacity="0.9" />
            </filter>
            <filter id="chemRedGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="0" stdDeviation="4" floodColor="#ef4444" floodOpacity="0.9" />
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
                ? 'url(#chemGreenGlow)'
                : link.type === 'yellow'
                ? 'url(#chemYellowGlow)'
                : 'url(#chemRedGlow)';

            return (
              <g key={link.id} className="pointer-events-auto cursor-pointer">
                {/* Thick clickable hit area */}
                <line
                  x1={`${fromSlot.x}%`}
                  y1={`${fromSlot.y}%`}
                  x2={`${toSlot.x}%`}
                  y2={`${toSlot.y}%`}
                  stroke="transparent"
                  strokeWidth="28"
                  onClick={() => {
                    if (isAdmin) {
                      setSelectedLinkForEdit(link);
                    } else {
                      handleToggleLink(link);
                    }
                  }}
                />
                {/* Neon Chemistry Line */}
                <line
                  x1={`${fromSlot.x}%`}
                  y1={`${fromSlot.y}%`}
                  x2={`${toSlot.x}%`}
                  y2={`${toSlot.y}%`}
                  stroke={strokeColor}
                  strokeWidth={link.type === 'green' ? '5' : '3.5'}
                  strokeLinecap="round"
                  filter={filterId}
                  className="transition-all duration-300 hover:stroke-white"
                  onClick={() => {
                    if (isAdmin) {
                      setSelectedLinkForEdit(link);
                    } else {
                      handleToggleLink(link);
                    }
                  }}
                />
              </g>
            );
          })}
        </svg>

        {/* TACTICAL PLAYER CARDS ON PITCH SLOTS */}
        {slots.map((slot) => {
          const playerId = slotAssignments[slot.id];
          const card = playerId ? groupCards[playerId] : null;
          const user = playerId ? groupMembers[playerId] : null;
          const ovr = card ? calculateOVR(card) : null;
          const tier = card ? getCardTier(card) : 'gold';

          const isDraggingThis = draggedItem?.location === 'pitch' && draggedItem?.id === slot.id;
          const isTargetHovered = dragOverTarget?.location === 'pitch' && dragOverTarget?.id === slot.id;
          const isSelected = selectedForSwap?.location === 'pitch' && selectedForSwap?.id === slot.id;
          const isLinkSource = linkSourceSlotId === slot.id;

          const currentItem: DragItem = {
            location: 'pitch',
            id: slot.id,
            playerId: playerId || null
          };

          return (
            <div
              key={slot.id}
              style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center"
              onDragOver={(e) => {
                if (isLinkCreationMode) return;
                e.preventDefault();
                setDragOverTarget(currentItem);
              }}
              onDragLeave={() => {
                if (dragOverTarget?.id === slot.id) setDragOverTarget(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (isLinkCreationMode) return;
                if (draggedItem) {
                  handleExecuteSwap(draggedItem, currentItem);
                }
              }}
            >
              {/* 3D Physical Contact Ground Shadow (Fincada no Gramado) */}
              <div
                className={`absolute -bottom-2.5 left-1/2 -translate-x-1/2 pointer-events-none rounded-[100%] transition-all duration-300 ${
                  isDraggingThis
                    ? 'w-12 h-2.5 bg-black/35 blur-[6px] scale-90 translate-y-3'
                    : isSelected
                    ? 'w-24 h-4.5 bg-amber-950/90 blur-[4px] scale-110'
                    : 'w-20 sm:w-24 h-3.5 bg-black/85 blur-[3.5px] scale-y-60 group-hover:scale-105 group-hover:blur-[5px]'
                }`}
              />
              {/* Directional Stadium Light Drop Shadow */}
              <div
                className={`absolute -bottom-1 left-1/2 -translate-x-1/2 w-16 sm:w-20 h-2 bg-emerald-950/90 rounded-full blur-[2px] pointer-events-none transition-all duration-300 ${
                  isDraggingThis ? 'opacity-20' : 'opacity-80'
                }`}
              />

              {/* Pitch Card Container with Drag & Drop */}
              <div
                draggable={Boolean(playerId) && !isLinkCreationMode}
                onDragStart={(e) => {
                  if (isLinkCreationMode) {
                    e.preventDefault();
                    return;
                  }
                  setDraggedItem(currentItem);
                  e.dataTransfer.setData('text/plain', slot.id);
                }}
                onDragEnd={() => {
                  setDraggedItem(null);
                  setDragOverTarget(null);
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (isLinkCreationMode) {
                    // LINK CREATION: POSITION SWAPPING IS STRICTLY DISABLED
                    if (!linkSourceSlotId) {
                      setLinkSourceSlotId(slot.id);
                    } else if (linkSourceSlotId === slot.id) {
                      setLinkSourceSlotId(null);
                    } else {
                      handleConnectSlots(linkSourceSlotId, slot.id);
                    }
                    return;
                  }
                  if (selectedForSwap) {
                    handleExecuteSwap(selectedForSwap, currentItem);
                  } else if (playerId) {
                    // Quick select for tap-to-swap or view
                    setSelectedForSwap(currentItem);
                  }
                }}
                onDoubleClick={() => {
                  if (!isLinkCreationMode && playerId) setInspectedPlayerId(playerId);
                }}
                className={`relative transition-all duration-300 transform group ${
                  isLinkCreationMode
                    ? isLinkSource
                      ? 'ring-4 ring-amber-400 scale-110 z-30 shadow-2xl cursor-pointer animate-pulse'
                      : 'hover:scale-105 cursor-pointer ring-2 ring-amber-400/30 hover:ring-amber-400'
                    : isSelected
                    ? 'ring-4 ring-amber-400 scale-110 z-30 shadow-2xl cursor-grab active:cursor-grabbing'
                    : isTargetHovered
                    ? 'ring-4 ring-sky-400 scale-115 z-30 cursor-grab active:cursor-grabbing'
                    : isDraggingThis
                    ? 'opacity-40 scale-95 cursor-grabbing'
                    : 'cursor-grab active:cursor-grabbing hover:scale-110'
                }`}
              >
                {/* Link Mode Indicator badge */}
                {isLinkCreationMode && (
                  <div
                    className={`absolute -top-3.5 z-50 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider shadow-lg pointer-events-none whitespace-nowrap ${
                      isLinkSource
                        ? 'bg-amber-400 text-stone-950 ring-2 ring-amber-200 animate-bounce'
                        : 'bg-stone-900/95 text-amber-300 border border-amber-400/50'
                    }`}
                  >
                    {isLinkSource ? 'Origem ⚡' : 'Clique para Ligar'}
                  </div>
                )}
                {card ? (
                  /* Authentic Scaled FIFA Card on Pitch */
                  <div
                    className={`fut-mini-shield-cut w-20 sm:w-24 md:w-28 p-1 sm:p-1.5 shadow-2xl border-2 flex flex-col items-center relative overflow-hidden transition-all filter drop-shadow-[0_8px_16px_rgba(0,0,0,0.8)] ${
                      tier === 'bronze'
                        ? 'bg-gradient-to-br from-[#8d5b4c] via-[#5c3a30] to-[#3a221b] text-amber-100 border-[#a87463]'
                        : tier === 'silver'
                        ? 'bg-gradient-to-br from-[#e2e8f0] via-[#cbd5e1] to-[#94a3b8] text-slate-900 border-[#cbd5e1]'
                        : tier === 'gold'
                        ? 'bg-gradient-to-br from-[#fef08a] via-[#eab308] to-[#ca8a04] text-amber-950 border-[#fde047]'
                        : tier === 'elite'
                        ? 'bg-gradient-to-br from-[#fde68a] via-[#d4af37] to-[#78350f] text-amber-950 border-[#fef08a]'
                        : tier === 'icon'
                        ? 'bg-gradient-to-br from-[#ffffff] via-[#f8fafc] to-[#e2e8f0] text-amber-950 border-[#eab308]'
                        : tier === 'totw'
                        ? 'bg-gradient-to-br from-[#1c1917] via-[#0c0a09] to-[#000000] text-amber-300 border-[#d97706]'
                        : tier === 'totm'
                        ? 'bg-gradient-to-br from-[#021815] via-[#030c10] to-[#010406] text-[#00f5b8] border-[#00f5b8]'
                        : tier === 'surprise'
                        ? 'bg-gradient-to-br from-[#2a084c] via-[#17042a] to-[#0c0116] text-fuchsia-200 border-[#d946ef]'
                        : 'bg-gradient-to-br from-[#460913] via-[#2e050c] to-[#190206] text-amber-200 border-[#d4af37]'
                    }`}
                  >
                    {/* Holographic Foil Spectrum Sheen */}
                    <div className="holographic-foil-spectrum absolute inset-0 pointer-events-none z-15 opacity-0 group-hover:opacity-75 transition-opacity duration-300" />
                    <div className="holographic-prismatic-sheen absolute inset-0 pointer-events-none z-15 opacity-0 group-hover:opacity-85 transition-opacity duration-300" />

                    {/* Top Row: OVR + POS + Flag & Photo */}
                    <div className="w-full flex items-start justify-between relative z-10">
                      {/* Left: OVR, POS, Flag */}
                      <div className="flex flex-col items-center leading-none">
                        <span className="font-display font-black text-sm sm:text-base md:text-lg drop-shadow-sm">
                          {ovr}
                        </span>
                        <div
                          className={`px-1 py-0.2 rounded-[3px] mt-0.5 shadow-xs ${
                            tier === 'totm'
                              ? 'metallic-badge-totm text-stone-950'
                              : tier === 'silver' || tier === 'motm' || tier === 'surprise'
                              ? 'metallic-badge-platinum text-slate-900'
                              : tier === 'bronze'
                              ? 'metallic-badge-bronze text-amber-950'
                              : 'metallic-badge-gold text-amber-950'
                          }`}
                        >
                          <span className="text-[8px] sm:text-[9px] font-black uppercase tracking-wider">
                            {card.isGK ? 'GOL' : card.position}
                          </span>
                        </div>
                        {/* Nation Flag with Metallic Border */}
                        <div
                          className={`p-0.5 rounded-[3px] shadow-xs mt-0.5 ${
                            tier === 'totm'
                              ? 'metallic-badge-totm'
                              : tier === 'silver' || tier === 'motm' || tier === 'surprise'
                              ? 'metallic-badge-platinum'
                              : tier === 'bronze'
                              ? 'metallic-badge-bronze'
                              : 'metallic-badge-gold'
                          }`}
                        >
                          <div className="w-3.5 h-2.5 sm:w-4.5 sm:h-3 rounded-[1px] overflow-hidden">
                            <img
                              src={`https://flagcdn.com/w40/${(card.nationality || 'br').toLowerCase()}.png`}
                              alt="flag"
                              className="w-full h-full object-cover"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Right: Player Cutout Photo with Metallic Bezel */}
                      <div
                        className={`w-10 h-10 sm:w-13 sm:h-13 md:w-15 md:h-15 rounded-full overflow-hidden p-0.5 shadow-md ${
                          tier === 'totm'
                            ? 'metallic-badge-totm'
                            : tier === 'silver' || tier === 'motm' || tier === 'surprise'
                            ? 'metallic-badge-platinum'
                            : tier === 'bronze'
                            ? 'metallic-badge-bronze'
                            : 'metallic-badge-gold'
                        }`}
                      >
                        <div className="w-full h-full rounded-full overflow-hidden bg-black/40">
                          <img
                            src={
                              card.photo ||
                              user?.photo ||
                              `https://api.dicebear.com/7.x/thumbs/svg?seed=${user?.nick || 'Player'}`
                            }
                            alt={user?.nick || 'Player'}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Player Nickname */}
                    <span className="font-display font-black text-[10px] sm:text-xs truncate max-w-full text-center mt-0.5 tracking-tight font-sans">
                      {user?.nick || user?.name || 'Jogador'}
                    </span>

                    {/* Mini Attributes Grid */}
                    <div className="w-full grid grid-cols-2 gap-x-1 text-[7px] sm:text-[8px] font-black border-t border-current/20 pt-0.5 mt-0.5 leading-tight opacity-90">
                      {card.isGK ? (
                        <>
                          <div className="flex justify-between"><span>DIV</span><span>{card.gkAttrs?.DIV || 70}</span></div>
                          <div className="flex justify-between"><span>REF</span><span>{card.gkAttrs?.REF || 70}</span></div>
                          <div className="flex justify-between"><span>HAN</span><span>{card.gkAttrs?.HAN || 70}</span></div>
                          <div className="flex justify-between"><span>POS</span><span>{card.gkAttrs?.POS || 70}</span></div>
                        </>
                      ) : (
                        <>
                          <div className="flex justify-between"><span>PAC</span><span>{card.attrs?.PAC || 70}</span></div>
                          <div className="flex justify-between"><span>CON</span><span>{card.attrs?.CON || card.attrs?.DRI || 70}</span></div>
                          <div className="flex justify-between"><span>SHO</span><span>{card.attrs?.SHO || 70}</span></div>
                          <div className="flex justify-between"><span>DEF</span><span>{card.attrs?.DEF || 70}</span></div>
                          <div className="flex justify-between"><span>PAS</span><span>{card.attrs?.PAS || 70}</span></div>
                          <div className="flex justify-between"><span>PHY</span><span>{card.attrs?.PHY || 70}</span></div>
                        </>
                      )}
                    </div>
                  </div>
                ) : (
                  /* Empty Slot */
                  <div className="w-18 h-22 sm:w-22 sm:h-26 rounded-2xl border-2 border-dashed border-white/60 bg-black/40 flex flex-col items-center justify-center p-2 text-white shadow-lg">
                    <span className="text-xs font-black font-display text-amber-300">{slot.pos}</span>
                    <span className="text-[9px] text-stone-300 font-bold mt-1">Vazio</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
        </div>
      </div>

      {/* SUBSTITUTES BENCH WITH DRAG & DROP SWAPPING */}
      <div
        className={`w-full max-w-4xl border rounded-3xl p-4 sm:p-5 shadow-2xl space-y-3 ${
          isVinho
            ? 'bg-gradient-to-b from-[#2d0915] via-[#1c060d] to-[#120409] border-rose-500/40 shadow-rose-950/40'
            : 'bg-gradient-to-b from-[#0c2f49] via-[#082033] to-[#04121d] border-sky-400/40 shadow-sky-950/40'
        }`}
      >
        <div className="flex items-center justify-between pb-2 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Users
              className={`w-4 h-4 ${isVinho ? 'text-rose-400' : 'text-sky-400'}`}
            />
            <h4 className="font-display font-black text-sm sm:text-base text-stone-200 uppercase tracking-wider">
              Banco de Reservas — {teamName} ({benchIds.length})
            </h4>
          </div>
          <span className="text-xs font-bold text-stone-400">
            Arraste para o campo para substituir
          </span>
        </div>

        {benchIds.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3 pt-2">
            {benchIds.map((pId, idx) => {
              const card = groupCards[pId];
              const user = groupMembers[pId];
              if (!card) return null;
              const ovr = calculateOVR(card);
              const tier = getCardTier(card);

              const currentBenchItem: DragItem = {
                location: 'bench',
                id: pId,
                playerId: pId
              };

              const isDraggingThis =
                draggedItem?.location === 'bench' && draggedItem?.id === pId;
              const isTargetHovered =
                dragOverTarget?.location === 'bench' && dragOverTarget?.id === pId;
              const isSelected =
                selectedForSwap?.location === 'bench' && selectedForSwap?.id === pId;

              return (
                <div
                  key={pId}
                  draggable={!isLinkCreationMode}
                  onDragStart={(e) => {
                    if (isLinkCreationMode) {
                      e.preventDefault();
                      return;
                    }
                    setDraggedItem(currentBenchItem);
                    e.dataTransfer.setData('text/plain', pId);
                  }}
                  onDragEnd={() => {
                    setDraggedItem(null);
                    setDragOverTarget(null);
                  }}
                  onDragOver={(e) => {
                    if (isLinkCreationMode) return;
                    e.preventDefault();
                    setDragOverTarget(currentBenchItem);
                  }}
                  onDragLeave={() => {
                    if (dragOverTarget?.id === pId) setDragOverTarget(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (isLinkCreationMode) return;
                    if (draggedItem) {
                      handleExecuteSwap(draggedItem, currentBenchItem);
                    }
                  }}
                  onClick={() => {
                    if (isLinkCreationMode) return;
                    if (selectedForSwap) {
                      handleExecuteSwap(selectedForSwap, currentBenchItem);
                    } else {
                      setSelectedForSwap(currentBenchItem);
                    }
                  }}
                  onDoubleClick={() => {
                    if (!isLinkCreationMode) setInspectedPlayerId(pId);
                  }}
                  className={`flex flex-col items-center p-2 rounded-2xl border transition-all group ${
                    isLinkCreationMode
                      ? 'opacity-40 cursor-not-allowed bg-white/5 border-white/5'
                      : isSelected
                      ? 'bg-amber-400/20 border-amber-400 scale-105 ring-2 ring-amber-400 cursor-grab active:cursor-grabbing'
                      : isTargetHovered
                      ? 'bg-sky-400/20 border-sky-400 scale-105 cursor-grab active:cursor-grabbing'
                      : isDraggingThis
                      ? 'opacity-40 cursor-grabbing'
                      : 'bg-white/5 border-white/10 hover:border-amber-400/50 cursor-grab active:cursor-grabbing'
                  }`}
                >
                  <span className="text-[9px] font-black text-stone-400 uppercase mb-1">
                    RES {idx + 1}
                  </span>
                  <div
                    className={`relative w-12 h-12 rounded-full overflow-hidden border-2 shadow-md ${
                      isVinho ? 'border-rose-400/80' : 'border-sky-400/80'
                    }`}
                  >
                    <img
                      src={
                        card.photo ||
                        user?.photo ||
                        `https://api.dicebear.com/7.x/thumbs/svg?seed=${user?.nick || 'Player'}`
                      }
                      alt={user?.nick || 'Player'}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <span className="text-xs font-bold text-stone-200 mt-1.5 truncate max-w-[100px] text-center">
                    {user?.nick || user?.name || 'Jogador'}
                  </span>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span
                      className={`text-[10px] font-black font-display ${
                        isVinho ? 'text-rose-300' : 'text-sky-300'
                      }`}
                    >
                      OVR {ovr}
                    </span>
                    <span className="text-[9px] font-bold text-stone-400">
                      • {card.position}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-4 text-xs text-stone-400 font-medium">
            Nenhum jogador reserva neste elenco.
          </div>
        )}
      </div>

      {/* FULL FIFA CARD DETAIL MODAL */}
      {inspectedPlayerId && groupCards[inspectedPlayerId] && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
          onClick={() => setInspectedPlayerId(null)}
        >
          <div
            className="relative max-w-sm w-full flex flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            <FIFAcard
              card={groupCards[inspectedPlayerId]}
              user={groupMembers[inspectedPlayerId]}
              className="w-full max-w-[280px]"
            />
            <button
              type="button"
              onClick={() => setInspectedPlayerId(null)}
              className="mt-4 px-6 py-2 bg-white/10 hover:bg-white/20 text-white font-bold rounded-xl text-xs transition-all border border-white/20"
            >
              Fechar Visualização
            </button>
          </div>
        </div>
      )}

      {/* CHEMISTRY LINK DEGREE SELECTOR & DELETION MODAL */}
      {selectedLinkForEdit && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
          onClick={() => setSelectedLinkForEdit(null)}
        >
          <div
            className="bg-stone-900 border border-stone-700 rounded-3xl p-6 max-w-sm w-full shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-800 pb-3">
              <div className="flex items-center gap-2">
                <span className="text-xl">⚡</span>
                <h3 className="font-display font-black text-stone-100 text-base">
                  Ajustar Entrosamento
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLinkForEdit(null)}
                className="text-stone-400 hover:text-white text-xs font-bold"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-stone-300">
              Conexão entre as posições <strong className="text-amber-300">{selectedLinkForEdit.from}</strong> e <strong className="text-amber-300">{selectedLinkForEdit.to}</strong>:
            </p>

            <div className="space-y-2">
              <button
                type="button"
                onClick={async () => {
                  setChemOverrides((prev) => ({ ...prev, [selectedLinkForEdit.id]: 'green' }));
                  const p1 = slotAssignments[selectedLinkForEdit.from];
                  const p2 = slotAssignments[selectedLinkForEdit.to];
                  if (p1 && p2) await updatePairSynergy(p1, p2, 90);

                  updateDraftLineup((prev) => {
                    const field = isVinho ? 'chemLinksA' : 'chemLinksB';
                    const existing = prev[field] || [];
                    return {
                      ...prev,
                      [field]: [
                        ...existing.filter((l) => l.id !== selectedLinkForEdit.id),
                        {
                          id: selectedLinkForEdit.id,
                          from: selectedLinkForEdit.from,
                          to: selectedLinkForEdit.to,
                          type: 'green' as const
                        }
                      ]
                    };
                  });
                  setSelectedLinkForEdit(null);
                }}
                className="w-full flex items-center justify-between p-3 rounded-2xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 transition-all font-bold text-xs cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <span className="w-3.5 h-3.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#22c55e]" />
                  <span>Verde Ouro (Forte / Perfeito - 100%)</span>
                </div>
                {selectedLinkForEdit.type === 'green' && <Check className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={async () => {
                  setChemOverrides((prev) => ({ ...prev, [selectedLinkForEdit.id]: 'yellow' }));
                  const p1 = slotAssignments[selectedLinkForEdit.from];
                  const p2 = slotAssignments[selectedLinkForEdit.to];
                  if (p1 && p2) await updatePairSynergy(p1, p2, 65);

                  updateDraftLineup((prev) => {
                    const field = isVinho ? 'chemLinksA' : 'chemLinksB';
                    const existing = prev[field] || [];
                    return {
                      ...prev,
                      [field]: [
                        ...existing.filter((l) => l.id !== selectedLinkForEdit.id),
                        {
                          id: selectedLinkForEdit.id,
                          from: selectedLinkForEdit.from,
                          to: selectedLinkForEdit.to,
                          type: 'yellow' as const
                        }
                      ]
                    };
                  });
                  setSelectedLinkForEdit(null);
                }}
                className="w-full flex items-center justify-between p-3 rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 transition-all font-bold text-xs cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <span className="w-3.5 h-3.5 rounded-full bg-amber-400 shadow-[0_0_8px_#eab308]" />
                  <span>Laranja Médio (Neutro - 65%)</span>
                </div>
                {selectedLinkForEdit.type === 'yellow' && <Check className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={async () => {
                  setChemOverrides((prev) => ({ ...prev, [selectedLinkForEdit.id]: 'red' }));
                  const p1 = slotAssignments[selectedLinkForEdit.from];
                  const p2 = slotAssignments[selectedLinkForEdit.to];
                  if (p1 && p2) await updatePairSynergy(p1, p2, 35);

                  updateDraftLineup((prev) => {
                    const field = isVinho ? 'chemLinksA' : 'chemLinksB';
                    const existing = prev[field] || [];
                    return {
                      ...prev,
                      [field]: [
                        ...existing.filter((l) => l.id !== selectedLinkForEdit.id),
                        {
                          id: selectedLinkForEdit.id,
                          from: selectedLinkForEdit.from,
                          to: selectedLinkForEdit.to,
                          type: 'red' as const
                        }
                      ]
                    };
                  });
                  setSelectedLinkForEdit(null);
                }}
                className="w-full flex items-center justify-between p-3 rounded-2xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 transition-all font-bold text-xs cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <span className="w-3.5 h-3.5 rounded-full bg-rose-400 shadow-[0_0_8px_#ef4444]" />
                  <span>Vermelho Fraco (Baixo - 35%)</span>
                </div>
                {selectedLinkForEdit.type === 'red' && <Check className="w-4 h-4" />}
              </button>

              {/* REMOVE LINK OPTION */}
              <button
                type="button"
                onClick={() => {
                  setChemOverrides((prev) => ({ ...prev, [selectedLinkForEdit.id]: 'removed' as any }));
                  setActiveCustomLinks((prev) => prev.filter((l) => l.id !== selectedLinkForEdit.id));

                  updateDraftLineup((prev) => {
                    const field = isVinho ? 'chemLinksA' : 'chemLinksB';
                    const existing = prev[field] || [];
                    return {
                      ...prev,
                      [field]: existing.filter((l) => l.id !== selectedLinkForEdit.id)
                    };
                  });
                  setSelectedLinkForEdit(null);
                }}
                className="w-full flex items-center justify-center gap-2 p-3 rounded-2xl bg-stone-800 hover:bg-rose-950/60 border border-stone-700 hover:border-rose-500/50 text-rose-300 transition-all font-bold text-xs mt-3 cursor-pointer"
              >
                <span>🗑️</span>
                <span>Remover Linha de Entrosamento</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Feedback for Line Creation */}
      {lineCreationToast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[9999] px-4 py-2.5 rounded-2xl bg-amber-400 text-stone-950 font-display font-black text-xs uppercase tracking-wider shadow-2xl border border-white/40 flex items-center gap-2 animate-bounce">
          <span>{lineCreationToast}</span>
        </div>
      )}
    </div>
  );
};
