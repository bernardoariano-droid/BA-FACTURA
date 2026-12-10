import {
  Boxes,
  Building2,
  ChevronDown,
  FileCode2,
  FileText,
  GitBranch,
  Keyboard,
  Landmark,
  LayoutDashboard,
  LogOut,
  Package,
  Receipt,
  Settings,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { USER_ROLES_INFO } from '../data/angolaConstants';
import type {
  ActiveRoute,
  Branch,
  CompanyProfile,
  SystemUser,
} from '../types/billing';
import { DesktopInstallButton } from './DesktopControls';

export interface SidebarPermissions {
  canSwitchCompanies: boolean;
  canSwitchBranches: boolean;
  canAccessDashboard: boolean;
  canManageProducts: boolean;
  canAccessSuppliers: boolean;
  canAccessFinance: boolean;
  canManageBranchesAndTeam: boolean;
  canAccessSaft: boolean;
  canAccessCompanySettings: boolean;
}

interface SidebarProps {
  currentUser: SystemUser;
  permissions: SidebarPermissions;
  activeRoute: ActiveRoute;
  onNavigate: (route: ActiveRoute) => void;
  companies: CompanyProfile[];
  activeCompany: CompanyProfile;
  branches: Branch[];
  activeBranch?: Branch;
  onSwitchCompany: (companyId: string) => void;
  onSwitchBranch: (branchId: string) => void;
  onLogout: () => void;
  onOpenShortcuts?: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: { id: ActiveRoute; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Painel Geral', icon: LayoutDashboard },
  { id: 'invoices', label: 'Faturação', icon: FileText },
  { id: 'receipts', label: 'Recibos', icon: Receipt },
  { id: 'finance', label: 'Gestão Financeira', icon: Landmark },
  { id: 'clients', label: 'Clientes', icon: Users },
  { id: 'products', label: 'Produtos e Serviços', icon: Package },
  { id: 'stock', label: 'Controlo de Stock', icon: Boxes },
  { id: 'suppliers', label: 'Fornecedores', icon: Truck },
  { id: 'branches_sellers', label: 'Filiais e Equipa', icon: GitBranch },
  { id: 'saft', label: 'SAF-T (AO) e Mapas', icon: FileCode2 },
  { id: 'settings', label: 'Empresa e Impostos', icon: Settings },
];

export function Sidebar({
  currentUser,
  permissions,
  activeRoute,
  onNavigate,
  companies,
  activeCompany,
  branches,
  activeBranch,
  onSwitchCompany,
  onSwitchBranch,
  onLogout,
  onOpenShortcuts,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const visibleNavItems = NAV_ITEMS.filter((item) => {
    switch (item.id) {
      case 'dashboard':
        return permissions.canAccessDashboard;
      case 'finance':
        return permissions.canAccessFinance;
      case 'products':
        return permissions.canManageProducts;
      case 'suppliers':
        return permissions.canAccessSuppliers;
      case 'branches_sellers':
        return permissions.canManageBranchesAndTeam;
      case 'saft':
        return permissions.canAccessSaft;
      case 'settings':
        return permissions.canAccessCompanySettings;
      default:
        return true;
    }
  });

  const handleNav = (id: ActiveRoute) => {
    onNavigate(id);
    onCloseMobile();
  };

  const homeRoute: ActiveRoute = permissions.canAccessDashboard ? 'dashboard' : 'invoices';

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-64 shrink-0">
      {/* Brand Wordmark */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 shrink-0">
        <button
          type="button"
          onClick={() => handleNav(homeRoute)}
          className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 rounded-md cursor-pointer"
        >
          <svg
            width="28"
            height="28"
            viewBox="0 0 28 28"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect width="28" height="28" rx="6" fill="#0F172A" />
            <path
              d="M7 8.5H15.5C17.433 8.5 19 10.067 19 12C19 13.3 18.29 14.435 17.24 15.04C18.58 15.54 19.5 16.82 19.5 18.3C19.5 20.233 17.933 21.8 16 21.8H7V8.5Z"
              stroke="#FFFFFF"
              strokeWidth="1.75"
            />
            <path
              d="M10.5 14.7H15.2"
              stroke="#60A5FA"
              strokeWidth="1.75"
              strokeLinecap="round"
            />
            <circle cx="21" cy="7.5" r="2" fill="#D97706" />
          </svg>
          <span className="font-display font-bold text-lg tracking-tight text-slate-900 whitespace-nowrap">
            BA FACTURA
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-2 text-slate-500 hover:text-slate-900 rounded-md"
          aria-label="Fechar menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Active Company & Branch Selectors */}
      <div className="px-4 py-3.5 border-b border-slate-200 space-y-2.5 shrink-0">
        <div>
          <span className="block text-[11px] font-medium text-slate-500 mb-1">
            Empresa Activa
          </span>
          {permissions.canSwitchCompanies ? (
            <div className="relative">
              <Building2 className="w-4 h-4 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                id="company-switcher"
                aria-label="Empresa Activa"
                value={activeCompany.id}
                onChange={(e) => onSwitchCompany(e.target.value)}
                className="w-full appearance-none bg-slate-50 border border-slate-200 rounded-lg pl-8 pr-7 py-2 text-xs font-semibold text-slate-900 truncate focus:outline-none focus:ring-2 focus:ring-blue-700 cursor-pointer"
              >
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          ) : (
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-900">
              <Building2 className="w-4 h-4 text-slate-500 shrink-0" />
              <span className="truncate">{activeCompany.name}</span>
            </div>
          )}
        </div>

        {branches.length > 0 && (
          <div>
            <span className="block text-[11px] font-medium text-slate-500 mb-1">
              Filial / Ponto de Venda
            </span>
            {permissions.canSwitchBranches ? (
              <div className="relative">
                <GitBranch className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  id="branch-switcher"
                  aria-label="Filial / Ponto de Venda"
                  value={activeBranch?.id || ''}
                  onChange={(e) => onSwitchBranch(e.target.value)}
                  className="w-full appearance-none bg-slate-50 border border-slate-200 rounded-lg pl-8 pr-7 py-1.5 text-xs font-medium text-slate-800 truncate focus:outline-none focus:ring-2 focus:ring-blue-700 cursor-pointer"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            ) : (
              <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-800">
                <GitBranch className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span className="truncate">{activeBranch?.name || 'Sede Principal'}</span>
              </div>
            )}
          </div>
        )}

        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-mono tabular-nums truncate">
          <span>NIF {activeCompany.nif}</span>
          <span aria-hidden="true">·</span>
          <span>Série {activeBranch?.seriesSuffix || activeCompany.invoiceSeries}</span>
        </div>
      </div>

      {/* Navigation Links */}
      <nav
        className="flex-1 px-3 py-3 space-y-1 overflow-y-auto"
        aria-label="Navegação Principal"
      >
        {visibleNavItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeRoute === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 cursor-pointer ${
                isActive
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-500'}`}
              />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Logged-in User & Logout Footer */}
      <div className="px-4 py-3 border-t border-slate-200 space-y-2.5 shrink-0 bg-slate-50/60">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-slate-900 truncate">
            {currentUser.name}
          </div>
          <div className="text-[11px] font-medium text-blue-700 truncate">
            {USER_ROLES_INFO[currentUser.role].label}
          </div>
          <div className="text-[11px] text-slate-500 truncate mt-0.5">
            {activeBranch?.province || activeCompany.province} · Regime{' '}
            {activeCompany.taxRegime === 'GERAL'
              ? 'Geral (14%)'
              : activeCompany.taxRegime === 'SIMPLIFICADO'
              ? 'Simplificado (7%)'
              : 'Exclusão (Isento)'}
          </div>
        </div>

        <DesktopInstallButton />

        <div className="flex items-center gap-2">
          {onOpenShortcuts && (
            <button
              type="button"
              onClick={() => {
                onCloseMobile();
                onOpenShortcuts();
              }}
              className="hidden lg:inline-flex items-center justify-center p-2 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-slate-600 transition-colors cursor-pointer shrink-0"
              title="Atalhos de Teclado (Alt+K)"
              aria-label="Atalhos de Teclado"
            >
              <Keyboard className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              onLogout();
            }}
            className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span>Terminar Sessão</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block no-print">{sidebarContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
