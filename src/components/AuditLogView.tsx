import React, { useState, useMemo } from 'react';
import { useGroup } from '../context/GroupContext';
import { useAuth } from '../context/AuthContext';
import { isGroupOwner } from '../utils/groupPermissions';
import { AuditLogEntry, AuditActionType } from '../types';
import {
  Shield,
  Search,
  Trash2,
  Clock,
  User,
  Activity,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  FileText,
  Sparkles,
  Check
} from 'lucide-react';

export const AuditLogView: React.FC = () => {
  const { currentGroup, auditLogs, deleteAuditLog, clearAllAuditLogs } = useGroup();
  const { firebaseUser } = useAuth();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [expandedLogIds, setExpandedLogIds] = useState<Record<string, boolean>>({});
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  if (!currentGroup || !firebaseUser) return null;

  const isOwner = isGroupOwner(currentGroup, firebaseUser);

  if (!isOwner) {
    return (
      <div className="p-12 rounded-3xl bg-rose-500/10 border border-rose-500/30 text-center flex flex-col items-center justify-center gap-3">
        <Shield className="w-12 h-12 text-rose-400" />
        <h3 className="font-display text-xl font-bold text-rose-300">Acesso Restrito ao Criador</h3>
        <p className="text-xs text-stone-300 max-w-md">
          O registro de auditoria e histórico de alterações do grupo é confidencial e visível exclusivamente para o proprietário criador do grupo.
        </p>
      </div>
    );
  }

  const toggleExpand = (id: string) => {
    setExpandedLogIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const filteredLogs = useMemo(() => {
    return auditLogs.filter((log) => {
      const matchesSearch =
        searchQuery.trim() === '' ||
        log.actorName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        log.actionTitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (log.entityName && log.entityName.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (log.details && log.details.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesType =
        selectedType === 'all' ||
        (selectedType === 'card' && log.actionType === 'edit_card') ||
        (selectedType === 'match' &&
          (log.actionType === 'create_match' ||
            log.actionType === 'delete_match' ||
            log.actionType === 'edit_match_stats' ||
            log.actionType === 'eval_match')) ||
        (selectedType === 'role' &&
          (log.actionType === 'promote_moderator' || log.actionType === 'demote_moderator')) ||
        (selectedType === 'member' && log.actionType === 'remove_member') ||
        (selectedType === 'group' &&
          (log.actionType === 'clear_rsvps' || log.actionType === 'group_settings'));

      return matchesSearch && matchesType;
    });
  }, [auditLogs, searchQuery, selectedType]);

  const formatLogDate = (timestamp: number) => {
    const d = new Date(timestamp);
    return `${d.toLocaleDateString('pt-BR')} às ${d.toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    })}`;
  };

  const getActionBadge = (type: AuditActionType) => {
    switch (type) {
      case 'edit_card':
        return { label: 'Carta FIFA', color: 'bg-amber-500/20 text-amber-300 border-amber-500/30' };
      case 'edit_match_stats':
        return { label: 'Gols & Assistências', color: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' };
      case 'create_match':
        return { label: 'Novo Racha', color: 'bg-sky-500/20 text-sky-300 border-sky-500/30' };
      case 'delete_match':
        return { label: 'Racha Excluído', color: 'bg-rose-500/20 text-rose-300 border-rose-500/30' };
      case 'eval_match':
        return { label: 'Avaliação Estrelas', color: 'bg-purple-500/20 text-purple-300 border-purple-500/30' };
      case 'promote_moderator':
      case 'demote_moderator':
        return { label: 'Permissões ADM', color: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30' };
      case 'remove_member':
        return { label: 'Membros', color: 'bg-rose-500/20 text-rose-300 border-rose-500/30' };
      case 'clear_rsvps':
        return { label: 'Presença Zerada', color: 'bg-amber-500/20 text-amber-300 border-amber-500/30' };
      default:
        return { label: 'Configuração', color: 'bg-stone-500/20 text-stone-300 border-stone-500/30' };
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header Banner */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-[#200914] via-[#14060d] to-[#0b0710] border border-amber-500/30 shadow-2xl flex items-center justify-between flex-wrap gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="font-display text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/40 flex items-center gap-1">
              <Shield className="w-3 h-3" /> Exclusivo do Criador
            </span>
            <span className="text-[11px] text-stone-400 flex items-center gap-1">
              <Clock className="w-3 h-3 text-amber-400" /> Retenção automática de 72h
            </span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-black text-white">
            Log de Auditoria & Alterações
          </h2>
          <p className="text-xs text-stone-300 mt-1 max-w-xl">
            Histórico completo de modificações de cartas, marcações de gols, rachas e permissões realizadas por moderadores e pelo criador.
          </p>
        </div>

        {auditLogs.length > 0 && (
          <button
            type="button"
            onClick={() => setConfirmClearAll(true)}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 transition-colors flex items-center gap-2"
          >
            <Trash2 className="w-4 h-4 text-rose-400" /> Limpar Todo o Histórico
          </button>
        )}
      </div>

      {/* Retention & Privacy Notice */}
      <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center gap-3 text-xs text-amber-200">
        <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
        <span>
          <b>Limpeza Automática:</b> Todos os registros são mantidos por 72 horas para auditoria e expiram automaticamente sem gerar alertas ou notificações aos membros.
        </span>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 rounded-2xl bg-white/5 border border-white/10 flex flex-col sm:flex-row gap-3 items-center justify-between">
        {/* Search */}
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filtrar por autor ou ação..."
            className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-black/40 border border-white/10 text-white text-xs placeholder:text-stone-500 focus:outline-none focus:border-amber-400"
          />
        </div>

        {/* Category Filters */}
        <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
          <span className="text-[11px] text-stone-400 font-bold uppercase mr-1 shrink-0 flex items-center gap-1">
            <SlidersHorizontal className="w-3 h-3 text-amber-400" /> Filtrar:
          </span>
          {[
            { id: 'all', label: 'Todos' },
            { id: 'card', label: 'Cartas' },
            { id: 'match', label: 'Rachas & Gols' },
            { id: 'role', label: 'Permissões' },
            { id: 'group', label: 'Grupo' }
          ].map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedType(cat.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                selectedType === cat.id
                  ? 'bg-amber-400 text-stone-950 shadow'
                  : 'bg-white/5 hover:bg-white/10 text-stone-300'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Log Entries List */}
      {filteredLogs.length === 0 ? (
        <div className="p-12 rounded-3xl bg-white/5 border border-white/10 flex flex-col items-center justify-center text-center gap-3">
          <div className="w-14 h-14 rounded-2xl bg-amber-400/10 border border-amber-400/30 flex items-center justify-center text-amber-400">
            <FileText className="w-7 h-7" />
          </div>
          <h3 className="font-display text-lg text-stone-300">Nenhum registro de auditoria no momento</h3>
          <p className="text-xs text-stone-400 max-w-md">
            {searchQuery || selectedType !== 'all'
              ? 'Nenhum evento corresponde aos filtros selecionados.'
              : 'As alterações realizadas em cartas, gols de partidas, sorteios e permissões nos últimos 3 dias aparecerão automaticamente aqui.'}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filteredLogs.map((log) => {
            const isExpanded = !!expandedLogIds[log.id];
            const badge = getActionBadge(log.actionType);
            const isActorOwner = log.actorRole === 'Criador';

            return (
              <div
                key={log.id}
                className="rounded-2xl bg-white/5 border border-white/10 hover:border-amber-500/30 transition-all overflow-hidden"
              >
                {/* Header row */}
                <div className="p-4 sm:p-5 flex items-center justify-between gap-4 flex-wrap sm:flex-nowrap">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-black/40 border border-white/10 flex items-center justify-center text-amber-400 shrink-0">
                      <Activity className="w-5 h-5" />
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full border ${badge.color}`}>
                          {badge.label}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            isActorOwner
                              ? 'bg-amber-500/20 text-amber-300 border-amber-400/40'
                              : 'bg-sky-500/20 text-sky-300 border-sky-400/40'
                          }`}
                        >
                          {log.actorRole}: {log.actorName}
                        </span>
                      </div>

                      <h4 className="font-bold text-sm text-white mt-1">{log.actionTitle}</h4>

                      <div className="text-xs text-stone-400 flex items-center gap-2 mt-0.5">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3 text-stone-500" /> {formatLogDate(log.timestamp)}
                        </span>
                        {log.entityName && (
                          <>
                            <span>·</span>
                            <span className="text-stone-300 font-medium">{log.entityName}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    {(log.diffBefore || log.diffAfter || log.details) && (
                      <button
                        type="button"
                        onClick={() => toggleExpand(log.id)}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white/10 hover:bg-white/15 text-stone-300 transition-colors flex items-center gap-1"
                      >
                        {isExpanded ? (
                          <>
                            Menos <ChevronUp className="w-3.5 h-3.5" />
                          </>
                        ) : (
                          <>
                            Ver Mudanças <ChevronDown className="w-3.5 h-3.5" />
                          </>
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setDeletingId(log.id)}
                      className="p-2 rounded-lg text-stone-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                      title="Excluir este log"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Expanded Diff / Details */}
                {isExpanded && (
                  <div className="px-5 pb-5 pt-2 border-t border-white/10 bg-black/30 flex flex-col gap-3 text-xs">
                    {log.details && (
                      <div className="p-3 rounded-xl bg-white/5 border border-white/10 text-stone-300">
                        <span className="font-bold text-stone-400 block mb-0.5">Descrição da Operação:</span>
                        {log.details}
                      </div>
                    )}

                    {(log.diffBefore || log.diffAfter) && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {log.diffBefore && (
                          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-200">
                            <span className="font-bold text-rose-300 block mb-1 flex items-center gap-1">
                              ⬅️ Valor / Estado Anterior:
                            </span>
                            <pre className="whitespace-pre-wrap font-sans text-xs break-words">
                              {log.diffBefore}
                            </pre>
                          </div>
                        )}

                        {log.diffAfter && (
                          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-200">
                            <span className="font-bold text-emerald-300 block mb-1 flex items-center gap-1">
                              ➡️ Novo Valor Aplicado:
                            </span>
                            <pre className="whitespace-pre-wrap font-sans text-xs break-words">
                              {log.diffAfter}
                            </pre>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Confirm Delete Single Log */}
      {deletingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-gradient-to-br from-[#2a0a16] to-[#0b0710] border border-rose-500/30 rounded-3xl p-6 shadow-2xl flex flex-col gap-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/20 border border-rose-500/40 text-rose-400 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-white">Excluir Registro?</h3>
              <p className="text-xs text-stone-300 mt-1">
                Esta ação apagará permanentemente esta entrada do histórico de auditoria.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setDeletingId(null)}
                className="flex-1 py-2.5 rounded-xl font-bold bg-white/10 hover:bg-white/20 text-stone-300 text-xs transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteAuditLog(deletingId);
                  setDeletingId(null);
                }}
                className="flex-1 py-2.5 rounded-xl font-bold bg-rose-600 hover:bg-rose-500 text-white text-xs shadow-lg transition-colors"
              >
                Confirmar Exclusão
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Confirm Clear All Logs */}
      {confirmClearAll && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-md bg-gradient-to-br from-[#2a0a16] to-[#0b0710] border border-rose-500/30 rounded-3xl p-6 shadow-2xl flex flex-col gap-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/20 border border-rose-500/40 text-rose-400 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-white">Limpar Todo o Histórico de Auditoria?</h3>
              <p className="text-xs text-stone-300 mt-1">
                Você tem certeza que deseja excluir todos os {auditLogs.length} registros de auditoria do grupo? Esta ação é irreversível.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearAll(false)}
                className="flex-1 py-2.5 rounded-xl font-bold bg-white/10 hover:bg-white/20 text-stone-300 text-xs transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={async () => {
                  await clearAllAuditLogs();
                  setConfirmClearAll(false);
                }}
                className="flex-1 py-2.5 rounded-xl font-bold bg-rose-600 hover:bg-rose-500 text-white text-xs shadow-lg transition-colors"
              >
                Sim, Limpar Tudo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
