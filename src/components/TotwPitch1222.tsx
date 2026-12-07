import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useGroup } from '../context/GroupContext';
import { useAuth } from '../context/AuthContext';
import { isGroupOwner, isGroupAdmin } from '../utils/groupPermissions';
import { calculateOVR, TotwHistoryRecord, PlayerCard, createDefaultCard } from '../types';
import { FIFAcardComponent } from './FIFAcard';
import {
  getTotwFormation,
  isPlayerEligibleForTotwRole,
  determineRoleAndLabelFromCoords,
  calculateFormationIdFromSlots,
  TOTW_FORMATIONS,
  PINK_THRESHOLD_Y,
  GREEN_THRESHOLD_Y
} from '../data/totwFormations';
import {
  Trophy,
  Star,
  Sparkles,
  User,
  ArrowLeftRight,
  Check,
  X,
  RotateCcw,
  Move,
  Layers,
  ChevronDown,
  Shield,
  Lock,
  Eye
} from 'lucide-react';

interface TotwPitch1222Props {
  onCardClick?: (userId: string) => void;
  onGoToVoting?: () => void;
  compact?: boolean;
  totwRecord?: TotwHistoryRecord | null;
  isHistorical?: boolean;
}

export const TotwPitch1222: React.FC<TotwPitch1222Props> = ({
  onCardClick,
  onGoToVoting,
  totwRecord,
  isHistorical = false,
}) => {
  const {
    currentGroup,
    groupMembers,
    groupCards,
    matches,
    updateTotwSlot,
    swapTotwSlots,
    saveTotwCustomPositions,
    setTotwFormation
  } = useGroup();
  const { firebaseUser } = useAuth();

  const pitchRef = useRef<HTMLDivElement>(null);

  // Admin and permission flags - Edição e trocas estritamente reservadas para ADMs
  const isOwner = isGroupOwner(currentGroup, firebaseUser);
  const isModerator = isGroupAdmin(currentGroup, firebaseUser);
  const isAdmin = Boolean(isOwner || isModerator);
  const canEditSlots = isAdmin;
  const canDragPositions = isAdmin && !isHistorical;
  const canEditPitch = canDragPositions;

  const currentTotw = useMemo(() => {
    if (totwRecord !== undefined && totwRecord !== null) return totwRecord;
    if (currentGroup?.currentTotw) {
      const matchingHist = (currentGroup.totwHistory || []).find(
        (h) => h.round === currentGroup.currentTotw?.round
      );
      if (matchingHist) {
        return matchingHist;
      }
      return currentGroup.currentTotw;
    }
    if (currentGroup?.totwHistory && currentGroup.totwHistory.length > 0) {
      const sorted = [...currentGroup.totwHistory].sort((a, b) => (b.round || 0) - (a.round || 0));
      return sorted[0];
    }
    return null;
  }, [totwRecord, currentGroup?.currentTotw, currentGroup?.totwHistory]);

  const lineup = currentTotw?.lineup;
  const round = currentTotw?.round || currentGroup?.totwRound || 1;

  // Active formation and custom positions from group or historical record
  const rawFormationId = currentTotw?.formation || currentGroup?.totwFormation || '1-2-2-2';
  const customPositions =
    (!isHistorical && currentGroup?.totwCustomPositions)
      ? currentGroup.totwCustomPositions
      : lineup?.customPositions || currentGroup?.totwCustomPositions;

  const formationDef = getTotwFormation(rawFormationId, customPositions);

  // Official matches list
  const officialMatches = useMemo(() => {
    return (matches || []).filter((m) => !m.isImprovised && m.matchType !== 'improvised');
  }, [matches]);

  // Linked match for this round or latest finished official match
  const linkedMatch = useMemo(() => {
    if (!officialMatches || officialMatches.length === 0) return null;
    const matchForRound = officialMatches.find((m) => m.totwRound === round || m.matchNumber === round);
    if (matchForRound) return matchForRound;

    // Chronologically latest official match
    const sorted = [...officialMatches].sort((a, b) => {
      const timeA = a.createdAt || (a.date ? new Date(a.date).getTime() : 0);
      const timeB = b.createdAt || (b.date ? new Date(b.date).getTime() : 0);
      return timeB - timeA;
    });
    return sorted[0] || null;
  }, [officialMatches, round]);

  // ONLY athletes who participated in the last match
  const matchParticipants = useMemo(() => {
    if (!linkedMatch) {
      return currentGroup?.weeklyRsvpIds && currentGroup.weeklyRsvpIds.length > 0
        ? currentGroup.weeklyRsvpIds.filter((id) => Boolean(groupMembers[id]))
        : [];
    }
    const rawIds = [
      ...(linkedMatch.teamA || []),
      ...(linkedMatch.teamB || []),
      ...(linkedMatch.bench || []),
      ...(linkedMatch.events || []).map((e) => e.userId)
    ];
    return Array.from(new Set(rawIds)).filter((id): id is string => Boolean(id && groupMembers[id]));
  }, [linkedMatch, currentGroup?.weeklyRsvpIds, groupMembers]);

  // Sorted participants for clear selection
  const sortedParticipants = useMemo(() => {
    return [...matchParticipants].sort((a, b) => {
      const nameA = (groupMembers[a]?.nick || groupMembers[a]?.name || '').toLowerCase();
      const nameB = (groupMembers[b]?.nick || groupMembers[b]?.name || '').toLowerCase();
      return nameA.localeCompare(nameB);
    });
  }, [matchParticipants, groupMembers]);

  // Local state for dragging and custom slot coordinates
  const [localSlots, setLocalSlots] = useState<Array<{
    id: string;
    role: 'GOL' | 'DEF' | 'MEI' | 'ATA';
    label: string;
    x: number;
    y: number;
    userId?: string;
  }>>([]);

  const [draggingSlotId, setDraggingSlotId] = useState<string | null>(null);
  const [showPresetMenu, setShowPresetMenu] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);

  // Quick slot substitute modal
  const [editingSlot, setEditingSlot] = useState<{
    key: string;
    role: string;
    label: string;
    currentUserId?: string;
  } | null>(null);
  const [selectedReplacementId, setSelectedReplacementId] = useState<string>('');
  const [savingSlot, setSavingSlot] = useState(false);

  // Sync slots from formation definition and group data
  useEffect(() => {
    if (!currentGroup) return;

    // Track assigned users
    const totwVotes = currentGroup.totwVotes || {};
    const voteCounts: Record<string, number> = {};
    Object.values(totwVotes).forEach((v) => {
      if (v.slots) {
        Object.values(v.slots).forEach((pId) => {
          if (pId) voteCounts[pId] = (voteCounts[pId] || 0) + 1;
        });
      } else {
        [v.gol, v.def1, v.def2, v.def3, v.def4, v.mei1, v.mei2, v.mei3, v.mei4, v.ata1, v.ata2, v.ata3].forEach(
          (pId) => {
            if (pId) voteCounts[pId] = (voteCounts[pId] || 0) + 1;
          }
        );
      }
    });

    const memberIds = currentGroup.memberIds || [];
    const rotatingGkList = currentGroup.rotatingGkUserIds || [];
    const previewUsedIds = new Set<string>();

    if (lineup?.slots) {
      Object.values(lineup.slots).forEach((id: any) => {
        if (id && typeof id === 'string' && groupMembers[id]) previewUsedIds.add(id);
      });
    }

    const targetFormationSlots = formationDef.slots.slice(0, 7);
    const mapped = targetFormationSlots.map((s, sIdx) => {
      let assignedUserId = lineup?.slots?.[s.id] ?? (lineup as any)?.[s.id] ?? undefined;

      // Fallback for historical records with winners array
      if ((!assignedUserId || !groupMembers[assignedUserId]) && currentTotw?.winners && currentTotw.winners[sIdx]) {
        assignedUserId = currentTotw.winners[sIdx];
      }

      if (!assignedUserId || !groupMembers[assignedUserId]) {
        const unassignedWinner = (currentTotw?.winners || []).find(
          (wId: string) => !previewUsedIds.has(wId) && groupMembers[wId]
        );
        if (unassignedWinner) {
          assignedUserId = unassignedWinner;
          previewUsedIds.add(assignedUserId);
        } else if (!isHistorical) {
          const eligiblePool = matchParticipants.length > 0 ? matchParticipants : memberIds;
          const candidates = eligiblePool
            .filter(
              (id) =>
                !previewUsedIds.has(id) &&
                isPlayerEligibleForTotwRole(groupCards[id], s.role, rotatingGkList.includes(id))
            )
            .sort((a, b) => (voteCounts[b] || 0) - (voteCounts[a] || 0));

          if (candidates.length > 0) {
            assignedUserId = candidates[0];
            previewUsedIds.add(assignedUserId);
          } else {
            const fallback = eligiblePool
              .filter((id) => !previewUsedIds.has(id))
              .sort((a, b) => (voteCounts[b] || 0) - (voteCounts[a] || 0));
            if (fallback.length > 0) {
              assignedUserId = fallback[0];
              previewUsedIds.add(assignedUserId);
            }
          }
        }
      } else {
        previewUsedIds.add(assignedUserId);
      }

      // Check if there is a custom position stored
      const custom = customPositions?.[s.id];
      const posX = custom ? custom.x : s.x;
      const posY = custom ? custom.y : s.y;
      const computed = determineRoleAndLabelFromCoords(s.id, posX, posY);

      return {
        id: s.id,
        role: computed.role,
        label: custom?.label || computed.label,
        x: posX,
        y: posY,
        userId: assignedUserId
      };
    });

    setLocalSlots(mapped.slice(0, 7));
  }, [currentGroup, rawFormationId, customPositions, groupMembers, groupCards, lineup, isHistorical, currentTotw, matchParticipants]);

  // Tap-to-swap state for interactive slot switching
  const [selectedSlotForSwap, setSelectedSlotForSwap] = useState<string | null>(null);

  // Pointer start tracking to distinguish simple clicks/taps from actual dragging
  const pointerStartRef = useRef<{
    slotId: string;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);

  // Handle Dragging
  const handlePointerDown = (slotId: string, e: React.PointerEvent) => {
    if (!canEditPitch || !pitchRef.current) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    pointerStartRef.current = {
      slotId,
      startX: e.clientX,
      startY: e.clientY,
      moved: false
    };
  };

  const handlePointerMove = useCallback(
    (e: PointerEvent) => {
      if (!pointerStartRef.current || !pitchRef.current) return;
      const { startX, startY, slotId, moved } = pointerStartRef.current;
      const dist = Math.hypot(e.clientX - startX, e.clientY - startY);

      // Only engage dragging state if pointer moved more than 6px
      if (!moved) {
        if (dist > 6) {
          pointerStartRef.current.moved = true;
          setDraggingSlotId(slotId);
        } else {
          return;
        }
      }

      const rect = pitchRef.current.getBoundingClientRect();
      const rawX = ((e.clientX - rect.left) / rect.width) * 100;
      const rawY = ((e.clientY - rect.top) / rect.height) * 100;

      // Keep cards safely inside bounds (X: 10-90%, Y: 8-92%)
      const clampedX = Math.round(Math.max(10, Math.min(90, rawX)) * 10) / 10;
      const clampedY = Math.round(Math.max(8, Math.min(92, rawY)) * 10) / 10;

      setLocalSlots((prev) =>
        prev.map((slot) => {
          if (slot.id !== slotId) return slot;
          const computed = determineRoleAndLabelFromCoords(slot.id, clampedX, clampedY);
          return {
            ...slot,
            x: clampedX,
            y: clampedY,
            role: computed.role,
            label: computed.label
          };
        })
      );
    },
    []
  );

  const handlePointerUp = useCallback(async () => {
    const startData = pointerStartRef.current;
    pointerStartRef.current = null;
    setDraggingSlotId(null);

    // If it was just a tap/click, do NOT persist positions or trigger writes!
    if (!startData || !startData.moved) {
      return;
    }

    const finishedSlotId = startData.slotId;

    // Build custom positions dictionary (strictly 7 slots)
    const positionsMap: Record<string, { x: number; y: number; role: 'GOL' | 'DEF' | 'MEI' | 'ATA'; label: string }> = {};
    const targetSlots = localSlots.slice(0, 7);
    targetSlots.forEach((slot) => {
      positionsMap[slot.id] = {
        x: slot.x,
        y: slot.y,
        role: slot.role,
        label: slot.label
      };
    });

    const dynamicFormation = calculateFormationIdFromSlots(targetSlots);

    try {
      await saveTotwCustomPositions(positionsMap, dynamicFormation, round);
      const activeSlot = localSlots.find((s) => s.id === finishedSlotId);
      const roleName = activeSlot?.role === 'ATA' ? 'Atacante' : activeSlot?.role === 'DEF' ? 'Defensor' : activeSlot?.role === 'MEI' ? 'Meio-Campo' : 'Goleiro';
      setSaveToast(`Posição ajustada • ${roleName} (${dynamicFormation})`);
      setTimeout(() => setSaveToast(null), 3000);
    } catch (err) {
      console.error('Failed to persist TOTW card position:', err);
    }
  }, [localSlots, saveTotwCustomPositions, round]);

  useEffect(() => {
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [handlePointerMove, handlePointerUp]);

  // Direct Tap-to-Swap execution between two pitch slots
  const handleExecuteDirectSwap = async (slotIdA: string, slotIdB: string) => {
    const slotA = localSlots.find((s) => s.id === slotIdA);
    const slotB = localSlots.find((s) => s.id === slotIdB);
    if (!slotA || !slotB) return;

    const userA = slotA.userId;
    const userB = slotB.userId;

    // Snapshot of current slots BEFORE swap to avoid double inversion
    const fallbackSlotsSnapshot: Record<string, string> = {};
    localSlots.forEach((s) => {
      if (s.userId) fallbackSlotsSnapshot[s.id] = s.userId;
    });

    // Optimistically swap local slots immediately for zero latency
    setLocalSlots((prev) =>
      prev.map((s) => {
        if (s.id === slotIdA) return { ...s, userId: userB };
        if (s.id === slotIdB) return { ...s, userId: userA };
        return s;
      })
    );
    setSelectedSlotForSwap(null);

    const nameA = userA && groupMembers[userA] ? (groupMembers[userA].nick || groupMembers[userA].name) : slotA.label;
    const nameB = userB && groupMembers[userB] ? (groupMembers[userB].nick || groupMembers[userB].name) : slotB.label;

    setSaveToast(`🔄 ${nameA} e ${nameB} inverteram de posição na Rodada #${round}!`);
    setTimeout(() => setSaveToast(null), 3000);

    try {
      await swapTotwSlots(slotIdA, slotIdB, round, fallbackSlotsSnapshot);
    } catch (err) {
      console.error('Failed to swap slots:', err);
    }
  };

  // Handle Preset Formation Change
  const handleSelectPreset = async (presetId: string) => {
    setShowPresetMenu(false);
    try {
      await setTotwFormation(presetId, round);
      setSaveToast(`Formação alterada para ${presetId}`);
      setTimeout(() => setSaveToast(null), 2500);
    } catch (err) {
      console.error('Failed to set formation preset:', err);
    }
  };

  // Handle Reset Positions
  const handleResetPositions = async () => {
    setShowPresetMenu(false);
    try {
      await saveTotwCustomPositions(null, formationDef.id, round);
      setSaveToast(`Posições redefinidas para o padrão ${formationDef.id}`);
      setTimeout(() => setSaveToast(null), 2500);
    } catch (err) {
      console.error('Failed to reset positions:', err);
    }
  };

  const [replacementMode, setReplacementMode] = useState<'select' | 'swap'>('select');
  const [swapTargetSlotKey, setSwapTargetSlotKey] = useState<string>('');

  // Quick Substitute Handler - Exclusivo para ADMs
  const handleOpenSlotEdit = (slot: { id: string; role: string; label: string; userId?: string }) => {
    if (!canEditSlots) {
      if (slot.userId && onCardClick) {
        onCardClick(slot.userId);
      } else if (onGoToVoting) {
        onGoToVoting();
      }
      return;
    }

    setEditingSlot({
      key: slot.id,
      role: slot.role,
      label: slot.label,
      currentUserId: slot.userId
    });
    setSelectedReplacementId(slot.userId || '');
    setReplacementMode('select');
    const otherSlots = localSlots.filter((s) => s.id !== slot.id);
    setSwapTargetSlotKey(otherSlots[0]?.id || '');
  };

  const handleSaveSlotReplacement = async () => {
    if (!editingSlot || !canEditSlots) return;
    setSavingSlot(true);
    try {
      if (replacementMode === 'swap' && swapTargetSlotKey) {
        const slotA = localSlots.find((s) => s.id === editingSlot.key);
        const slotB = localSlots.find((s) => s.id === swapTargetSlotKey);
        const userA = slotA?.userId;
        const userB = slotB?.userId;

        // Snapshot of current slots BEFORE swap to avoid double inversion
        const fallbackSlotsSnapshot: Record<string, string> = {};
        localSlots.forEach((s) => {
          if (s.userId) fallbackSlotsSnapshot[s.id] = s.userId;
        });

        // Optimistically swap local slots immediately
        setLocalSlots((prev) =>
          prev.map((s) => {
            if (s.id === editingSlot.key) return { ...s, userId: userB };
            if (s.id === swapTargetSlotKey) return { ...s, userId: userA };
            return s;
          })
        );

        setEditingSlot(null);
        setSaveToast(`Posições invertidas na Rodada #${round} e atualizadas no Painel!`);
        setTimeout(() => setSaveToast(null), 3500);

        await swapTotwSlots(editingSlot.key, swapTargetSlotKey, round, fallbackSlotsSnapshot);
      } else if (selectedReplacementId) {
        // Optimistically update local slot immediately
        setLocalSlots((prev) =>
          prev.map((s) => {
            if (s.id === editingSlot.key) return { ...s, userId: selectedReplacementId };
            return s;
          })
        );

        const fallbackSlotsSnapshot: Record<string, string> = {};
        localSlots.forEach((s) => {
          if (s.userId) fallbackSlotsSnapshot[s.id] = s.userId;
        });
        fallbackSlotsSnapshot[editingSlot.key] = selectedReplacementId;

        setEditingSlot(null);
        setSaveToast(`Titular da Rodada #${round} atualizado e exibido no Painel!`);
        setTimeout(() => setSaveToast(null), 3500);

        await updateTotwSlot(editingSlot.key, selectedReplacementId, fallbackSlotsSnapshot, round);
      }
    } catch (err) {
      console.error('Failed to update TOTW slot:', err);
    } finally {
      setSavingSlot(false);
    }
  };

  if (!currentGroup) return null;

  const dynamicFormationTitle = calculateFormationIdFromSlots(localSlots);
  const defSlotsCount = localSlots.filter((s) => s.id !== 'gol' && s.role === 'DEF').length;
  const meiSlotsCount = localSlots.filter((s) => s.role === 'MEI').length;
  const ataSlotsCount = localSlots.filter((s) => s.role === 'ATA').length;

  return (
    <div className="w-full bg-gradient-to-b from-stone-950 via-stone-900 to-stone-950 border border-amber-500/30 rounded-3xl p-3.5 sm:p-5 shadow-2xl shadow-black/80 relative overflow-hidden flex flex-col">
      {/* Top Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-amber-500/20 mb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 p-0.5 shadow-lg shadow-amber-500/20 flex items-center justify-center shrink-0">
            <div className="w-full h-full bg-stone-950 rounded-[14px] flex items-center justify-center">
              <Trophy className="w-4 h-4 text-amber-400" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-display text-base sm:text-lg font-black uppercase tracking-wider text-amber-200">
                SELEÇÃO DA SEMANA • TOTW
              </h3>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/40 text-[11px] font-black text-amber-300">
                {dynamicFormationTitle}
              </span>
            </div>
            <p className="text-[11px] text-stone-400 font-medium">
              {isHistorical
                ? `Edição Histórica • Rodada #${round} • Publicada em ${new Date(currentTotw?.publishedAt || Date.now()).toLocaleDateString('pt-BR')}`
                : currentTotw
                ? `Rodada #${round} • 7 Melhores do Racha (Oficial)`
                : 'Votação aberta para a seleção da semana'}
            </p>
          </div>
        </div>

        {/* Action Buttons & Admin Formation Toolbar */}
        <div className="flex items-center gap-2 flex-wrap justify-end">
          {isHistorical && (
            <span className="px-3 py-1.5 rounded-xl bg-amber-400/10 border border-amber-400/30 text-amber-300 font-bold text-xs flex items-center gap-1.5 shadow-sm">
              <Trophy className="w-3.5 h-3.5 text-amber-400" />
              <span>Edição Arquivada</span>
            </span>
          )}

          {isAdmin ? (
            <span className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-bold flex items-center gap-1.5 shadow-sm">
              <Shield className="w-3.5 h-3.5 text-amber-400" />
              <span>Modo ADM</span>
            </span>
          ) : (
            <span className="px-2.5 py-1.5 rounded-xl bg-stone-900 border border-stone-800 text-stone-400 text-xs font-medium flex items-center gap-1.5 shadow-sm" title="Apenas administradores podem editar e trocar os titulares da seleção">
              <Lock className="w-3.5 h-3.5 text-stone-500" />
              <span>Edição restrita a ADMs</span>
            </span>
          )}

          {canEditPitch && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowPresetMenu(!showPresetMenu)}
                className="px-3 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 border border-amber-400/40 text-amber-300 font-bold text-xs flex items-center gap-1.5 transition-all shadow-sm"
              >
                <Layers className="w-3.5 h-3.5 text-amber-400" />
                <span>Formações</span>
                <ChevronDown className="w-3 h-3 text-amber-400/70" />
              </button>

              {showPresetMenu && (
                <div className="absolute right-0 top-full mt-2 w-72 bg-stone-950 border border-amber-500/40 rounded-2xl p-2 shadow-2xl z-50 animate-scaleUp">
                  <div className="px-2.5 py-1.5 border-b border-white/10 mb-1 flex items-center justify-between">
                    <span className="text-[10px] font-mono font-bold uppercase text-amber-400">
                      Formações Padronizadas
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowPresetMenu(false)}
                      className="text-stone-400 hover:text-white text-xs"
                    >
                      ✕
                    </button>
                  </div>
                  <div className="max-h-60 overflow-y-auto space-y-1 pr-1 custom-scrollbar">
                    {Object.values(TOTW_FORMATIONS).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleSelectPreset(p.id)}
                        className={`w-full text-left p-2 rounded-xl text-xs transition-all flex items-center justify-between ${
                          p.id === dynamicFormationTitle
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40 font-bold'
                            : 'hover:bg-stone-900 text-stone-300'
                        }`}
                      >
                        <div>
                          <span className="font-display font-black block">{p.id}</span>
                          <span className="text-[10px] text-stone-400 block truncate">{p.name}</span>
                        </div>
                        <span className="text-[9px] font-mono text-amber-400/80 px-1.5 py-0.5 rounded bg-black/40">
                          {p.counts.DEF}D-{p.counts.MEI}M-{p.counts.ATA}A
                        </span>
                      </button>
                    ))}
                  </div>

                  <div className="pt-2 mt-1 border-t border-white/10">
                    <button
                      type="button"
                      onClick={handleResetPositions}
                      className="w-full py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-stone-300 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <RotateCcw className="w-3 h-3 text-amber-400" />
                      <span>Redefinir Posições Originais</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {onGoToVoting && (
            <button
              type="button"
              onClick={onGoToVoting}
              className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:brightness-110 text-stone-950 text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all active:scale-95 shadow-md shadow-amber-500/20"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Votar TOTW</span>
            </button>
          )}
        </div>
      </div>

      {/* Admin Interaction Banner / Toast */}
      {isAdmin && (
        <div className="mb-2.5 px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between text-xs text-amber-200">
          <div className="flex items-center gap-1.5 text-[11px]">
            <Shield className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>
              <strong>Painel ADM:</strong> Toque em dois titulares para inverter posições ou use o botão de troca.
            </span>
          </div>
          <div className="flex items-center gap-2 text-[10px] font-mono font-bold shrink-0">
            <span className="text-pink-400">Rosa: ATA</span>
            <span className="text-amber-400">Meio: MEI</span>
            <span className="text-emerald-400">Verde: DEF</span>
          </div>
        </div>
      )}

      {/* Active Swap Selection Banner */}
      {selectedSlotForSwap && (
        <div className="mb-3 bg-amber-500/20 border border-amber-500/50 rounded-2xl p-2.5 sm:p-3 text-xs font-bold text-amber-200 flex items-center justify-between gap-2 shadow-lg animate-pulse">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              {(() => {
                const s = localSlots.find((x) => x.id === selectedSlotForSwap);
                const u = s?.userId ? groupMembers[s.userId] : null;
                const pName = u ? (u.nick || u.name) : (s?.label || 'Titular');
                return `${pName} selecionado: clique em outro jogador para inverter de lugar!`;
              })()}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                const s = localSlots.find((x) => x.id === selectedSlotForSwap);
                if (s) handleOpenSlotEdit(s);
                setSelectedSlotForSwap(null);
              }}
              className="px-2.5 py-1 rounded-lg bg-amber-400 text-stone-950 font-black text-[11px] hover:bg-amber-300 transition-colors shadow"
            >
              Substituir por outro
            </button>
            <button
              type="button"
              onClick={() => setSelectedSlotForSwap(null)}
              className="text-stone-400 hover:text-white text-xs underline"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {/* TACTICAL PITCH ARENA - WITH 3D PERSPECTIVE & NIGHT STADIUM ATMOSPHERE */}
      <div className="w-full [perspective:1400px]">
        <div
          ref={pitchRef}
          style={{ transform: 'rotateX(2deg) translateZ(0)' }}
          className={`relative w-full min-h-[760px] sm:min-h-[850px] md:min-h-[920px] lg:min-h-[980px] max-w-4xl mx-auto rounded-3xl overflow-hidden border-2 border-emerald-500/50 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.95),0_0_40px_rgba(16,185,129,0.2)] bg-[#020d06] select-none my-auto transition-all transform-gpu ${
            draggingSlotId ? 'cursor-grabbing ring-4 ring-amber-400/60 shadow-amber-500/30' : ''
          }`}
        >
          {/* ========================================================= */}
          {/* 1. PROFESSIONAL PITCH STRIPING & REALISTIC GRASS TURF     */}
          {/* ========================================================= */}
          <div
            className="absolute inset-0 bg-cover bg-center pointer-events-none"
            style={{
              backgroundImage: `
                radial-gradient(ellipse 95% 75% at 50% 50%, rgba(34,197,94,0.22) 0%, rgba(5,46,22,0.65) 55%, rgba(1,15,7,0.98) 100%),
                repeating-linear-gradient(0deg, #072a14 0px, #072a14 46px, #0c3e1e 46px, #0c3e1e 92px)
              `
            }}
          />

          {/* Micro Turf Texture (Grass Grain Simulation) */}
          <div
            className="absolute inset-0 opacity-[0.14] pointer-events-none mix-blend-overlay"
            style={{
              backgroundImage: `radial-gradient(#ffffff 1px, transparent 1px), radial-gradient(#ffffff 1px, transparent 1px)`,
              backgroundSize: '16px 16px',
              backgroundPosition: '0 0, 8px 8px'
            }}
          />

          {/* ========================================================= */}
          {/* 2. STADIUM FLOODLIGHTS (REFLETORES DE JOGO NOTURNO)        */}
          {/* ========================================================= */}
          {/* Top-Left Floodlight Cone & Ambient Glow */}
          <div
            className="absolute -top-10 -left-10 w-96 h-96 pointer-events-none z-10 opacity-75 mix-blend-screen"
            style={{
              background: 'radial-gradient(circle at 15% 15%, rgba(255,255,255,0.45) 0%, rgba(186,230,253,0.30) 25%, rgba(56,189,248,0.12) 50%, transparent 75%)'
            }}
          />
          {/* Top-Left Angled Stadium Light Beam */}
          <div
            className="absolute -top-12 -left-12 w-[140%] h-[140%] pointer-events-none z-10 opacity-30 mix-blend-screen"
            style={{
              background: 'linear-gradient(135deg, rgba(255,255,255,0.35) 0%, rgba(186,230,253,0.12) 28%, rgba(56,189,248,0.03) 55%, transparent 75%)'
            }}
          />

          {/* Top-Right Floodlight Cone & Ambient Glow */}
          <div
            className="absolute -top-10 -right-10 w-96 h-96 pointer-events-none z-10 opacity-75 mix-blend-screen"
            style={{
              background: 'radial-gradient(circle at 85% 15%, rgba(255,255,255,0.45) 0%, rgba(186,230,253,0.30) 25%, rgba(56,189,248,0.12) 50%, transparent 75%)'
            }}
          />
          {/* Top-Right Angled Stadium Light Beam */}
          <div
            className="absolute -top-12 -right-12 w-[140%] h-[140%] pointer-events-none z-10 opacity-30 mix-blend-screen"
            style={{
              background: 'linear-gradient(225deg, rgba(255,255,255,0.35) 0%, rgba(186,230,253,0.12) 28%, rgba(56,189,248,0.03) 55%, transparent 75%)'
            }}
          />

          {/* Bottom Pitch Secondary Floodlight Ground Reflections */}
          <div
            className="absolute -bottom-16 left-1/2 -translate-x-1/2 w-3/4 h-36 pointer-events-none z-10 opacity-20 mix-blend-screen"
            style={{
              background: 'radial-gradient(ellipse at center, rgba(16,185,129,0.5) 0%, transparent 70%)'
            }}
          />

          {/* Stadium Floodlight Fixtures Graphic (Top Corners) */}
          <div className="absolute top-2 left-2 z-20 pointer-events-none flex flex-col items-center opacity-80 group">
            <div className="flex gap-1 p-1 bg-stone-900/90 rounded-lg border border-cyan-400/40 shadow-[0_0_15px_rgba(56,189,248,0.5)]">
              <span className="w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_8px_#ffffff]" />
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-200 shadow-[0_0_8px_#38bdf8]" />
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-200 shadow-[0_0_8px_#38bdf8]" />
              <span className="w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_8px_#ffffff]" />
            </div>
            <span className="text-[7px] font-mono font-bold text-cyan-400/80 tracking-widest mt-0.5 uppercase">TORRE NORTE</span>
          </div>

          <div className="absolute top-2 right-2 z-20 pointer-events-none flex flex-col items-center opacity-80 group">
            <div className="flex gap-1 p-1 bg-stone-900/90 rounded-lg border border-cyan-400/40 shadow-[0_0_15px_rgba(56,189,248,0.5)]">
              <span className="w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_8px_#ffffff]" />
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-200 shadow-[0_0_8px_#38bdf8]" />
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-200 shadow-[0_0_8px_#38bdf8]" />
              <span className="w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_8px_#ffffff]" />
            </div>
            <span className="text-[7px] font-mono font-bold text-cyan-400/80 tracking-widest mt-0.5 uppercase">TORRE SUL</span>
          </div>

          {/* Stadium Perimeter Vignette (Dark Atmosphere Framing) */}
          <div
            className="absolute inset-0 pointer-events-none z-10"
            style={{
              background: 'radial-gradient(ellipse at 50% 50%, transparent 45%, rgba(0,0,0,0.55) 85%, rgba(0,0,0,0.92) 100%)'
            }}
          />

          {/* ========================================================= */}
          {/* 3. CHALK-TEXTURED TACTICAL PITCH LINES (FIFA / FUT7)       */}
          {/* ========================================================= */}
          <svg
            className="absolute inset-0 w-full h-full pointer-events-none z-10"
            style={{
              filter: 'drop-shadow(0 0 1.5px rgba(240, 253, 244, 0.45)) drop-shadow(0 1px 3px rgba(0, 0, 0, 0.8))'
            }}
          >
            <defs>
              {/* Authentic Goal Net Pattern */}
              <pattern id="totwGoalNet" width="8" height="8" patternUnits="userSpaceOnUse">
                <path d="M 0 0 L 8 8 M 8 0 L 0 8" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="0.75" />
              </pattern>
            </defs>

            {/* Top Goal Net & Posts */}
            <rect x="38%" y="0.5%" width="24%" height="2%" fill="url(#totwGoalNet)" stroke="rgba(255,255,255,0.7)" strokeWidth="1.5" />
            <line x1="38%" y1="0.5%" x2="38%" y2="2.5%" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="62%" y1="0.5%" x2="62%" y2="2.5%" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />

            {/* Bottom Goal Net & Posts */}
            <rect x="38%" y="97.5%" width="24%" height="2%" fill="url(#totwGoalNet)" stroke="rgba(255,255,255,0.7)" strokeWidth="1.5" />
            <line x1="38%" y1="97.5%" x2="38%" y2="99.5%" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="62%" y1="97.5%" x2="62%" y2="99.5%" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />

            {/* Pitch Outer Border Line */}
            <rect
              x="3.5%"
              y="2.5%"
              width="93%"
              height="95%"
              rx="14"
              fill="none"
              stroke="rgba(240,253,244,0.65)"
              strokeWidth="2"
            />

            {/* Four Corner Arcs (Escanteios) */}
            <path d="M 3.5% 4.5% A 2% 2% 0 0 0 5.5% 2.5%" fill="none" stroke="rgba(240,253,244,0.65)" strokeWidth="1.5" />
            <path d="M 94.5% 2.5% A 2% 2% 0 0 0 96.5% 4.5%" fill="none" stroke="rgba(240,253,244,0.65)" strokeWidth="1.5" />
            <path d="M 3.5% 95.5% A 2% 2% 0 0 1 5.5% 97.5%" fill="none" stroke="rgba(240,253,244,0.65)" strokeWidth="1.5" />
            <path d="M 94.5% 97.5% A 2% 2% 0 0 1 96.5% 95.5%" fill="none" stroke="rgba(240,253,244,0.65)" strokeWidth="1.5" />

            {/* Halfway line & Center Circle */}
            <line
              x1="3.5%"
              y1="50%"
              x2="96.5%"
              y2="50%"
              stroke="rgba(240,253,244,0.55)"
              strokeWidth="1.75"
              strokeDasharray="8 5"
            />
            <circle
              cx="50%"
              cy="50%"
              r="11.5%"
              fill="none"
              stroke="rgba(240,253,244,0.6)"
              strokeWidth="1.75"
            />
            {/* Center Spot */}
            <circle cx="50%" cy="50%" r="3.5" fill="#ffffff" />

            {/* Top Penalty Area (Attack Goal) */}
            <rect x="23%" y="2.5%" width="54%" height="13.5%" fill="none" stroke="rgba(240,253,244,0.6)" strokeWidth="1.75" />
            <rect x="35%" y="2.5%" width="30%" height="5.5%" fill="none" stroke="rgba(240,253,244,0.5)" strokeWidth="1.5" />
            <path d="M 40% 16% A 9.5% 9.5% 0 0 0 60% 16%" fill="none" stroke="rgba(240,253,244,0.5)" strokeWidth="1.5" />
            <circle cx="50%" cy="11%" r="3" fill="#ffffff" opacity="0.9" />

            {/* Bottom Penalty Area (Defense Goal) */}
            <rect x="23%" y="84%" width="54%" height="13.5%" fill="none" stroke="rgba(240,253,244,0.6)" strokeWidth="1.75" />
            <rect x="35%" y="92%" width="30%" height="5.5%" fill="none" stroke="rgba(240,253,244,0.5)" strokeWidth="1.5" />
            <path d="M 40% 84% A 9.5% 9.5% 0 0 1 60% 84%" fill="none" stroke="rgba(240,253,244,0.5)" strokeWidth="1.5" />
            <circle cx="50%" cy="89%" r="3" fill="#ffffff" opacity="0.9" />
          </svg>

          {/* ========================================================= */}
          {/* PINK TACTICAL THRESHOLD LINE (TOP 29% - ATTACK ZONE) */}
          {/* ========================================================= */}
          <div
            className="absolute left-[3.5%] right-[3.5%] pointer-events-none z-10 flex items-center justify-between"
            style={{ top: `${PINK_THRESHOLD_Y}%` }}
          >
            <div className="w-full border-t-2 border-dashed border-pink-400/90 shadow-[0_0_16px_rgba(236,72,153,0.8)]" />
            <div className="absolute right-3 -top-3.5 px-2.5 py-0.5 rounded-full bg-stone-950/95 border border-pink-500/80 backdrop-blur-md shadow-[0_0_15px_rgba(236,72,153,0.3)] flex items-center gap-1.5 text-[9px] sm:text-[10px] font-mono font-black text-pink-300 whitespace-nowrap">
              <span className="w-1.5 h-1.5 rounded-full bg-pink-400 shadow-[0_0_6px_#f43f5e] animate-pulse" />
              <span>LINHA ROSA • ZONA ATAQUE (ATA)</span>
            </div>
          </div>

          {/* ========================================================= */}
          {/* GREEN TACTICAL THRESHOLD LINE (TOP 68% - DEFENSE ZONE) */}
          {/* ========================================================= */}
          <div
            className="absolute left-[3.5%] right-[3.5%] pointer-events-none z-10 flex items-center justify-between"
            style={{ top: `${GREEN_THRESHOLD_Y}%` }}
          >
            <div className="w-full border-t-2 border-dashed border-emerald-400/90 shadow-[0_0_16px_rgba(34,197,94,0.8)]" />
            <div className="absolute right-3 -top-3.5 px-2.5 py-0.5 rounded-full bg-stone-950/95 border border-emerald-400/80 backdrop-blur-md shadow-[0_0_15px_rgba(34,197,94,0.3)] flex items-center gap-1.5 text-[9px] sm:text-[10px] font-mono font-black text-emerald-300 whitespace-nowrap">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#22c55e] animate-pulse" />
              <span>LINHA VERDE • ZONA DEFESA (DEF)</span>
            </div>
          </div>

          {/* Dynamic Zone Watermark Count Badges */}
          <div className="absolute top-5 left-6 pointer-events-none text-left z-10">
            <span className="text-[10px] font-mono font-black tracking-widest text-pink-300/80 uppercase block drop-shadow-md">
              {ataSlotsCount} ATA no Ataque
            </span>
          </div>
          <div className="absolute top-[48.5%] left-6 pointer-events-none text-left z-10">
            <span className="text-[10px] font-mono font-black tracking-widest text-amber-300/80 uppercase block drop-shadow-md">
              {meiSlotsCount} MEI no Meio-Campo
            </span>
          </div>
          <div className="absolute bottom-5 left-6 pointer-events-none text-left z-10">
            <span className="text-[10px] font-mono font-black tracking-widest text-emerald-300/80 uppercase block drop-shadow-md">
              1 GOL + {defSlotsCount} DEF na Defesa
            </span>
          </div>

        {/* TOTW PLAYER CARDS ON PITCH (STRICTLY 7 CARDS) */}
        {localSlots.slice(0, 7).map((slot) => {
          const uId = slot.userId;
          const member = uId ? groupMembers[uId] : null;
          const baseCard = uId ? groupCards[uId] : null;
          const cardToDisplay: PlayerCard | null = uId
            ? baseCard
              ? { ...baseCard, special: 'totw' as const }
              : {
                  ...createDefaultCard(uId),
                  position: slot.role === 'GOL' ? 'GOL' : slot.role === 'DEF' ? 'DEF' : slot.role === 'MEI' ? 'MEI' : 'ATA',
                  isGK: slot.role === 'GOL',
                  special: 'totw' as const,
                  updatedAt: Date.now()
                }
            : null;

          const isDraggingThis = draggingSlotId === slot.id;
          const isSelectedForSwap = selectedSlotForSwap === slot.id;

          // Role-specific badge styling
          const roleBadgeColor =
            slot.role === 'ATA'
              ? 'border-pink-500 text-pink-300 bg-pink-950/80'
              : slot.role === 'DEF'
              ? 'border-emerald-500 text-emerald-300 bg-emerald-950/80'
              : slot.role === 'GOL'
              ? 'border-cyan-400 text-cyan-300 bg-cyan-950/80'
              : 'border-amber-400 text-amber-300 bg-amber-950/80';

          return (
            <motion.div
              key={slot.id}
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{
                opacity: 1,
                scale: isDraggingThis ? 1.08 : isSelectedForSwap ? 1.05 : 1,
                zIndex: isDraggingThis ? 50 : isSelectedForSwap ? 40 : 20
              }}
              transition={{ duration: 0.2 }}
              style={{
                left: `${slot.x}%`,
                top: `${slot.y}%`,
                transform: 'translate(-50%, -50%)',
                touchAction: 'none'
              }}
              className={`absolute flex flex-col items-center select-none group ${
                canDragPositions ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
              }`}
              onPointerDown={(e) => canDragPositions && handlePointerDown(slot.id, e)}
              onClick={() => {
                if (draggingSlotId) return;
                if (canEditSlots) {
                  if (selectedSlotForSwap) {
                    if (selectedSlotForSwap === slot.id) {
                      setSelectedSlotForSwap(null);
                    } else {
                      handleExecuteDirectSwap(selectedSlotForSwap, slot.id);
                    }
                  } else {
                    setSelectedSlotForSwap(slot.id);
                  }
                  return;
                }
                if (uId && onCardClick) {
                  onCardClick(uId);
                } else if (onGoToVoting) {
                  onGoToVoting();
                }
              }}
            >
              {/* Swap Selected Indicator Tag */}
              {isSelectedForSwap && (
                <div className="absolute -top-6 left-1/2 -translate-x-1/2 z-40 bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider shadow-lg shadow-amber-500/50 flex items-center gap-1 animate-bounce whitespace-nowrap">
                  <ArrowLeftRight className="w-3 h-3 stroke-[3]" />
                  <span>Trocar Posição</span>
                </div>
              )}

              {/* 3D Physical Contact Ground Shadow (Fincada no Gramado) */}
              <div
                className={`absolute -bottom-2.5 left-1/2 -translate-x-1/2 pointer-events-none rounded-[100%] transition-all duration-300 ${
                  isDraggingThis
                    ? 'w-12 h-2.5 bg-black/35 blur-[6px] scale-90 translate-y-3'
                    : isSelectedForSwap
                    ? 'w-20 h-4 bg-amber-950/90 blur-[4px] scale-110'
                    : 'w-16 sm:w-20 h-3.5 bg-black/85 blur-[3.5px] scale-y-60 group-hover:scale-105 group-hover:blur-[5px]'
                }`}
              />

              {/* Directional Stadium Light Drop Shadow */}
              <div
                className={`absolute -bottom-1 left-1/2 -translate-x-1/2 w-14 sm:w-16 h-2 bg-emerald-950/90 rounded-full blur-[2px] pointer-events-none transition-all duration-300 ${
                  isDraggingThis ? 'opacity-20' : 'opacity-80'
                }`}
              />

              {/* TOTW FULL AUTHENTIC FIFA CARD */}
              <div
                className="relative flex items-center justify-center select-none"
                style={{ width: '0px', height: '0px' }}
              >
                <div
                  className={`absolute origin-center transition-all duration-200 ${
                    isDraggingThis
                      ? 'scale-[0.52] xs:scale-[0.58] sm:scale-[0.66] md:scale-[0.72] lg:scale-[0.78] z-50 ring-4 ring-amber-400 rounded-2xl shadow-2xl'
                      : isSelectedForSwap
                      ? 'scale-[0.52] xs:scale-[0.58] sm:scale-[0.66] md:scale-[0.72] lg:scale-[0.78] z-40 ring-4 ring-amber-400 rounded-2xl shadow-2xl animate-pulse'
                      : 'scale-[0.44] xs:scale-[0.50] sm:scale-[0.58] md:scale-[0.65] lg:scale-[0.72] hover:scale-[0.48] xs:hover:scale-[0.54] sm:hover:scale-[0.62] md:hover:scale-[0.69] lg:hover:scale-[0.76] z-20 hover:z-30'
                  }`}
                  style={{
                    width: '215px',
                    pointerEvents: isDraggingThis ? 'none' : 'auto'
                  }}
                >
                  {cardToDisplay ? (
                    <div className="relative group/fifacard">
                      <FIFAcardComponent
                        card={cardToDisplay}
                        user={member}
                        className="w-full"
                        onClick={() => {
                          if (canEditSlots && selectedSlotForSwap) {
                            handleExecuteDirectSwap(selectedSlotForSwap, slot.id);
                          } else if (uId && onCardClick) {
                            onCardClick(uId);
                          }
                        }}
                      />

                      {/* Admin Quick Action Button: Replace / Change player */}
                      {canEditSlots && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenSlotEdit(slot);
                          }}
                          title="Trocar atleta deste slot"
                          className="absolute -top-3 -right-3 z-40 w-8 h-8 rounded-full bg-gradient-to-br from-amber-400 to-amber-600 text-stone-950 border-2 border-stone-950 flex items-center justify-center shadow-xl hover:scale-115 active:scale-95 transition-transform font-black cursor-pointer"
                        >
                          <ArrowLeftRight className="w-4 h-4 stroke-[2.5]" />
                        </button>
                      )}
                    </div>
                  ) : (
                    <div
                      onClick={() => {
                        if (canEditSlots) {
                          handleOpenSlotEdit(slot);
                        }
                      }}
                      className={`fut-shield-cut relative w-full min-h-[300px] sm:min-h-[335px] p-4 flex flex-col items-center justify-between transition-all duration-300 border-2 border-dashed border-amber-400/60 bg-gradient-to-b from-stone-900/90 via-stone-950 to-amber-950/40 rounded-2xl shadow-xl ${
                        canEditSlots ? 'cursor-pointer hover:border-amber-300 hover:bg-amber-950/20' : ''
                      }`}
                    >
                      <div className="w-full flex items-center justify-between text-amber-300 font-display">
                        <span className="text-2xl font-black">--</span>
                        <span className="text-[10px] uppercase font-mono font-bold px-2 py-0.5 rounded bg-amber-400/20 border border-amber-400/40 text-amber-300">
                          {slot.role}
                        </span>
                      </div>
                      <div className="flex flex-col items-center my-auto text-center space-y-2">
                        <div className="w-14 h-14 rounded-full bg-amber-500/10 border-2 border-dashed border-amber-400/40 flex items-center justify-center text-amber-400">
                          <User className="w-7 h-7 opacity-60" />
                        </div>
                        <span className="text-xs font-bold text-amber-200/90 uppercase tracking-wide">
                          {slot.label}
                        </span>
                        {canEditSlots ? (
                          <span className="text-[10px] font-black text-amber-950 bg-amber-400 px-2.5 py-1 rounded-full uppercase tracking-wider shadow">
                            + Escalar
                          </span>
                        ) : (
                          <span className="text-[10px] text-stone-500 italic">Slot Vago</span>
                        )}
                      </div>
                      <div className="w-full text-center py-1 border-t border-amber-500/20 text-[9px] font-mono text-amber-400/70">
                        TOTW OFICIAL
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Dynamic Role Tag Below Card */}
              <div
                className={`mt-14 sm:mt-16 px-2.5 py-0.5 rounded-full border backdrop-blur-sm text-center shadow flex items-center gap-1 ${roleBadgeColor}`}
              >
                <span className="text-[8px] sm:text-[9px] font-black uppercase tracking-tight">
                  {slot.label}
                </span>
                {canDragPositions && (
                  <span className="text-[7px] opacity-80 font-mono">⠿</span>
                )}
              </div>
            </motion.div>
          );
        })}

        {/* Live Toast feedback */}
        <AnimatePresence>
          {saveToast && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.95 }}
              className="absolute top-4 right-4 z-40 px-3.5 py-2 rounded-2xl bg-stone-950/95 border border-amber-400 text-amber-300 text-xs font-bold shadow-2xl backdrop-blur-md flex items-center gap-2"
            >
              <Check className="w-4 h-4 text-emerald-400" />
              <span>{saveToast}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>

      {/* Footer Info: TOTS Cycle Indicator */}
      <div className="mt-3 pt-3 border-t border-amber-500/15 flex items-center justify-between text-xs text-stone-400">
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
          <span className="text-[11px] font-semibold text-stone-300">
            Ciclo TOTS: Semana {((round - 1) % 4) + 1} de 4
          </span>
        </div>
        <span className="text-[10px] text-amber-400/90 font-bold uppercase tracking-wider">
          Top 7 em 4 jogos ganham carta TOTS
        </span>
      </div>

      {/* ADMIN QUICK PLAYER REPLACEMENT MODAL - Exclusivo para ADMs */}
      {editingSlot && canEditSlots && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-stone-950 border-2 border-amber-500/60 rounded-3xl p-5 sm:p-6 max-w-lg w-full space-y-4 shadow-2xl animate-scaleUp">
            <div className="flex items-center justify-between pb-3 border-b border-amber-500/20">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center shrink-0">
                  <Shield className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display text-sm sm:text-base font-black text-white uppercase tracking-wide">
                    Ajuste de Titular no TOTW (Apenas ADMs)
                  </h3>
                  <span className="text-[11px] text-amber-300 font-bold">
                    Posição: {editingSlot.label} ({editingSlot.role})
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setEditingSlot(null)}
                className="w-8 h-8 rounded-full bg-stone-900 hover:bg-stone-800 text-stone-400 hover:text-white flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-stone-300 leading-relaxed">
              Como <strong>Administrador (ADM)</strong> do grupo, você tem acesso exclusivo para ajustar manualmente a escalação ou inverter posições desta rodada:
            </p>

            {/* Mode Switch Tabs */}
            <div className="grid grid-cols-2 gap-2 bg-stone-900 p-1 rounded-2xl border border-white/5">
              <button
                type="button"
                onClick={() => setReplacementMode('select')}
                className={`py-2 px-3 rounded-xl text-xs font-bold transition-all ${
                  replacementMode === 'select'
                    ? 'bg-amber-400 text-stone-950 shadow-md'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                Substituir Jogador
              </button>
              <button
                type="button"
                onClick={() => setReplacementMode('swap')}
                className={`py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                  replacementMode === 'swap'
                    ? 'bg-amber-400 text-stone-950 shadow-md'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                Inverter Posições
              </button>
            </div>

            {/* Current Player Preview */}
            {editingSlot.currentUserId && (
              <div className="p-3 rounded-2xl bg-stone-900/80 border border-white/10 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-full overflow-hidden border border-amber-400/40 bg-stone-950 flex items-center justify-center shrink-0">
                    {groupCards[editingSlot.currentUserId]?.photo || groupMembers[editingSlot.currentUserId]?.photo ? (
                      <img
                        src={groupCards[editingSlot.currentUserId]?.photo || groupMembers[editingSlot.currentUserId]?.photo}
                        alt="Atual"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <User className="w-4 h-4 text-amber-300" />
                    )}
                  </div>
                  <div>
                    <span className="text-[10px] text-stone-400 uppercase font-bold block">Titular Atual ({editingSlot.label})</span>
                    <span className="text-xs font-black text-amber-200">
                      {groupMembers[editingSlot.currentUserId]?.nick || groupMembers[editingSlot.currentUserId]?.name}
                    </span>
                  </div>
                </div>

                {onCardClick && (
                  <button
                    type="button"
                    onClick={() => {
                      const u = editingSlot.currentUserId;
                      setEditingSlot(null);
                      if (u) onCardClick(u);
                    }}
                    className="px-2.5 py-1 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-[10px] font-bold transition-all"
                  >
                    Ver Carta
                  </button>
                )}
              </div>
            )}

            {replacementMode === 'select' ? (
              /* Select Replacement Player - Apenas participantes do último jogo */
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold text-stone-300 uppercase tracking-wider block">
                    Escolha o Novo Titular para a Rodada #{round}:
                  </label>
                  <span className="text-[10px] text-amber-400 font-bold px-2 py-0.5 rounded-full bg-amber-400/10 border border-amber-400/30">
                    Apenas Atletas do Último Jogo
                  </span>
                </div>
                <select
                  value={selectedReplacementId}
                  onChange={(e) => setSelectedReplacementId(e.target.value)}
                  className="w-full bg-stone-900 border border-amber-500/40 rounded-xl px-3 py-2.5 text-xs text-stone-100 font-bold focus:outline-none focus:border-amber-400"
                >
                  <option value="">-- Selecionar Atleta Participante --</option>
                  {sortedParticipants.length > 0 ? (
                    <optgroup label={`⚽ Participaram do Último Jogo (${sortedParticipants.length} atletas)`}>
                      {sortedParticipants.map((id) => {
                        const m = groupMembers[id];
                        const c = groupCards[id];
                        const ovr = c ? calculateOVR(c) : 75;
                        const isEligible = isPlayerEligibleForTotwRole(
                          c,
                          editingSlot.role as any,
                          (currentGroup.rotatingGkUserIds || []).includes(id)
                        );
                        const isCurrentSlot = editingSlot.currentUserId === id;
                        const isOtherSlot = !isCurrentSlot && localSlots.some((s) => s.userId === id);
                        return (
                          <option key={id} value={id}>
                            {m?.nick || m?.name} ({c?.position || 'MEI'} • OVR {ovr})
                            {isEligible ? ' ⭐ Posição Ideal' : ''}
                            {isCurrentSlot ? ' (Titular Atual)' : isOtherSlot ? ' (Em Outra Posição)' : ''}
                          </option>
                        );
                      })}
                    </optgroup>
                  ) : (
                    <option disabled value="">
                      Nenhum atleta registrado nesta rodada
                    </option>
                  )}
                </select>
                <p className="text-[10px] text-stone-400">
                  ℹ️ Regra oficial: Apenas quem jogou o último racha pode ser escalado na Seleção da Semana (TOTW).
                </p>
              </div>
            ) : (
              /* Swap with Another Slot */
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-stone-300 uppercase tracking-wider block">
                  Inverter Posição com Qual Titular nesta Rodada #{round}?
                </label>
                <select
                  value={swapTargetSlotKey}
                  onChange={(e) => setSwapTargetSlotKey(e.target.value)}
                  className="w-full bg-stone-900 border border-amber-500/40 rounded-xl px-3 py-2.5 text-xs text-stone-100 font-bold focus:outline-none focus:border-amber-400"
                >
                  <option value="">-- Escolha outro titular para trocar --</option>
                  {localSlots
                    .filter((s) => s.id !== editingSlot.key)
                    .map((s) => {
                      const m = s.userId ? groupMembers[s.userId] : null;
                      const c = s.userId ? groupCards[s.userId] : null;
                      const pName = m ? (m.nick || m.name) : 'Vazio';
                      return (
                        <option key={s.id} value={s.id}>
                          {s.label} ({s.role}): {pName} {c?.position ? `[${c.position}]` : ''}
                        </option>
                      );
                    })}
                </select>
                <p className="text-[11px] text-stone-400 pt-1">
                  💡 Exemplo: inverta o <strong>Goleiro (GOL)</strong> com o <strong>Atacante (ATA)</strong> para corrigir inversões de posições na rodada.
                </p>
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingSlot(null)}
                className="w-1/2 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-stone-300 text-xs font-bold transition-all"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={
                  savingSlot ||
                  (replacementMode === 'select' && !selectedReplacementId) ||
                  (replacementMode === 'swap' && !swapTargetSlotKey)
                }
                onClick={handleSaveSlotReplacement}
                className="w-1/2 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:brightness-110 text-stone-950 text-xs font-black uppercase tracking-wider shadow-lg shadow-amber-500/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {savingSlot ? (
                  <span>Salvando...</span>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>{replacementMode === 'swap' ? 'Inverter Posições' : 'Confirmar Troca'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
