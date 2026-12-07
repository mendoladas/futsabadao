import React, { useState, useMemo } from 'react';
import { useGroup } from '../context/GroupContext';
import { useAuth } from '../context/AuthContext';
import { isGroupAdmin } from '../utils/groupPermissions';
import { FriendlyMatchRecord, FriendlyMatchPlayer, FriendlyMatchGoal } from '../types';
import { compressImage } from '../lib/imageCompressor';
import {
  Shield,
  Camera,
  Image as ImageIcon,
  Plus,
  Calendar,
  Clock,
  MapPin,
  Trophy,
  Users,
  Check,
  X,
  Trash2,
  Edit2,
  ChevronRight,
  TrendingUp,
  Search,
  Filter,
  AlertCircle,
  Award,
  Sparkles,
  Shirt,
  Info
} from 'lucide-react';

export const FriendlyMatchesTab: React.FC = () => {
  const { currentGroup, friendlyMatches, saveFriendlyMatch, deleteFriendlyMatch, updateTeamBranding, groupMembers, groupCards } = useGroup();
  const { firebaseUser } = useAuth();

  // Permissão de Administrador
  const isAdmin = useMemo(() => {
    return isGroupAdmin(currentGroup, firebaseUser);
  }, [firebaseUser, currentGroup]);

  // Modais e Estados da Tela
  const [showMatchModal, setShowMatchModal] = useState(false);
  const [editingMatch, setEditingMatch] = useState<FriendlyMatchRecord | null>(null);
  const [selectedMatchForDetail, setSelectedMatchForDetail] = useState<FriendlyMatchRecord | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Upload de Foto / Logo do Time
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [photoModalType, setPhotoModalType] = useState<'squad' | 'logo'>('squad');
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photoPosition, setPhotoPosition] = useState<'center' | 'top' | 'bottom'>('center');
  const [photoFit, setPhotoFit] = useState<'cover' | 'contain'>('cover');

  // Filtros de listagem
  const [searchOpponent, setSearchOpponent] = useState('');
  const [filterPeriod, setFilterPeriod] = useState<'all' | '30days' | 'this_year'>('all');

  // Feedback Toast
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 3500);
  };

  // ----------------------------------------------------
  // RESUMO ESTATÍSTICO GERAL (Gols, Vitórias, Artilharia)
  // ----------------------------------------------------
  const statsSummary = useMemo(() => {
    let played = 0;
    let wins = 0;
    let draws = 0;
    let losses = 0;
    let goalsFor = 0;
    let goalsAgainst = 0;

    const scorersMap: Record<string, { userId: string; name: string; goals: number }> = {};
    const assistsMap: Record<string, { userId: string; name: string; assists: number }> = {};

    friendlyMatches.forEach((m) => {
      played += 1;
      goalsFor += m.ourScore || 0;
      goalsAgainst += m.opponentScore || 0;

      if (m.ourScore > m.opponentScore) wins += 1;
      else if (m.ourScore === m.opponentScore) draws += 1;
      else losses += 1;

      (m.goals || []).forEach((g) => {
        if (g.scorerUserId && g.scorerUserId !== 'own_goal') {
          if (!scorersMap[g.scorerUserId]) {
            scorersMap[g.scorerUserId] = { userId: g.scorerUserId, name: g.scorerName, goals: 0 };
          }
          scorersMap[g.scorerUserId].goals += 1;
        }

        if (g.assistUserId && g.assistUserId !== 'none') {
          if (!assistsMap[g.assistUserId]) {
            assistsMap[g.assistUserId] = { userId: g.assistUserId, name: g.assistName || 'Jogador', assists: 0 };
          }
          assistsMap[g.assistUserId].assists += 1;
        }
      });
    });

    const topScorers = Object.values(scorersMap).sort((a, b) => b.goals - a.goals);
    const topAssisters = Object.values(assistsMap).sort((a, b) => b.assists - a.assists);

    return {
      played,
      wins,
      draws,
      losses,
      goalsFor,
      goalsAgainst,
      balance: goalsFor - goalsAgainst,
      winRate: played > 0 ? Math.round((wins / played) * 100) : 0,
      topScorers,
      topAssisters
    };
  }, [friendlyMatches]);

  // Lista filtrada
  const filteredMatches = useMemo(() => {
    return friendlyMatches.filter((m) => {
      const matchName = m.opponentName.toLowerCase().includes(searchOpponent.toLowerCase());
      if (!matchName) return false;

      if (filterPeriod === '30days') {
        const matchTime = new Date(m.date).getTime();
        const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
        if (matchTime < thirtyDaysAgo) return false;
      } else if (filterPeriod === 'this_year') {
        const matchYear = new Date(m.date).getFullYear();
        const currentYear = new Date().getFullYear();
        if (matchYear !== currentYear) return false;
      }

      return true;
    });
  }, [friendlyMatches, searchOpponent, filterPeriod]);

  // ----------------------------------------------------
  // HANDLERS DE UPLOAD DE FOTO / LOGO DO TIME
  // ----------------------------------------------------
  const handleOpenPhotoModal = (type: 'squad' | 'logo') => {
    setPhotoModalType(type);
    setPreviewImage(type === 'squad' ? currentGroup?.teamSquadPhoto || null : currentGroup?.teamLogoUrl || null);
    setPhotoPosition(currentGroup?.teamSquadPhotoPosition || 'center');
    setPhotoFit(currentGroup?.teamSquadPhotoFit || 'cover');
    setPhotoError(null);
    setShowPhotoModal(true);
  };

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validação de formato
    const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setPhotoError('Formato inválido. Selecione um arquivo JPG, PNG ou WebP.');
      return;
    }

    // Limite de 12MB antes de compressão
    if (file.size > 12 * 1024 * 1024) {
      setPhotoError('Arquivo muito grande (máximo 12MB).');
      return;
    }

    try {
      setIsUploadingPhoto(true);
      setPhotoError(null);
      // Alta resolução e nitidez preservada:
      // Para foto do time: Full HD (1920x1080) com qualidade 0.88 para nitidez cristalina
      // Para o escudo do time: 1024x1024 com qualidade 0.90
      const isSquad = photoModalType === 'squad';
      const compressed = await compressImage(file, {
        maxWidth: isSquad ? 1920 : 1024,
        maxHeight: isSquad ? 1080 : 1024,
        quality: isSquad ? 0.88 : 0.90,
        mimeType: file.type === 'image/png' ? 'image/png' : 'image/jpeg'
      });
      setPreviewImage(compressed);
    } catch (err) {
      setPhotoError('Não foi possível processar a imagem. Tente outra foto.');
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleSaveTeamBranding = async () => {
    try {
      setIsUploadingPhoto(true);
      if (photoModalType === 'squad') {
        await updateTeamBranding({
          teamSquadPhoto: previewImage || '',
          teamSquadPhotoPosition: photoPosition,
          teamSquadPhotoFit: photoFit
        });
        showToast('Foto do elenco salva com alta definição!');
      } else {
        await updateTeamBranding({ teamLogoUrl: previewImage || '' });
        showToast('Escudo/logo do time atualizado com sucesso!');
      }
      setShowPhotoModal(false);
    } catch (err) {
      setPhotoError('Erro ao salvar no servidor. Verifique sua conexão.');
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleRemoveBrandingPhoto = async () => {
    try {
      setIsUploadingPhoto(true);
      if (photoModalType === 'squad') {
        await updateTeamBranding({ teamSquadPhoto: '' });
        showToast('Foto oficial do time removida.');
      } else {
        await updateTeamBranding({ teamLogoUrl: '' });
        showToast('Logo do time removida.');
      }
      setShowPhotoModal(false);
    } catch (err) {
      setPhotoError('Erro ao remover imagem.');
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleDeleteMatch = async () => {
    if (!deleteConfirmId) return;
    try {
      setIsDeleting(true);
      await deleteFriendlyMatch(deleteConfirmId);
      if (selectedMatchForDetail?.id === deleteConfirmId) {
        setSelectedMatchForDetail(null);
      }
      showToast('Amistoso excluído com sucesso.');
      setDeleteConfirmId(null);
    } catch (err) {
      showToast('Falha ao excluir o amistoso.', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6 pb-20 animate-fadeIn">
      {/* Toast Alert */}
      {toastMessage && (
        <div
          className={`fixed top-5 right-5 z-50 px-4 py-3 rounded-xl shadow-2xl flex items-center gap-3 text-sm font-bold border transition-all ${
            toastMessage.type === 'success'
              ? 'bg-emerald-950/90 border-emerald-500/50 text-emerald-200 shadow-emerald-900/30'
              : 'bg-rose-950/90 border-rose-500/50 text-rose-200 shadow-rose-900/30'
          }`}
        >
          {toastMessage.type === 'success' ? (
            <Check className="w-5 h-5 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
          )}
          <span>{toastMessage.text}</span>
        </div>
      )}

      {/* ==================================================== */}
      {/* 1. CABEÇALHO DA ABA (FOTO DO ELENCO & LOGO DO TIME) */}
      {/* ==================================================== */}
      <section className="relative overflow-hidden rounded-3xl border border-stone-800 bg-stone-900 shadow-2xl">
        {/* Banner com Foto do Time */}
        <div className="relative w-full h-56 sm:h-72 md:h-80 bg-stone-950 flex items-center justify-center overflow-hidden">
          {currentGroup?.teamSquadPhoto ? (
            <img
              src={currentGroup.teamSquadPhoto}
              alt="Foto do Time"
              className={`w-full h-full ${
                currentGroup.teamSquadPhotoFit === 'contain' ? 'object-contain' : 'object-cover'
              } ${
                currentGroup.teamSquadPhotoPosition === 'top'
                  ? 'object-top'
                  : currentGroup.teamSquadPhotoPosition === 'bottom'
                  ? 'object-bottom'
                  : 'object-center'
              } filter brightness-95 hover:scale-105 transition-transform duration-700`}
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-stone-900 via-stone-950 to-amber-950/30 p-6 text-center">
              <div className="w-16 h-16 rounded-2xl bg-stone-800/80 border border-stone-700/60 flex items-center justify-center text-amber-400 mb-3 shadow-inner">
                <Users className="w-8 h-8 opacity-80" />
              </div>
              <p className="text-stone-300 font-bold text-sm sm:text-base">Foto Oficial do Elenco</p>
              {isAdmin ? (
                <p className="text-xs text-amber-400/80 mt-1 max-w-sm">
                  Adicione a foto oficial do time para exibir em destaque no topo da aba de amistosos.
                </p>
              ) : (
                <p className="text-xs text-stone-500 mt-1">A foto do elenco ainda não foi adicionada pela diretoria.</p>
              )}
            </div>
          )}

          {/* Gradiente escuro para legibilidade */}
          <div className="absolute inset-0 bg-gradient-to-t from-stone-950 via-stone-950/40 to-transparent" />

          {/* Brasão / Logo do Time sobreposta à foto */}
          <div className="absolute bottom-4 left-4 sm:bottom-6 sm:left-6 flex items-end gap-3 sm:gap-4 z-10">
            <div className="relative group/logo">
              <div className="w-16 h-16 sm:w-20 sm:h-20 md:w-24 md:h-24 rounded-2xl bg-stone-900/90 border-2 border-amber-400/60 p-1.5 shadow-2xl backdrop-blur-md flex items-center justify-center overflow-hidden">
                {currentGroup?.teamLogoUrl ? (
                  <img
                    src={currentGroup.teamLogoUrl}
                    alt="Escudo do Time"
                    className="w-full h-full object-contain filter drop-shadow-md"
                  />
                ) : (
                  <Shield className="w-8 h-8 sm:w-10 sm:h-10 text-amber-400" />
                )}
              </div>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => handleOpenPhotoModal('logo')}
                  title="Trocar logo do time"
                  className="absolute -top-1.5 -right-1.5 p-1.5 bg-amber-500 hover:bg-amber-400 text-stone-950 rounded-lg shadow-lg font-bold transition-all hover:scale-110"
                >
                  <Camera className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="pb-1 text-white">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30">
                  Amistosos Oficiais
                </span>
                <span className="text-xs text-stone-400 hidden sm:inline">Jogos Externos</span>
              </div>
              <h1 className="text-xl sm:text-2xl md:text-3xl font-black tracking-tight text-white drop-shadow">
                {currentGroup?.name || 'Nosso Time'}
              </h1>
              <p className="text-xs text-stone-300 line-clamp-1">
                Registro oficial dos jogos contra times convidados
              </p>
            </div>
          </div>

          {/* Botões de Ação do Topo (Apenas para Administradores) */}
          {isAdmin && (
            <div className="absolute top-4 right-4 z-20 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleOpenPhotoModal('squad')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-900/80 hover:bg-stone-800 text-xs font-bold text-stone-200 border border-stone-700 backdrop-blur-md shadow-lg transition-all"
              >
                <Camera className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden sm:inline">Trocar foto do time</span>
                <span className="sm:hidden">Foto</span>
              </button>
              <button
                type="button"
                onClick={() => handleOpenPhotoModal('logo')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-900/80 hover:bg-stone-800 text-xs font-bold text-stone-200 border border-stone-700 backdrop-blur-md shadow-lg transition-all"
              >
                <Shield className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden sm:inline">Trocar logo do time</span>
                <span className="sm:hidden">Logo</span>
              </button>
            </div>
          )}
        </div>

        {/* Resumo Estatístico em Fita Inferior */}
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 divide-x divide-y sm:divide-y-0 divide-stone-800/80 bg-stone-950/70 border-t border-stone-800 text-center py-3">
          <div className="p-2">
            <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block">Jogos</span>
            <span className="text-xl font-black text-white">{statsSummary.played}</span>
          </div>
          <div className="p-2">
            <span className="text-[11px] font-bold text-emerald-400 uppercase tracking-wider block">Vitórias</span>
            <span className="text-xl font-black text-emerald-400">{statsSummary.wins}</span>
          </div>
          <div className="p-2">
            <span className="text-[11px] font-bold text-amber-400 uppercase tracking-wider block">Empates</span>
            <span className="text-xl font-black text-amber-400">{statsSummary.draws}</span>
          </div>
          <div className="p-2">
            <span className="text-[11px] font-bold text-rose-400 uppercase tracking-wider block">Derrotas</span>
            <span className="text-xl font-black text-rose-400">{statsSummary.losses}</span>
          </div>
          <div className="p-2">
            <span className="text-[11px] font-bold text-sky-400 uppercase tracking-wider block">Gols Pró</span>
            <span className="text-xl font-black text-sky-400">{statsSummary.goalsFor}</span>
          </div>
          <div className="p-2">
            <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block">Gols Sofridos</span>
            <span className="text-xl font-black text-stone-300">{statsSummary.goalsAgainst}</span>
          </div>
        </div>
      </section>

      {/* ==================================================== */}
      {/* 2. BARRA DE CONTROLE: BOTÃO NOVO JOGO & FILTROS */}
      {/* ==================================================== */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Busca e Período */}
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-4 h-4 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchOpponent}
              onChange={(e) => setSearchOpponent(e.target.value)}
              placeholder="Buscar por adversário..."
              className="w-full pl-9 pr-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-xs sm:text-sm text-white placeholder-stone-500 focus:outline-none focus:border-amber-400 transition-colors"
            />
          </div>

          <div className="flex items-center gap-1 bg-stone-900 border border-stone-800 rounded-xl p-1 text-xs font-bold text-stone-400">
            <button
              type="button"
              onClick={() => setFilterPeriod('all')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                filterPeriod === 'all' ? 'bg-amber-400 text-stone-950 font-black' : 'hover:text-white'
              }`}
            >
              Todos
            </button>
            <button
              type="button"
              onClick={() => setFilterPeriod('30days')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                filterPeriod === '30days' ? 'bg-amber-400 text-stone-950 font-black' : 'hover:text-white'
              }`}
            >
              Últimos 30d
            </button>
            <button
              type="button"
              onClick={() => setFilterPeriod('this_year')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                filterPeriod === 'this_year' ? 'bg-amber-400 text-stone-950 font-black' : 'hover:text-white'
              }`}
            >
              Este Ano
            </button>
          </div>
        </div>

        {/* Botão Cadastrar Amistoso (Visível Apenas para Admins) */}
        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              setEditingMatch(null);
              setShowMatchModal(true);
            }}
            className="flex items-center justify-center gap-2 px-5 py-2.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-stone-950 font-black text-xs sm:text-sm rounded-xl shadow-lg shadow-amber-950/20 transition-all hover:scale-[1.02] shrink-0"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span>Novo Amistoso</span>
          </button>
        )}
      </div>

      {/* ==================================================== */}
      {/* 3. HISTÓRICO E RESULTADOS DOS AMISTOSOS (EM DESTAQUE NO TOPO) */}
      {/* ==================================================== */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-400/20 border border-amber-400/30 flex items-center justify-center text-amber-400">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-black uppercase tracking-wider text-white flex items-center gap-2">
                Histórico & Resultados dos Amistosos
                <span className="text-xs px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30 font-bold">
                  {filteredMatches.length}
                </span>
              </h2>
              <p className="text-xs text-stone-400">
                Acompanhe o desempenho, placares e detalhes de cada jogo disputado
              </p>
            </div>
          </div>
          {searchOpponent && (
            <button
              type="button"
              onClick={() => setSearchOpponent('')}
              className="text-xs font-bold text-amber-400 hover:text-amber-300 underline"
            >
              Limpar busca
            </button>
          )}
        </div>

        {filteredMatches.length === 0 ? (
          <div className="p-8 sm:p-14 rounded-3xl bg-stone-900/50 border border-dashed border-stone-800 text-center shadow-lg">
            <div className="w-16 h-16 rounded-2xl bg-stone-800/60 border border-stone-700/50 flex items-center justify-center text-stone-400 mx-auto mb-3.5">
              <Trophy className="w-8 h-8 text-amber-400/70" />
            </div>
            <h3 className="text-lg font-black text-white mb-1">Nenhum amistoso encontrado</h3>
            <p className="text-xs sm:text-sm text-stone-400 max-w-sm mx-auto mb-5">
              {searchOpponent
                ? `Nenhum resultado com o termo "${searchOpponent}".`
                : 'Nenhum jogo amistoso foi registrado ainda para este grupo.'}
            </p>
            {isAdmin && !searchOpponent && (
              <button
                type="button"
                onClick={() => {
                  setEditingMatch(null);
                  setShowMatchModal(true);
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-stone-950 text-sm font-black rounded-xl transition-all shadow-lg shadow-amber-950/30 hover:scale-105"
              >
                <Plus className="w-4 h-4 stroke-[3]" />
                <span>Registrar Primeiro Amistoso</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
            {filteredMatches.map((match) => {
              const isWin = match.ourScore > match.opponentScore;
              const isDraw = match.ourScore === match.opponentScore;
              const isLoss = match.ourScore < match.opponentScore;

              const badgeColor = isWin
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50 shadow-sm shadow-emerald-950/30'
                : isDraw
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/50 shadow-sm shadow-amber-950/30'
                : 'bg-rose-500/20 text-rose-300 border-rose-500/50 shadow-sm shadow-rose-950/30';

              const badgeLabel = isWin ? 'VITÓRIA' : isDraw ? 'EMPATE' : 'DERROTA';

              return (
                <div
                  key={match.id}
                  onClick={() => setSelectedMatchForDetail(match)}
                  className="group relative cursor-pointer p-4 sm:p-5 rounded-2xl sm:rounded-3xl bg-gradient-to-b from-stone-900 via-stone-900/95 to-stone-950 hover:from-stone-850 hover:to-stone-900 border-2 border-stone-800/90 hover:border-amber-400/60 shadow-xl transition-all duration-200 hover:-translate-y-0.5"
                >
                  {/* Cabeçalho do Card: Data, Horário e Badge de Resultado em Destaque */}
                  <div className="flex items-center justify-between gap-2 mb-3.5 pb-2.5 border-b border-stone-800/80">
                    <div className="flex items-center gap-2 sm:gap-3 text-stone-300 text-xs sm:text-sm font-bold">
                      <span className="flex items-center gap-1.5">
                        <Calendar className="w-4 h-4 text-amber-400 shrink-0" />
                        {match.date.split('-').reverse().join('/')}
                      </span>
                      {match.time && (
                        <span className="flex items-center gap-1.5 text-stone-400">
                          <Clock className="w-3.5 h-3.5 text-stone-500 shrink-0" />
                          {match.time}
                        </span>
                      )}
                    </div>
                    <span className={`text-[11px] font-black tracking-wider px-3 py-1 rounded-full border ${badgeColor}`}>
                      {badgeLabel}
                    </span>
                  </div>

                  {/* Placar Confronto Amplo e Nítido */}
                  <div className="flex items-center justify-between py-3 my-1">
                    {/* Nosso Time */}
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-stone-950 border-2 border-stone-700/80 p-1.5 flex items-center justify-center shrink-0 shadow-md group-hover:border-amber-400/40 transition-colors">
                        {currentGroup?.teamLogoUrl ? (
                          <img
                            src={currentGroup.teamLogoUrl}
                            alt="Nosso Time"
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <Shield className="w-7 h-7 text-amber-400" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <span className="text-xs uppercase tracking-wider text-amber-400/80 font-black block">Nosso Time</span>
                        <span className="text-sm sm:text-base font-black text-white truncate block">
                          {currentGroup?.name || 'Nosso Time'}
                        </span>
                      </div>
                    </div>

                    {/* Placar Central Ampliado */}
                    <div className="px-4 sm:px-6 py-2 sm:py-2.5 rounded-2xl bg-stone-950/90 border-2 border-stone-800 flex items-center gap-2.5 sm:gap-3.5 shadow-inner shrink-0 mx-2">
                      <span
                        className={`text-2xl sm:text-3xl font-black ${
                          isWin ? 'text-emerald-400' : isLoss ? 'text-stone-300' : 'text-amber-400'
                        }`}
                      >
                        {match.ourScore}
                      </span>
                      <span className="text-sm sm:text-base font-black text-stone-600 select-none">×</span>
                      <span
                        className={`text-2xl sm:text-3xl font-black ${
                          isLoss ? 'text-rose-400' : isWin ? 'text-stone-300' : 'text-amber-400'
                        }`}
                      >
                        {match.opponentScore}
                      </span>
                    </div>

                    {/* Time Adversário */}
                    <div className="flex items-center justify-end gap-3 flex-1 min-w-0 text-right">
                      <div className="min-w-0">
                        <span className="text-xs uppercase tracking-wider text-stone-500 font-black block">Adversário</span>
                        <span className="text-sm sm:text-base font-black text-stone-200 truncate block">
                          {match.opponentName}
                        </span>
                      </div>
                      <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-stone-950 border-2 border-stone-700/80 p-1.5 flex items-center justify-center shrink-0 shadow-md group-hover:border-stone-600 transition-colors">
                        {match.opponentLogoUrl ? (
                          <img
                            src={match.opponentLogoUrl}
                            alt={match.opponentName}
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <Shield className="w-7 h-7 text-stone-500" />
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Rodapé do Card: Local, Convocados e Ações */}
                  <div className="flex items-center justify-between pt-3 mt-1 border-t border-stone-800/80 text-xs text-stone-400">
                    <div className="flex items-center gap-1.5 truncate max-w-[65%]">
                      {match.location ? (
                        <>
                          <MapPin className="w-3.5 h-3.5 text-stone-500 shrink-0" />
                          <span className="truncate font-medium text-stone-300">{match.location}</span>
                        </>
                      ) : (
                        <span className="font-medium text-stone-400">
                          {match.lineup?.length || 0} jogadores convocados
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      {isAdmin && (
                        <div
                          className="flex items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMatch(match);
                              setShowMatchModal(true);
                            }}
                            title="Editar amistoso"
                            className="p-1.5 rounded-lg text-stone-400 hover:text-amber-400 hover:bg-stone-800 transition-colors"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmId(match.id)}
                            title="Excluir amistoso"
                            className="p-1.5 rounded-lg text-stone-400 hover:text-rose-400 hover:bg-stone-800 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                      <span className="flex items-center text-xs font-bold text-amber-400 group-hover:translate-x-1 transition-transform">
                        Ver detalhes <ChevronRight className="w-4 h-4 ml-0.5" />
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ==================================================== */}
      {/* 4. RANKINGS DE ARTILHARIA E ASSISTÊNCIAS DOS AMISTOSOS */}
      {/* ==================================================== */}
      {(statsSummary.topScorers.length > 0 || statsSummary.topAssisters.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          {/* Top Artilheiros */}
          <div className="p-4 sm:p-5 rounded-2xl sm:rounded-3xl bg-stone-900/80 border border-stone-800 shadow-lg">
            <div className="flex items-center justify-between mb-3.5 pb-2 border-b border-stone-800/80">
              <div className="flex items-center gap-2.5 text-amber-400">
                <div className="w-7 h-7 rounded-lg bg-amber-400/20 flex items-center justify-center">
                  <Trophy className="w-4 h-4" />
                </div>
                <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-white">
                  Artilheiros dos Amistosos
                </h3>
              </div>
              <span className="text-[11px] font-bold text-stone-400">Total de Gols</span>
            </div>
            {statsSummary.topScorers.length === 0 ? (
              <p className="text-xs text-stone-500 py-3 text-center">Nenhum gol registrado ainda.</p>
            ) : (
              <div className="space-y-2">
                {statsSummary.topScorers.slice(0, 5).map((scorer, idx) => (
                  <div
                    key={scorer.userId}
                    className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-stone-950/60 border border-stone-800/80"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black ${
                          idx === 0
                            ? 'bg-amber-400 text-stone-950'
                            : idx === 1
                            ? 'bg-stone-300 text-stone-950'
                            : idx === 2
                            ? 'bg-amber-700 text-amber-100'
                            : 'bg-stone-800 text-stone-400'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span className="text-xs sm:text-sm font-bold text-stone-200">{scorer.name}</span>
                    </div>
                    <span className="text-xs sm:text-sm font-black text-amber-400">
                      {scorer.goals} {scorer.goals === 1 ? 'gol' : 'gols'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Top Assistências */}
          <div className="p-4 sm:p-5 rounded-2xl sm:rounded-3xl bg-stone-900/80 border border-stone-800 shadow-lg">
            <div className="flex items-center justify-between mb-3.5 pb-2 border-b border-stone-800/80">
              <div className="flex items-center gap-2.5 text-sky-400">
                <div className="w-7 h-7 rounded-lg bg-sky-400/20 flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-white">
                  Líderes de Assistências
                </h3>
              </div>
              <span className="text-[11px] font-bold text-stone-400">Total de Passes</span>
            </div>
            {statsSummary.topAssisters.length === 0 ? (
              <p className="text-xs text-stone-500 py-3 text-center">Nenhuma assistência registrada ainda.</p>
            ) : (
              <div className="space-y-2">
                {statsSummary.topAssisters.slice(0, 5).map((assister, idx) => (
                  <div
                    key={assister.userId}
                    className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-stone-950/60 border border-stone-800/80"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black ${
                          idx === 0
                            ? 'bg-sky-400 text-stone-950'
                            : idx === 1
                            ? 'bg-stone-300 text-stone-950'
                            : idx === 2
                            ? 'bg-amber-700 text-amber-100'
                            : 'bg-stone-800 text-stone-400'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span className="text-xs sm:text-sm font-bold text-stone-200">{assister.name}</span>
                    </div>
                    <span className="text-xs sm:text-sm font-black text-sky-400">
                      {assister.assists} {assister.assists === 1 ? 'assist' : 'assists'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* 5. MODAL DE DETALHES DO AMISTOSO                     */}
      {/* ==================================================== */}
      {selectedMatchForDetail && (
        <MatchDetailModal
          match={selectedMatchForDetail}
          currentGroup={currentGroup}
          isAdmin={isAdmin}
          onClose={() => setSelectedMatchForDetail(null)}
          onEdit={() => {
            setEditingMatch(selectedMatchForDetail);
            setShowMatchModal(true);
            setSelectedMatchForDetail(null);
          }}
          onDelete={() => {
            setDeleteConfirmId(selectedMatchForDetail.id);
          }}
        />
      )}

      {/* ==================================================== */}
      {/* 6. MODAL DE CADASTRO / EDIÇÃO DE AMISTOSO            */}
      {/* ==================================================== */}
      {showMatchModal && (
        <MatchFormModal
          isOpen={showMatchModal}
          initialData={editingMatch}
          currentGroup={currentGroup}
          groupMembers={groupMembers}
          onClose={() => {
            setShowMatchModal(false);
            setEditingMatch(null);
          }}
          onSave={async (savedData) => {
            try {
              await saveFriendlyMatch(savedData);
              showToast(
                editingMatch
                  ? 'Amistoso atualizado com sucesso!'
                  : 'Amistoso registrado com sucesso!'
              );
              setShowMatchModal(false);
              setEditingMatch(null);
            } catch (e) {
              showToast('Erro ao salvar amistoso.', 'error');
            }
          }}
        />
      )}

      {/* ==================================================== */}
      {/* 7. MODAL DE UPLOAD DE FOTO / LOGO DO TIME            */}
      {/* ==================================================== */}
      {showPhotoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-md rounded-3xl bg-stone-900 border border-stone-800 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-800">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Camera className="w-5 h-5 text-amber-400" />
                <span>
                  {photoModalType === 'squad' ? 'Foto Oficial do Elenco' : 'Brasão / Escudo do Time'}
                </span>
              </h3>
              <button
                type="button"
                onClick={() => setShowPhotoModal(false)}
                className="p-1 rounded-lg text-stone-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Instruções e Badge de Alta Resolução */}
            <div className="space-y-1">
              <p className="text-xs text-stone-400">
                {photoModalType === 'squad'
                  ? 'Envie a foto oficial do elenco. O sistema agora processa em Alta Definição (Full HD 1080p) sem perda de nitidez.'
                  : 'Envie a logo ou escudo do time (JPG, PNG com fundo transparente ou WebP).'}
              </p>
              {photoModalType === 'squad' && (
                <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-[10px] font-bold text-emerald-400">
                  <span>✓ Nitidez Preservada • Resolução Full HD (1920×1080)</span>
                </div>
              )}
            </div>

            {/* Área de Preview com Enquadramento Ativo */}
            <div className="relative w-full aspect-video rounded-2xl bg-stone-950 border border-dashed border-stone-800 flex items-center justify-center overflow-hidden">
              {previewImage ? (
                <img
                  src={previewImage}
                  alt="Pré-visualização"
                  className={`w-full h-full ${
                    photoModalType === 'squad'
                      ? `${photoFit === 'contain' ? 'object-contain p-2' : 'object-cover'} ${
                          photoPosition === 'top'
                            ? 'object-top'
                            : photoPosition === 'bottom'
                            ? 'object-bottom'
                            : 'object-center'
                        }`
                      : 'object-contain p-4'
                  }`}
                />
              ) : (
                <div className="text-center p-4 text-stone-500">
                  <ImageIcon className="w-10 h-10 mx-auto mb-2 opacity-50" />
                  <span className="text-xs font-semibold">Nenhuma imagem selecionada</span>
                </div>
              )}
            </div>

            {/* Controles de Enquadramento e Ajuste para Foto do Time */}
            {photoModalType === 'squad' && previewImage && (
              <div className="p-3 rounded-2xl bg-stone-950/80 border border-stone-800 space-y-3">
                {/* Enquadramento Vertical */}
                <div>
                  <span className="text-[11px] font-bold text-stone-300 block mb-1.5">
                    Foco / Alinhamento Vertical:
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPhotoPosition('top')}
                      className={`py-1.5 px-2 rounded-xl text-xs font-bold transition-all ${
                        photoPosition === 'top'
                          ? 'bg-amber-400 text-stone-950 shadow-md font-black'
                          : 'bg-stone-900 text-stone-400 hover:text-white border border-stone-800'
                      }`}
                    >
                      Topo (Cabeças)
                    </button>
                    <button
                      type="button"
                      onClick={() => setPhotoPosition('center')}
                      className={`py-1.5 px-2 rounded-xl text-xs font-bold transition-all ${
                        photoPosition === 'center'
                          ? 'bg-amber-400 text-stone-950 shadow-md font-black'
                          : 'bg-stone-900 text-stone-400 hover:text-white border border-stone-800'
                      }`}
                    >
                      Centro (Padrão)
                    </button>
                    <button
                      type="button"
                      onClick={() => setPhotoPosition('bottom')}
                      className={`py-1.5 px-2 rounded-xl text-xs font-bold transition-all ${
                        photoPosition === 'bottom'
                          ? 'bg-amber-400 text-stone-950 shadow-md font-black'
                          : 'bg-stone-900 text-stone-400 hover:text-white border border-stone-800'
                      }`}
                    >
                      Base (Pés)
                    </button>
                  </div>
                </div>

                {/* Modo de Exibição */}
                <div>
                  <span className="text-[11px] font-bold text-stone-300 block mb-1.5">
                    Modo de Exibição:
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPhotoFit('cover')}
                      className={`py-1.5 px-2 rounded-xl text-xs font-bold transition-all ${
                        photoFit === 'cover'
                          ? 'bg-amber-400 text-stone-950 shadow-md font-black'
                          : 'bg-stone-900 text-stone-400 hover:text-white border border-stone-800'
                      }`}
                    >
                      Preencher Banner
                    </button>
                    <button
                      type="button"
                      onClick={() => setPhotoFit('contain')}
                      className={`py-1.5 px-2 rounded-xl text-xs font-bold transition-all ${
                        photoFit === 'contain'
                          ? 'bg-amber-400 text-stone-950 shadow-md font-black'
                          : 'bg-stone-900 text-stone-400 hover:text-white border border-stone-800'
                      }`}
                    >
                      Foto Completa (Sem cortes)
                    </button>
                  </div>
                </div>
              </div>
            )}

            {photoError && (
              <div className="p-2.5 rounded-xl bg-rose-950/60 border border-rose-800/80 text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{photoError}</span>
              </div>
            )}

            {/* Input de Arquivo */}
            <div className="space-y-2">
              <label className="block w-full cursor-pointer">
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageFileChange}
                  className="hidden"
                />
                <div className="w-full py-2.5 px-4 rounded-xl bg-stone-800 hover:bg-stone-750 text-stone-200 text-xs font-bold text-center border border-stone-700 transition-colors flex items-center justify-center gap-2">
                  <Camera className="w-4 h-4 text-amber-400" />
                  <span>
                    {previewImage ? 'Substituir por outra foto (JPG, PNG, WebP)' : 'Escolher arquivo (JPG, PNG, WebP)'}
                  </span>
                </div>
              </label>

              {/* Opção para remover foto atual */}
              {(currentGroup?.teamSquadPhoto || currentGroup?.teamLogoUrl) && (
                <button
                  type="button"
                  onClick={handleRemoveBrandingPhoto}
                  className="w-full py-1.5 text-[11px] text-rose-400 hover:text-rose-300 hover:underline flex items-center justify-center gap-1"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>
                    Remover {photoModalType === 'squad' ? 'foto do elenco' : 'logo do time'} atual
                  </span>
                </button>
              )}
            </div>

            {/* Botões de Ação */}
            <div className="flex items-center gap-2 pt-2 border-t border-stone-800">
              <button
                type="button"
                onClick={() => setShowPhotoModal(false)}
                className="flex-1 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-750 text-xs font-bold text-stone-300 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveTeamBranding}
                disabled={!previewImage || isUploadingPhoto}
                className="flex-1 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-stone-950 text-xs font-black transition-colors flex items-center justify-center gap-1.5 shadow-md"
              >
                {isUploadingPhoto ? (
                  <span>Salvando...</span>
                ) : (
                  <>
                    <Check className="w-4 h-4 stroke-[3]" />
                    <span>Salvar Foto em Alta Definição</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* 8. MODAL DE CONFIRMAÇÃO DE EXCLUSÃO                  */}
      {/* ==================================================== */}
      {deleteConfirmId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-sm rounded-3xl bg-stone-900 border border-stone-800 p-6 shadow-2xl space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-950/80 border border-rose-800/80 flex items-center justify-center text-rose-400 mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="text-center">
              <h3 className="text-base font-black text-white">Excluir Amistoso?</h3>
              <p className="text-xs text-stone-400 mt-1">
                Esta ação é irreversível. O registro do amistoso, sua escalação e os gols lançados serão removidos permanentemente.
              </p>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmId(null)}
                disabled={isDeleting}
                className="flex-1 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-750 text-xs font-bold text-stone-300 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleDeleteMatch}
                disabled={isDeleting}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-black text-white transition-colors flex items-center justify-center gap-1.5 shadow-lg shadow-rose-950/40"
              >
                {isDeleting ? 'Excluindo...' : 'Sim, Excluir'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// =========================================================================
// SUBCOMPONENTE: MODAL DE CADASTRO / EDIÇÃO DE AMISTOSO (FORMULÁRIO COMPLETO)
// =========================================================================
interface MatchFormModalProps {
  isOpen: boolean;
  initialData: FriendlyMatchRecord | null;
  currentGroup: any;
  groupMembers: Record<string, any>;
  onClose: () => void;
  onSave: (data: Partial<FriendlyMatchRecord> & { opponentName: string; ourScore: number; opponentScore: number; date: string }) => Promise<void>;
}

const MatchFormModal: React.FC<MatchFormModalProps> = ({
  isOpen,
  initialData,
  currentGroup,
  groupMembers,
  onClose,
  onSave
}) => {
  // Campos básicos
  const [date, setDate] = useState(initialData?.date || new Date().toISOString().split('T')[0]);
  const [time, setTime] = useState(initialData?.time || '10:00');
  const [location, setLocation] = useState(initialData?.location || '');
  const [opponentName, setOpponentName] = useState(initialData?.opponentName || '');
  const [opponentLogoUrl, setOpponentLogoUrl] = useState(initialData?.opponentLogoUrl || '');
  const [ourScore, setOurScore] = useState<number>(initialData?.ourScore ?? 0);
  const [opponentScore, setOpponentScore] = useState<number>(initialData?.opponentScore ?? 0);
  const [notes, setNotes] = useState(initialData?.notes || '');

  // Escalação: Jogadores selecionados
  const [lineup, setLineup] = useState<FriendlyMatchPlayer[]>(initialData?.lineup || []);

  // Gols registrados
  const [goals, setGoals] = useState<FriendlyMatchGoal[]>(initialData?.goals || []);

  // Aba interna do modal: 'dados' | 'escalacao' | 'gols'
  const [subTab, setSubTab] = useState<'dados' | 'escalacao' | 'gols'>('dados');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Validação: Soma dos gols registrados x placar do nosso time
  const totalGoalsRegistered = goals.length;
  const isGoalCountMismatch = totalGoalsRegistered !== ourScore;

  // Toggle jogador na escalação
  const handleTogglePlayer = (userId: string, member: any) => {
    const existingIndex = lineup.findIndex((p) => p.userId === userId);
    if (existingIndex >= 0) {
      // Remove
      setLineup(lineup.filter((p) => p.userId !== userId));
      // Remove também os gols desse jogador se houver
      setGoals(goals.filter((g) => g.scorerUserId !== userId && g.assistUserId !== userId));
    } else {
      // Adiciona como titular por padrão
      const defaultPos: 'GOL' | 'DEF' | 'MEI' | 'ATA' =
        member.position === 'GOL' ? 'GOL' : member.position === 'DEF' ? 'DEF' : member.position === 'ATA' ? 'ATA' : 'MEI';
      const newPlayer: FriendlyMatchPlayer = {
        userId,
        name: member.nick || member.name || 'Jogador',
        nickname: member.nick || '',
        avatarUrl: member.avatarUrl || member.photoURL || '',
        isStarter: true,
        position: defaultPos
      };
      setLineup([...lineup, newPlayer]);
    }
  };

  // Alternar Titular / Reserva
  const handleToggleStarter = (userId: string) => {
    setLineup(
      lineup.map((p) => (p.userId === userId ? { ...p, isStarter: !p.isStarter } : p))
    );
  };

  // Alterar Posição
  const handleChangePosition = (userId: string, pos: 'GOL' | 'DEF' | 'MEI' | 'ATA') => {
    setLineup(
      lineup.map((p) => (p.userId === userId ? { ...p, position: pos } : p))
    );
  };

  // Adicionar Gol
  const handleAddGoal = () => {
    if (lineup.length === 0) {
      setFormError('Selecione primeiro os jogadores escalados na aba Escalação.');
      return;
    }
    const defaultScorer = lineup[0];
    const newGoal: FriendlyMatchGoal = {
      id: `goal_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      scorerUserId: defaultScorer.userId,
      scorerName: defaultScorer.name,
      assistUserId: undefined,
      assistName: undefined,
      isOwnGoal: false
    };
    setGoals([...goals, newGoal]);
    setFormError(null);
  };

  const handleUpdateGoal = (index: number, updates: Partial<FriendlyMatchGoal>) => {
    const updated = [...goals];
    updated[index] = { ...updated[index], ...updates };
    setGoals(updated);
  };

  const handleRemoveGoal = (index: number) => {
    setGoals(goals.filter((_, i) => i !== index));
  };

  // Upload logo adversário
  const handleOpponentLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImage(file, {
        maxWidth: 512,
        maxHeight: 512,
        quality: 0.88,
        mimeType: file.type === 'image/png' ? 'image/png' : 'image/jpeg'
      });
      setOpponentLogoUrl(compressed);
    } catch (err) {
      setFormError('Falha ao processar o escudo do adversário.');
    }
  };

  // Submissão
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!opponentName.trim()) {
      setFormError('O nome do time adversário é obrigatório.');
      setSubTab('dados');
      return;
    }

    if (!date) {
      setFormError('A data da partida é obrigatória.');
      setSubTab('dados');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSave({
        ...(initialData ? { id: initialData.id, createdAt: initialData.createdAt } : {}),
        date,
        time,
        location,
        opponentName: opponentName.trim(),
        opponentLogoUrl,
        ourScore: Number(ourScore) || 0,
        opponentScore: Number(opponentScore) || 0,
        lineup,
        goals,
        notes
      });
    } catch (err) {
      setFormError('Erro ao salvar. Verifique os campos e tente novamente.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Lista de membros do elenco para seleção
  const squadMembers = useMemo(() => {
    const ids = currentGroup?.memberIds || [];
    return ids.map((id: string) => ({
      userId: id,
      data: groupMembers[id] || { name: 'Jogador', nick: 'Jogador' }
    }));
  }, [currentGroup, groupMembers]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-fadeIn overflow-y-auto">
      <div className="w-full max-w-2xl rounded-3xl bg-stone-900 border border-stone-800 shadow-2xl flex flex-col max-h-[92vh] overflow-hidden my-auto">
        {/* Top Header */}
        <div className="p-4 sm:p-5 border-b border-stone-800 flex items-center justify-between shrink-0 bg-stone-950/50">
          <div>
            <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-400" />
              <span>{initialData ? 'Editar Amistoso' : 'Cadastrar Novo Amistoso'}</span>
            </h2>
            <p className="text-xs text-stone-400">Preencha os dados, escalação e os gols da partida</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-stone-400 hover:text-white hover:bg-stone-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-Tabs de Navegação Interna */}
        <div className="flex border-b border-stone-800 bg-stone-950/80 px-4 pt-2 gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSubTab('dados')}
            className={`pb-2.5 px-3 text-xs font-black uppercase tracking-wider border-b-2 transition-all ${
              subTab === 'dados'
                ? 'border-amber-400 text-amber-300'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            1. Dados & Placar
          </button>
          <button
            type="button"
            onClick={() => setSubTab('escalacao')}
            className={`pb-2.5 px-3 text-xs font-black uppercase tracking-wider border-b-2 transition-all flex items-center gap-1.5 ${
              subTab === 'escalacao'
                ? 'border-amber-400 text-amber-300'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <span>2. Escalação</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-stone-800 text-stone-300">
              {lineup.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('gols')}
            className={`pb-2.5 px-3 text-xs font-black uppercase tracking-wider border-b-2 transition-all flex items-center gap-1.5 ${
              subTab === 'gols'
                ? 'border-amber-400 text-amber-300'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <span>3. Gols ({goals.length})</span>
            {isGoalCountMismatch && ourScore > 0 && (
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" title="Placar divergente dos gols" />
            )}
          </button>
        </div>

        {/* Mensagem de Erro Geral */}
        {formError && (
          <div className="mx-5 mt-4 p-3 rounded-xl bg-rose-950/70 border border-rose-800 text-rose-200 text-xs flex items-center gap-2 shrink-0">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{formError}</span>
          </div>
        )}

        {/* Corpo Scrollável */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* =================================== */}
          {/* TAB 1: DADOS GERAIS E PLACAR       */}
          {/* =================================== */}
          {subTab === 'dados' && (
            <div className="space-y-4 animate-fadeIn">
              {/* Placar em destaque */}
              <div className="p-4 rounded-2xl bg-stone-950 border border-stone-800">
                <span className="text-[11px] font-black uppercase tracking-wider text-amber-400 block mb-3 text-center">
                  Resultado Oficial da Partida
                </span>
                <div className="flex items-center justify-center gap-4 sm:gap-6">
                  {/* Nosso Time */}
                  <div className="text-center flex-1">
                    <span className="text-xs font-bold text-stone-300 block mb-1 truncate">
                      {currentGroup?.name || 'Nosso Time'}
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={ourScore}
                      onChange={(e) => setOurScore(Math.max(0, parseInt(e.target.value) || 0))}
                      className="w-20 text-center py-2 bg-stone-900 border border-stone-700 rounded-xl text-2xl font-black text-amber-400 focus:outline-none focus:border-amber-400"
                    />
                  </div>

                  <span className="text-xl font-black text-stone-600">X</span>

                  {/* Adversário */}
                  <div className="text-center flex-1">
                    <span className="text-xs font-bold text-stone-300 block mb-1 truncate">
                      {opponentName || 'Adversário'}
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={opponentScore}
                      onChange={(e) => setOpponentScore(Math.max(0, parseInt(e.target.value) || 0))}
                      className="w-20 text-center py-2 bg-stone-900 border border-stone-700 rounded-xl text-2xl font-black text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>
              </div>

              {/* Informações do Adversário */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs font-bold text-stone-300">
                    Nome do Time Adversário *
                  </label>
                  <input
                    type="text"
                    required
                    value={opponentName}
                    onChange={(e) => setOpponentName(e.target.value)}
                    placeholder="Ex: Real Boleiros FC"
                    className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-xs sm:text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>

                {/* Upload Logo Adversário (Opcional) */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-stone-300">Logo do Adversário</label>
                  <div className="flex items-center gap-2">
                    {opponentLogoUrl ? (
                      <div className="relative w-10 h-10 rounded-xl bg-stone-950 border border-stone-800 p-1 shrink-0">
                        <img src={opponentLogoUrl} alt="Logo" className="w-full h-full object-contain" />
                        <button
                          type="button"
                          onClick={() => setOpponentLogoUrl('')}
                          className="absolute -top-1 -right-1 p-0.5 bg-rose-600 rounded-full text-white"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <label className="cursor-pointer flex-1">
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleOpponentLogoUpload}
                          className="hidden"
                        />
                        <div className="py-2 px-3 rounded-xl bg-stone-950 hover:bg-stone-850 border border-dashed border-stone-700 text-stone-400 hover:text-white text-xs text-center flex items-center justify-center gap-1.5 transition-colors">
                          <ImageIcon className="w-3.5 h-3.5" />
                          <span>Adicionar</span>
                        </div>
                      </label>
                    )}
                  </div>
                </div>
              </div>

              {/* Data, Horário e Local */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-stone-300">Data do Jogo *</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-xs sm:text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-stone-300">Horário</label>
                  <input
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-xs sm:text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-stone-300">Local / Campo</label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Ex: Arena Soccer Gol"
                    className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-xs sm:text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              {/* Observações */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-stone-300">Observações (Opcional)</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ex: Jogo com chuva, uniforme azul, arbitragem oficial..."
                  className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-xs sm:text-sm text-white focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>
          )}

          {/* =================================== */}
          {/* TAB 2: ESCALAÇÃO DO NOSSO TIME     */}
          {/* =================================== */}
          {subTab === 'escalacao' && (
            <div className="space-y-4 animate-fadeIn">
              <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-800/40 text-amber-200 text-xs flex items-center justify-between">
                <span>
                  Selecione quem participou do amistoso e defina se foi Titular ou Reserva.
                </span>
                <span className="font-black text-amber-400 ml-2">
                  {lineup.filter((p) => p.isStarter).length} Titulares /{' '}
                  {lineup.filter((p) => !p.isStarter).length} Reservas
                </span>
              </div>

              {/* Lista dos convocados para o jogo */}
              <div className="space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400 block">
                  Jogadores do Elenco ({squadMembers.length})
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {squadMembers.map(({ userId, data }) => {
                    const selected = lineup.find((p) => p.userId === userId);
                    return (
                      <div
                        key={userId}
                        className={`p-3 rounded-xl border transition-all ${
                          selected
                            ? 'bg-stone-950 border-amber-400/60 shadow-md'
                            : 'bg-stone-950/40 border-stone-850 opacity-70 hover:opacity-100'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <label className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0">
                            <input
                              type="checkbox"
                              checked={Boolean(selected)}
                              onChange={() => handleTogglePlayer(userId, data)}
                              className="w-4 h-4 rounded text-amber-400 bg-stone-900 border-stone-700 focus:ring-0 focus:ring-offset-0"
                            />
                            <div className="truncate">
                              <span className="text-xs font-bold text-white block truncate">
                                {data.nick || data.name || 'Jogador'}
                              </span>
                              {data.position && (
                                <span className="text-[10px] text-stone-400 uppercase">
                                  {data.position}
                                </span>
                              )}
                            </div>
                          </label>

                          {selected && (
                            <div className="flex items-center gap-1.5 shrink-0">
                              {/* Botão Titular / Reserva */}
                              <button
                                type="button"
                                onClick={() => handleToggleStarter(userId)}
                                className={`px-2 py-0.5 rounded-lg text-[10px] font-black uppercase transition-all ${
                                  selected.isStarter
                                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                    : 'bg-stone-800 text-stone-400'
                                }`}
                              >
                                {selected.isStarter ? 'Titular' : 'Reserva'}
                              </button>

                              {/* Posição */}
                              <select
                                value={selected.position}
                                onChange={(e) =>
                                  handleChangePosition(userId, e.target.value as any)
                                }
                                className="bg-stone-900 border border-stone-700 rounded-lg text-[10px] font-bold text-amber-400 px-1.5 py-0.5 focus:outline-none"
                              >
                                <option value="GOL">GOL</option>
                                <option value="DEF">DEF</option>
                                <option value="MEI">MEI</option>
                                <option value="ATA">ATA</option>
                              </select>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* =================================== */}
          {/* TAB 3: GOLS DO NOSSO TIME          */}
          {/* =================================== */}
          {subTab === 'gols' && (
            <div className="space-y-4 animate-fadeIn">
              {/* Alerta de Validação */}
              {isGoalCountMismatch && (
                <div className="p-3 rounded-xl bg-amber-950/50 border border-amber-600/60 text-amber-200 text-xs flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>
                      Divergência: Placar do nosso time é <strong>{ourScore}</strong>, mas foram
                      registrados <strong>{totalGoalsRegistered}</strong> gols na lista.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOurScore(totalGoalsRegistered)}
                    className="px-2 py-1 bg-amber-400 text-stone-950 font-black rounded-lg text-[10px] hover:bg-amber-300 shrink-0"
                  >
                    Ajustar Placar para {totalGoalsRegistered}
                  </button>
                </div>
              )}

              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-black uppercase tracking-wider text-stone-300">
                    Gols do Nosso Time ({goals.length})
                  </h3>
                  <p className="text-[11px] text-stone-500">
                    Apenas jogadores escalados no amistoso podem ser marcados.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddGoal}
                  className="flex items-center gap-1 px-3 py-1.5 bg-amber-400 hover:bg-amber-300 text-stone-950 text-xs font-black rounded-xl shadow transition-all"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Adicionar Gol</span>
                </button>
              </div>

              {goals.length === 0 ? (
                <div className="p-6 rounded-2xl bg-stone-950/60 border border-dashed border-stone-800 text-center">
                  <p className="text-xs text-stone-400 mb-2">Nenhum gol registrado.</p>
                  <button
                    type="button"
                    onClick={handleAddGoal}
                    className="text-xs text-amber-400 font-bold hover:underline"
                  >
                    + Registrar primeiro gol
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {goals.map((goal, idx) => (
                    <div
                      key={goal.id}
                      className="p-3 rounded-2xl bg-stone-950 border border-stone-800 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
                    >
                      <span className="text-xs font-black text-amber-400 shrink-0">
                        Gol #{idx + 1}
                      </span>

                      {/* Autor do Gol */}
                      <div className="flex-1 min-w-[140px]">
                        <label className="text-[10px] text-stone-500 uppercase font-bold block mb-0.5">
                          Autor do Gol
                        </label>
                        <select
                          value={goal.isOwnGoal ? 'own_goal' : goal.scorerUserId}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === 'own_goal') {
                              handleUpdateGoal(idx, {
                                scorerUserId: 'own_goal',
                                scorerName: 'Gol Contra Adversário',
                                isOwnGoal: true,
                                assistUserId: undefined,
                                assistName: undefined
                              });
                            } else {
                              const p = lineup.find((item) => item.userId === val);
                              handleUpdateGoal(idx, {
                                scorerUserId: val,
                                scorerName: p?.name || 'Jogador',
                                isOwnGoal: false
                              });
                            }
                          }}
                          className="w-full bg-stone-900 border border-stone-700 rounded-xl text-xs text-white px-2 py-1.5 font-semibold focus:outline-none"
                        >
                          {lineup.map((p) => (
                            <option key={p.userId} value={p.userId}>
                              ⚽ {p.name} ({p.position})
                            </option>
                          ))}
                          <option value="own_goal">🚩 Gol Contra Adversário</option>
                        </select>
                      </div>

                      {/* Assistência (Opcional) */}
                      {!goal.isOwnGoal && (
                        <div className="flex-1 min-w-[140px]">
                          <label className="text-[10px] text-stone-500 uppercase font-bold block mb-0.5">
                            Assistência (Opcional)
                          </label>
                          <select
                            value={goal.assistUserId || 'none'}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === 'none') {
                                handleUpdateGoal(idx, {
                                  assistUserId: undefined,
                                  assistName: undefined
                                });
                              } else {
                                const p = lineup.find((item) => item.userId === val);
                                handleUpdateGoal(idx, {
                                  assistUserId: val,
                                  assistName: p?.name || 'Jogador'
                                });
                              }
                            }}
                            className="w-full bg-stone-900 border border-stone-700 rounded-xl text-xs text-stone-300 px-2 py-1.5 font-semibold focus:outline-none"
                          >
                            <option value="none">Sem assistência</option>
                            {lineup
                              .filter((p) => p.userId !== goal.scorerUserId)
                              .map((p) => (
                                <option key={p.userId} value={p.userId}>
                                  👟 {p.name}
                                </option>
                              ))}
                          </select>
                        </div>
                      )}

                      {/* Botão Remover Gol */}
                      <button
                        type="button"
                        onClick={() => handleRemoveGoal(idx)}
                        className="p-2 self-end sm:self-center text-stone-500 hover:text-rose-400 hover:bg-stone-900 rounded-xl transition-colors shrink-0"
                        title="Remover gol"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Rodapé com Botões de Ação */}
          <div className="pt-4 border-t border-stone-800 flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-750 text-xs font-bold text-stone-300 transition-colors"
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 disabled:opacity-50 text-stone-950 text-xs font-black transition-all flex items-center gap-1.5 shadow-lg"
            >
              {isSubmitting ? (
                <span>Salvando...</span>
              ) : (
                <>
                  <Check className="w-4 h-4 stroke-[3]" />
                  <span>Salvar Amistoso</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// =========================================================================
// SUBCOMPONENTE: MODAL DE DETALHES COMPLETOS DO AMISTOSO
// =========================================================================
interface MatchDetailModalProps {
  match: FriendlyMatchRecord;
  currentGroup: any;
  isAdmin: boolean;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

const MatchDetailModal: React.FC<MatchDetailModalProps> = ({
  match,
  currentGroup,
  isAdmin,
  onClose,
  onEdit,
  onDelete
}) => {
  const isWin = match.ourScore > match.opponentScore;
  const isDraw = match.ourScore === match.opponentScore;

  const starters = (match.lineup || []).filter((p) => p.isStarter);
  const bench = (match.lineup || []).filter((p) => !p.isStarter);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-fadeIn overflow-y-auto">
      <div className="w-full max-w-2xl rounded-3xl bg-stone-900 border border-stone-800 shadow-2xl flex flex-col max-h-[92vh] overflow-hidden my-auto">
        {/* Top Header */}
        <div className="p-4 sm:p-5 border-b border-stone-800 flex items-center justify-between shrink-0 bg-stone-950/60">
          <div className="flex items-center gap-2">
            <span
              className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                isWin
                  ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                  : isDraw
                  ? 'bg-amber-500/20 text-amber-400 border-amber-500/40'
                  : 'bg-rose-500/20 text-rose-400 border-rose-500/40'
              }`}
            >
              {isWin ? 'Vitória' : isDraw ? 'Empate' : 'Derrota'}
            </span>
            <span className="text-xs text-stone-400">
              {match.date.split('-').reverse().join('/')} {match.time && `• ${match.time}`}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={onEdit}
                  className="p-1.5 rounded-xl bg-stone-800 hover:bg-stone-750 text-stone-300 hover:text-amber-400 transition-colors"
                  title="Editar"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onDelete}
                  className="p-1.5 rounded-xl bg-stone-800 hover:bg-stone-750 text-stone-300 hover:text-rose-400 transition-colors"
                  title="Excluir"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-stone-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Corpo com Placar, Gols e Escalação */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {/* Placar Oficial */}
          <div className="p-5 rounded-2xl bg-gradient-to-b from-stone-950 to-stone-900 border border-stone-800 text-center">
            <div className="flex items-center justify-between max-w-md mx-auto">
              {/* Nosso Time */}
              <div className="flex flex-col items-center flex-1">
                <div className="w-14 h-14 rounded-2xl bg-stone-950 border-2 border-amber-400/60 p-2 mb-2 flex items-center justify-center shadow-md">
                  {currentGroup?.teamLogoUrl ? (
                    <img
                      src={currentGroup.teamLogoUrl}
                      alt="Nosso Time"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <Shield className="w-8 h-8 text-amber-400" />
                  )}
                </div>
                <span className="text-xs sm:text-sm font-black text-white truncate max-w-[130px]">
                  {currentGroup?.name || 'Nosso Time'}
                </span>
              </div>

              {/* Placar Central */}
              <div className="px-5 py-2 rounded-2xl bg-stone-950 border border-stone-800/80 shadow-inner flex items-center gap-3">
                <span className="text-3xl sm:text-4xl font-black text-amber-400">
                  {match.ourScore}
                </span>
                <span className="text-sm font-bold text-stone-600">x</span>
                <span className="text-3xl sm:text-4xl font-black text-white">
                  {match.opponentScore}
                </span>
              </div>

              {/* Adversário */}
              <div className="flex flex-col items-center flex-1">
                <div className="w-14 h-14 rounded-2xl bg-stone-950 border-2 border-stone-700 p-2 mb-2 flex items-center justify-center shadow-md">
                  {match.opponentLogoUrl ? (
                    <img
                      src={match.opponentLogoUrl}
                      alt={match.opponentName}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <Shield className="w-8 h-8 text-stone-500" />
                  )}
                </div>
                <span className="text-xs sm:text-sm font-black text-stone-200 truncate max-w-[130px]">
                  {match.opponentName}
                </span>
              </div>
            </div>

            {match.location && (
              <p className="text-xs text-stone-400 mt-3 flex items-center justify-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-stone-500" />
                <span>{match.location}</span>
              </p>
            )}
          </div>

          {/* Gols e Assistências da Partida */}
          <div className="space-y-2">
            <h4 className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5" />
              <span>Gols do Nosso Time ({match.goals?.length || 0})</span>
            </h4>

            {(!match.goals || match.goals.length === 0) ? (
              <p className="text-xs text-stone-500 italic p-3 rounded-xl bg-stone-950/40">
                Nenhum gol marcado pelo nosso time nesta partida.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {match.goals.map((goal, idx) => (
                  <div
                    key={goal.id || idx}
                    className="p-3 rounded-xl bg-stone-950 border border-stone-800/80 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-base">⚽</span>
                      <div>
                        <span className="text-xs font-bold text-white block">
                          {goal.scorerName}
                        </span>
                        {goal.assistName && (
                          <span className="text-[10px] text-sky-400 flex items-center gap-1">
                            👟 Assistência: {goal.assistName}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Escalação Visual (Titulares e Reservas) */}
          <div className="space-y-4">
            <h4 className="text-xs font-black uppercase tracking-wider text-stone-300 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-amber-400" />
              <span>Escalação do Nosso Time</span>
            </h4>

            {/* Titulares */}
            <div>
              <span className="text-[11px] font-bold text-emerald-400 uppercase tracking-wider block mb-2">
                Titulares ({starters.length})
              </span>
              {starters.length === 0 ? (
                <p className="text-xs text-stone-500 italic">Nenhum titular registrado.</p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {starters.map((p) => (
                    <div
                      key={p.userId}
                      className="p-2.5 rounded-xl bg-stone-950 border border-stone-800 flex items-center justify-between"
                    >
                      <span className="text-xs font-bold text-white truncate mr-2">
                        {p.name}
                      </span>
                      <span className="text-[10px] font-black text-amber-400 bg-amber-400/10 px-1.5 py-0.5 rounded">
                        {p.position}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Reservas */}
            {bench.length > 0 && (
              <div>
                <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block mb-2">
                  Reservas ({bench.length})
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {bench.map((p) => (
                    <div
                      key={p.userId}
                      className="p-2.5 rounded-xl bg-stone-950/60 border border-stone-850 flex items-center justify-between"
                    >
                      <span className="text-xs font-bold text-stone-300 truncate mr-2">
                        {p.name}
                      </span>
                      <span className="text-[10px] font-black text-stone-400 bg-stone-800 px-1.5 py-0.5 rounded">
                        {p.position}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Observações da Partida */}
          {match.notes && (
            <div className="p-3.5 rounded-xl bg-stone-950/60 border border-stone-800 text-xs text-stone-300">
              <span className="font-bold text-amber-400 block mb-1">Observações:</span>
              <p className="whitespace-pre-wrap">{match.notes}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
