import { Menu, Plus } from 'lucide-react';
import type { ActiveRoute } from '../types/billing';

interface TopHeaderProps {
  activeRoute: ActiveRoute;
  companyName: string;
  onOpenMobileMenu: () => void;
  onCreateInvoice: () => void;
}

const ROUTE_TITLES: Record<ActiveRoute, string> = {
  dashboard: 'Painel Geral',
  invoices: 'Faturação',
  receipts: 'Recibos e Recebimentos',
  finance: 'Gestão Financeira',
  clients: 'Directório de Clientes',
  products: 'Produtos e Serviços',
  stock: 'Gestão de Stock',
  suppliers: 'Fornecedores',
  branches_sellers: 'Filiais e Vendedores',
  saft: 'Exportação SAF-T (AO) e Mapas',
  settings: 'Empresa e Impostos',
};

export function TopHeader({
  activeRoute,
  companyName,
  onOpenMobileMenu,
  onCreateInvoice,
}: TopHeaderProps) {
  return (
    <header className="h-14 sm:h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 shrink-0 sticky top-0 z-30 no-print">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
          aria-label="Abrir menu de navegação"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="text-slate-500 truncate hidden sm:inline max-w-[220px]">
            {companyName}
          </span>
          <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
            /
          </span>
          <h1 className="font-display font-semibold text-slate-900 truncate">
            {ROUTE_TITLES[activeRoute]}
          </h1>
        </div>
      </div>

      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onCreateInvoice}
          className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 cursor-pointer"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>Nova Fatura</span>
        </button>
      </div>
    </header>
  );
}
