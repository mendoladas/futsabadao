import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { CLUB_LOGO_DEFAULT } from '../types';
import { ChevronLeft, AlertCircle, Loader2, ShieldCheck, Sparkles, Trophy } from 'lucide-react';

interface AuthScreenProps {
  onBackToHub: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onBackToHub }) => {
  const { loginWithGoogle } = useAuth();
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setLoading(true);
    try {
      await loginWithGoogle();
    } catch (err: any) {
      console.error(err);
      if (err?.code === 'auth/popup-closed-by-user') {
        setErrorMessage('A janela de login do Google foi fechada antes de concluir.');
      } else if (err?.code === 'auth/popup-blocked') {
        setErrorMessage('O navegador bloqueou a janela de login. Por favor, permita pop-ups para continuar.');
      } else if (err?.code === 'auth/unauthorized-domain' || err?.message?.includes('unauthorized-domain')) {
        setErrorMessage('O domínio deste app foi provisionado nas autorizações do Firebase. Por favor, recarregue a página ou tente novamente.');
      } else {
        setErrorMessage(err?.message || 'Falha ao entrar com o Google.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between p-4 sm:p-6">
      {/* Topbar */}
      <div className="w-full max-w-md mx-auto flex items-center justify-between">
        <button
          type="button"
          onClick={onBackToHub}
          className="flex items-center gap-1.5 text-amber-400 font-display text-sm hover:text-amber-300 transition-colors"
        >
          <ChevronLeft className="w-4 h-4" /> VOLTAR
        </button>
      </div>

      {/* Auth Card */}
      <div className="w-full max-w-md mx-auto my-auto py-6">
        <div className="p-7 sm:p-9 rounded-3xl bg-gradient-to-br from-[#54142c]/70 via-[#2a0a16]/80 to-[#0b0710]/95 border border-amber-500/30 shadow-2xl backdrop-blur-md flex flex-col items-center text-center gap-6">
          {/* Official Emblem */}
          <div className="w-24 h-24 rounded-full overflow-hidden border-2 border-amber-400/80 shadow-[0_0_30px_rgba(217,178,76,0.35)] flex items-center justify-center bg-transparent">
            <img
              src={CLUB_LOGO_DEFAULT}
              alt="Futsabadão FC"
              className="w-full h-full object-cover rounded-full select-none"
            />
          </div>

          {/* Heading */}
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-black text-amber-300">
              Entrar no Futsabadão
            </h2>
            <p className="text-xs text-stone-300 mt-2 leading-relaxed">
              Faça login com sua conta Google para sincronizar suas cartas FIFA, histórico de partidas e grupos em tempo real.
            </p>
          </div>

          {/* Error Banner */}
          {errorMessage && (
            <div className="w-full p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2 text-left">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Google Login Button */}
          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleSignIn}
            className="w-full py-4 px-5 rounded-2xl bg-white hover:bg-stone-100 text-stone-900 font-bold text-sm shadow-xl hover:shadow-amber-400/10 transition-all flex items-center justify-center gap-3 active:scale-[0.98] disabled:opacity-70 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin text-amber-500" />
                <span>Conectando ao Google...</span>
              </>
            ) : (
              <>
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.98 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
                  />
                </svg>
                <span>Continuar com o Google</span>
              </>
            )}
          </button>

          {/* Feature Highlights */}
          <div className="w-full pt-4 border-t border-white/10 flex flex-col gap-2.5 text-left text-xs text-stone-400">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Acesso seguro sem necessidade de senha</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Sincronização instantânea entre celular e PC</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Trophy className="w-4 h-4 text-amber-300 shrink-0" />
              <span>Suas cartas FIFA e estatísticas salvas na nuvem</span>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="w-full text-center text-[11px] text-stone-500">
        Futsabadão · Autenticação Oficial via Google
      </div>
    </div>
  );
};
