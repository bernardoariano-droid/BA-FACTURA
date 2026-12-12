import { Component, type ErrorInfo, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Recover cleanly if a newly deployed Vercel build invalidates an old chunk
if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    try {
      const flag = 'ba_factura_chunk_reloaded';
      if (!sessionStorage.getItem(flag)) {
        sessionStorage.setItem(flag, '1');
        window.location.reload();
      }
    } catch {
      window.location.reload();
    }
  });
}

try {
  registerSW({
    immediate: true,
    onRegisterError() {
      // Never block app boot if service worker registration fails in restricted browsers
    },
  });
} catch {
  // Ignore SW registration errors safely
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Erro inesperado ao iniciar a aplicação.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('BA FACTURA ErrorBoundary:', error, info);
  }

  private handleRetryRender = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  private handleResetAndReload = async () => {
    try {
      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        await Promise.all(registrations.map((r) => r.unregister()));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      // Ignore cleanup errors
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FAF7F8] p-6">
          <div className="bg-white border border-[#EADEE2] rounded-2xl p-7 max-w-md w-full shadow-sm text-center space-y-4">
            <div className="font-display text-xl font-extrabold tracking-tight">
              <span className="text-[#6B122B]">BA</span>{' '}
              <span className="text-[#1F1216]">FACTURA</span>
            </div>
            <div className="space-y-1.5">
              <h1 className="text-base font-bold text-[#1F1216]">
                Ocorreu um erro inesperado
              </h1>
              <p className="text-xs text-slate-600 leading-relaxed">
                Não foi possível concluir a operação solicitada. Pode tentar novamente ou limpar a cache do navegador.
              </p>
              {this.state.errorMessage && (
                <p className="mt-2 px-3 py-2 bg-[#FAF7F8] border border-[#EADEE2] rounded-lg text-[11px] font-mono text-[#6B122B] break-words">
                  {this.state.errorMessage}
                </p>
              )}
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={this.handleRetryRender}
                className="flex-1 px-4 py-2.5 bg-white hover:bg-[#FDF2F5] border border-[#EADEE2] text-[#4A0B1D] text-sm font-semibold rounded-lg cursor-pointer transition-colors"
              >
                Tentar Novamente
              </button>
              <button
                type="button"
                onClick={this.handleResetAndReload}
                className="flex-1 px-4 py-2.5 bg-[#6B122B] hover:bg-[#881637] text-white text-sm font-semibold rounded-lg cursor-pointer transition-colors"
              >
                Limpar Cache e Recarregar
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>
);
