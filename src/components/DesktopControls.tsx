import { Download, Keyboard, Monitor, WifiOff, X } from 'lucide-react';
import { useState } from 'react';
import { useOnlineStatus, usePWAInstall } from '../hooks/useDesktopApp';

interface DesktopInstallButtonProps {
  compact?: boolean;
  variant?: 'light' | 'dark';
}

export function DesktopInstallButton({
  compact = false,
  variant = 'light',
}: DesktopInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        setShowGuide(true);
      }
      return;
    }
    setShowGuide(true);
  };

  const buttonClass = compact
    ? variant === 'dark'
      ? 'inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer'
      : 'inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer'
    : variant === 'dark'
    ? 'w-full flex items-center justify-center gap-2 px-3 py-2 bg-white/10 hover:bg-white/15 border border-white/15 rounded-lg text-xs font-medium text-emerald-300 transition-colors cursor-pointer whitespace-nowrap'
    : 'w-full flex items-center justify-center gap-2 px-3 py-2 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg text-xs font-medium text-emerald-800 transition-colors cursor-pointer whitespace-nowrap';

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={buttonClass}
        title="Instalar BA FACTURA como aplicação desktop ou móvel"
      >
        {isInstallable ? (
          <Download className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <Monitor className="w-3.5 h-3.5 shrink-0" />
        )}
        <span>{isInstallable ? 'Instalar App Desktop' : 'App Desktop'}</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full overflow-hidden my-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display font-semibold text-base text-slate-900">
                Instalar BA FACTURA no Computador
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md cursor-pointer"
                aria-label="Fechar guia"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-sm text-slate-700">
              <p className="text-xs text-slate-600 leading-relaxed">
                O <strong>BA FACTURA</strong> funciona em janela própria no Windows, macOS e Linux, com atalho no Ambiente de Trabalho/Dock e suporte para trabalhar mesmo sem ligação à Internet.
              </p>

              {isIOS ? (
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5 text-xs">
                  <div className="font-semibold text-slate-900">iPhone / iPad (Safari)</div>
                  <p>
                    1. Toque no botão <strong>Partilhar</strong> na barra do Safari.
                  </p>
                  <p>
                    2. Deslize e seleccione <strong>Adicionar ao Ecrã Principal</strong>.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5 text-xs">
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                    <div className="font-semibold text-slate-900">
                      Windows / macOS / Linux (Chrome ou Microsoft Edge)
                    </div>
                    <p>
                      Clique no ícone de instalação na barra de endereço do navegador (ou abra o menu <strong>⋮ / … &gt; Aplicações &gt; Instalar BA FACTURA</strong>).
                    </p>
                  </div>
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                    <div className="font-semibold text-slate-900">macOS (Safari)</div>
                    <p>
                      No menu superior do Safari, clique em <strong>Ficheiro &gt; Adicionar à Dock</strong>.
                    </p>
                  </div>
                </div>
              )}

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="px-4 py-2 bg-[#0A1E36] hover:bg-[#102A4C] text-white text-xs font-medium rounded-lg cursor-pointer"
                >
                  Entendido
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-700 px-3.5 py-2 text-xs font-medium text-white border border-amber-800 no-print"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Modo Offline — A trabalhar com dados locais guardados</span>
    </div>
  );
}

interface KeyboardShortcutsModalProps {
  open: boolean;
  permissions?: {
    isSuperAdmin?: boolean;
    canOperateSales?: boolean;
    canAccessDashboard: boolean;
    canAccessFinance: boolean;
    canManageProducts: boolean;
  };
  onClose: () => void;
}

const SHORTCUTS_LIST = [
  { keys: 'Ctrl + K', description: 'Pesquisa rápida', perm: 'always' as const },
  { keys: 'F2 ou Alt + N', description: 'Emitir nova fatura / documento comercial', perm: 'sales' as const },
  { keys: 'Alt + 1', description: 'Ir para Painel Geral', perm: 'dashboard' as const },
  { keys: 'Alt + 2', description: 'Ir para Faturação', perm: 'sales' as const },
  { keys: 'Alt + 3', description: 'Ir para Recibos', perm: 'sales' as const },
  { keys: 'Alt + 4', description: 'Ir para Gestão Financeira', perm: 'finance' as const },
  { keys: 'Alt + 5', description: 'Ir para Produtos e Serviços', perm: 'products' as const },
  { keys: 'Alt + 6', description: 'Ir para Controlo de Stock', perm: 'sales' as const },
  { keys: 'Alt + K', description: 'Mostrar ou ocultar esta janela de atalhos', perm: 'always' as const },
  { keys: 'Esc', description: 'Fechar janela ou modal activo', perm: 'always' as const },
];

export function KeyboardShortcutsModal({
  open,
  permissions,
  onClose,
}: KeyboardShortcutsModalProps) {
  if (!open) return null;

  const canOperateSales = permissions
    ? permissions.canOperateSales ?? !permissions.isSuperAdmin
    : true;

  const visibleShortcuts = SHORTCUTS_LIST.filter((item) => {
    if (item.perm === 'always') return true;
    if (!permissions) return true;
    if (item.perm === 'sales') return canOperateSales;
    if (item.perm === 'dashboard') return permissions.canAccessDashboard;
    if (item.perm === 'finance') return permissions.canAccessFinance;
    if (item.perm === 'products') return permissions.canManageProducts;
    return true;
  });

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-slate-700" />
            <h3 className="font-display font-semibold text-base text-slate-900">
              Atalhos de Teclado Desktop
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md cursor-pointer"
            aria-label="Fechar atalhos"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 divide-y divide-slate-100">
          {visibleShortcuts.map((item) => (
            <div
              key={item.keys}
              className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4 text-xs"
            >
              <span className="text-slate-700">{item.description}</span>
              <kbd className="px-2 py-1 bg-slate-100 border border-slate-200 rounded font-mono text-[11px] font-semibold text-slate-900 whitespace-nowrap shrink-0">
                {item.keys}
              </kbd>
            </div>
          ))}
        </div>

        <div className="px-6 py-3 border-t border-slate-200 bg-slate-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-[#0A1E36] hover:bg-[#102A4C] text-white text-xs font-medium rounded-lg cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
