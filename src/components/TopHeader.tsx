import {
  AlertTriangle,
  Bell,
  Calendar,
  FileWarning,
  Menu,
  Plus,
  Search,
  UserCircle2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ActiveRoute } from '../types/billing';
import { formatDateAO, getTodayISO } from '../utils/formatters';

interface TopHeaderProps {
  activeRoute: ActiveRoute;
  isSuperAdmin?: boolean;
  canOperateSales?: boolean;
  userName: string;
  companyName: string;
  branchName?: string;
  overdueCount: number;
  lowStockCount: number;
  onNavigate: (route: ActiveRoute) => void;
  onOpenMobileMenu: () => void;
  onOpenSearch: () => void;
  onCreateInvoice: () => void;
}

const ROUTE_TITLES: Record<ActiveRoute, string> = {
  super_admin_companies: 'Empresas e Administradores',
  dashboard: 'Painel Principal',
  invoices: 'Faturação',
  receipts: 'Recibos e Recebimentos',
  finance: 'Gestão Financeira',
  clients: 'Directório de Clientes',
  products: 'Produtos e Serviços',
  stock: 'Controlo de Stock',
  suppliers: 'Fornecedores',
  hr: 'Recursos Humanos & Salários',
  reports: 'Centro de Relatórios & PDF',
  branches_sellers: 'Filiais e Utilizadores',
  saft: 'Relatórios SAF-T (AO)',
  settings: 'Configurações da Empresa',
};

export function TopHeader({
  activeRoute,
  isSuperAdmin = false,
  canOperateSales = true,
  userName,
  companyName,
  branchName,
  overdueCount,
  lowStockCount,
  onNavigate,
  onOpenMobileMenu,
  onOpenSearch,
  onCreateInvoice,
}: TopHeaderProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  const showOperationalControls = !isSuperAdmin && canOperateSales;
  const totalAlerts = showOperationalControls ? overdueCount + lowStockCount : 0;
  const todayFormatted = formatDateAO(getTodayISO());
  const firstName = userName.trim().split(' ')[0] || userName;

  useEffect(() => {
    if (!notifOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [notifOpen]);

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 shrink-0 sticky top-0 z-30 no-print">
      {/* Left: Hamburger + Welcome Greeting & Company Context */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
          aria-label="Abrir menu de navegação"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="min-w-0">
          <h1 className="font-display font-bold text-sm sm:text-base text-slate-900 truncate">
            Bem-vindo, {firstName}!
          </h1>
          <div className="flex items-center gap-1.5 text-xs text-slate-500 truncate">
            {isSuperAdmin ? (
              <>
                <span className="truncate font-semibold text-slate-700">
                  Super Administração
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="font-medium text-emerald-700 truncate">
                  Cadastro de Empresas e Administradores
                </span>
              </>
            ) : (
              <>
                <span className="truncate">
                  Empresa: <strong className="font-semibold text-slate-700">{companyName}</strong>
                </span>
                {branchName && (
                  <>
                    <span aria-hidden="true" className="hidden md:inline text-slate-300">
                      ·
                    </span>
                    <span className="hidden md:inline truncate max-w-[140px]">{branchName}</span>
                  </>
                )}
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="font-medium text-emerald-700 truncate">
                  {ROUTE_TITLES[activeRoute]}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Right: Date chip + Quick Search + Notifications + Nova Fatura */}
      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        <div
          className="hidden xl:flex items-center gap-2 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700"
          title="Data fiscal de hoje"
        >
          <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          <div className="leading-tight">
            <span className="text-slate-500 mr-1">Hoje</span>
            <span className="font-mono font-semibold text-slate-800 tabular-nums">
              {todayFormatted}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenSearch}
          className="inline-flex items-center gap-2 px-2.5 sm:px-3 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          title="Pesquisa rápida e salto de módulo (Ctrl+K)"
        >
          <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="hidden md:inline">Pesquisar</span>
          <kbd className="hidden lg:inline px-1.5 py-0.5 text-[10px] font-mono bg-white border border-slate-200 rounded text-slate-500">
            Ctrl+K
          </kbd>
        </button>

        {/* Functional Alerts Bell (Operational Users Only) */}
        {showOperationalControls && (
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              className="relative p-2 text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer"
              aria-label="Notificações e alertas"
              title="Notificações e alertas fiscais/stock"
            >
              <Bell className="w-4 h-4" />
              {totalAlerts > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white font-mono text-[10px] font-bold flex items-center justify-center leading-none">
                  {totalAlerts > 99 ? '99+' : totalAlerts}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-72 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden z-40">
                <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                  <span className="text-xs font-semibold text-slate-900">
                    Alertas do Sistema
                  </span>
                  <span className="font-mono text-[11px] text-slate-500">
                    {totalAlerts} {totalAlerts === 1 ? 'alerta' : 'alertas'}
                  </span>
                </div>

                {totalAlerts === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-slate-500">
                    Tudo em ordem! Sem faturas vencidas nem rupturas de stock.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {overdueCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          onNavigate('invoices');
                        }}
                        className="w-full px-4 py-3 text-left hover:bg-slate-50 flex items-start gap-3 transition-colors cursor-pointer"
                      >
                        <FileWarning className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900">
                            {overdueCount} {overdueCount === 1 ? 'fatura vencida' : 'faturas vencidas'}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            Ver documentos por liquidar na Faturação
                          </div>
                        </div>
                      </button>
                    )}

                    {lowStockCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          onNavigate('stock');
                        }}
                        className="w-full px-4 py-3 text-left hover:bg-slate-50 flex items-start gap-3 transition-colors cursor-pointer"
                      >
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900">
                            {lowStockCount} {lowStockCount === 1 ? 'artigo em alerta' : 'artigos em alerta'}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            Stock igual ou abaixo do mínimo no armazém
                          </div>
                        </div>
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {showOperationalControls && (
          <button
            type="button"
            onClick={onCreateInvoice}
            className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Nova Fatura</span>
          </button>
        )}

        <div
          className="hidden sm:flex items-center justify-center w-8 h-8 rounded-full bg-[#0A1E36] text-white shrink-0"
          title={userName}
        >
          <UserCircle2 className="w-5 h-5" />
        </div>
      </div>
    </header>
  );
}
