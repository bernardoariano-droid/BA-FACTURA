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
      ? 'inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/20 border border-white/18 text-white text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer'
      : 'inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#FDF2F5] hover:bg-[#F9E4EA] border border-[#E8C5D0] text-[#6B122B] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer'
    : variant === 'dark'
    ? 'w-full flex items-center justify-center gap-2 px-3 py-2 bg-white/10 hover:bg-white/18 border border-white/18 rounded-lg text-xs font-medium text-[#F3B6C6] hover:text-white transition-colors cursor-pointer whitespace-nowrap'
    : 'w-full flex items-center justify-center gap-2 px-3 py-2 bg-[#FDF2F5] hover:bg-[#F9E4EA] border border-[#E8C5D0] rounded-lg text-xs font-semibold text-[#6B122B] transition-colors cursor-pointer whitespace-nowrap';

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
        <div className="fixed inset-0 z-50 bg-[#1F1216]/55 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white border border-[#EADEE2] rounded-2xl max-w-md w-full overflow-hidden shadow-2xl my-auto">
            <div className="px-5 sm:px-6 py-4 bg-[#4A0B1D] text-white flex items-center justify-between gap-3">
              <h3 className="font-display font-semibold text-base text-white">
                Instalar BA FACTURA no Computador
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 text-rose-100/80 hover:text-white hover:bg-white/10 rounded-md cursor-pointer transition-colors"
                aria-label="Fechar guia"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-4 text-sm text-slate-700">
              <p className="text-xs text-slate-600 leading-relaxed">
                O <strong className="text-[#4A0B1D]">BA FACTURA</strong> funciona em janela própria no Windows, macOS e Linux, com atalho no Ambiente de Trabalho/Dock e suporte para trabalhar mesmo sem ligação à Internet.
              </p>

              {isIOS ? (
                <div className="p-3.5 bg-[#FAF7F8] border border-[#EADEE2] rounded-lg space-y-1.5 text-xs">
                  <div className="font-semibold text-[#1F1216]">iPhone / iPad (Safari)</div>
                  <p>
                    1. Toque no botão <strong>Partilhar</strong> na barra do Safari.
                  </p>
                  <p>
                    2. Deslize e seleccione <strong>Adicionar ao Ecrã Principal</strong>.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5 text-xs">
                  <div className="p-3.5 bg-[#FAF7F8] border border-[#EADEE2] rounded-lg space-y-1">
                    <div className="font-semibold text-[#1F1216]">
                      Windows / macOS / Linux (Chrome ou Microsoft Edge)
                    </div>
                    <p>
                      Clique no ícone de instalação na barra de endereço do navegador (ou abra o menu <strong>⋮ / … &gt; Aplicações &gt; Instalar BA FACTURA</strong>).
                    </p>
                  </div>
                  <div className="p-3.5 bg-[#FAF7F8] border border-[#EADEE2] rounded-lg space-y-1">
                    <div className="font-semibold text-[#1F1216]">macOS (Safari)</div>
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
                  className="px-4 py-2 bg-[#6B122B] hover:bg-[#881637] text-white text-xs font-semibold rounded-lg cursor-pointer transition-colors"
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
    canOperatePurchases?: boolean;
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
  { keys: 'Alt + 7', description: 'Ir para Compras e Reposição', perm: 'purchases' as const },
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
  const canOperatePurchases = permissions
    ? permissions.canOperatePurchases ?? (canOperateSales && !permissions.isSuperAdmin)
    : true;

  const visibleShortcuts = SHORTCUTS_LIST.filter((item) => {
    if (item.perm === 'always') return true;
    if (!permissions) return true;
    if (item.perm === 'sales') return canOperateSales;
    if (item.perm === 'purchases') return canOperatePurchases;
    if (item.perm === 'dashboard') return permissions.canAccessDashboard;
    if (item.perm === 'finance') return permissions.canAccessFinance;
    if (item.perm === 'products') return permissions.canManageProducts;
    return true;
  });

  return (
    <div className="fixed inset-0 z-50 bg-[#1F1216]/55 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="bg-white border border-[#EADEE2] rounded-xl max-w-md w-full overflow-hidden shadow-xl">
        <div className="px-6 py-4 border-b border-[#EADEE2] flex items-center justify-between bg-[#FAF7F8]">
          <div className="flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-[#6B122B]" />
            <h3 className="font-display font-semibold text-base text-[#1F1216]">
              Atalhos de Teclado Desktop
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:text-[#6B122B] rounded-md cursor-pointer"
            aria-label="Fechar atalhos"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 divide-y divide-[#F2E7EB]">
          {visibleShortcuts.map((item) => (
            <div
              key={item.keys}
              className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4 text-xs"
            >
              <span className="text-slate-700">{item.description}</span>
              <kbd className="px-2 py-1 bg-[#FDF2F5] border border-[#EBD0D9] rounded font-mono text-[11px] font-semibold text-[#6B122B] whitespace-nowrap shrink-0">
                {item.keys}
              </kbd>
            </div>
          ))}
        </div>

        <div className="px-6 py-3 border-t border-[#EADEE2] bg-[#FAF7F8] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-[#6B122B] hover:bg-[#881637] text-white text-xs font-semibold rounded-lg cursor-pointer transition-colors"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
