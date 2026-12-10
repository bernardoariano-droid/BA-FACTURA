import { Menu, Plus, Search } from 'lucide-react';
import type { ActiveRoute } from '../types/billing';

interface TopHeaderProps {
  activeRoute: ActiveRoute;
  companyName: string;
  branchName?: string;
  onOpenMobileMenu: () => void;
  onOpenSearch: () => void;
  onCreateInvoice: () => void;
}

const ROUTE_TITLES: Record<ActiveRoute, string> = {
  dashboard: 'Painel Geral',
  invoices: 'Faturação',
  receipts: 'Recibos e Recebimentos',
  finance: 'Gestão Financeira',
  clients: 'Directório de Clientes',
  products: 'Produtos e Serviços',
  stock: 'Controlo de Stock',
  suppliers: 'Fornecedores',
  branches_sellers: 'Filiais e Equipa',
  saft: 'SAF-T (AO) e Obrigações',
  settings: 'Empresa e Impostos',
};

export function TopHeader({
  activeRoute,
  companyName,
  branchName,
  onOpenMobileMenu,
  onOpenSearch,
  onCreateInvoice,
}: TopHeaderProps) {
  return (
    <header className="h-14 sm:h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 shrink-0 sticky top-0 z-30 no-print">
      {/* Zone 1: Contextual Breadcrumb Trail */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
          aria-label="Abrir menu de navegação"
        >
          <Menu className="w-5 h-5" />
        </button>

        <nav aria-label="Localização actual" className="flex items-center gap-2 text-sm min-w-0">
          <span className="text-slate-500 truncate hidden md:inline max-w-[180px]">
            {companyName}
          </span>
          {branchName && (
            <>
              <span className="text-slate-300 hidden md:inline" aria-hidden="true">
                /
              </span>
              <span className="text-slate-500 truncate hidden xl:inline max-w-[160px]">
                {branchName}
              </span>
            </>
          )}
          <span className="text-slate-300 hidden md:inline" aria-hidden="true">
            /
          </span>
          <h1 className="font-display font-semibold text-slate-900 truncate whitespace-nowrap">
            {ROUTE_TITLES[activeRoute]}
          </h1>
        </nav>
      </div>

      {/* Zone 2 & 3: Quick Search + Primary CTA */}
      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onOpenSearch}
          className="inline-flex items-center gap-2 px-3 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          title="Pesquisa rápida e salto de módulo (Ctrl+K)"
        >
          <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="hidden sm:inline">Ir para / Pesquisar</span>
          <kbd className="hidden lg:inline px-1.5 py-0.5 text-[10px] font-mono bg-white border border-slate-200 rounded text-slate-500">
            Ctrl+K
          </kbd>
        </button>

        <button
          type="button"
          onClick={onCreateInvoice}
          className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>Nova Fatura</span>
        </button>
      </div>
    </header>
  );
}
