import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useGroup } from '../context/GroupContext';
import { ChevronLeft, Copy, Check, Settings, Shield } from 'lucide-react';
import { CLUB_LOGO_DEFAULT } from '../types';

interface NavbarProps {
  onBackToChoice?: () => void;
  onOpenAccountModal: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onBackToChoice, onOpenAccountModal }) => {
  const { userProfile } = useAuth();
  const { currentGroup } = useGroup();

  const [copied, setCopied] = useState(false);

  const handleCopyCode = () => {
    if (!currentGroup?.code) return;
    navigator.clipboard.writeText(currentGroup.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <header
      className="sticky top-0 z-40 w-full backdrop-blur-md border-b border-amber-500/25 px-4 py-2.5 sm:px-6 transition-colors duration-500"
      style={{
        background: 'linear-gradient(90deg, rgba(var(--theme-bg-start-rgb, 5, 46, 22), 0.94) 0%, rgba(var(--theme-bg-end-rgb, 2, 30, 15), 0.94) 100%)',
        backgroundColor: 'var(--theme-bg-end, #021e0f)'
      }}
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
        {/* Left Side: Brand / Back to Welcome Screen */}
        <div className="flex items-center gap-3">
          {onBackToChoice ? (
            <button
              type="button"
              onClick={onBackToChoice}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 font-bold text-xs tracking-wide transition-all shadow-sm group active:scale-95"
              title="Voltar para a tela inicial (INICIO)"
            >
              <ChevronLeft className="w-4 h-4 text-amber-400 group-hover:-translate-x-0.5 transition-transform" />
              <span>INICIO</span>
            </button>
          ) : (
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full overflow-hidden border border-amber-400/60 shadow flex items-center justify-center bg-transparent">
                <img
                  src={CLUB_LOGO_DEFAULT}
                  alt="Futsabadão FC"
                  className="w-full h-full object-cover rounded-full select-none"
                />
              </div>
              <span className="font-display text-xl sm:text-2xl font-black tracking-wider bg-gradient-to-r from-amber-200 via-amber-400 to-amber-500 bg-clip-text text-transparent">
                FUTSABADÃO
              </span>
            </div>
          )}
        </div>

        {/* Right Side: Group Code + Avatar + Account Settings */}
        <div className="flex items-center gap-3">
          {currentGroup && (
            <button
              type="button"
              onClick={handleCopyCode}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-xl bg-black/40 border border-amber-500/30 text-xs font-bold text-stone-300 hover:border-amber-400 transition-colors"
              title="Copiar código do grupo"
            >
              <span className="text-stone-400">Código:</span>
              <code className="text-amber-300 tracking-wider font-mono font-bold">{currentGroup.code}</code>
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-amber-400" />}
            </button>
          )}

          {userProfile && (
            <div className="flex items-center gap-2">
              {userProfile.photo ? (
                <img
                  src={userProfile.photo}
                  alt={userProfile.name}
                  className="w-8 h-8 rounded-full object-cover border-2 border-amber-400 shadow"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-stone-800 border-2 border-amber-400 flex items-center justify-center text-xs font-bold text-amber-300">
                  {userProfile.name.slice(0, 2).toUpperCase()}
                </div>
              )}

              <button
                type="button"
                onClick={onOpenAccountModal}
                className="p-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-stone-300 hover:text-amber-300 transition-colors"
                title="Configurações da Conta"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
