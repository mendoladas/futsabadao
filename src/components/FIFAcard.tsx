import React from 'react';
import {
  Target,
  Zap,
  Shield,
  Sparkles,
  Footprints
} from 'lucide-react';
import {
  PlayerCard,
  UserProfile,
  PlayerStats,
  calculateOVR,
  calcCategory,
  getCardTier,
  getEffectivePlayerCard,
  CAT_LABELS,
  CLUB_LOGO_DEFAULT
} from '../types';
import { PlayStyleBadge } from './PlayStyleBadge';
import { AmbulanceIcon } from './AmbulanceIcon';
import { useSafeGroup } from '../context/GroupContext';
import { parseMatchDateToTimestamp } from '../lib/periodStats';
import { MatchRecord } from '../types';

interface FIFAcardProps {
  card: PlayerCard;
  user?: UserProfile | null;
  stats?: PlayerStats;
  className?: string;
  onClick?: () => void;
  activeRole?: 'GOL' | 'LINHA';
  isInjured?: boolean;
  latestMatchOverride?: MatchRecord | null;
  showMvpCelebration?: boolean;
}

export const FIFAcardComponent: React.FC<FIFAcardProps> = ({
  card,
  user,
  stats = { goals: 0, assists: 0, matches: 0 },
  className = '',
  onClick,
  activeRole,
  isInjured,
  latestMatchOverride,
  showMvpCelebration
}) => {
  if (!card) return null;
  const effectiveCard = getEffectivePlayerCard(card, activeRole);
  const playerInjured = isInjured ?? (effectiveCard.isInjured || card?.isInjured);
  const ovr = calculateOVR(effectiveCard, stats);
  const tier = getCardTier(effectiveCard, stats);
  const pos = effectiveCard.isGK ? 'GOL' : (effectiveCard.position as string) === 'ZAG' ? 'DEF' : effectiveCard.position;
  const name = (user?.nick || user?.name || 'JOGADOR').toUpperCase();
  const flagCode = (effectiveCard.nationality || 'br').toLowerCase();

  // Use official Futsabadão logo if missing or if holding old placeholder URL
  const crestUrl =
    !effectiveCard.clubLogo || effectiveCard.clubLogo.includes('unsplash.com')
      ? CLUB_LOGO_DEFAULT
      : effectiveCard.clubLogo;

  const cats = effectiveCard.isGK
    ? ['DIV', 'HAN', 'KIC', 'REF', 'POS']
    : ['PAC', 'SHO', 'PAS', 'CON', 'DEF', 'PHY'];

  const half = Math.ceil(cats.length / 2);
  const leftCats = cats.slice(0, half);
  const rightCats = cats.slice(half);

  // Dynamic Event Colors
  const eventPrimary = effectiveCard.eventPrimaryColor || '#8b2942';
  const eventSecondary = effectiveCard.eventSecondaryColor || '#1c0710';

  const customStyle: React.CSSProperties =
    tier === 'evento'
      ? {
          background: `linear-gradient(165deg, ${eventPrimary} 0%, ${eventSecondary} 85%)`,
          boxShadow: `0 0 35px ${eventPrimary}55, 0 10px 25px rgba(0,0,0,0.5), inset 0 0 0 2px rgba(255,255,255,0.4)`
        }
      : {};

  const isIcon = tier === 'icon';
  const isTotw = tier === 'totw';
  const isTots = false;
  const isTotm = tier === 'totm';
  const isSurprise = tier === 'surprise';
  const isEvento = tier === 'evento';
  const isMotm = tier === 'motm';

  // High-performance DOM ref for card body to avoid mobile React re-render lag
  const cardBodyRef = React.useRef<HTMLDivElement>(null);

  // Direct DOM CSS variable update on mouse hover (0 React re-renders)
  const handleMouseMove = React.useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!cardBodyRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    cardBodyRef.current.style.setProperty('--foil-x', `${x.toFixed(1)}%`);
    cardBodyRef.current.style.setProperty('--foil-y', `${y.toFixed(1)}%`);
  }, []);

  const handleMouseLeave = React.useCallback(() => {
    if (!cardBodyRef.current) return;
    cardBodyRef.current.style.setProperty('--foil-x', '50%');
    cardBodyRef.current.style.setProperty('--foil-y', '50%');
  }, []);

  const isSpecialFoil = isTotw || isTotm || isIcon || isMotm || isSurprise || isEvento || tier === 'gold' || tier === 'elite';
  const isPlatinumBadge = isMotm || isSurprise;
  const isTotmBadge = isTotm;
  const isGoldBadge = isTotw || isIcon || tier === 'gold' || tier === 'elite';
  const isBronzeBadge = tier === 'bronze';

  // Identificação da colocação em Melhores da Partida (1º MVP, 2º e 3º Craques da Partida)
  const motmRank = effectiveCard.motmRank || card.motmRank;
  const isSecondOrThirdMotm = motmRank === 2 || motmRank === 3;
  const isFirstMotm = motmRank === 1 || ((effectiveCard.special === 'motm' || card.special === 'motm') && !isSecondOrThirdMotm);

  const safeGroup = useSafeGroup();
  const targetUserId = card.userId || user?.id || '';

  // Identificação da última partida oficial para premiações e rótulos (Partidas Improvisadas NUNCA alteram rótulos nem MVP)
  const latestMatch = React.useMemo(() => {
    if (
      latestMatchOverride !== undefined &&
      latestMatchOverride !== null &&
      !latestMatchOverride.isImprovised &&
      latestMatchOverride.matchType !== 'improvised'
    ) {
      return latestMatchOverride;
    }
    const matches = safeGroup?.matches;
    if (!matches || matches.length === 0) return null;
    return (
      matches.find(
        (m) =>
          !m.isImprovised &&
          m.matchType !== 'improvised' &&
          (m.mvpFinalized || (m.motmWinners && m.motmWinners.length > 0) || m.isEvaluated)
      ) ||
      matches.find((m) => !m.isImprovised && m.matchType !== 'improvised') ||
      null
    );
  }, [safeGroup?.matches, latestMatchOverride]);

  // Função auxiliar para verificar correspondência de atleta considerando alias de João Mendes
  const isMatchUser = React.useCallback((id?: string) => {
    if (!id || !targetUserId) return false;
    if (id === targetUserId) return true;
    if (
      (targetUserId === 'XrtJgsGFKsSiMWNtL2r8zCpHXqs2' && id === 'kA2OxOfjfnZp7eWzAI679cxyCZS2') ||
      (targetUserId === 'kA2OxOfjfnZp7eWzAI679cxyCZS2' && id === 'XrtJgsGFKsSiMWNtL2r8zCpHXqs2')
    ) {
      return true;
    }
    return false;
  }, [targetUserId]);

  // Verificar se o atleta participou da última partida
  const participatedInLastMatch = React.useMemo(() => {
    if (!latestMatch || !targetUserId) return false;
    const teamA = latestMatch.teamA || [];
    const teamB = latestMatch.teamB || [];
    const bench = latestMatch.bench || [];
    const eventUsers = (latestMatch.events || []).map((e) => e.userId).filter(Boolean);
    return (
      teamA.some(isMatchUser) ||
      teamB.some(isMatchUser) ||
      bench.some(isMatchUser) ||
      eventUsers.some(isMatchUser)
    );
  }, [latestMatch, targetUserId, isMatchUser]);

  // Premiações conquistadas na última partida apurada (estritamente se finalizada)
  const isMatchFinalized = Boolean(latestMatch?.mvpFinalized || latestMatch?.mvpVotingClosed);
  const latestMotmWinners = isMatchFinalized ? (latestMatch?.motmWinners || []) : [];
  const isLastMatchFirstMvp = Boolean(targetUserId && isMatchUser(latestMotmWinners[0]));
  const isLastMatchCraque = Boolean(
    targetUserId && (isMatchUser(latestMotmWinners[1]) || isMatchUser(latestMotmWinners[2]))
  );
  const isLastMatchSurprise = Boolean(
    isMatchFinalized &&
      targetUserId &&
      latestMatch?.surpriseWinner &&
      latestMatch.surpriseWinner !== 'none' &&
      isMatchUser(latestMatch.surpriseWinner)
  );

  // Premiação do último TOTW publicado
  const isLatestTotwWinner = React.useMemo(() => {
    if (!targetUserId) return false;
    const totwHistory = safeGroup?.currentGroup?.totwHistory;
    if (totwHistory && totwHistory.length > 0) {
      const latestRound = [...totwHistory].sort((a, b) => (b.round || 0) - (a.round || 0))[0];
      if (latestRound?.winners?.some(isMatchUser)) {
        return true;
      }
    }
    if (latestMatch?.totwWinners?.some(isMatchUser)) {
      return true;
    }
    return false;
  }, [safeGroup?.currentGroup?.totwHistory, latestMatch, targetUserId, isMatchUser]);

  // Hierarquia de premiações conforme diretriz do usuário:
  // TOTW e REVELAÇÃO < CRAQUES DA PARTIDA (2º/3º) / MVPs (1º) < TOTM < TOTS
  // Para atletas com cartas TOTM ou mais (ou outras cartas especiais):
  // Se a pessoa for um TOTM, mas NÃO foi premiada em nada no último jogo ou NÃO participou do último jogo,
  // NÃO ganha o Rótulo sob o nome na carta, fica só a carta TOTM sem nada escrito sobre outra premiação.
  // Quem do ciclo passado tiver premiação semanal e não ganhou de novo volta à carta comum e perde o rótulo.
  const secondaryAward = React.useMemo<{
    label: string;
    key: 'totm' | 'mvp' | 'craques' | 'totw' | 'surprise';
    count: number;
    tooltip: string;
  } | null>(() => {
    // 1. Se a carta ativa for TOTM ou Ícone:
    if (isTotm || isIcon) {
      // Se não participou do último jogo e não foi eleito no último TOTW publicado:
      if (!participatedInLastMatch && !isLatestTotwWinner) {
        return null;
      }

      // Se participou da última partida ou foi eleito na rodada ativa:
      if (isLastMatchFirstMvp) {
        return {
          label: 'MVP',
          key: 'mvp',
          count: 1,
          tooltip: 'Melhor da Partida (1º MVP) no último jogo'
        };
      }
      if (isLastMatchCraque) {
        return {
          label: 'CRAQUES DA PARTIDA',
          key: 'craques',
          count: 1,
          tooltip: 'Craques da Partida (2º ou 3º Lugar) no último jogo'
        };
      }
      if (isLatestTotwWinner) {
        return {
          label: 'TOTW',
          key: 'totw',
          count: 1,
          tooltip: 'Seleção da Semana (TOTW) da última rodada'
        };
      }
      if (isLastMatchSurprise) {
        return {
          label: 'REVELAÇÃO',
          key: 'surprise',
          count: 1,
          tooltip: 'A Surpresa do Jogo na última partida'
        };
      }

      // Participou do último jogo, mas não foi premiado: fica apenas a carta TOTM/TOTS sem rótulo
      return null;
    }

    // 2. Se a carta ativa for MOTM (Melhores da Partida)
    if (isMotm) {
      // A própria carta já exibe 'MVP DA PARTIDA' ou 'CRAQUES DA PARTIDA'
      // Se também tiver entrado na Seleção da Semana (TOTW) da última rodada:
      if (isLatestTotwWinner) {
        return {
          label: 'TOTW',
          key: 'totw',
          count: 1,
          tooltip: 'Também eleito na Seleção da Semana (TOTW)'
        };
      }
      return null;
    }

    // 3. Se a carta ativa for TOTW
    if (isTotw) {
      if (isLastMatchFirstMvp) {
        return {
          label: 'MVP',
          key: 'mvp',
          count: 1,
          tooltip: 'Melhor da Partida (1º MVP) no último jogo'
        };
      }
      if (isLastMatchCraque) {
        return {
          label: 'CRAQUES DA PARTIDA',
          key: 'craques',
          count: 1,
          tooltip: 'Craques da Partida (2º ou 3º Lugar) no último jogo'
        };
      }
      return null;
    }

    // 4. Se a carta ativa for Revelação
    if (isSurprise) {
      if (isLastMatchFirstMvp) {
        return {
          label: 'MVP',
          key: 'mvp',
          count: 1,
          tooltip: 'Melhor da Partida (1º MVP) no último jogo'
        };
      }
      if (isLastMatchCraque) {
        return {
          label: 'CRAQUES DA PARTIDA',
          key: 'craques',
          count: 1,
          tooltip: 'Craques da Partida (2º ou 3º Lugar) no último jogo'
        };
      }
      return null;
    }

    // 5. Para cartas comuns: nenhuma premiação ativa da semana (senão já teria carta especial)
    return null;
  }, [
    isTotm,
    isTots,
    isIcon,
    isMotm,
    isTotw,
    isSurprise,
    participatedInLastMatch,
    isLastMatchFirstMvp,
    isLastMatchCraque,
    isLatestTotwWinner,
    isLastMatchSurprise
  ]);

  const secondaryAwardStyle = React.useMemo(() => {
    if (isTotm) {
      return 'text-[#00e5a3] drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] opacity-95';
    }
    if (isTots) {
      return 'text-sky-300 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] opacity-95';
    }
    if (isIcon) {
      return 'text-[#5a431c] opacity-90';
    }
    if (isTotw) {
      return 'text-[#fce49d] drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] opacity-95';
    }
    if (isSurprise) {
      return 'text-fuchsia-300 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] opacity-95';
    }
    if (isMotm) {
      return 'text-amber-300 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] opacity-95';
    }
    return 'text-emerald-400 drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)] opacity-90';
  }, [isTotm, isTots, isIcon, isTotw, isSurprise, isMotm]);

  const surpriseStats = effectiveCard.isGK
    ? [
        { key: 'REF', label: 'REF', icon: <Zap className="w-3.5 h-3.5 text-amber-300" />, val: calcCategory(effectiveCard, 'REF', stats) },
        { key: 'DIV', label: 'ELA', icon: <Shield className="w-3.5 h-3.5 text-cyan-300" />, val: calcCategory(effectiveCard, 'DIV', stats) },
        { key: 'HAN', label: 'AGA', icon: <Sparkles className="w-3.5 h-3.5 text-fuchsia-300" />, val: calcCategory(effectiveCard, 'HAN', stats) },
        { key: 'POS', label: 'POS', icon: <Target className="w-3.5 h-3.5 text-emerald-300" />, val: calcCategory(effectiveCard, 'POS', stats) }
      ]
    : [
        { key: 'SHO', label: 'FIN', icon: <Target className="w-3.5 h-3.5 text-amber-300" />, val: calcCategory(effectiveCard, 'SHO', stats) },
        { key: 'PAS', label: 'PAS', icon: <Footprints className="w-3.5 h-3.5 text-cyan-300" />, val: calcCategory(effectiveCard, 'PAS', stats) },
        { key: 'DEF', label: 'DEF', icon: <Shield className="w-3.5 h-3.5 text-emerald-300" />, val: calcCategory(effectiveCard, 'DEF', stats) },
        { key: 'PHY', label: 'FÍS', icon: <Zap className="w-3.5 h-3.5 text-fuchsia-300" />, val: calcCategory(effectiveCard, 'PHY', stats) }
      ];

  const tierClass =
    tier === 'bronze'
      ? 'fcard-tier-bronze'
      : tier === 'silver'
      ? 'fcard-tier-silver'
      : tier === 'gold'
      ? 'fcard-tier-gold'
      : tier === 'elite'
      ? 'fcard-tier-elite'
      : tier === 'icon'
      ? 'fcard-tier-icon'
      : tier === 'totw'
      ? 'fcard-tier-totw'
      : tier === 'totm'
      ? 'fcard-tier-totm'
      : tier === 'surprise'
      ? 'fcard-tier-surprise'
      : tier === 'motm'
      ? 'fcard-tier-motm'
      : 'fcard-tier-evento';

  const isMvpCelebrationActive = Boolean(
    showMvpCelebration !== undefined
      ? showMvpCelebration
      : isMotm && isFirstMotm && !isSecondOrThirdMotm
  );

  return (
    <div
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`group relative w-full max-w-[230px] transition-all duration-300 transform hover:-translate-y-1.5 hover:scale-[1.02] cursor-pointer select-none filter drop-shadow-[0_16px_30px_rgba(0,0,0,0.8)] ${className}`}
    >
      {/* MVP CELEBRATION AURA & FLOATING GOLD PARTICLES */}
      {isMvpCelebrationActive && (
        <div className="absolute inset-0 pointer-events-none z-30 overflow-visible">
          {/* Top Crown indicator */}
          <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1 px-3 py-0.5 rounded-full bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 text-stone-950 font-display text-[9px] font-black uppercase tracking-wider shadow-lg shadow-amber-500/50 border border-yellow-200">
            <span>👑</span>
            <span>MVP DA PARTIDA</span>
          </div>

          {/* Floating golden particles over and around card (GPU optimized) */}
          {[
            { left: '8%', bottom: '6%', size: 4, delay: '0s', duration: '2.6s' },
            { left: '25%', bottom: '12%', size: 5, delay: '0.4s', duration: '3.0s' },
            { left: '46%', bottom: '8%', size: 5, delay: '1.2s', duration: '2.4s' },
            { left: '68%', bottom: '10%', size: 4, delay: '0.6s', duration: '2.8s' },
            { left: '85%', bottom: '7%', size: 5, delay: '1.6s', duration: '2.5s' },
            { left: '20%', bottom: '30%', size: 3, delay: '1.0s', duration: '2.3s' },
            { left: '78%', bottom: '32%', size: 4, delay: '1.5s', duration: '2.7s' }
          ].map((p, idx) => (
            <div
              key={idx}
              className="mvp-gold-particle"
              style={{
                left: p.left,
                bottom: p.bottom,
                width: `${p.size}px`,
                height: `${p.size}px`,
                animationDelay: p.delay,
                animationDuration: p.duration
              }}
            />
          ))}

          {/* Sparkling golden star accents */}
          {[
            { top: '15%', left: '-8%', delay: '0s', size: 14 },
            { top: '25%', right: '-8%', delay: '0.8s', size: 16 },
            { top: '60%', left: '-6%', delay: '1.4s', size: 12 },
            { top: '75%', right: '-6%', delay: '0.4s', size: 14 }
          ].map((s, idx) => (
            <div
              key={`star-${idx}`}
              className="mvp-sparkle-star text-amber-300 drop-shadow-[0_0_8px_rgba(250,204,21,0.9)]"
              style={{
                top: s.top,
                left: (s as any).left,
                right: (s as any).right,
                animationDelay: s.delay,
                fontSize: `${s.size}px`
              }}
            >
              ✦
            </div>
          ))}
        </div>
      )}

      {/* AUTHENTIC GEOMETRIC SHIELD CUT CARD BODY */}
      <div
        ref={cardBodyRef}
        style={customStyle}
        className={`fut-shield-cut relative w-full min-h-[295px] sm:min-h-[345px] p-2.5 sm:p-4 flex flex-col items-center justify-between transition-all duration-300 ${tierClass} ${
          isMvpCelebrationActive ? 'mvp-card-radiance' : ''
        }`}
      >
      {/* AUTHENTIC GEOMETRIC SHIELD DUAL-BORDER FRAME OVERLAY */}
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none z-20"
        viewBox="0 0 230 340"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="shieldCutGoldBorder" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="25%" stopColor="#eab308" />
            <stop offset="50%" stopColor="#854d0e" />
            <stop offset="75%" stopColor="#fef9c3" />
            <stop offset="100%" stopColor="#ca8a04" />
          </linearGradient>
          <linearGradient id="shieldCutPlatinumBorder" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="30%" stopColor="#cbd5e1" />
            <stop offset="60%" stopColor="#64748b" />
            <stop offset="85%" stopColor="#f8fafc" />
            <stop offset="100%" stopColor="#94a3b8" />
          </linearGradient>
          <linearGradient id="shieldCutTotmBorder" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#00f5b8" />
            <stop offset="25%" stopColor="#6ee7b7" />
            <stop offset="50%" stopColor="#ec4899" />
            <stop offset="75%" stopColor="#00f5b8" />
            <stop offset="100%" stopColor="#10b981" />
          </linearGradient>
          <linearGradient id="shieldCutBronzeBorder" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fed7aa" />
            <stop offset="40%" stopColor="#9a5a3a" />
            <stop offset="70%" stopColor="#fbd5c8" />
            <stop offset="100%" stopColor="#6d3521" />
          </linearGradient>
        </defs>
        {/* Outer Chamfered Contour */}
        <polygon
          points="14,1.5 216,1.5 228.5,14 228.5,316 208,334 115,338.5 22,334 1.5,316 1.5,14"
          fill="none"
          stroke={
            isTotm
              ? 'url(#shieldCutTotmBorder)'
              : isPlatinumBadge
              ? 'url(#shieldCutPlatinumBorder)'
              : isBronzeBadge
              ? 'url(#shieldCutBronzeBorder)'
              : 'url(#shieldCutGoldBorder)'
          }
          strokeWidth="2.6"
          opacity="0.95"
        />
        {/* Inner Chamfered Accent Hairline */}
        <polygon
          points="16,4 214,4 225.5,16 225.5,313 206,331 115,335.5 24,331 4.5,313 4.5,16"
          fill="none"
          stroke={isTotm ? '#00f5b8' : '#ffffff'}
          strokeWidth="0.75"
          opacity={isIcon || isTots || isTotm ? 0.6 : 0.3}
        />
      </svg>

      {/* IRIDESCENT HOLOGRAPHIC FOIL OVERLAYS (ULTIMATE TEAM STYLE - GPU ACCELERATED) */}
      {isSpecialFoil && (
        <>
          {/* Holographic Prismatic Radial Sheen */}
          <div
            className="holographic-prismatic-sheen absolute inset-0 pointer-events-none z-15 opacity-0 group-hover:opacity-85 transition-opacity duration-300"
          />
          {/* Holographic Spectrum Glare Sweep */}
          <div
            className="holographic-foil-spectrum absolute inset-0 pointer-events-none z-15 opacity-0 group-hover:opacity-70 transition-opacity duration-300"
          />
        </>
      )}
      {/* CARTA DA SURPRESA: Overlay com '?' brilhante no centro no hover */}
      {isSurprise && (
        <div className="fcard-surprise-overlay absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center z-30 pointer-events-none p-3 shadow-inner">
          <div className="relative flex items-center justify-center mb-1">
            <div className="absolute w-16 h-16 rounded-full bg-gradient-to-r from-fuchsia-500/40 via-purple-500/30 to-pink-500/40 blur-md animate-pulse" />
            <div className="relative w-14 h-14 rounded-full bg-gradient-to-b from-fuchsia-900/90 to-purple-950/95 border-2 border-fuchsia-400/80 shadow-[0_0_25px_rgba(232,121,249,0.95)] flex items-center justify-center">
              <span className="font-display text-4xl font-black text-transparent bg-clip-text bg-gradient-to-t from-amber-300 via-fuchsia-100 to-white drop-shadow-[0_0_12px_rgba(232,121,249,0.9)] animate-pulse">
                ?
              </span>
            </div>
          </div>
          <span className="text-[10px] font-black uppercase tracking-widest text-fuchsia-200 bg-fuchsia-950/90 px-2.5 py-0.5 rounded-full border border-fuchsia-400/50 shadow-[0_0_10px_rgba(217,70,239,0.5)]">
            CARTA ESPECIAL
          </span>
          <span className="mt-1 text-[9px] font-bold text-amber-300 uppercase tracking-wider">
            SURPRESA DA RODADA
          </span>
        </div>
      )}
      {/* Background container clipping the card textures & SVGs while allowing floating tooltips to overflow cleanly */}
      <div className="absolute inset-0 rounded-2xl overflow-hidden pointer-events-none z-0">
      {/* 1. ÍCONE ARTWORK (Image 1: White & Gold Marble + 3D Gold Shards + Top Stars) */}
      {isIcon && (
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none z-0"
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 230 340"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="iconGoldShine" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fdf5cc" />
              <stop offset="35%" stopColor="#dfb743" />
              <stop offset="70%" stopColor="#9a771c" />
              <stop offset="100%" stopColor="#d8ab32" />
            </linearGradient>
            <linearGradient id="iconGoldLight" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#b88e28" />
              <stop offset="50%" stopColor="#f7e497" />
              <stop offset="100%" stopColor="#8d6812" />
            </linearGradient>
            <linearGradient id="marbleTexture" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.8" />
              <stop offset="60%" stopColor="#f0f2f7" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#dce1ec" stopOpacity="0.9" />
            </linearGradient>
          </defs>

          {/* Marble background gradient base */}
          <rect width="230" height="340" fill="url(#marbleTexture)" />

          {/* Subtle Marble Veins */}
          <path
            d="M 10,40 Q 60,90 90,60 T 170,120 T 220,90"
            fill="none"
            stroke="#d4af37"
            strokeWidth="0.8"
            opacity="0.25"
          />
          <path
            d="M 20,200 Q 80,240 120,210 T 210,260"
            fill="none"
            stroke="#d4af37"
            strokeWidth="1"
            opacity="0.3"
          />

          {/* Top 3-Stars and Ball Emblem */}
          <g transform="translate(115, 14)" textAnchor="middle" fill="#bfa03e">
            {/* Stars */}
            <path
              d="M -12,-3 L -10,1 L -6,1 L -9,3 L -8,7 L -12,4 L -16,7 L -15,3 L -18,1 L -14,1 Z"
              fill="#bfa03e"
              transform="scale(0.5) translate(-12, -8)"
            />
            <path
              d="M 0,-4 L 2,1 L 7,1 L 3,4 L 5,8 L 0,5 L -5,8 L -3,4 L -7,1 L -2,1 Z"
              fill="#d4af37"
              transform="scale(0.6) translate(0, -6)"
            />
            <path
              d="M 12,-3 L 14,1 L 18,1 L 15,3 L 16,7 L 12,4 L 8,7 L 9,3 L 6,1 L 10,1 Z"
              fill="#bfa03e"
              transform="scale(0.5) translate(12, -8)"
            />
            {/* Small Laurel / Ball Circle */}
            <circle cx="0" cy="9" r="5.5" fill="none" stroke="#bfa03e" strokeWidth="1" />
            <path d="M -3,9 L 3,9 M 0,6 L 0,12" stroke="#bfa03e" strokeWidth="0.8" />
          </g>

          {/* 3D Angular Golden Shards & Chevrons Radiating Upwards-Right (Image 1 Style) */}
          <g opacity="0.85">
            {/* Background Shards */}
            <polygon points="120,90 145,55 160,65 135,100" fill="url(#iconGoldShine)" opacity="0.75" />
            <polygon points="145,105 175,60 190,75 160,120" fill="url(#iconGoldLight)" opacity="0.8" />
            <polygon points="165,115 198,75 212,90 180,130" fill="url(#iconGoldShine)" opacity="0.65" />

            {/* Foreground 3D Angular Golden Blades */}
            <polygon points="90,130 130,85 148,98 108,142" fill="url(#iconGoldLight)" />
            <polygon points="108,142 148,98 152,104 112,148" fill="#78560e" opacity="0.6" />

            <polygon points="125,145 165,95 182,108 142,158" fill="url(#iconGoldShine)" />
            <polygon points="142,158 182,108 186,115 146,165" fill="#78560e" opacity="0.6" />

            <polygon points="155,160 192,112 206,124 168,172" fill="url(#iconGoldLight)" />
          </g>

          {/* Lower Marble Rock Horizon */}
          <path
            d="M 0,185 Q 70,165 130,180 T 230,170 L 230,340 L 0,340 Z"
            fill="#eef1f6"
            opacity="0.65"
          />
        </svg>
      )}

      {/* 2. TOTW ARTWORK (Black & Radiant Gold Classic Style) */}
      {isTotw && (
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none z-0"
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 230 340"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="totwGold" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffd700" />
              <stop offset="50%" stopColor="#d4af37" />
              <stop offset="100%" stopColor="#997a15" />
            </linearGradient>
            <radialGradient id="totwGlow" cx="50%" cy="30%" r="60%">
              <stop offset="0%" stopColor="#d4af37" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Central Glow */}
          <rect width="230" height="340" fill="url(#totwGlow)" />
        </svg>
      )}

      {/* 3. TOTS ARTWORK (Image 2: Sapphire Blue, Crystals & Gold Facets) */}
      {isTots && (
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none z-0"
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 230 340"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="totsCrystalLight" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#bbf2ff" />
              <stop offset="40%" stopColor="#00b4d8" />
              <stop offset="80%" stopColor="#0077b6" />
              <stop offset="100%" stopColor="#03045e" />
            </linearGradient>
            <linearGradient id="totsCrystalGlow" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#0077b6" />
              <stop offset="50%" stopColor="#90e0ef" />
              <stop offset="100%" stopColor="#00f5d4" />
            </linearGradient>
            <linearGradient id="totsGoldTrim" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fff3b0" />
              <stop offset="50%" stopColor="#e0a96d" />
              <stop offset="100%" stopColor="#d4af37" />
            </linearGradient>
          </defs>

          {/* Deep Navy Atmosphere Glow */}
          <radialGradient id="totsRadial" cx="65%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#0096c7" stopOpacity="0.4" />
            <stop offset="60%" stopColor="#03045e" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#020817" stopOpacity="0" />
          </radialGradient>
          <rect width="230" height="340" fill="url(#totsRadial)" />

          {/* Golden Particle Stars Background */}
          <g fill="#ffd700" opacity="0.6">
            <circle cx="45" cy="55" r="1" />
            <circle cx="85" cy="35" r="1.5" />
            <circle cx="170" cy="45" r="1" />
            <circle cx="195" cy="85" r="1.2" />
            <circle cx="35" cy="115" r="1" />
            <circle cx="160" cy="120" r="1.5" />
            <circle cx="75" cy="165" r="1.2" />
            <circle cx="185" cy="175" r="1" />
          </g>

          {/* Curved Golden Stadium Wireframe Mesh Arches */}
          <path
            d="M 10,190 C 50,140 180,140 220,190"
            fill="none"
            stroke="url(#totsGoldTrim)"
            strokeWidth="1.2"
            opacity="0.5"
          />
          <path
            d="M 15,200 C 60,155 170,155 215,200"
            fill="none"
            stroke="#38bdf8"
            strokeWidth="0.8"
            opacity="0.4"
          />

          {/* Sapphire Crystal Formations with Golden Outline (Image 2 Style) */}
          <g transform="translate(45, 10)">
            {/* Left Back Crystal */}
            <polygon
              points="65,95 80,45 95,52 82,105"
              fill="url(#totsCrystalLight)"
              stroke="#ffd700"
              strokeWidth="0.9"
              opacity="0.85"
            />
            {/* Center Main Crystal Pillar */}
            <polygon
              points="85,115 105,35 125,48 108,125"
              fill="url(#totsCrystalGlow)"
              stroke="#fff275"
              strokeWidth="1.2"
            />
            <polygon
              points="105,35 115,22 125,48"
              fill="#ffffff"
              stroke="#ffd700"
              strokeWidth="1"
            />
            {/* Right Crystal Pillar */}
            <polygon
              points="110,120 135,48 150,62 128,130"
              fill="url(#totsCrystalLight)"
              stroke="#ffd700"
              strokeWidth="1"
              opacity="0.9"
            />
            {/* Small Foreground Crystal Shards */}
            <polygon
              points="75,120 90,75 102,82 88,128"
              fill="url(#totsCrystalGlow)"
              stroke="#38bdf8"
              strokeWidth="0.8"
            />
            <polygon
              points="120,128 140,80 152,90 135,135"
              fill="url(#totsCrystalLight)"
              stroke="#ffd700"
              strokeWidth="0.8"
            />
          </g>

          {/* Lateral Deco Wings */}
          <path
            d="M 8,80 L 2,95 L 8,110 L 4,125 L 8,140"
            fill="none"
            stroke="#38bdf8"
            strokeWidth="2"
            opacity="0.75"
          />
          <path
            d="M 222,80 L 228,95 L 222,110 L 226,125 L 222,140"
            fill="none"
            stroke="#38bdf8"
            strokeWidth="2"
            opacity="0.75"
          />
        </svg>
      )}

      {/* TOTM ARTWORK: Team of the Moments (Cyberpunk Glitch, Stepped Emerald Slabs, Neon Mint & Magenta Chromatic Aberration) */}
      {isTotm && (
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none z-0"
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 230 340"
          preserveAspectRatio="none"
        >
          <defs>
            <radialGradient id="totmCoreGlow" cx="50%" cy="28%" r="60%">
              <stop offset="0%" stopColor="#00f5b8" stopOpacity="0.32" />
              <stop offset="45%" stopColor="#047857" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#010406" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="totmPlateGradTop" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#00f5b8" />
              <stop offset="50%" stopColor="#34d399" />
              <stop offset="100%" stopColor="#059669" />
            </linearGradient>
            <linearGradient id="totmPlateGradFace" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#065f46" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#022c22" stopOpacity="0.95" />
            </linearGradient>
          </defs>

          {/* Deep cyber core background glow */}
          <rect width="230" height="340" fill="url(#totmCoreGlow)" />

          {/* Top Notch Crown Moments Play Glyphs (Matching uploaded image) */}
          <g transform="translate(103, 16)">
            <polygon points="2,6 9,1 9,11" fill="#00f5b8" />
            <polygon points="10,6 17,1 17,11" fill="#ec4899" />
            <circle cx="21" cy="6" r="1.5" fill="#34d399" />
          </g>

          {/* Stepped 3D Floating Cyber Platforms (Authentic representation of uploaded image) */}
          <g transform="translate(26, 36)">
            {/* Top high block */}
            <polygon points="38,22 108,22 126,36 56,36" fill="url(#totmPlateGradTop)" opacity="0.85" />
            <polygon points="108,22 126,36 126,44 108,30" fill="#047857" opacity="0.9" />
            <polygon points="56,36 126,36 126,44 56,44" fill="url(#totmPlateGradFace)" />

            {/* Middle larger platform slice */}
            <polygon points="22,46 126,46 148,64 44,64" fill="url(#totmPlateGradTop)" opacity="0.9" />
            <polygon points="126,46 148,64 148,73 126,55" fill="#047857" opacity="0.95" />
            <polygon points="44,64 148,64 148,73 44,73" fill="url(#totmPlateGradFace)" />

            {/* Stepped lower platform */}
            <polygon points="34,76 136,76 154,92 52,92" fill="#10b981" opacity="0.75" />
            <polygon points="136,76 154,92 154,99 136,83" fill="#047857" opacity="0.85" />
            <polygon points="52,92 154,92 154,99 52,99" fill="url(#totmPlateGradFace)" />
          </g>

          {/* Glitch Horizontal Slices with Color Offsets (Chromatic Aberration) */}
          <g opacity="0.85">
            {/* Cyan glitch streaks */}
            <line x1="8" y1="68" x2="222" y2="68" stroke="#00f5b8" strokeWidth="1.5" strokeDasharray="30 8 60 12 40 15" />
            <line x1="4" y1="88" x2="226" y2="88" stroke="#00f5b8" strokeWidth="2.2" strokeDasharray="50 15 20 6 70 20" />
            <line x1="10" y1="120" x2="220" y2="120" stroke="#00f5b8" strokeWidth="1" strokeDasharray="20 10 50 14 30 25" />
            <line x1="6" y1="142" x2="224" y2="142" stroke="#00f5b8" strokeWidth="1.8" strokeDasharray="45 12 35 18 55 10" />

            {/* Magenta glitch streaks (chromatic aberration offset) */}
            <line x1="12" y1="70" x2="224" y2="70" stroke="#ec4899" strokeWidth="1.2" strokeDasharray="25 15 45 10 30 18" opacity="0.8" />
            <line x1="6" y1="90" x2="222" y2="90" stroke="#ec4899" strokeWidth="1.4" strokeDasharray="40 20 15 8 60 15" opacity="0.85" />
            <line x1="14" y1="144" x2="218" y2="144" stroke="#ec4899" strokeWidth="1.2" strokeDasharray="35 15 25 20 45 12" opacity="0.75" />
          </g>

          {/* Lower digital matrix scan lines & tech grid */}
          <g opacity="0.25" stroke="#00f5b8" strokeWidth="0.6">
            <line x1="18" y1="175" x2="212" y2="175" strokeDasharray="4 4" />
            <line x1="18" y1="195" x2="212" y2="195" strokeDasharray="6 3" />
            <line x1="18" y1="215" x2="212" y2="215" strokeDasharray="4 4" />
            <line x1="18" y1="235" x2="212" y2="235" strokeDasharray="8 4" />
            <line x1="18" y1="255" x2="212" y2="255" strokeDasharray="4 4" />
            <line x1="18" y1="275" x2="212" y2="275" strokeDasharray="6 3" />
          </g>

          {/* Border digital glitch tick notches */}
          <g fill="#00f5b8" opacity="0.95">
            <rect x="2" y="80" width="5" height="2" />
            <rect x="2" y="100" width="7" height="1.5" />
            <rect x="2" y="125" width="4" height="2" />
            <rect x="2" y="160" width="6" height="1.5" />
            <rect x="223" y="85" width="5" height="2" />
            <rect x="221" y="110" width="7" height="1.5" />
            <rect x="224" y="135" width="4" height="2" />
            <rect x="222" y="165" width="6" height="1.5" />
          </g>
          <g fill="#ec4899" opacity="0.9">
            <rect x="1" y="83" width="4" height="1.5" />
            <rect x="1" y="128" width="5" height="1.5" />
            <rect x="225" y="88" width="4" height="1.5" />
            <rect x="224" y="138" width="5" height="1.5" />
          </g>
        </svg>
      )}

      {/* 4. EVENTO ARTWORK (Dynamic Customizable Fade & Line Accents) */}
      {isEvento && (
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none z-0"
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 230 340"
          preserveAspectRatio="none"
        >
          <path
            d="M -30,60 L 260,-20 M -30,130 L 260,50 M -30,200 L 260,120 M -30,270 L 260,190"
            stroke="#ffffff"
            strokeWidth="1"
            opacity="0.12"
          />
          <circle cx="180" cy="60" r="90" fill="#ffffff" opacity="0.08" />
        </svg>
      )}

      {/* 5. CARTA DA SURPRESA ARTWORK (Violet Galaxy Nebula + Amethyst Crystals + Perforated Gold Shield + Crystal Wings) */}
      {isSurprise && (
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none z-0"
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 230 340"
          preserveAspectRatio="none"
        >
          <defs>
            {/* Cosmic Radial Galaxy Glow */}
            <radialGradient id="surpriseNebula" cx="65%" cy="35%" r="75%">
              <stop offset="0%" stopColor="#c026d3" stopOpacity="0.45" />
              <stop offset="35%" stopColor="#7e22ce" stopOpacity="0.3" />
              <stop offset="70%" stopColor="#3b0764" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#0a0114" stopOpacity="0.95" />
            </radialGradient>

            {/* Amethyst Crystal Bright Facet */}
            <linearGradient id="surpriseCrystalLight" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fdf4ff" />
              <stop offset="30%" stopColor="#f0abfc" />
              <stop offset="70%" stopColor="#c026d3" />
              <stop offset="100%" stopColor="#701a75" />
            </linearGradient>

            {/* Amethyst Crystal Deep Facet */}
            <linearGradient id="surpriseCrystalDeep" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#86198f" />
              <stop offset="50%" stopColor="#581c87" />
              <stop offset="100%" stopColor="#2e1065" />
            </linearGradient>

            {/* Futuristic Perforated Gold Scepter / Shield Gradient */}
            <linearGradient id="surpriseGoldScepter" x1="20%" y1="0%" x2="80%" y2="100%">
              <stop offset="0%" stopColor="#fef9c3" />
              <stop offset="25%" stopColor="#facc15" />
              <stop offset="55%" stopColor="#ca8a04" />
              <stop offset="85%" stopColor="#854d0e" />
              <stop offset="100%" stopColor="#422006" />
            </linearGradient>

            {/* Golden Edge Trim */}
            <linearGradient id="surpriseGoldTrim" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#ca8a04" />
              <stop offset="50%" stopColor="#fef08a" />
              <stop offset="100%" stopColor="#eab308" />
            </linearGradient>
          </defs>

          {/* Deep Nebula Cosmic Fill */}
          <rect width="230" height="340" fill="url(#surpriseNebula)" />

          {/* Golden Celestial Stardust Particles */}
          <g fill="#fde047" opacity="0.75">
            <circle cx="35" cy="45" r="1.2" />
            <circle cx="80" cy="25" r="1.8" />
            <circle cx="110" cy="55" r="1.2" />
            <circle cx="165" cy="35" r="1.5" />
            <circle cx="190" cy="75" r="2" />
            <circle cx="40" cy="105" r="1.3" />
            <circle cx="65" cy="140" r="1" />
            <circle cx="180" cy="130" r="1.6" />
            <circle cx="95" cy="170" r="1.2" />
            <circle cx="195" cy="180" r="1.4" />
          </g>

          {/* 4-Point Golden Sparkle Stars */}
          <g fill="#fef08a" opacity="0.9">
            {/* Star 1 (Top Center-Right) */}
            <polygon points="150,22 153,28 159,30 153,32 150,38 147,32 141,30 147,28" />
            {/* Star 2 (Upper Right) */}
            <polygon points="195,50 197,54 202,56 197,58 195,62 193,58 188,56 193,54" />
            {/* Star 3 (Left Mid) */}
            <polygon points="50,75 52,78 56,80 52,82 50,85 48,82 44,80 48,78" />
          </g>

          {/* Futuristic Diagonal Golden Mechanical Lattice Plate with Circular Apertures (Image 1 Style) */}
          <g transform="translate(15, 0)">
            {/* Gold Perforated Armor Plate Silhouette */}
            <polygon
              points="120,15 195,25 210,135 155,145 130,85"
              fill="url(#surpriseGoldScepter)"
              stroke="#fef08a"
              strokeWidth="1.2"
              opacity="0.95"
            />
            {/* Aperture 1 (Upper Oval Cutout revealing purple core) */}
            <ellipse cx="155" cy="45" rx="8" ry="12" fill="#24043b" stroke="#fef08a" strokeWidth="1.5" />
            {/* Aperture 2 (Middle-Right Oval Cutout) */}
            <ellipse cx="175" cy="70" rx="9" ry="14" fill="#24043b" stroke="#fef08a" strokeWidth="1.5" />
            {/* Aperture 3 (Lower Circular Cutout) */}
            <circle cx="165" cy="108" r="8" fill="#24043b" stroke="#fef08a" strokeWidth="1.5" />
            {/* Inner Metallic Bevel Lines */}
            <line x1="130" y1="35" x2="190" y2="42" stroke="#fff" strokeWidth="0.8" opacity="0.6" />
            <line x1="140" y1="65" x2="198" y2="72" stroke="#ca8a04" strokeWidth="1" opacity="0.7" />
          </g>

          {/* 3D Angular Amethyst Crystals Bursting toward Top Right */}
          <g transform="translate(30, 0)">
            {/* Crystal Spire 1 (Tall Sharp Obelisk) */}
            <polygon
              points="105,95 135,18 150,28 128,110"
              fill="url(#surpriseCrystalLight)"
              stroke="#fdf4ff"
              strokeWidth="1"
            />
            <polygon
              points="135,18 150,28 165,85 142,112"
              fill="url(#surpriseCrystalDeep)"
              stroke="#e879f9"
              strokeWidth="0.8"
            />
            {/* Golden Tip on Main Crystal Peak */}
            <polygon
              points="135,18 142,8 150,28"
              fill="url(#surpriseGoldTrim)"
              stroke="#fff"
              strokeWidth="0.8"
            />

            {/* Crystal Spire 2 (Right Accent Pillar) */}
            <polygon
              points="145,90 172,32 185,42 165,100"
              fill="url(#surpriseCrystalLight)"
              stroke="#f5d0fe"
              strokeWidth="0.9"
            />
            <polygon
              points="172,32 185,42 195,80 180,95"
              fill="url(#surpriseCrystalDeep)"
              stroke="#c026d3"
              strokeWidth="0.8"
            />

            {/* Foreground Crystal Shards with Neon Edge */}
            <polygon
              points="90,115 110,65 125,72 108,122"
              fill="url(#surpriseCrystalLight)"
              stroke="#e879f9"
              strokeWidth="1.2"
              opacity="0.9"
            />
            <polygon
              points="135,120 155,75 168,85 148,130"
              fill="url(#surpriseCrystalDeep)"
              stroke="#f0abfc"
              strokeWidth="1"
              opacity="0.85"
            />
          </g>

          {/* Translucent Glass Diagonal Sheen Stripes across mid card */}
          <g opacity="0.45">
            <line x1="-10" y1="210" x2="240" y2="155" stroke="#f0abfc" strokeWidth="2.5" />
            <line x1="-10" y1="225" x2="240" y2="170" stroke="#ffd700" strokeWidth="1.2" />
            <line x1="-10" y1="245" x2="240" y2="190" stroke="#c026d3" strokeWidth="1" />
          </g>

          {/* Lateral Wing Armor Fins at Lower Sides (Image Style matching bottom wings) */}
          <g>
            {/* Left Side Wing */}
            <polygon
              points="4,240 0,265 10,280 16,255"
              fill="url(#surpriseCrystalLight)"
              stroke="#f0abfc"
              strokeWidth="1.2"
            />
            <polygon
              points="2,280 8,302 18,310 14,290"
              fill="url(#surpriseCrystalDeep)"
              stroke="#e879f9"
              strokeWidth="1"
            />

            {/* Right Side Wing */}
            <polygon
              points="226,240 230,265 220,280 214,255"
              fill="url(#surpriseCrystalLight)"
              stroke="#f0abfc"
              strokeWidth="1.2"
            />
            <polygon
              points="228,280 222,302 212,310 216,290"
              fill="url(#surpriseCrystalDeep)"
              stroke="#e879f9"
              strokeWidth="1"
            />
          </g>
        </svg>
      )}

      {/* 6. MOTM / FUT CHAMPIONS ARTWORK (Deep Burgundy & Champagne Gold - Exact aesthetic of uploaded image) */}
      {isMotm && (
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none z-0"
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 230 340"
          preserveAspectRatio="none"
        >
          <defs>
            {/* Base Deep Burgundy Gradient */}
            <linearGradient id="motmBurgundyBg" x1="50%" y1="0%" x2="50%" y2="100%">
              <stop offset="0%" stopColor="#4e0a16" />
              <stop offset="35%" stopColor="#37050e" />
              <stop offset="70%" stopColor="#250308" />
              <stop offset="100%" stopColor="#120104" />
            </linearGradient>

            {/* Luxurious Champagne Gold Ribbon Facet */}
            <linearGradient id="motmGoldRibbonFace" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="20%" stopColor="#fbf3d8" />
              <stop offset="50%" stopColor="#f3e0a3" />
              <stop offset="80%" stopColor="#d8bc70" />
              <stop offset="100%" stopColor="#b49344" />
            </linearGradient>

            {/* Inner Ribbon 3D Shade Edge */}
            <linearGradient id="motmGoldRibbonShade" x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#bfa052" />
              <stop offset="40%" stopColor="#8d6e27" />
              <stop offset="80%" stopColor="#550c18" />
              <stop offset="100%" stopColor="#2c050a" />
            </linearGradient>

            {/* Ribbon Dynamic Burgundy Drop-Plane */}
            <linearGradient id="motmRibbonShadowPlane" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#750f20" />
              <stop offset="50%" stopColor="#520a16" />
              <stop offset="100%" stopColor="#270308" />
            </linearGradient>

            {/* Lower Crimson Mesh Plate */}
            <linearGradient id="motmLowerPlate" x1="30%" y1="0%" x2="70%" y2="100%">
              <stop offset="0%" stopColor="#580d1b" />
              <stop offset="40%" stopColor="#3d0611" />
              <stop offset="80%" stopColor="#230309" />
              <stop offset="100%" stopColor="#130104" />
            </linearGradient>

            {/* Glowing Golden Beam Separator */}
            <linearGradient id="motmGoldBeam" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#fef08a" stopOpacity="0" />
              <stop offset="25%" stopColor="#fef08a" stopOpacity="0.85" />
              <stop offset="50%" stopColor="#ffffff" stopOpacity="1" />
              <stop offset="75%" stopColor="#fef08a" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#fef08a" stopOpacity="0" />
            </linearGradient>

            {/* Translucent Glass Reflection */}
            <linearGradient id="motmGlassSheen" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.16" />
              <stop offset="60%" stopColor="#ffffff" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Deep Burgundy Base Canvas */}
          <rect width="230" height="340" fill="url(#motmBurgundyBg)" />

          {/* Ruby Halftone Dot Grid Texture in upper and mid region */}
          <g fill="#991b1b" opacity="0.4">
            <circle cx="28" cy="40" r="1.4" />
            <circle cx="48" cy="38" r="1.4" />
            <circle cx="68" cy="36" r="1.4" />
            <circle cx="88" cy="34" r="1.4" />
            <circle cx="20" cy="56" r="1.4" />
            <circle cx="38" cy="54" r="1.4" />
            <circle cx="58" cy="52" r="1.4" />
            <circle cx="78" cy="50" r="1.4" />
            <circle cx="98" cy="48" r="1.4" />
            <circle cx="15" cy="74" r="1.4" />
            <circle cx="32" cy="72" r="1.4" />
            <circle cx="50" cy="70" r="1.4" />
            <circle cx="70" cy="68" r="1.4" />
            <circle cx="90" cy="66" r="1.4" />
            <circle cx="110" cy="64" r="1.4" />
            <circle cx="24" cy="92" r="1.4" />
            <circle cx="44" cy="90" r="1.4" />
            <circle cx="64" cy="88" r="1.4" />
            <circle cx="84" cy="86" r="1.4" />
            <circle cx="104" cy="84" r="1.4" />
            <circle cx="18" cy="110" r="1.4" />
            <circle cx="36" cy="108" r="1.4" />
            <circle cx="56" cy="106" r="1.4" />
            <circle cx="76" cy="104" r="1.4" />
            <circle cx="96" cy="102" r="1.4" />
            <circle cx="28" cy="128" r="1.4" />
            <circle cx="48" cy="126" r="1.4" />
            <circle cx="68" cy="124" r="1.4" />
            <circle cx="88" cy="122" r="1.4" />
            <circle cx="120" cy="76" r="1.4" />
            <circle cx="138" cy="72" r="1.4" />
            <circle cx="130" cy="94" r="1.4" />
            <circle cx="148" cy="90" r="1.4" />
            <circle cx="124" cy="112" r="1.4" />
            <circle cx="142" cy="108" r="1.4" />
            <circle cx="116" cy="130" r="1.4" />
            <circle cx="134" cy="126" r="1.4" />
            <circle cx="152" cy="122" r="1.4" />
          </g>

          {/* Scattered Metallic Champagne Gold Crosses (X's and +'s directly from image) */}
          <g stroke="#f3e098" strokeWidth="1.8" strokeLinecap="round" opacity="0.85">
            <path d="M 89,32 L 95,38 M 95,32 L 89,38" />
            <path d="M 86,47 L 93,53 M 93,47 L 86,53" />
            <path d="M 109,58 L 117,66 M 117,58 L 109,66" strokeWidth="2.2" />
            <path d="M 111,81 L 121,89 M 121,81 L 111,89" strokeWidth="2.5" />
            <path d="M 130,95 L 138,103 M 138,95 L 130,103" strokeWidth="2.2" />

            <path d="M 134,39 L 140,45 M 140,39 L 134,45" />
            <path d="M 148,35 L 154,41 M 154,35 L 148,41" />
            <path d="M 154,51 L 160,57 M 160,51 L 154,57" />
            <path d="M 162,39 L 168,45 M 168,39 L 162,45" />
            <path d="M 172,45 L 178,51 M 178,45 L 172,51" />
            <path d="M 174,27 L 180,33 M 180,27 L 174,33" />
            <path d="M 186,34 L 192,40 M 192,34 L 186,40" />
            <path d="M 183,57 L 189,63 M 189,57 L 183,63" />
            <path d="M 142,62 L 150,70 M 150,62 L 142,70" strokeWidth="2" />
            <path d="M 158,74 L 166,82 M 166,74 L 158,82" strokeWidth="2" />
            <path d="M 170,89 L 180,97 M 180,89 L 170,97" strokeWidth="2.4" />
          </g>

          {/* Top Notch FUT CARDS CHAMPIONS Emblem */}
          <g transform="translate(115, 34)">
            <path
              d="M -16,-14 L 16,-14 L 16,-1 Q 16,10 0,16 Q -16,10 -16,-1 Z"
              fill="#240409"
              stroke="#e2c56a"
              strokeWidth="1.2"
            />
            <path
              d="M -8,-14 L -11,-18 L -5,-16 L 0,-19 L 5,-16 L 11,-18 L 8,-14 Z"
              fill="#fef08a"
              stroke="#ca8a04"
              strokeWidth="0.6"
            />
            <text x="0" y="-6" textAnchor="middle" fontSize="6.5" fontWeight="900" fill="#fef08a" letterSpacing="0.6">
              FUT
            </text>
            <text x="0" y="0" textAnchor="middle" fontSize="4.8" fontWeight="900" fill="#ffffff" letterSpacing="0.8">
              CARDS
            </text>
            <text x="0" y="6" textAnchor="middle" fontSize="3.2" fontWeight="800" fill="#e2c56a" letterSpacing="0.4">
              ★ CHAMPIONS ★
            </text>
          </g>

          {/* 3D Background Burgundy Shadow Plane Behind the Gold Ribbon */}
          <g>
            <polygon
              points="160,175 230,75 230,150 190,205 140,215"
              fill="url(#motmRibbonShadowPlane)"
              opacity="0.85"
            />
            <polygon
              points="145,178 185,85 192,88 152,190"
              fill="#6b0e1d"
            />
          </g>

          {/* Dynamic Metallic Champagne-Gold Ribbon / Sash (The Core Signature from Image) */}
          <g>
            {/* Lower Shadow Fold of the Ribbon */}
            <polygon
              points="140,185 180,85 190,88 148,198"
              fill="url(#motmGoldRibbonShade)"
            />

            {/* Main Sweeping Diagonal Champagne Gold Sash Face */}
            <polygon
              points="30,135 175,50 230,50 230,140 165,188 65,165"
              fill="url(#motmGoldRibbonFace)"
            />

            {/* Inner Stylized Cutout on the Ribbon */}
            <polygon
              points="150,172 178,92 188,96 156,182"
              fill="#3a060f"
            />

            {/* Curved Golden Ribbon Tail Swirl on Mid-Left */}
            <path
              d="M 28,135 Q 22,145 28,160 Q 36,178 55,170 Q 75,162 90,165 L 75,175 Q 52,185 30,172 Q 15,160 20,140 Z"
              fill="url(#motmGoldRibbonFace)"
              stroke="#fef08a"
              strokeWidth="0.8"
            />
            <path
              d="M 26,155 Q 36,165 48,162 L 44,168 Q 32,172 24,162 Z"
              fill="url(#motmGoldRibbonShade)"
            />

            {/* Sharp Accent Blade Slices */}
            <polygon
              points="170,85 178,75 195,110 186,118"
              fill="#ffffff"
              opacity="0.85"
            />
            <line x1="172" y1="52" x2="225" y2="135" stroke="#ffffff" strokeWidth="1.2" opacity="0.9" />
            <line x1="40" y1="140" x2="165" y2="70" stroke="#fef9c3" strokeWidth="1" opacity="0.8" />
          </g>

          {/* Glossy Translucent Glass Sheen on Left Half of Card */}
          <polygon
            points="0,30 85,15 85,210 0,225"
            fill="url(#motmGlassSheen)"
          />

          {/* Lower Perforated Crimson Mesh Plate (Stats Section) */}
          <g>
            <polygon
              points="0,172 230,145 230,340 0,340"
              fill="url(#motmLowerPlate)"
            />

            {/* Diagonal Array of Dark Perforated Oval Cutouts (Exact mesh as shown in image) */}
            <g fill="#1a0206" stroke="#480813" strokeWidth="0.8" opacity="0.95">
              <ellipse cx="28" cy="235" rx="14" ry="9" transform="rotate(-15 28 235)" />
              <ellipse cx="64" cy="225" rx="14" ry="9" transform="rotate(-15 64 225)" />
              <ellipse cx="100" cy="215" rx="14" ry="9" transform="rotate(-15 100 215)" />
              <ellipse cx="136" cy="205" rx="14" ry="9" transform="rotate(-15 136 205)" />
              <ellipse cx="172" cy="195" rx="14" ry="9" transform="rotate(-15 172 195)" />
              <ellipse cx="208" cy="185" rx="14" ry="9" transform="rotate(-15 208 185)" />

              <ellipse cx="18" cy="265" rx="15" ry="10" transform="rotate(-15 18 265)" />
              <ellipse cx="54" cy="255" rx="15" ry="10" transform="rotate(-15 54 255)" />
              <ellipse cx="90" cy="245" rx="15" ry="10" transform="rotate(-15 90 245)" />
              <ellipse cx="126" cy="235" rx="15" ry="10" transform="rotate(-15 126 235)" />
              <ellipse cx="162" cy="225" rx="15" ry="10" transform="rotate(-15 162 225)" />
              <ellipse cx="198" cy="215" rx="15" ry="10" transform="rotate(-15 198 215)" />

              <ellipse cx="44" cy="285" rx="16" ry="11" transform="rotate(-15 44 285)" />
              <ellipse cx="80" cy="275" rx="16" ry="11" transform="rotate(-15 80 275)" />
              <ellipse cx="116" cy="265" rx="16" ry="11" transform="rotate(-15 116 265)" />
              <ellipse cx="152" cy="255" rx="16" ry="11" transform="rotate(-15 152 255)" />
              <ellipse cx="188" cy="245" rx="16" ry="11" transform="rotate(-15 188 245)" />
              <ellipse cx="224" cy="235" rx="16" ry="11" transform="rotate(-15 224 235)" />

              <ellipse cx="34" cy="315" rx="16" ry="11" transform="rotate(-15 34 315)" />
              <ellipse cx="70" cy="305" rx="16" ry="11" transform="rotate(-15 70 305)" />
              <ellipse cx="106" cy="295" rx="16" ry="11" transform="rotate(-15 106 295)" />
              <ellipse cx="142" cy="285" rx="16" ry="11" transform="rotate(-15 142 285)" />
              <ellipse cx="178" cy="275" rx="16" ry="11" transform="rotate(-15 178 275)" />
              <ellipse cx="214" cy="265" rx="16" ry="11" transform="rotate(-15 214 265)" />
            </g>
          </g>
        </svg>
      )}

      {/* Background Sheen Overlay */}
      <div className="absolute inset-0 rounded-2xl overflow-hidden pointer-events-none opacity-20 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-white via-transparent to-black" />
      </div>

      {/* Special Tier Badge */}
      {isIcon && (
        <div className="relative z-10 font-display text-[10px] tracking-widest px-3.5 py-0.5 rounded-full bg-gradient-to-r from-[#fae8a4] via-[#eed06f] to-[#fae8a4] text-[#3a2a0d] font-black border border-[#d4af37] shadow-sm mb-1">
          ÍCONE
        </div>
      )}
      {isTotw && (
        <div className="relative z-10 font-display text-[10px] tracking-widest px-3.5 py-0.5 rounded-full bg-black/85 text-amber-300 font-black border border-amber-400/60 shadow-md mb-1">
          TOTW
        </div>
      )}
      {isTots && (
        <div className="relative z-10 font-display text-[10px] tracking-widest px-3.5 py-0.5 rounded-full bg-[#041538]/90 text-[#ffe57f] font-black border border-[#ffd768] shadow-lg mb-1">
          TOTS
        </div>
      )}
      {isTotm && (
        <div className="relative z-10 font-display text-[9px] tracking-widest px-3 py-0.5 rounded-full bg-[#011411]/90 text-[#00f5b8] font-black border border-[#00f5b8]/70 shadow-[0_0_15px_rgba(0,245,184,0.5)] mb-1 flex items-center gap-1.5">
          <span className="text-[#ec4899] text-[8px] font-mono">◀◀</span>
          <span>TOTM</span>
          <span className="text-[#ec4899] text-[8px] font-mono">▶▶</span>
        </div>
      )}
      {isMotm && (
        <div className="relative z-10 font-display text-[10px] tracking-widest px-3.5 py-0.5 rounded-full bg-gradient-to-r from-[#460913] via-[#740d1e] to-[#460913] text-[#fef08a] font-black border border-[#d4af37] shadow-[0_0_15px_rgba(190,24,45,0.6)] mb-1 flex items-center gap-1.5">
          <span className="text-amber-300">★</span>
          <span>{isSecondOrThirdMotm ? 'CRAQUES DA PARTIDA' : 'MVP DA PARTIDA'}</span>
          <span className="text-amber-300">★</span>
        </div>
      )}
      {isSurprise && (
        <div className="relative z-10 font-display text-[10px] tracking-widest px-3.5 py-0.5 rounded-full bg-gradient-to-r from-[#2e0854] via-[#4c056c] to-[#2e0854] text-[#f5d0fe] font-black border border-fuchsia-400/80 shadow-[0_0_15px_rgba(217,70,239,0.5)] mb-1 flex items-center gap-1.5">
          <span className="text-amber-300">✦</span>
          <span>SURPRESA</span>
          <span className="text-amber-300">✦</span>
        </div>
      )}
      {isEvento && (
        <div className="relative z-10 font-display text-[10px] tracking-widest px-3.5 py-0.5 rounded-full bg-black/50 text-amber-300 font-bold border border-white/20 mb-1">
          EVENTO
        </div>
      )}

      {/* Injury Indicator on Card (Ambulance without background) */}
      {playerInjured && (
        <div
          title="Jogador no Departamento Médico (Lesionado)"
          className="absolute top-2 right-2 z-40 px-2 py-0.5 rounded-full bg-red-600/90 border border-red-400/80 text-white font-black text-[9px] uppercase tracking-wider flex items-center gap-1 shadow-lg shadow-red-950/60 backdrop-blur-xs"
        >
          <AmbulanceIcon className="w-4 h-3.5" animate />
          <span className="font-display font-black">DM</span>
        </div>
      )}

      {/* Top Section: OVR + POS + Flag + Crest & Photo */}
      <div className="relative w-full flex min-h-[140px] sm:min-h-[160px] z-20">
        {/* Left Column: Stats & Badges (Elevated z-30 so it NEVER gets covered by photos) */}
        <div className="relative z-30 shrink-0 flex flex-col items-center gap-0.5 sm:gap-1 w-11 sm:w-14 pt-0.5 sm:pt-1">
          <span
            className={`font-display text-2xl sm:text-4xl leading-none font-black tracking-tight drop-shadow-[0_2px_4px_rgba(0,0,0,0.7)] ${
              isIcon
                ? 'text-[#36270d] drop-shadow-[0_1px_1px_rgba(255,255,255,0.8)]'
                : isTotm
                ? 'text-white drop-shadow-[0_2px_8px_rgba(0,245,184,0.95)]'
                : isTots
                ? 'text-white drop-shadow-[0_2px_4px_rgba(0,180,216,0.8)]'
                : isSurprise
                ? 'text-white drop-shadow-[0_2px_6px_rgba(217,70,239,0.9)]'
                : isTotw
                ? 'text-[#fce49d] drop-shadow-[0_2px_3px_rgba(0,0,0,0.9)]'
                : isMotm
                ? 'text-[#fef08a] drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]'
                : 'text-stone-900 drop-shadow-[0_1px_1px_rgba(255,255,255,0.7)]'
            }`}
          >
            {ovr}
          </span>
          {/* Metallic Position Insignia Plate */}
          <div
            className={`px-1.5 sm:px-2 py-0.5 rounded sm:rounded-[4px] mt-0.5 font-display text-[10px] sm:text-xs tracking-wider font-black uppercase shadow-md flex items-center justify-center ${
              isTotm
                ? 'metallic-badge-totm text-stone-950 font-black'
                : isPlatinumBadge
                ? 'metallic-badge-platinum text-slate-900'
                : isGoldBadge
                ? 'metallic-badge-gold text-amber-950'
                : isBronzeBadge
                ? 'metallic-badge-bronze text-amber-950'
                : 'metallic-badge-platinum text-slate-900'
            }`}
          >
            <span>{pos}</span>
          </div>

          {/* National Flag with Minted Metallic Bezel Frame */}
          <div
            className={`p-0.5 rounded sm:rounded-md mt-1 shadow-md flex items-center justify-center ${
              isTotm
                ? 'metallic-badge-totm'
                : isPlatinumBadge
                ? 'metallic-badge-platinum'
                : isBronzeBadge
                ? 'metallic-badge-bronze'
                : 'metallic-badge-gold'
            }`}
          >
            <div className="w-5.5 h-3.5 sm:w-7 sm:h-4.5 rounded-[2px] overflow-hidden flex items-center justify-center bg-black/20">
              <img
                src={`https://flagcdn.com/w40/${flagCode || 'br'}.png`}
                alt={card.nationality || 'BR'}
                className="w-full h-full object-cover"
                loading="lazy"
              />
            </div>
          </div>

          {/* Club Crest (Circular badge with Minted Metallic Bezel) */}
          {crestUrl ? (
            <div
              className={`p-0.5 rounded-full mt-1 shadow-md flex items-center justify-center ${
                isTotm
                  ? 'metallic-badge-totm'
                  : isPlatinumBadge
                  ? 'metallic-badge-platinum'
                  : isBronzeBadge
                  ? 'metallic-badge-bronze'
                  : 'metallic-badge-gold'
              }`}
            >
              <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-full overflow-hidden flex items-center justify-center bg-black/30">
                <img
                  src={crestUrl}
                  alt="Escudo"
                  className="w-full h-full object-cover rounded-full select-none"
                />
              </div>
            </div>
          ) : null}

          {/* PlayStyle Badge(s) - Positioned below the Club Crest along the left edge as requested */}
          {card.playstyles && card.playstyles.length > 0 && (
            <div className="flex flex-col items-center justify-center gap-1 sm:gap-1.5 mt-1 sm:mt-1.5 z-30">
              {card.playstyles.map((ps, idx) => (
                <PlayStyleBadge
                  key={typeof ps === 'string' ? ps : ps.id + idx}
                  playstyle={ps}
                  size="sm"
                />
              ))}
            </div>
          )}
        </div>

        {/* Right Photo Container with Seamless Horizontal and Vertical Fade Masks */}
        <div
          style={{
            maskImage:
              'linear-gradient(to right, transparent 0%, rgba(0,0,0,0.15) 12%, black 35%), linear-gradient(to bottom, black 65%, transparent 100%)',
            WebkitMaskImage:
              'linear-gradient(to right, transparent 0%, rgba(0,0,0,0.15) 12%, black 35%), linear-gradient(to bottom, black 65%, transparent 100%)',
            maskComposite: 'intersect',
            WebkitMaskComposite: 'destination-in'
          }}
          className="absolute top-0 right-0 w-[65%] sm:w-[70%] max-w-[145px] h-[135px] sm:h-[160px] overflow-hidden pointer-events-none z-10"
        >
          <img
            src={card.photo || user?.photo || `https://api.dicebear.com/7.x/thumbs/svg?seed=${name}`}
            alt={name}
            className="w-full h-full object-cover object-top"
          />
        </div>
      </div>

      {/* Player Name & Biometry */}
      <div className="relative z-10 w-full text-center mt-0.5">
        {secondaryAward && (
          <div
            className={`text-[9.5px] sm:text-[10.5px] font-display font-black tracking-[0.16em] sm:tracking-[0.20em] uppercase leading-none mb-0.5 select-none transition-all duration-300 truncate max-w-full px-1 ${secondaryAwardStyle}`}
            title={`Premiação em destaque: ${secondaryAward.tooltip}`}
          >
            {secondaryAward.label}
          </div>
        )}
        <h3
          className={`font-display text-lg font-black tracking-wide truncate px-1 leading-tight ${
            isIcon
              ? 'text-[#36270d]'
              : isTotm
              ? 'text-[#00f5b8] drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]'
              : isTots
              ? 'text-white'
              : isSurprise
              ? 'text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]'
              : isTotw
              ? 'text-[#fce49d]'
              : isMotm
              ? 'text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]'
              : ''
          }`}
        >
          {name}
        </h3>
        {(card.height || card.weight) && (
          <div
            className={`text-[9px] font-bold tracking-wider uppercase opacity-80 mt-0.5 ${
              isIcon
                ? 'text-[#5a431c]'
                : isTotm
                ? 'text-emerald-200'
                : isTots
                ? 'text-sky-200'
                : isSurprise
                ? 'text-fuchsia-200'
                : isTotw
                ? 'text-[#fce49d]/90'
                : isMotm
                ? 'text-[#fde68a]/90'
                : 'text-stone-300'
            }`}
          >
            {card.height ? `${(card.height / 100).toFixed(2).replace('.', ',')}m` : ''}
            {card.height && card.weight ? ' • ' : ''}
            {card.weight ? `${card.weight}kg` : ''}
          </div>
        )}
      </div>

      {/* Match Stats (Goals & Assists - Bolinha e Chuteirinha) */}
      <div className="relative z-10 flex gap-3 justify-center text-xs font-bold my-1">
        <div
          title={`${stats.goals || 0} ${stats.goals === 1 ? 'Gol marcado' : 'Gols marcados'}`}
          className={`flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border shadow-sm backdrop-blur-sm ${
            isIcon
              ? 'bg-white/85 border-amber-500/40 text-[#4c3a17]'
              : isTotm
              ? 'bg-[#021815]/90 border-[#00f5b8]/50 text-emerald-200'
              : isTots
              ? 'bg-[#051a44]/80 border-sky-400/40 text-sky-200'
              : isSurprise
              ? 'bg-[#2a044a]/85 border-fuchsia-400/50 text-fuchsia-200'
              : isMotm
              ? 'bg-[#2b040a]/85 border-[#d4af37]/60 text-amber-100'
              : 'bg-black/40 border-white/10'
          }`}
        >
          <span className="text-xs select-none" role="img" aria-label="Gols">
            ⚽
          </span>
          <span
            className={`font-display font-black text-xs ${
              isIcon
                ? 'text-[#4c3a17]'
                : isTotm
                ? 'text-[#00f5b8]'
                : isTots
                ? 'text-[#ffd768]'
                : isSurprise
                ? 'text-[#fde047]'
                : isMotm
                ? 'text-[#fef08a]'
                : 'text-amber-300'
            }`}
          >
            {stats.goals || 0}
          </span>
        </div>
        <div
          title={`${stats.assists || 0} ${stats.assists === 1 ? 'Assistência' : 'Assistências'}`}
          className={`flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border shadow-sm backdrop-blur-sm ${
            isIcon
              ? 'bg-white/85 border-amber-500/40 text-[#4c3a17]'
              : isTotm
              ? 'bg-[#021815]/90 border-[#00f5b8]/50 text-emerald-200'
              : isTots
              ? 'bg-[#051a44]/80 border-sky-400/40 text-sky-200'
              : isSurprise
              ? 'bg-[#2a044a]/85 border-fuchsia-400/50 text-fuchsia-200'
              : isMotm
              ? 'bg-[#2b040a]/85 border-[#d4af37]/60 text-amber-100'
              : 'bg-black/40 border-white/10'
          }`}
        >
          <span className="text-xs select-none" role="img" aria-label="Assistências">
            👟
          </span>
          <span
            className={`font-display font-black text-xs ${
              isIcon
                ? 'text-[#4c3a17]'
                : isTotm
                ? 'text-[#00f5b8]'
                : isTots
                ? 'text-[#ffd768]'
                : isSurprise
                ? 'text-[#fde047]'
                : isMotm
                ? 'text-[#fef08a]'
                : 'text-amber-300'
            }`}
          >
            {stats.assists || 0}
          </span>
        </div>
      </div>

      {/* Decorative Divider */}
      <div
        className={`relative z-10 w-4/5 h-[1.5px] my-1 mx-auto ${
          isIcon
            ? 'bg-[#c2a45a]'
            : isTotm
            ? 'bg-gradient-to-r from-transparent via-[#00f5b8] to-transparent'
            : isTots
            ? 'bg-gradient-to-r from-transparent via-[#ffd768] to-transparent'
            : isSurprise
            ? 'bg-gradient-to-r from-transparent via-fuchsia-400 to-transparent'
            : isTotw
            ? 'hidden'
            : isMotm
            ? 'hidden'
            : 'bg-black/30'
        }`}
      />

      {/* Bottom Attributes: Centered 2x2 Grid for Surprise Card vs Standard 2 Columns */}
      {isSurprise ? (
        <div className="relative z-10 w-full px-2 pt-0.5 pb-1">
          <div className="grid grid-cols-2 gap-1.5 max-w-[195px] mx-auto">
            {surpriseStats.map((item) => (
              <div
                key={item.key}
                className="flex items-center justify-between px-2 py-1 rounded-xl bg-gradient-to-r from-fuchsia-950/70 to-purple-950/70 border border-fuchsia-500/35 shadow-[0_2px_8px_rgba(0,0,0,0.4)]"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="shrink-0">{item.icon}</span>
                  <span className="text-[10px] uppercase font-black tracking-wider text-fuchsia-200">
                    {item.label}
                  </span>
                </div>
                <span className="font-display text-sm font-black text-amber-300 ml-1">
                  {item.val}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="relative z-10 w-full flex px-2 text-xs font-bold">
          {/* Left Column */}
          <div
            className={`flex-1 flex flex-col gap-1 items-center pr-1 ${
              isIcon
                ? 'border-r border-[#c2a45a]/50 text-[#3a2a0d]'
                : isTotm
                ? 'border-r border-[#00f5b8]/30 text-white'
                : isTots
                ? 'border-r border-sky-500/30 text-white'
                : isMotm
                ? 'border-r-0 border-transparent text-[#fff7ed]'
                : 'border-r border-black/20'
            }`}
          >
            {leftCats.map((catKey) => (
              <div key={catKey} className="flex items-baseline gap-1.5 w-full justify-center">
                <span
                  className={`font-display text-sm font-black w-6 text-right ${
                    isIcon
                      ? 'text-[#36270d]'
                      : isTotm
                      ? 'text-[#00f5b8]'
                      : isTots
                      ? 'text-[#ffd768]'
                      : isTotw
                      ? 'text-[#fce49d]'
                      : isMotm
                      ? 'text-[#fef08a]'
                      : ''
                  }`}
                >
                  {calcCategory(effectiveCard, catKey, stats)}
                </span>
                <span
                  className={`text-[11px] ${
                    isIcon
                      ? 'text-[#5a431c] font-bold'
                      : isTotm
                      ? 'text-[#6ee7b7] font-bold'
                      : isTots
                      ? 'text-[#bae6fd]'
                      : isMotm
                      ? 'text-[#fde68a] font-bold'
                      : 'opacity-85'
                  }`}
                >
                  {CAT_LABELS[catKey]}
                </span>
              </div>
            ))}
          </div>

          {/* Right Column */}
          <div
            className={`flex-1 flex flex-col gap-1 items-center pl-1 ${
              isIcon
                ? 'text-[#3a2a0d]'
                : isTotm
                ? 'text-white'
                : isTots
                ? 'text-white'
                : isMotm
                ? 'text-[#fff7ed]'
                : ''
            }`}
          >
            {rightCats.map((catKey) => (
              <div key={catKey} className="flex items-baseline gap-1.5 w-full justify-center">
                <span
                  className={`font-display text-sm font-black w-6 text-right ${
                    isIcon
                      ? 'text-[#36270d]'
                      : isTotm
                      ? 'text-[#00f5b8]'
                      : isTots
                      ? 'text-[#ffd768]'
                      : isTotw
                      ? 'text-[#fce49d]'
                      : isMotm
                      ? 'text-[#fef08a]'
                      : ''
                  }`}
                >
                  {calcCategory(effectiveCard, catKey, stats)}
                </span>
                <span
                  className={`text-[11px] ${
                    isIcon
                      ? 'text-[#5a431c] font-bold'
                      : isTotm
                      ? 'text-[#6ee7b7] font-bold'
                      : isTots
                      ? 'text-[#bae6fd]'
                      : isMotm
                      ? 'text-[#fde68a] font-bold'
                      : 'opacity-85'
                  }`}
                >
                  {CAT_LABELS[catKey]}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bottom label for MOTM card */}
      {isMotm && (
        <div className="relative z-10 w-full flex flex-col items-center justify-center mt-0.5 pb-0.5">
          <span className="font-display text-[8.5px] font-black tracking-widest text-[#fde68a] uppercase drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            {isSecondOrThirdMotm ? 'CRAQUES DA PARTIDA' : 'MELHORES DA PARTIDA'}
          </span>
        </div>
      )}

      {/* Bottom label for TOTM card */}
      {isTotm && (
        <div className="relative z-10 w-full flex flex-col items-center justify-center mt-0.5 pb-0.5">
          <span className="font-display text-[8.5px] font-black tracking-widest text-[#00f5b8] uppercase drop-shadow-[0_1px_4px_rgba(0,245,184,0.6)]">
            TEAM OF THE MOMENTS
          </span>
        </div>
      )}
      </div>
    </div>
  );
};

export const FIFAcard = React.memo(FIFAcardComponent);

