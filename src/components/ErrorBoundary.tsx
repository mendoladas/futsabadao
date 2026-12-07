import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertCircle, RotateCcw, Home } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null
    };
  }

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[400px] flex flex-col items-center justify-center p-6 text-center text-stone-100 max-w-lg mx-auto">
          <div className="w-16 h-16 rounded-3xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-400 mb-4 shadow-xl">
            <AlertCircle className="w-8 h-8" />
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-black text-white mb-2">
            {this.props.fallbackTitle || 'Ocorreu um problema ao carregar esta tela'}
          </h2>
          <p className="text-xs sm:text-sm text-stone-400 mb-6">
            Identificamos uma inconsistência temporária nos dados desta seção. Você pode retornar ao Painel Principal ou recarregar.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                sessionStorage.setItem('futsabadao_active_tab', 'painel');
                this.setState({ hasError: false, error: null });
                window.location.reload();
              }}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 font-black text-xs uppercase tracking-wider flex items-center gap-2 shadow hover:opacity-90 transition-all"
            >
              <RotateCcw className="w-4 h-4" /> Recarregar Aplicação
            </button>
            <button
              type="button"
              onClick={() => {
                sessionStorage.setItem('futsabadao_active_tab', 'painel');
                this.setState({ hasError: false, error: null });
              }}
              className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs uppercase tracking-wider flex items-center gap-2 border border-white/15 transition-all"
            >
              <Home className="w-4 h-4" /> Voltar ao Painel
            </button>
          </div>
          {this.state.error?.message && (
            <div className="mt-6 p-3 rounded-xl bg-stone-950 border border-white/10 text-left w-full text-[11px] text-stone-500 font-mono break-all">
              {this.state.error.message}
            </div>
          )}
        </div>
      );
    }

    return this.props.children;
  }
}
