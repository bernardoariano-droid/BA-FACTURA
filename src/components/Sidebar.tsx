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
  Menu,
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

export interface SidebarCounts {
  pendingReceipts?: number;
  lowStock?: number;
}

interface SidebarProps {
  currentUser: SystemUser;
  permissions: SidebarPermissions;
  activeRoute: ActiveRoute;
  counts?: SidebarCounts;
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

interface NavGroup {
  title: string;
  items: { id: ActiveRoute; label: string; icon: typeof LayoutDashboard }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Operações Comerciais',
    items: [
      { id: 'dashboard', label: 'Painel Geral', icon: LayoutDashboard },
      { id: 'invoices', label: 'Faturação', icon: FileText },
      { id: 'receipts', label: 'Recibos', icon: Receipt },
      { id: 'clients', label: 'Clientes', icon: Users },
    ],
  },
  {
    title: 'Tesouraria',
    items: [{ id: 'finance', label: 'Gestão Financeira', icon: Landmark }],
  },
  {
    title: 'Catálogo e Armazém',
    items: [
      { id: 'products', label: 'Produtos e Serviços', icon: Package },
      { id: 'stock', label: 'Controlo de Stock', icon: Boxes },
      { id: 'suppliers', label: 'Fornecedores', icon: Truck },
    ],
  },
  {
    title: 'Gestão e Fiscalidade',
    items: [
      { id: 'branches_sellers', label: 'Filiais e Equipa', icon: GitBranch },
      { id: 'saft', label: 'SAF-T (AO) e Mapas', icon: FileCode2 },
      { id: 'settings', label: 'Empresa e Impostos', icon: Settings },
    ],
  },
];

function isNavItemPermitted(id: ActiveRoute, permissions: SidebarPermissions): boolean {
  switch (id) {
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
}

export function Sidebar({
  currentUser,
  permissions,
  activeRoute,
  counts,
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
  const visibleGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => isNavItemPermitted(item.id, permissions)),
  })).filter((group) => group.items.length > 0);

  const handleNav = (id: ActiveRoute) => {
    onNavigate(id);
    onCloseMobile();
  };

  const homeRoute: ActiveRoute = permissions.canAccessDashboard ? 'dashboard' : 'invoices';

  const getCounter = (id: ActiveRoute): { value: number; alert?: boolean } | null => {
    if (id === 'receipts' && (counts?.pendingReceipts ?? 0) > 0) {
      return { value: counts!.pendingReceipts! };
    }
    if (id === 'stock' && (counts?.lowStock ?? 0) > 0) {
      return { value: counts!.lowStock!, alert: true };
    }
    return null;
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-64 shrink-0">
      {/* Brand Wordmark */}
      <div className="h-14 sm:h-16 px-5 flex items-center justify-between border-b border-slate-200 shrink-0">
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
          className="lg:hidden p-2 text-slate-500 hover:text-slate-900 rounded-md cursor-pointer"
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

      {/* Grouped Navigation Links */}
      <nav
        className="flex-1 px-3 py-2.5 space-y-4 overflow-y-auto app-scroll"
        aria-label="Navegação Principal"
      >
        {visibleGroups.map((group) => (
          <div key={group.title} className="space-y-0.5">
            <div className="px-3 py-1 text-[11px] font-semibold text-slate-400">
              {group.title}
            </div>
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = activeRoute === item.id;
              const counter = getCounter(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-blue-300' : 'text-slate-400'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>

                  {counter && (
                    <span
                      className={`font-mono text-[11px] font-semibold tabular-nums shrink-0 ${
                        isActive
                          ? 'text-slate-300'
                          : counter.alert
                          ? 'text-amber-700'
                          : 'text-slate-500'
                      }`}
                    >
                      {counter.value}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Logged-in User & Logout Footer */}
      <div className="px-4 py-3 border-t border-slate-200 space-y-2.5 shrink-0 bg-slate-50/70">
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
      <aside className="hidden lg:block lg:sticky lg:top-0 lg:h-screen no-print">
        {sidebarContent}
      </aside>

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

interface MobileBottomNavProps {
  activeRoute: ActiveRoute;
  canAccessDashboard: boolean;
  onNavigate: (route: ActiveRoute) => void;
  onOpenMore: () => void;
}

export function MobileBottomNav({
  activeRoute,
  canAccessDashboard,
  onNavigate,
  onOpenMore,
}: MobileBottomNavProps) {
  const tabs: { id: ActiveRoute; label: string; icon: typeof LayoutDashboard }[] =
    canAccessDashboard
      ? [
          { id: 'dashboard', label: 'Início', icon: LayoutDashboard },
          { id: 'invoices', label: 'Faturas', icon: FileText },
          { id: 'receipts', label: 'Recibos', icon: Receipt },
          { id: 'stock', label: 'Stock', icon: Boxes },
        ]
      : [
          { id: 'invoices', label: 'Faturas', icon: FileText },
          { id: 'receipts', label: 'Recibos', icon: Receipt },
          { id: 'clients', label: 'Clientes', icon: Users },
          { id: 'stock', label: 'Stock', icon: Boxes },
        ];

  return (
    <nav
      aria-label="Atalhos móveis"
      className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-white border-t border-slate-200 grid grid-cols-5 no-print"
    >
      {tabs.map((t) => {
        const Icon = t.icon;
        const active = activeRoute === t.id;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => onNavigate(t.id)}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
              active ? 'text-blue-700' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span>{t.label}</span>
          </button>
        );
      })}
      <button
        type="button"
        onClick={onOpenMore}
        className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-slate-500 hover:text-slate-900 whitespace-nowrap cursor-pointer"
      >
        <Menu className="w-4 h-4 shrink-0" />
        <span>Menu</span>
      </button>
    </nav>
  );
}
