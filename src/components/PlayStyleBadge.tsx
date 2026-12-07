import React from 'react';
import { CardPlayStyle, getPlayStyleById, PlayStyleDefinition } from '../types';

interface PlayStyleBadgeProps {
  playstyle: CardPlayStyle | string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showTooltip?: boolean;
  className?: string;
  onClick?: () => void;
}

export function PlayStyleIconSvg({ id, className = 'w-full h-full' }: { id: string; className?: string }) {
  switch (id) {
    // REMATE
    case 'remate_jeito':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <circle cx="6" cy="18" r="3" />
          <path d="M9 16 C 14 12, 17 6, 20 4" />
          <path d="M16 4 L20 4 L20 8" />
          <path d="M6 15 L6 12" />
        </svg>
      );
    case 'remate_chapeu':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <circle cx="5" cy="18" r="2.5" />
          <path d="M7.5 17 Q 13 4 19 14" />
          <path d="M16 14 L19 14 L19 11" />
          <rect x="18" y="15" width="3" height="5" rx="0.5" strokeDasharray="1 1" />
        </svg>
      );
    case 'remate_potente':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <circle cx="16" cy="12" r="4" fill="currentColor" fillOpacity="0.2" />
          <path d="M3 8 L10 11 L3 14" />
          <path d="M6 5 L14 10 L6 15" />
          <path d="M19 9 L22 12 L19 15" />
        </svg>
      );
    case 'pontaria_afinada':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <circle cx="12" cy="12" r="7" />
          <circle cx="12" cy="12" r="2.5" fill="currentColor" />
          <path d="M12 2 L12 5 M12 19 L12 22 M2 12 L5 12 M19 12 L22 12" />
        </svg>
      );
    case 'acrobatico':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <circle cx="18" cy="5" r="2" />
          <path d="M14 10 L10 8 L7 12 L3 11" />
          <path d="M10 8 L13 14 L18 13 L21 16" />
          <circle cx="5" cy="5" r="2.5" fill="currentColor" />
        </svg>
      );
    case 'cabeceamento_precisao':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <circle cx="10" cy="11" r="5" />
          <circle cx="18" cy="7" r="2.5" fill="currentColor" />
          <path d="M15 7 L12 9" />
          <path d="M8 16 L6 21 M12 16 L14 21" />
          <path d="M19 4 L22 2" />
        </svg>
      );
    case 'remate_rasteiro':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <line x1="2" y1="20" x2="22" y2="20" />
          <circle cx="6" cy="16" r="3" />
          <path d="M10 16 L21 16" strokeDasharray="2 1" />
          <path d="M18 13 L21 16 L18 19" />
        </svg>
      );

    // PASSE
    case 'passe_incisivo':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <circle cx="6" cy="18" r="2" />
          <circle cx="18" cy="6" r="2" />
          <path d="M7.5 16.5 L16.5 7.5" />
          <path d="M12 6 L18 6 L18 12" />
          <circle cx="10" cy="10" r="1" fill="currentColor" />
          <circle cx="14" cy="14" r="1" fill="currentColor" />
        </svg>
      );
    case 'passe_picado':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M3 12 L15 12" strokeWidth="2.5" />
          <path d="M11 7 L16 12 L11 17" strokeWidth="2.5" />
          <path d="M17 7 L22 12 L17 17" strokeWidth="2.5" />
        </svg>
      );
    case 'passe_longo':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <circle cx="4" cy="19" r="2" />
          <path d="M5.5 18 Q 12 4 20 10" />
          <path d="M16 8 L20 10 L19 14" />
        </svg>
      );
    case 'tiki_taka':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M12 3 L20 11 L12 19 L4 11 Z" strokeDasharray="3 2" />
          <circle cx="12" cy="3" r="2" fill="currentColor" />
          <circle cx="20" cy="11" r="2" fill="currentColor" />
          <circle cx="12" cy="19" r="2" fill="currentColor" />
          <circle cx="4" cy="11" r="2" fill="currentColor" />
        </svg>
      );
    case 'passe_efeito':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <circle cx="5" cy="19" r="2" />
          <path d="M6 18 C 8 8, 16 6, 20 8" />
          <path d="M17 5 L20 8 L17 11" />
          <path d="M9 13 C 12 10, 15 10, 17 11" strokeDasharray="1 1" />
        </svg>
      );
    case 'inventivo':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M4 20 L15 9" strokeWidth="2.5" />
          <path d="M13 7 L17 11" strokeWidth="2.5" />
          <path d="M16 4 L18 2 M20 6 L22 4 M19 9 L22 10 M14 2 L13 5" />
        </svg>
      );

    // DEFESA
    case 'encarar':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <circle cx="12" cy="7" r="3" />
          <path d="M6 14 L12 11 L18 14 L19 21 L14 18 L10 18 L5 21 Z" />
          <path d="M3 11 L1 13 L3 15 M21 11 L23 13 L21 15" />
        </svg>
      );
    case 'bloquear':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M12 2 L4 6 V12 C4 17.5 7.5 21 12 22 C16.5 21 20 17.5 20 12 V6 Z" fill="currentColor" fillOpacity="0.15" />
          <path d="M9 12 L15 12" strokeWidth="3" />
        </svg>
      );
    case 'intercetar':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M19 4 L5 18" strokeDasharray="2 2" />
          <path d="M8 8 C 12 8, 14 12, 12 16 C 10 19, 7 19, 6 16" strokeWidth="2.5" />
          <circle cx="18" cy="5" r="2.5" fill="currentColor" />
        </svg>
      );
    case 'antecipa':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M3 10 L7 5 L12 7 L17 5 L21 10 L19 16 L12 19 L5 16 Z" />
          <circle cx="8.5" cy="11.5" r="1.5" fill="currentColor" />
          <circle cx="15.5" cy="11.5" r="1.5" fill="currentColor" />
        </svg>
      );
    case 'des_carrinho':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <circle cx="6" cy="10" r="2" />
          <path d="M8 12 L14 16 L21 17" strokeWidth="2.5" />
          <path d="M12 15 L8 19 L3 19" />
          <circle cx="21" cy="14" r="2" fill="currentColor" />
        </svg>
      );
    case 'fortaleza_aerea':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M12 3 L15 8 L21 9 L17 13 L18 19 L12 16 L6 19 L7 13 L3 9 L9 8 Z" fill="currentColor" fillOpacity="0.2" />
          <path d="M12 7 L12 14" strokeWidth="2" />
        </svg>
      );

    // CONTROLO DE BOLA
    case 'tecnicista':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M4 18 C 6 12, 10 16, 12 10 C 14 6, 18 8, 20 4" strokeWidth="2" />
          <circle cx="4" cy="18" r="2" fill="currentColor" />
          <circle cx="12" cy="10" r="2" fill="currentColor" />
          <circle cx="20" cy="4" r="2" fill="currentColor" />
        </svg>
      );
    case 'rapidez':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <circle cx="16" cy="5" r="2" />
          <path d="M13 9 L9 11 L6 8 L2 9" />
          <path d="M9 11 L12 16 L17 15 L20 20" strokeWidth="2.5" />
          <circle cx="4" cy="18" r="2.5" fill="currentColor" />
        </svg>
      );
    case 'primeiro_toque':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M5 14 V7 C5 4 8 2 12 2 C16 2 19 4 19 7 V14" strokeWidth="2.5" />
          <path d="M5 10 H8 M16 10 H19" strokeWidth="2" />
          <circle cx="12" cy="16" r="3.5" fill="currentColor" />
        </svg>
      );
    case 'ilusionista':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M3 18 H21 L19 14 H5 Z" fill="currentColor" />
          <path d="M6 14 L8 4 H16 L18 14" strokeWidth="2" />
          <circle cx="12" cy="8" r="1.5" fill="white" />
        </svg>
      );
    case 'pressao_comprovada':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <rect x="5" y="10" width="14" height="11" rx="2" fill="currentColor" fillOpacity="0.2" />
          <path d="M8 10 V6 C8 3.8 9.8 2 12 2 C14.2 2 16 3.8 16 6 V10" strokeWidth="2.5" />
          <circle cx="12" cy="15" r="1.5" fill="currentColor" />
        </svg>
      );
    case 'pes_rapidos':
      // ROCKET ICON (The exact icon on Mbappé's card!)
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
          <path d="M12 2.5 C9.5 4.5 7.5 8 7.5 13 C7.5 15 8 16.5 8.5 17.5 L5 21 L8.5 20 L10 21.5 L11 18 C11.3 18 11.7 18 12 18 C12.3 18 12.7 18 13 18 L14 21.5 L15.5 20 L19 21 L15.5 17.5 C16 16.5 16.5 15 16.5 13 C16.5 8 14.5 4.5 12 2.5 Z M12 8 C13.1 8 14 8.9 14 10 C14 11.1 13.1 12 12 12 C10.9 12 10 11.1 10 10 C10 8.9 10.9 8 12 8 Z" />
        </svg>
      );
    case 'implacavel':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
          <path d="M13 2 L3 14 H12 L11 22 L21 10 H12 Z" />
        </svg>
      );

    // FÍSICO
    case 'duro':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M6 14 C4 11 4 7 7 5 C9 3 13 4 15 6 L17 8 C19 10 20 13 19 16 C17 20 12 21 8 18 Z" fill="currentColor" fillOpacity="0.2" />
          <path d="M11 9 L15 13" strokeWidth="2.5" />
        </svg>
      );
    case 'lancamento_comprido':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <circle cx="12" cy="4" r="2.5" fill="currentColor" />
          <path d="M6 9 L12 6 L18 9 M12 6 V15 M8 20 L12 15 L16 20" strokeWidth="2.5" />
          <circle cx="4" cy="5" r="2" />
        </svg>
      );
    case 'vanguardista':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M12 2 L14.5 8.5 L21 10 L16 14.5 L17.5 21 L12 17.5 L6.5 21 L8 14.5 L3 10 L9.5 8.5 Z" fill="currentColor" fillOpacity="0.25" />
        </svg>
      );
    case 'dominancia':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M12 2 L3 7 V12 C3 18 7 21.5 12 22 C17 21.5 21 18 21 12 V7 Z" fill="currentColor" fillOpacity="0.2" />
          <path d="M12 7 L14 11 L18 12 L15 15 L16 19 L12 17 L8 19 L9 15 L6 12 L10 11 Z" fill="currentColor" />
        </svg>
      );

    // GUARDA-REDES
    case 'lancamento_distante':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <circle cx="5" cy="15" r="2" fill="currentColor" />
          <path d="M6 14 Q 13 4 21 8" strokeWidth="2.5" />
          <path d="M17 6 L21 8 L18 11" />
        </svg>
      );
    case 'trabalho_pes':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M3 18 L10 18 L15 15 L19 16 L21 19 L3 19 Z" fill="currentColor" fillOpacity="0.3" strokeWidth="2" />
          <circle cx="19" cy="11" r="2.5" />
        </svg>
      );
    case 'conquista_cruzamentos':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M6 14 V7 C6 5.5 7 4 9 4 C10.5 4 12 5 12 7 V14" strokeWidth="2" />
          <path d="M18 14 V7 C18 5.5 17 4 15 4 C13.5 4 12 5 12 7 V14" strokeWidth="2" />
          <circle cx="12" cy="3" r="2.5" fill="currentColor" />
        </svg>
      );
    case 'mancha_1x1':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <circle cx="12" cy="6" r="2" />
          <path d="M5 10 L12 8 L19 10 M12 8 V15 M6 20 L12 15 L18 20" strokeWidth="2.5" />
          <circle cx="12" cy="18" r="1.5" fill="currentColor" />
        </svg>
      );
    case 'alcance_maior':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M4 20 L12 12 M12 12 L17 7 L21 4 M12 12 L16 10 L20 8" strokeWidth="2.5" />
          <circle cx="21" cy="4" r="2" fill="currentColor" />
        </svg>
      );
    case 'defletor':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M5 19 C5 14 8 10 12 10 C16 10 19 14 19 19" strokeWidth="2" />
          <path d="M12 10 V3 M9 5 L12 2 L15 5" strokeWidth="2.5" />
        </svg>
      );

    default:
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
          <path d="M12 2 L15 8.5 L22 9.5 L17 14.5 L18.5 21.5 L12 18 L5.5 21.5 L7 14.5 L2 9.5 L9 8.5 Z" />
        </svg>
      );
  }
}

export const PlayStyleBadge: React.FC<PlayStyleBadgeProps> = ({
  playstyle,
  size = 'md',
  showTooltip = true,
  className = '',
  onClick
}) => {
  const [isOpen, setIsOpen] = React.useState(false);
  const psObj: CardPlayStyle = typeof playstyle === 'string' ? { id: playstyle, tier: 'plus' } : playstyle;
  const def = getPlayStyleById(psObj.id);
  const isPlus = psObj.tier === 'plus';

  const sizeClasses = {
    xs: 'w-5 h-5 p-0.5',
    sm: 'w-6 h-6 p-1',
    md: 'w-8 h-8 p-1.5',
    lg: 'w-10 h-10 p-2',
  };

  const iconSizes = {
    xs: 'w-3 h-3',
    sm: 'w-3.5 h-3.5',
    md: 'w-4.5 h-4.5',
    lg: 'w-6 h-6',
  };

  if (!def) return null;

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsOpen(!isOpen);
    if (onClick) onClick();
  };

  return (
    <div
      onClick={handleClick}
      onMouseEnter={() => setIsOpen(true)}
      onMouseLeave={() => setIsOpen(false)}
      className={`group relative inline-flex items-center justify-center select-none cursor-pointer ${className}`}
    >
      {/* Faceted Hexagonal/Diamond Badge Frame (FC 24/25 PlayStyle / PlayStyle+) */}
      <div
        className={`relative flex items-center justify-center transition-transform group-hover:scale-110 shadow-md ${sizeClasses[size]}`}
        style={{
          clipPath: 'polygon(50% 0%, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%)',
          background: isPlus
            ? 'linear-gradient(145deg, #fff275 0%, #ffd000 25%, #d4af37 60%, #996e00 100%)'
            : 'linear-gradient(145deg, #ffffff 0%, #cbd5e1 50%, #64748b 100%)',
          boxShadow: isPlus
            ? '0 2px 8px rgba(212,175,55,0.6), inset 0 1px 2px rgba(255,255,255,0.8)'
            : '0 2px 6px rgba(0,0,0,0.4), inset 0 1px 1px rgba(255,255,255,0.6)',
        }}
      >
        {/* Inner Facet / Border Layer */}
        <div
          className="absolute inset-[1.5px] flex items-center justify-center"
          style={{
            clipPath: 'polygon(50% 0%, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%)',
            background: isPlus
              ? 'linear-gradient(160deg, #ffd700 0%, #e6b800 40%, #b38600 100%)'
              : 'linear-gradient(160deg, #f1f5f9 0%, #94a3b8 60%, #475569 100%)',
          }}
        >
          {/* PlayStyle Dark / Golden Icon Inside */}
          <div className={`${isPlus ? 'text-[#1c1917]' : 'text-[#0f172a]'} drop-shadow-[0_0.5px_0.5px_rgba(255,255,255,0.5)]`}>
            <PlayStyleIconSvg id={def.id} className={iconSizes[size]} />
          </div>
        </div>

        {/* PlayStyle+ Subtle Gold Shimmer Corner */}
        {isPlus && (
          <div className="absolute top-0.5 right-1 w-1.5 h-1.5 rounded-full bg-white/70 blur-[0.5px] pointer-events-none" />
        )}
      </div>

      {/* Interactive Floating Tooltip (Visible on hover and click/tap, overflows outside card) */}
      {showTooltip && isOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 flex flex-col items-center z-[100] min-w-[200px] max-w-[260px] animate-fadeIn pointer-events-auto"
        >
          <div className="bg-stone-950/98 text-stone-100 text-[11px] p-2.5 rounded-xl border border-amber-500/60 shadow-[0_10px_30px_rgba(0,0,0,0.8)] backdrop-blur-md text-center">
            <div className="flex items-center justify-center gap-1.5 font-display font-black text-xs text-amber-300">
              <span>{def.name}</span>
              {isPlus && (
                <span className="px-1.5 py-0.2 bg-amber-400 text-stone-950 rounded text-[9px] font-black tracking-tight">
                  +
                </span>
              )}
            </div>
            <div className="text-[9px] font-bold uppercase tracking-wider text-amber-400/90 mt-0.5">
              {def.categoryName}
            </div>
            <p className="text-[10.5px] text-stone-300 mt-1 leading-snug font-normal">
              {def.description}
            </p>
          </div>
          {/* Arrow */}
          <div className="w-2.5 h-2.5 bg-stone-950/98 border-r border-b border-amber-500/60 transform rotate-45 -mt-1" />
        </div>
      )}
    </div>
  );
};
