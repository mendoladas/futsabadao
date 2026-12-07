import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useGroup } from '../context/GroupContext';
import { MatchNotificationSettings } from '../types';
import {
  Bell,
  BellRing,
  BellOff,
  Flame,
  Trophy,
  Sparkles,
  Clock,
  Volume2,
  VolumeX,
  Send,
  CheckCircle2,
  Calendar,
  Smartphone,
  ChevronDown,
  ChevronUp,
  Info,
  Check
} from 'lucide-react';

interface MatchNotificationsSectionProps {
  onOpenVotingReminder?: () => void;
  pendingVotesNotice?: { hasPendingMvp: boolean; hasPendingTotw: boolean } | null;
}

const DEFAULT_SETTINGS: MatchNotificationSettings = {
  enabled: true,
  remindMatchDay: true,
  remindPendingMvp: true,
  remindPendingTotw: true,
  preferredTime: '10:00',
  frequency: 'always',
  soundEnabled: true
};

export const MatchNotificationsSection: React.FC<MatchNotificationsSectionProps> = ({
  onOpenVotingReminder,
  pendingVotesNotice
}) => {
  const { firebaseUser, userProfile, updateUserProfile } = useAuth();
  const { currentGroup, matches } = useGroup();

  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [testPushActive, setTestPushActive] = useState<boolean>(false);
  const [testPushMessage, setTestPushMessage] = useState<{
    title: string;
    body: string;
    tag: string;
    iconType: 'flame' | 'trophy' | 'bell';
  } | null>(null);

  // Settings from profile with fallback to defaults
  const settings: MatchNotificationSettings = {
    ...DEFAULT_SETTINGS,
    ...(userProfile?.notificationSettings || {})
  };

  const latestMatch = matches && matches.length > 0 ? matches[0] : null;

  // Real-time detection if MVP voting has been finalized / closed
  const isMvpFinalizedOrExpired = React.useMemo(() => {
    if (!latestMatch) return true;
    if (latestMatch.mvpFinalized || latestMatch.mvpVotingClosed) return true;
    const expiresAt =
      latestMatch.mvpVotingExpiresAt ||
      (latestMatch.createdAt || Date.now()) + 3 * 60 * 60 * 1000;
    return Date.now() > expiresAt;
  }, [latestMatch]);

  // Real-time detection if TOTW voting has been finalized / published or expired
  const isTotwFinalizedOrExpired = React.useMemo(() => {
    if (!currentGroup) return true;
    if (currentGroup.currentTotw) return true;
    if (currentGroup.totwDeadline) {
      const deadlineMs = !isNaN(Number(currentGroup.totwDeadline))
        ? Number(currentGroup.totwDeadline)
        : new Date(currentGroup.totwDeadline).getTime();
      if (Date.now() > deadlineMs) return true;
    }
    return false;
  }, [currentGroup]);

  // If a voting is already finalized or expired, it is STRICTLY suppressed
  const hasPendingMvp = !isMvpFinalizedOrExpired && Boolean(pendingVotesNotice?.hasPendingMvp);
  const hasPendingTotw = !isTotwFinalizedOrExpired && Boolean(pendingVotesNotice?.hasPendingTotw);
  const hasAnyPending = hasPendingMvp || hasPendingTotw;
  const allVotingsConcluded = isMvpFinalizedOrExpired && isTotwFinalizedOrExpired;

  const handleUpdate = async (patch: Partial<MatchNotificationSettings>) => {
    if (!firebaseUser) return;
    const newSettings: MatchNotificationSettings = {
      ...settings,
      ...patch
    };

    setSaving(true);
    try {
      await updateUserProfile({
        notificationSettings: newSettings
      });
    } catch (err) {
      console.error('Erro ao atualizar configurações de notificação:', err);
    } finally {
      setSaving(false);
    }
  };

  // Play a mock push sound if soundEnabled is true
  const triggerAudioEffect = () => {
    if (!settings.soundEnabled) return;
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, audioCtx.currentTime); // D5
      osc.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.12); // A5
      gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.28);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.3);
    } catch {
      // AudioContext may be restricted by browser policy
    }
  };

  // Mock Push Dispatcher
  const handleTriggerTestPush = (type?: 'mvp' | 'totw' | 'match_day') => {
    triggerAudioEffect();

    let title = 'Futsabadão • Lembrete de Partida';
    let body = 'Hoje é dia de racha! Não esqueça de confirmar sua chuteira e presença.';
    let iconType: 'flame' | 'trophy' | 'bell' = 'bell';
    let tag = 'Dia de Racha';

    if (type === 'mvp') {
      if (isMvpFinalizedOrExpired) {
        title = '🏆 Votação de MVP Encerrada';
        body = 'A votação dos Melhores da Partida e Surpresa desta rodada já foi apurada e finalizada. Nenhuma ação pendente.';
        iconType = 'trophy';
        tag = 'MVP Finalizado';
      } else {
        title = '🏆 Votação de Craque da Partida (MVP)';
        body = 'A partida encerrou e seu voto de Craque, 2º/3º e Surpresa da rodada está pendente!';
        iconType = 'trophy';
        tag = 'MVP Pendente';
      }
    } else if (type === 'totw') {
      if (isTotwFinalizedOrExpired) {
        title = '✨ Seleção da Semana (TOTW) Publicada';
        body = 'A escalação oficial do TOTW já foi apurada e publicada no campinho. Votação encerrada.';
        iconType = 'flame';
        tag = 'TOTW Finalizado';
      } else {
        title = '✨ Votação da Seleção da Semana (TOTW)';
        body = 'Escalação do TOTW aberta! Escolha os 7 melhores do racha para a rodada.';
        iconType = 'flame';
        tag = 'TOTW Pendente';
      }
    } else if (hasPendingMvp && !type) {
      title = '🏆 Votação de Craque da Partida (MVP)';
      body = 'A partida encerrou e seu voto de Craque, 2º/3º e Surpresa da rodada está pendente!';
      iconType = 'trophy';
      tag = 'MVP Pendente';
    } else if (hasPendingTotw && !type) {
      title = '✨ Votação da Seleção da Semana (TOTW)';
      body = 'Escalação do TOTW aberta! Escolha os 7 melhores do racha para a rodada.';
      iconType = 'flame';
      tag = 'TOTW Pendente';
    } else if (type === 'match_day' || !type) {
      title = '⚽ Sábado de Futsabadão!';
      body = 'Os times foram sorteados. Chegue 10 minutos mais cedo para o aquecimento!';
      iconType = 'bell';
      tag = 'Hoje tem Racha';
    }

    setTestPushMessage({ title, body, tag, iconType });
    setTestPushActive(true);

    // Save timestamp
    handleUpdate({ lastSimulatedPushAt: Date.now() });

    // Auto dismiss after 6s
    setTimeout(() => {
      setTestPushActive(false);
    }, 6000);
  };

  return (
    <div className="bg-stone-950/85 backdrop-blur-xl border border-amber-500/30 rounded-3xl p-4 sm:p-5 shadow-2xl shadow-black/60 relative overflow-hidden space-y-4">
      {/* Background Glow */}
      <div className="absolute -top-10 -right-10 w-36 h-36 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div
            className={`w-9 h-9 rounded-2xl flex items-center justify-center transition-all ${
              settings.enabled
                ? 'bg-gradient-to-br from-amber-400 to-amber-600 text-stone-950 shadow-md shadow-amber-500/20'
                : 'bg-stone-800 text-stone-400 border border-white/10'
            }`}
          >
            {settings.enabled ? (
              <BellRing className="w-4 h-4 animate-bounce" />
            ) : (
              <BellOff className="w-4 h-4" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-display text-sm sm:text-base font-black uppercase tracking-wider text-white">
                Notificações de Partida
              </h3>
              {settings.enabled ? (
                <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-emerald-500/20 text-emerald-400 border border-emerald-500/40">
                  Ativo
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-stone-800 text-stone-400 border border-white/10">
                  Pausado
                </span>
              )}
            </div>
            <p className="text-[11px] text-stone-400">
              Lembretes inteligentes push (mock) para dias de racha e pendências de voto
            </p>
          </div>
        </div>

        {/* Master Toggle */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleUpdate({ enabled: !settings.enabled })}
            disabled={saving}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
              settings.enabled ? 'bg-amber-400' : 'bg-stone-800'
            }`}
            title={settings.enabled ? 'Desativar todas as notificações' : 'Ativar notificações'}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-stone-950 shadow ring-0 transition duration-200 ease-in-out ${
                settings.enabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Floating Mock Push Notification Banner if triggered */}
      {testPushActive && testPushMessage && (
        <div className="p-3.5 rounded-2xl bg-gradient-to-r from-stone-900 via-stone-900 to-amber-950/60 border-2 border-amber-400/80 shadow-2xl shadow-amber-500/20 flex items-start justify-between gap-3 animate-slideDown">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-400 text-stone-950 flex items-center justify-center shrink-0 shadow mt-0.5">
              {testPushMessage.iconType === 'trophy' ? (
                <Trophy className="w-5 h-5" />
              ) : testPushMessage.iconType === 'flame' ? (
                <Flame className="w-5 h-5 fill-stone-950" />
              ) : (
                <Smartphone className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-400 text-stone-950">
                  {testPushMessage.tag}
                </span>
                <span className="text-[10px] text-stone-400 font-mono">agora mesmo</span>
              </div>
              <h4 className="text-xs font-black text-amber-200 mt-1 truncate">
                {testPushMessage.title}
              </h4>
              <p className="text-[11px] text-stone-300 mt-0.5 leading-snug">
                {testPushMessage.body}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-1 shrink-0">
            {onOpenVotingReminder && (
              <button
                type="button"
                onClick={() => {
                  setTestPushActive(false);
                  onOpenVotingReminder();
                }}
                className="px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-stone-950 font-black text-[10px] uppercase transition-all shadow"
              >
                Abrir
              </button>
            )}
            <button
              type="button"
              onClick={() => setTestPushActive(false)}
              className="text-[10px] text-stone-400 hover:text-white px-2 py-0.5 text-center"
            >
              Fechar
            </button>
          </div>
        </div>
      )}

      {/* Status Bar: Concluded Votings vs Active Pending Alerts */}
      {settings.enabled && (
        <>
          {hasAnyPending ? (
            <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Flame className="w-4 h-4 text-amber-400 shrink-0 animate-pulse" />
                <div className="min-w-0">
                  <span className="text-[11px] font-bold text-amber-300 block truncate">
                    Lembrete Ativo: Votação em Aberto
                  </span>
                  <span className="text-[10px] text-stone-400 block truncate">
                    {hasPendingMvp && hasPendingTotw
                      ? 'Faltam seus votos de Craque (MVP) e Seleção (TOTW)'
                      : hasPendingMvp
                      ? 'Falta seu voto de Melhores da Partida (MVP)'
                      : 'Falta sua escalação da Seleção da Semana (TOTW)'}
                  </span>
                </div>
              </div>

              {onOpenVotingReminder && (
                <button
                  type="button"
                  onClick={onOpenVotingReminder}
                  className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 text-[10px] font-black uppercase tracking-wider transition-all shrink-0 active:scale-95 shadow"
                >
                  Votar
                </button>
              )}
            </div>
          ) : allVotingsConcluded ? (
            <div className="p-2.5 px-3.5 rounded-2xl bg-stone-900/60 border border-white/10 flex items-center justify-between gap-2 text-stone-400">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="text-[11px] text-stone-300">
                  Votações da rodada já finalizadas e apuradas. Nenhuma notificação necessária.
                </span>
              </div>
              <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-stone-800 text-stone-400 shrink-0">
                Encerrado
              </span>
            </div>
          ) : null}
        </>
      )}

      {/* Main Controls Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {/* Toggle 1: Dia de Racha */}
        <button
          type="button"
          onClick={() => handleUpdate({ remindMatchDay: !settings.remindMatchDay })}
          disabled={!settings.enabled || saving}
          className={`p-3 rounded-2xl text-left border transition-all ${
            !settings.enabled
              ? 'opacity-40 bg-stone-900/50 border-white/5 cursor-not-allowed'
              : settings.remindMatchDay
              ? 'bg-stone-900/90 border-amber-500/40 shadow-sm shadow-amber-500/5'
              : 'bg-stone-900/40 border-white/10 hover:border-white/20'
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <Calendar
              className={`w-4 h-4 ${
                settings.remindMatchDay ? 'text-amber-400' : 'text-stone-500'
              }`}
            />
            <div
              className={`w-4 h-4 rounded-md flex items-center justify-center text-[10px] ${
                settings.remindMatchDay
                  ? 'bg-amber-400 text-stone-950 font-bold'
                  : 'border border-stone-600'
              }`}
            >
              {settings.remindMatchDay ? '✓' : ''}
            </div>
          </div>
          <span className="text-xs font-bold text-white block">Dia de Racha</span>
          <span className="text-[10px] text-stone-400 block mt-0.5 leading-snug">
            Avisar confirmações e horários de jogo
          </span>
        </button>

        {/* Toggle 2: Lembrete MVP */}
        <button
          type="button"
          onClick={() => handleUpdate({ remindPendingMvp: !settings.remindPendingMvp })}
          disabled={!settings.enabled || saving}
          className={`p-3 rounded-2xl text-left border transition-all ${
            !settings.enabled
              ? 'opacity-40 bg-stone-900/50 border-white/5 cursor-not-allowed'
              : settings.remindPendingMvp
              ? 'bg-stone-900/90 border-amber-500/40 shadow-sm shadow-amber-500/5'
              : 'bg-stone-900/40 border-white/10 hover:border-white/20'
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <Trophy
              className={`w-4 h-4 ${
                settings.remindPendingMvp ? 'text-amber-400' : 'text-stone-500'
              }`}
            />
            <div className="flex items-center gap-1.5">
              {isMvpFinalizedOrExpired && (
                <span className="text-[8px] font-bold uppercase px-1 rounded bg-stone-800 text-stone-400">
                  Fechada
                </span>
              )}
              <div
                className={`w-4 h-4 rounded-md flex items-center justify-center text-[10px] ${
                  settings.remindPendingMvp
                    ? 'bg-amber-400 text-stone-950 font-bold'
                    : 'border border-stone-600'
                }`}
              >
                {settings.remindPendingMvp ? '✓' : ''}
              </div>
            </div>
          </div>
          <span className="text-xs font-bold text-white block">MVP Sem Voto</span>
          <span className="text-[10px] text-stone-400 block mt-0.5 leading-snug">
            {isMvpFinalizedOrExpired
              ? 'Votação apurada • Silenciada automaticamente'
              : 'Cobrar voto dos 3 craques e surpresa'}
          </span>
        </button>

        {/* Toggle 3: Lembrete TOTW */}
        <button
          type="button"
          onClick={() => handleUpdate({ remindPendingTotw: !settings.remindPendingTotw })}
          disabled={!settings.enabled || saving}
          className={`p-3 rounded-2xl text-left border transition-all ${
            !settings.enabled
              ? 'opacity-40 bg-stone-900/50 border-white/5 cursor-not-allowed'
              : settings.remindPendingTotw
              ? 'bg-stone-900/90 border-amber-500/40 shadow-sm shadow-amber-500/5'
              : 'bg-stone-900/40 border-white/10 hover:border-white/20'
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <Sparkles
              className={`w-4 h-4 ${
                settings.remindPendingTotw ? 'text-amber-400' : 'text-stone-500'
              }`}
            />
            <div className="flex items-center gap-1.5">
              {isTotwFinalizedOrExpired && (
                <span className="text-[8px] font-bold uppercase px-1 rounded bg-stone-800 text-stone-400">
                  Fechada
                </span>
              )}
              <div
                className={`w-4 h-4 rounded-md flex items-center justify-center text-[10px] ${
                  settings.remindPendingTotw
                    ? 'bg-amber-400 text-stone-950 font-bold'
                    : 'border border-stone-600'
                }`}
              >
                {settings.remindPendingTotw ? '✓' : ''}
              </div>
            </div>
          </div>
          <span className="text-xs font-bold text-white block">TOTW Sem Voto</span>
          <span className="text-[10px] text-stone-400 block mt-0.5 leading-snug">
            {isTotwFinalizedOrExpired
              ? 'TOTW publicado • Silenciado automaticamente'
              : 'Avisar sobre o prazo dos 7 da semana'}
          </span>
        </button>
      </div>

      {/* Advanced Drawer Button */}
      <div className="pt-1">
        <button
          type="button"
          onClick={() => setIsExpanded(!isExpanded)}
          className="w-full flex items-center justify-between p-2.5 rounded-xl bg-stone-900/60 hover:bg-stone-900 border border-white/10 text-stone-300 text-xs font-bold transition-all"
        >
          <div className="flex items-center gap-2">
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            <span>Preferências de Horário, Som & Disparo de Teste</span>
          </div>
          {isExpanded ? (
            <ChevronUp className="w-4 h-4 text-stone-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-stone-400" />
          )}
        </button>
      </div>

      {/* Advanced Expandable Box */}
      {isExpanded && (
        <div className="p-4 rounded-2xl bg-stone-900/70 border border-white/10 space-y-4 animate-fadeIn">
          {/* Options Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Preferred Time */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-stone-300 block flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-amber-400" />
                Horário Preferido para Lembrete
              </label>
              <select
                value={settings.preferredTime || '10:00'}
                onChange={(e) => handleUpdate({ preferredTime: e.target.value })}
                disabled={!settings.enabled || saving}
                className="w-full bg-stone-950 border border-white/15 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
              >
                <option value="08:00">Manhã (08:00)</option>
                <option value="10:00">Pré-jogo Manhã (10:00)</option>
                <option value="12:00">Meio-dia (12:00)</option>
                <option value="15:00">Tarde (15:00)</option>
                <option value="18:00">Fim de tarde (18:00)</option>
                <option value="20:00">Noite (20:00)</option>
                <option value="21:30">Pós-racha (21:30)</option>
              </select>
              <span className="text-[10px] text-stone-400 block">
                Janela ideal para o envio automático de avisos do grupo
              </span>
            </div>

            {/* Sound Toggle */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-stone-300 block flex items-center gap-1.5">
                {settings.soundEnabled ? (
                  <Volume2 className="w-3.5 h-3.5 text-amber-400" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5 text-stone-500" />
                )}
                Efeito Sonoro de Push
              </label>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleUpdate({ soundEnabled: !settings.soundEnabled })}
                  disabled={!settings.enabled || saving}
                  className={`flex-1 py-2 px-3 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-2 ${
                    settings.soundEnabled
                      ? 'bg-amber-400/20 border-amber-400/50 text-amber-300'
                      : 'bg-stone-950 border-white/10 text-stone-400'
                  }`}
                >
                  {settings.soundEnabled ? 'Som Ativado 🔔' : 'Silencioso 🔕'}
                </button>

                {settings.soundEnabled && (
                  <button
                    type="button"
                    onClick={triggerAudioEffect}
                    className="p-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs border border-white/10"
                    title="Testar som"
                  >
                    Ouvir
                  </button>
                )}
              </div>
              <span className="text-[10px] text-stone-400 block">
                Toca um alerta sintético suave ao exibir novas notificações
              </span>
            </div>
          </div>

          {/* Test Simulation Controls */}
          <div className="pt-3 border-t border-white/10">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-black uppercase text-amber-300 tracking-wider flex items-center gap-1.5">
                <Send className="w-3.5 h-3.5 text-amber-400" />
                Simular Envio de Notificação Push (Mock)
              </span>
              <span className="text-[10px] text-stone-400">Teste em tempo real</span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleTriggerTestPush('match_day')}
                className="py-2 px-2.5 rounded-xl bg-stone-950 hover:bg-stone-800 border border-white/10 hover:border-amber-400/50 text-[10px] font-bold text-stone-200 transition-all flex items-center justify-center gap-1.5 active:scale-95"
              >
                <Calendar className="w-3 h-3 text-amber-400" />
                <span>Dia de Racha</span>
              </button>

              <button
                type="button"
                onClick={() => handleTriggerTestPush('mvp')}
                className="py-2 px-2.5 rounded-xl bg-stone-950 hover:bg-stone-800 border border-white/10 hover:border-amber-400/50 text-[10px] font-bold text-amber-300 transition-all flex items-center justify-center gap-1.5 active:scale-95"
              >
                <Trophy className="w-3 h-3 text-amber-400" />
                <span>Cobrar MVP</span>
              </button>

              <button
                type="button"
                onClick={() => handleTriggerTestPush('totw')}
                className="py-2 px-2.5 rounded-xl bg-stone-950 hover:bg-stone-800 border border-white/10 hover:border-amber-400/50 text-[10px] font-bold text-sky-300 transition-all flex items-center justify-center gap-1.5 active:scale-95"
              >
                <Sparkles className="w-3 h-3 text-sky-400" />
                <span>Cobrar TOTW</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
