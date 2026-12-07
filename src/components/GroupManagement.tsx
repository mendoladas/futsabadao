import React, { useState } from 'react';
import { useGroup } from '../context/GroupContext';
import { useAuth } from '../context/AuthContext';
import { isGroupOwner, isGroupAdmin, isMendesUser } from '../utils/groupPermissions';
import { calculateOVR, OutfieldAttributes, CAT_FULL_NAMES } from '../types';
import { AuditLogView } from './AuditLogView';
import { AddGuestModal } from './AddGuestModal';
import {
  Copy,
  Check,
  Star,
  ShieldCheck,
  ShieldAlert,
  UserMinus,
  Edit3,
  X,
  ChevronDown,
  ChevronUp,
  Shield,
  FileText,
  AlertTriangle,
  Users,
  Activity,
  UserPlus,
  Trash2
} from 'lucide-react';

interface GroupManagementProps {
  onOpenCardEditor: (userId: string) => void;
}

export const GroupManagement: React.FC<GroupManagementProps> = ({ onOpenCardEditor }) => {
  const {
    currentGroup,
    groupMembers,
    groupCards,
    ratings,
    stats,
    auditLogs,
    submitPlayerRating,
    promoteModerator,
    demoteModerator,
    removeMemberFromGroup,
    deleteGuestMember
  } = useGroup();

  const { firebaseUser } = useAuth();

  const [copiedCode, setCopiedCode] = useState(false);
  const [expandedMemberId, setExpandedMemberId] = useState<string | null>(null);
  const [ratingTargetUserId, setRatingTargetUserId] = useState<string | null>(null);
  const [showAddGuestModal, setShowAddGuestModal] = useState(false);
  const [confirmDeleteGuestId, setConfirmDeleteGuestId] = useState<string | null>(null);
  const [isDeletingGuest, setIsDeletingGuest] = useState(false);
  const [guestFeedback, setGuestFeedback] = useState<string | null>(null);
  const [ratingScores, setRatingScores] = useState<OutfieldAttributes>({
    PAC: 60,
    SHO: 60,
    PAS: 60,
    CON: 60,
    DEF: 60,
    PHY: 60
  });

  // Safe confirmation modals
  const [confirmDemoteId, setConfirmDemoteId] = useState<string | null>(null);
  const [confirmPromoteId, setConfirmPromoteId] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [showAuditModal, setShowAuditModal] = useState<boolean>(false);

  if (!currentGroup) return null;

  const isOwner = isGroupOwner(currentGroup, firebaseUser);
  const isAdmin = isOwner || currentGroup.moderators.includes(firebaseUser?.uid || '');

  const copyCodeToClipboard = () => {
    navigator.clipboard.writeText(currentGroup.code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const toggleExpand = (id: string) => {
    setExpandedMemberId((prev) => (prev === id ? null : id));
  };

  const openRatingModal = (targetId: string) => {
    setRatingTargetUserId(targetId);
    const existing = ratings[targetId]?.ratings?.[firebaseUser?.uid || ''] || {
      PAC: 60,
      SHO: 60,
      PAS: 60,
      CON: 60,
      DEF: 60,
      PHY: 60
    };
    setRatingScores({
      PAC: existing.PAC || 60,
      SHO: existing.SHO || 60,
      PAS: existing.PAS || 60,
      CON: existing.CON ?? existing.DRI ?? 60,
      DEF: existing.DEF || 60,
      PHY: existing.PHY || 60
    });
  };

  const handleRatingSubmit = async () => {
    if (!ratingTargetUserId) return;
    await submitPlayerRating(ratingTargetUserId, ratingScores);
    setRatingTargetUserId(null);
  };

  // Compute peer evaluation average OVR
  const getGroupPeerAverageOVR = (userId: string): number | null => {
    const rData = ratings[userId]?.ratings;
    if (!rData) return null;
    const reviewers = Object.values(rData);
    if (reviewers.length === 0) return null;

    const list = reviewers.map((s) => {
      const vals = [s.PAC || 60, s.SHO || 60, s.PAS || 60, s.CON ?? s.DRI ?? 60, s.DEF || 60, s.PHY || 60];
      return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
    });

    return Math.round(list.reduce((a, b) => a + b, 0) / list.length);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Group Header Banner */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-[#3a0f1e] via-[#240a13] to-[#0b0710] border border-amber-500/30 shadow-xl flex items-center justify-between flex-wrap gap-4">
        <div>
          <span className="text-[10px] uppercase font-black tracking-widest text-amber-400">Grupo Oficial</span>
          <h2 className="font-display text-2xl sm:text-3xl font-black text-white">{currentGroup.name}</h2>
          <p className="text-xs text-stone-300 mt-1">
            {currentGroup.memberIds.length} atletas cadastrados neste grupo
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {/* Shareable Code Badge */}
          <div className="flex items-center gap-2 bg-black/50 p-2.5 sm:p-3 rounded-2xl border border-amber-400/40">
            <div className="flex flex-col">
              <span className="text-[10px] text-stone-400 font-bold uppercase tracking-wider">Código de Convite:</span>
              <span className="font-display text-lg sm:text-xl font-black text-amber-300 tracking-widest">
                {currentGroup.code}
              </span>
            </div>
            <button
              type="button"
              onClick={copyCodeToClipboard}
              className="p-2 sm:p-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 transition-colors shadow"
              title="Copiar código"
            >
              {copiedCode ? <Check className="w-4 h-4 text-emerald-950 font-bold" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>

          {/* Owner Audit Log Access Button */}
          {isOwner && (
            <button
              type="button"
              onClick={() => setShowAuditModal(true)}
              className="px-4 py-3 rounded-2xl bg-gradient-to-r from-amber-500/20 to-amber-600/20 hover:from-amber-500/30 hover:to-amber-600/30 border border-amber-400/40 text-amber-300 font-bold text-xs flex items-center gap-2 shadow transition-all"
              title="Acessar histórico de alterações e log de auditoria"
            >
              <Shield className="w-4 h-4 text-amber-400" />
              <span>Log de Auditoria ({auditLogs.length})</span>
            </button>
          )}
        </div>
      </div>

      {/* Member Roster with redesigned columns: Name | Goals | Assists | Expand Arrow */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="font-display text-lg text-amber-400 tracking-wide flex items-center gap-2">
            <Users className="w-5 h-5 text-amber-400" /> Elenco de Jogadores
          </h3>
          <div className="flex items-center gap-2.5">
            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowAddGuestModal(true)}
                className="px-3.5 py-1.5 rounded-xl font-bold text-xs bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 hover:brightness-110 shadow flex items-center gap-1.5 active:scale-95 cursor-pointer font-black"
                title="Criar carta de atleta convidado sem login"
              >
                <UserPlus className="w-4 h-4 stroke-[2.5]" />
                <span>+ Convidado</span>
              </button>
            )}
            <span className="text-xs text-stone-400">{currentGroup.memberIds.length} membros</span>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          {currentGroup.memberIds.map((mId) => {
            const profile = groupMembers[mId];
            const card = groupCards[mId];
            const cardOvr = card ? calculateOVR(card) : 60;
            const peerOvr = getGroupPeerAverageOVR(mId);

            const isMemberOwner = currentGroup.ownerId === mId;
            const isMemberMod = currentGroup.moderators.includes(mId);
            const isExpanded = expandedMemberId === mId;
            const isGuest = profile?.isGuest || card?.isGuest;

            const playerGoals = stats[mId]?.goals || 0;
            const playerAssists = stats[mId]?.assists || 0;
            const playerMvp = card?.mvpCount !== undefined ? card.mvpCount : (stats[mId]?.mvpCount || 0);
            const playerTotw = card?.totwCount !== undefined ? card.totwCount : (stats[mId]?.totwCount || (card?.special === 'totw' ? 1 : 0));
            const playerTotm = card?.totmCount !== undefined ? card.totmCount : (card?.special === 'totm' ? 1 : 0);
            const playerTots = card?.totsCount !== undefined ? card.totsCount : (card?.special === 'tots' ? 1 : 0);

            return (
              <div
                key={mId}
                className={`rounded-2xl border transition-all overflow-hidden ${
                  isExpanded
                    ? 'bg-white/10 border-amber-400/50 shadow-md'
                    : 'bg-white/5 border-white/10 hover:border-amber-400/30'
                }`}
              >
                {/* Main Row: Photo + Name + Awards | Goals | Assists | Expand Arrow */}
                <div
                  onClick={() => toggleExpand(mId)}
                  className="p-3.5 sm:p-4 flex items-center justify-between gap-3 cursor-pointer select-none"
                >
                  {/* Left: Avatar + Name + Role Badge + Trophy Badges */}
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {card?.photo || profile?.photo ? (
                      <img
                        src={card?.photo || profile?.photo}
                        alt={profile?.nick || ''}
                        className="w-10 h-10 sm:w-11 sm:h-11 rounded-full object-cover border-2 border-amber-400/50 shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-stone-800 border-2 border-amber-400/50 shrink-0 flex items-center justify-center font-bold text-xs text-amber-300">
                        {(profile?.nick || profile?.name || 'J').slice(0, 2).toUpperCase()}
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-sm text-white truncate">
                          {profile?.nick || profile?.name || 'Jogador'}
                        </span>
                        {isMemberOwner && (
                          <span className="font-display text-[9px] font-black px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/40">
                            CRIADOR
                          </span>
                        )}
                        {isMemberMod && !isMemberOwner && (
                          <span className="font-display text-[9px] font-black px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-400/40">
                            MOD
                          </span>
                        )}
                        {isGuest && (
                          <span className="font-display text-[9px] font-black px-1.5 py-0.5 rounded bg-stone-800 text-amber-300 border border-amber-400/40">
                            CONVIDADO
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-stone-400 flex items-center gap-2 flex-wrap">
                        <span>{card ? `${card.position || 'MEI'} · ${cardOvr} OVR` : 'Sem carta'}</span>
                        {(playerMvp > 0 || playerTotw > 0 || playerTotm > 0 || playerTots > 0) && (
                          <div className="flex items-center gap-1">
                            {playerMvp > 0 && (
                              <span className="px-1.5 py-0.2 rounded bg-purple-500/20 border border-purple-500/30 text-purple-300 text-[10px] font-bold" title="Prêmios MVP da Partida">
                                👑 {playerMvp} MVP
                              </span>
                            )}
                            {playerTotw > 0 && (
                              <span className="px-1.5 py-0.2 rounded bg-amber-500/20 border border-amber-500/30 text-amber-300 text-[10px] font-bold" title="Seleção da Semana">
                                🏆 {playerTotw} TOTW
                              </span>
                            )}
                            {playerTotm > 0 && (
                              <span className="px-1.5 py-0.2 rounded bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold" title="Seleção do Mês (TOTM)">
                                ⚡ {playerTotm} TOTM
                              </span>
                            )}
                            {playerTots > 0 && (
                              <span className="px-1.5 py-0.2 rounded bg-sky-500/20 border border-sky-500/30 text-sky-300 text-[10px] font-bold" title="Seleção da Temporada">
                                ⭐ {playerTots} TOTS
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Middle: Gols e Assistências destacados lado a lado */}
                  <div className="flex items-center gap-2 sm:gap-4 shrink-0 text-center">
                    {/* Gols */}
                    <div className="flex flex-col items-center px-2 py-1 rounded-xl bg-black/40 border border-white/10 min-w-[50px]">
                      <span className="text-[10px] text-stone-400 font-bold uppercase tracking-wider">Gols</span>
                      <span className="font-display text-xs sm:text-sm font-black text-amber-300">
                        ⚽ {playerGoals}
                      </span>
                    </div>

                    {/* Assistências */}
                    <div className="flex flex-col items-center px-2 py-1 rounded-xl bg-black/40 border border-white/10 min-w-[50px]">
                      <span className="text-[10px] text-stone-400 font-bold uppercase tracking-wider">Assist.</span>
                      <span className="font-display text-xs sm:text-sm font-black text-amber-300">
                        👟 {playerAssists}
                      </span>
                    </div>
                  </div>

                  {/* Right: Expand Arrow */}
                  <div className="p-1.5 rounded-lg bg-white/5 text-stone-400 hover:text-white shrink-0 ml-1">
                    {isExpanded ? (
                      <ChevronUp className="w-5 h-5 text-amber-400" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-stone-400" />
                    )}
                  </div>
                </div>

                {/* Expanded Drawer: Interaction Details & Options */}
                {isExpanded && (
                  <div className="px-4 pb-4 pt-2 border-t border-white/10 bg-black/30 flex flex-col gap-3.5 text-xs">
                    {/* Card stats overview */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                      <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                        <span className="text-[10px] text-stone-400 font-bold uppercase block">Nota Geral</span>
                        <span className="font-display text-base font-black text-amber-400">{cardOvr} OVR</span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                        <span className="text-[10px] text-stone-400 font-bold uppercase block">Posição</span>
                        <span className="font-display text-base font-black text-stone-200">{card?.position || 'MEI'}</span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                        <span className="text-[10px] text-stone-400 font-bold uppercase block">Altura / Peso</span>
                        <span className="font-display text-base font-black text-stone-200">
                          {card?.height ? `${card.height}cm` : '--'} {card?.weight ? `/ ${card.weight}kg` : ''}
                        </span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                        <span className="text-[10px] text-stone-400 font-bold uppercase block">Média da Galera</span>
                        <span className="font-display text-base font-black text-stone-200">
                          {peerOvr !== null ? `${peerOvr} OVR` : 'Sem notas'}
                        </span>
                      </div>
                    </div>

                    {/* Hall of Fame Awards Record */}
                    <div className="p-3 rounded-xl bg-black/40 border border-amber-500/20 flex items-center justify-between gap-3 flex-wrap">
                      <span className="text-[11px] font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                        🏆 Galeria de Conquistas:
                      </span>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-1 rounded-lg bg-purple-500/20 border border-purple-500/30 text-purple-300 text-xs font-bold">
                          👑 {playerMvp}x MVP da Partida
                        </span>
                        <span className="px-2 py-1 rounded-lg bg-amber-500/20 border border-amber-500/30 text-amber-300 text-xs font-bold">
                          🏆 {playerTotw}x Seleção TOTW
                        </span>
                        <span className="px-2 py-1 rounded-lg bg-sky-500/20 border border-sky-500/30 text-sky-300 text-xs font-bold">
                          ⭐ {playerTots}x Seleção TOTS
                        </span>
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div className="flex items-center justify-between flex-wrap gap-2 pt-2 border-t border-white/10">
                      <div className="flex items-center gap-2 flex-wrap">
                        {/* Rate Player */}
                        {card && mId !== firebaseUser?.uid && (
                          <button
                            type="button"
                            onClick={() => openRatingModal(mId)}
                            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-400/10 hover:bg-amber-400/20 text-amber-300 border border-amber-400/30 transition-colors flex items-center gap-1.5"
                          >
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" /> Avaliar Fundamentos
                          </button>
                        )}

                        {/* Edit Card if Admin or Member's Own Card */}
                        {isAdmin ? (
                          <button
                            type="button"
                            onClick={() => onOpenCardEditor(mId)}
                            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-400/20 hover:bg-amber-400/30 text-amber-300 border border-amber-400/40 transition-colors flex items-center gap-1.5"
                          >
                            <Edit3 className="w-3.5 h-3.5" /> Editar Carta FIFA (ADM)
                          </button>
                        ) : mId === firebaseUser?.uid ? (
                          <button
                            type="button"
                            onClick={() => onOpenCardEditor(mId)}
                            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 text-stone-200 transition-colors flex items-center gap-1.5"
                          >
                            <Edit3 className="w-3.5 h-3.5" /> Editar Meus Dados Físicos
                          </button>
                        ) : null}
                      </div>

                      {/* Owner Moderation Controls */}
                      {isOwner && mId !== firebaseUser?.uid && !isMendesUser({ uid: mId }) && (
                        <div className="flex items-center gap-2 flex-wrap">
                          {isMemberMod ? (
                            <button
                              type="button"
                              onClick={() => setConfirmDemoteId(mId)}
                              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 border border-sky-400/30 transition-colors flex items-center gap-1"
                            >
                              <ShieldAlert className="w-3.5 h-3.5" /> Remover MOD
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmPromoteId(mId)}
                              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 border border-sky-400/30 transition-colors flex items-center gap-1"
                            >
                              <ShieldCheck className="w-3.5 h-3.5" /> Tornar MOD
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setConfirmRemoveId(mId)}
                            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-400/30 transition-colors flex items-center gap-1"
                          >
                            <UserMinus className="w-3.5 h-3.5" /> Remover do Grupo
                          </button>
                        </div>
                      )}

                      {/* Excluir Perfil de Convidado (ADM) */}
                      {isAdmin && isGuest && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteGuestId(mId)}
                            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 transition-colors flex items-center gap-1.5 active:scale-95 cursor-pointer"
                            title="Apagar permanentemente este perfil de convidado"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Excluir Perfil Convidado
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Confirmation Modal: Promote to MOD */}
      {confirmPromoteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-gradient-to-br from-[#2a0a16] to-[#0b0710] border border-sky-500/30 rounded-3xl p-6 shadow-2xl flex flex-col gap-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-sky-500/20 border border-sky-500/40 text-sky-400 flex items-center justify-center mx-auto">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-white">Promover a Moderador?</h3>
              <p className="text-xs text-stone-300 mt-1">
                Deseja conceder permissões de Moderador para <b>{groupMembers[confirmPromoteId]?.nick || groupMembers[confirmPromoteId]?.name}</b>? Ele poderá editar cartas e registrar partidas.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmPromoteId(null)}
                className="flex-1 py-2.5 rounded-xl font-bold bg-white/10 hover:bg-white/20 text-stone-300 text-xs transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={async () => {
                  await promoteModerator(confirmPromoteId);
                  setConfirmPromoteId(null);
                }}
                className="flex-1 py-2.5 rounded-xl font-bold bg-sky-600 hover:bg-sky-500 text-white text-xs shadow-lg transition-colors"
              >
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Demote from MOD */}
      {confirmDemoteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-gradient-to-br from-[#2a0a16] to-[#0b0710] border border-amber-500/30 rounded-3xl p-6 shadow-2xl flex flex-col gap-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-white">Remover Cargo de Moderador?</h3>
              <p className="text-xs text-stone-300 mt-1">
                Deseja revogar o cargo de Moderador de <b>{groupMembers[confirmDemoteId]?.nick || groupMembers[confirmDemoteId]?.name}</b>?
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmDemoteId(null)}
                className="flex-1 py-2.5 rounded-xl font-bold bg-white/10 hover:bg-white/20 text-stone-300 text-xs transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={async () => {
                  await demoteModerator(confirmDemoteId);
                  setConfirmDemoteId(null);
                }}
                className="flex-1 py-2.5 rounded-xl font-bold bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs shadow-lg transition-colors"
              >
                Revogar MOD
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Remove Member */}
      {confirmRemoveId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-gradient-to-br from-[#2a0a16] to-[#0b0710] border border-rose-500/30 rounded-3xl p-6 shadow-2xl flex flex-col gap-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/20 border border-rose-500/40 text-rose-400 flex items-center justify-center mx-auto">
              <UserMinus className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-white">Remover Membro do Grupo?</h3>
              <p className="text-xs text-stone-300 mt-1">
                Tem certeza que deseja remover <b>{groupMembers[confirmRemoveId]?.nick || groupMembers[confirmRemoveId]?.name}</b> deste Futsabadão?
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmRemoveId(null)}
                className="flex-1 py-2.5 rounded-xl font-bold bg-white/10 hover:bg-white/20 text-stone-300 text-xs transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={async () => {
                  await removeMemberFromGroup(confirmRemoveId);
                  setConfirmRemoveId(null);
                }}
                className="flex-1 py-2.5 rounded-xl font-bold bg-rose-600 hover:bg-rose-500 text-white text-xs shadow-lg transition-colors"
              >
                Remover
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Audit Log Modal (Owner Only) */}
      {showAuditModal && isOwner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
          <div className="relative w-full max-w-4xl bg-gradient-to-br from-[#200914] via-[#14060d] to-[#0b0710] border border-amber-500/30 rounded-3xl p-6 shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <div className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-amber-400" />
                <h3 className="font-display text-lg font-bold text-white">Painel de Auditoria do Criador</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAuditModal(false)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-white bg-white/5 hover:bg-white/10 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <AuditLogView />
          </div>
        </div>
      )}

      {/* Peer Rating Modal */}
      {ratingTargetUserId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="relative w-full max-w-md bg-gradient-to-br from-[#2a0a16] to-[#0b0710] border border-amber-500/30 rounded-3xl p-6 shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <div>
                <h3 className="font-display text-xl font-bold text-amber-300 flex items-center gap-2">
                  <Star className="w-5 h-5 text-amber-400 fill-amber-400" /> Avaliar {groupMembers[ratingTargetUserId]?.nick || 'Jogador'}
                </h3>
                <p className="text-xs text-stone-400">Atribua notas de 1 a 99 em cada fundamento</p>
              </div>
              <button
                type="button"
                onClick={() => setRatingTargetUserId(null)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-col gap-3.5 my-4">
              {(['PAC', 'SHO', 'PAS', 'CON', 'DEF', 'PHY'] as (keyof OutfieldAttributes)[]).map((cat) => (
                <div key={cat} className="flex flex-col gap-1">
                  <div className="flex justify-between text-xs font-bold text-stone-300">
                    <span>{CAT_FULL_NAMES[cat]}</span>
                    <span className="font-display text-amber-400 text-sm">{ratingScores[cat]}</span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="99"
                    value={ratingScores[cat]}
                    onChange={(e) =>
                      setRatingScores((prev) => ({
                        ...prev,
                        [cat]: parseInt(e.target.value)
                      }))
                    }
                    className="w-full accent-amber-400 h-2 bg-stone-800 rounded-lg cursor-pointer"
                  />
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={handleRatingSubmit}
              className="w-full py-3 rounded-xl font-bold bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 hover:brightness-110 shadow-lg shadow-amber-500/20 transition-all"
            >
              Enviar Avaliação
            </button>
          </div>
        </div>
      )}

      {/* Modal para Adicionar Convidado */}
      <AddGuestModal
        isOpen={showAddGuestModal}
        onClose={() => setShowAddGuestModal(false)}
      />

      {/* Modal de Confirmação para Excluir Perfil de Convidado */}
      {confirmDeleteGuestId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-fadeIn">
          <div className="bg-stone-900 border-2 border-rose-500/50 rounded-3xl p-5 sm:p-6 max-w-md w-full space-y-4 shadow-2xl animate-scaleUp">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-rose-500/20 border border-rose-500/40 text-rose-400 flex items-center justify-center shrink-0">
                <Trash2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-display text-base sm:text-lg font-black text-white">
                  Excluir Perfil de Convidado
                </h3>
                <p className="text-xs text-rose-300 font-bold">
                  {groupMembers[confirmDeleteGuestId]?.nick || groupMembers[confirmDeleteGuestId]?.name || 'Atleta Convidado'}
                </p>
              </div>
            </div>

            <p className="text-xs text-stone-300 leading-relaxed">
              Tem certeza que deseja apagar o perfil deste atleta convidado? Sua carta e estatísticas vinculadas serão removidas permanentemente do grupo.
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => setConfirmDeleteGuestId(null)}
                disabled={isDeletingGuest}
                className="px-4 py-2.5 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 text-stone-300 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeletingGuest}
                onClick={async () => {
                  if (!confirmDeleteGuestId) return;
                  setIsDeletingGuest(true);
                  const res = await deleteGuestMember(confirmDeleteGuestId);
                  setIsDeletingGuest(false);
                  setConfirmDeleteGuestId(null);
                  setGuestFeedback(res.message);
                  setTimeout(() => setGuestFeedback(null), 3500);
                }}
                className="px-5 py-2.5 rounded-xl font-display text-xs font-black uppercase tracking-wider bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-950/40 transition-all flex items-center gap-1.5 active:scale-95 disabled:opacity-40 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isDeletingGuest ? 'Apagando...' : 'Sim, Apagar Perfil'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Feedback */}
      {guestFeedback && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[9999] flex items-center gap-2.5 px-5 py-3 rounded-2xl bg-stone-900/95 border border-amber-500/40 text-xs font-bold text-amber-300 shadow-2xl backdrop-blur-md animate-bounce">
          <span>{guestFeedback}</span>
        </div>
      )}
    </div>
  );
};
