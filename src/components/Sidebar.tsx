import {
  Boxes,
  Building2,
  ChevronDown,
  FileCode2,
  FileDown,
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
  ShieldCheck,
  ShoppingBag,
  Truck,
  UserCog,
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
  isSuperAdmin?: boolean;
  canManageCompanies?: boolean;
  canOperateSales?: boolean;
  canOperatePurchases?: boolean;
  canSwitchCompanies: boolean;
  canSwitchBranches: boolean;
  canAccessDashboard: boolean;
  canManageProducts: boolean;
  canAccessSuppliers: boolean;
  canAccessFinance: boolean;
  canAccessHR?: boolean;
  canAccessReports?: boolean;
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
    title: 'Super Administração',
    items: [
      {
        id: 'super_admin_companies',
        label: 'Empresas e Admins',
        icon: ShieldCheck,
      },
    ],
  },
  {
    title: 'Operações Comerciais',
    items: [
      { id: 'dashboard', label: 'Painel Principal', icon: LayoutDashboard },
      { id: 'invoices', label: 'Faturação', icon: FileText },
      { id: 'purchases', label: 'Compras', icon: ShoppingBag },
      { id: 'receipts', label: 'Recibos', icon: Receipt },
      { id: 'clients', label: 'Clientes', icon: Users },
    ],
  },
  {
    title: 'Tesouraria e RH',
    items: [
      { id: 'finance', label: 'Financeiro', icon: Landmark },
      { id: 'hr', label: 'Recursos Humanos', icon: UserCog },
    ],
  },
  {
    title: 'Catálogo e Stock',
    items: [
      { id: 'products', label: 'Produtos/Serviços', icon: Package },
      { id: 'stock', label: 'Stock', icon: Boxes },
      { id: 'suppliers', label: 'Fornecedores', icon: Truck },
    ],
  },
  {
    title: 'Gestão e Fiscalidade',
    items: [
      { id: 'reports', label: 'Relatórios PDF', icon: FileDown },
      { id: 'branches_sellers', label: 'Filiais e Utilizadores', icon: GitBranch },
      { id: 'saft', label: 'Relatórios SAF-T', icon: FileCode2 },
      { id: 'settings', label: 'Configurações', icon: Settings },
    ],
  },
];

function isNavItemPermitted(id: ActiveRoute, permissions: SidebarPermissions): boolean {
  const canOperateSales = permissions.canOperateSales ?? !permissions.isSuperAdmin;
  switch (id) {
    case 'super_admin_companies':
      return Boolean(permissions.canManageCompanies);
    case 'dashboard':
      return permissions.canAccessDashboard;
    case 'purchases':
      return Boolean(permissions.canOperatePurchases ?? (canOperateSales && !permissions.isSuperAdmin));
    case 'finance':
      return permissions.canAccessFinance;
    case 'hr':
      return Boolean(permissions.canAccessHR);
    case 'reports':
      return Boolean(permissions.canAccessReports);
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
      return canOperateSales;
  }
}

export function BaFacturaLogo({
  dark = false,
  size = 30,
}: {
  dark?: boolean;
  size?: number;
}) {
  const strokeColor = dark ? '#FFFFFF' : '#6B122B';
  const sealFill = dark ? '#FFFFFF' : '#6B122B';
  const sealStroke = dark ? '#4A0B1D' : '#FFFFFF';
  const checkStroke = dark ? '#6B122B' : '#FFFFFF';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        x="4"
        y="3"
        width="19"
        height="24"
        rx="3.5"
        stroke={strokeColor}
        strokeWidth="2.1"
      />
      <path
        d="M8.5 9.5H18.5M8.5 14H18.5M8.5 18.5H14"
        stroke={strokeColor}
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <circle cx="22.5" cy="22.5" r="7" fill={sealFill} stroke={sealStroke} strokeWidth="1.5" />
      <path
        d="M19.5 22.6L21.5 24.6L25.6 20.5"
        stroke={checkStroke}
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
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

  const homeRoute: ActiveRoute = permissions.isSuperAdmin
    ? 'super_admin_companies'
    : permissions.canAccessDashboard
    ? 'dashboard'
    : 'invoices';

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
    <div className="flex flex-col h-full bg-[#4A0B1D] text-white border-r border-[#681830] w-[82vw] max-w-[292px] lg:w-64 shrink-0 shadow-xl lg:shadow-none">
      {/* Brand Wordmark */}
      <div className="h-14 sm:h-16 px-5 flex items-center justify-between border-b border-white/12 shrink-0">
        <button
          type="button"
          onClick={() => handleNav(homeRoute)}
          className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 rounded-md cursor-pointer"
        >
          <BaFacturaLogo dark size={30} />
          <span className="font-display font-bold text-lg tracking-tight whitespace-nowrap">
            <span className="text-[#F3B6C6]">BA</span>{' '}
            <span className="text-white">FACTURA</span>
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden min-h-[40px] min-w-[40px] inline-flex items-center justify-center text-rose-100/80 hover:text-white hover:bg-white/10 rounded-lg cursor-pointer transition-colors"
          aria-label="Fechar menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Active Company & Branch Selectors (or Super Admin Global Context) */}
      {permissions.isSuperAdmin ? (
        <div className="px-4 py-3.5 border-b border-white/12 space-y-2 shrink-0 bg-[#380715]/80">
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#F3B6C6]">
            Painel Global
          </span>
          <div className="flex items-center gap-2 bg-white/10 border border-white/15 rounded-lg px-2.5 py-2 text-xs font-semibold text-white">
            <ShieldCheck className="w-4 h-4 text-[#F3B6C6] shrink-0" />
            <span className="truncate">Super Administração</span>
          </div>
          <div className="text-[11px] text-rose-100/80 font-mono tabular-nums">
            Empresas cadastradas: <strong className="text-white">{companies.length}</strong>
          </div>
        </div>
      ) : (
        <div className="px-4 py-3.5 border-b border-white/12 space-y-2.5 shrink-0 bg-[#380715]/80">
          <div>
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-rose-200/75 mb-1">
              Empresa Activa
            </span>
            {permissions.canSwitchCompanies ? (
              <div className="relative">
                <Building2 className="w-4 h-4 text-[#F3B6C6] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  id="company-switcher"
                  aria-label="Empresa Activa"
                  value={activeCompany.id}
                  onChange={(e) => onSwitchCompany(e.target.value)}
                  className="w-full appearance-none bg-white/10 hover:bg-white/15 border border-white/18 rounded-lg pl-8 pr-7 py-2 text-xs font-semibold text-white truncate focus:outline-none focus:ring-2 focus:ring-white/60 cursor-pointer"
                >
                  {companies.map((c) => (
                    <option key={c.id} value={c.id} className="bg-[#4A0B1D] text-white">
                      {c.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-rose-100/80 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            ) : (
              <div className="flex items-center gap-2 bg-white/10 border border-white/18 rounded-lg px-2.5 py-2 text-xs font-semibold text-white">
                <Building2 className="w-4 h-4 text-[#F3B6C6] shrink-0" />
                <span className="truncate">{activeCompany.name}</span>
              </div>
            )}
          </div>

          {branches.length > 0 && (
            <div>
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-rose-200/75 mb-1">
                Filial / Ponto de Venda
              </span>
              {permissions.canSwitchBranches ? (
                <div className="relative">
                  <GitBranch className="w-3.5 h-3.5 text-rose-200/85 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    id="branch-switcher"
                    aria-label="Filial / Ponto de Venda"
                    value={activeBranch?.id || ''}
                    onChange={(e) => onSwitchBranch(e.target.value)}
                    className="w-full appearance-none bg-white/10 hover:bg-white/15 border border-white/18 rounded-lg pl-8 pr-7 py-1.5 text-xs font-medium text-rose-50 truncate focus:outline-none focus:ring-2 focus:ring-white/60 cursor-pointer"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id} className="bg-[#4A0B1D] text-white">
                        {b.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-rose-100/80 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              ) : (
                <div className="flex items-center gap-2 bg-white/10 border border-white/18 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-50">
                  <GitBranch className="w-3.5 h-3.5 text-rose-200/85 shrink-0" />
                  <span className="truncate">{activeBranch?.name || 'Sede Principal'}</span>
                </div>
              )}
            </div>
          )}

          <div className="flex items-center gap-1.5 text-[11px] text-rose-100/80 font-mono tabular-nums truncate">
            <span>NIF {activeCompany.nif}</span>
            <span aria-hidden="true" className="text-rose-300/50">·</span>
            <span>Série {activeBranch?.seriesSuffix || activeCompany.invoiceSeries}</span>
          </div>
        </div>
      )}

      {/* Grouped Navigation Links */}
      <nav
        className="flex-1 px-3 py-3 space-y-4 overflow-y-auto app-scroll"
        aria-label="Navegação Principal"
      >
        {visibleGroups.map((group) => (
          <div key={group.title} className="space-y-1">
            <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-rose-200/65">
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
                  className={`w-full min-h-[40px] flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-[13px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-white text-[#6B122B] font-semibold shadow-sm'
                      : 'text-rose-50/90 font-medium hover:text-white hover:bg-white/10'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-[#6B122B]' : 'text-rose-200/80'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>

                  {counter && (
                    <span
                      className={`font-mono text-[11px] font-semibold tabular-nums shrink-0 px-1.5 py-0.5 rounded-md ${
                        isActive
                          ? 'bg-[#FDF2F5] text-[#6B122B]'
                          : counter.alert
                          ? 'bg-amber-400/20 text-amber-200'
                          : 'bg-white/12 text-rose-50'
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
      <div className="px-4 py-3 border-t border-white/12 space-y-2.5 shrink-0 bg-[#380715]/90">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-white truncate">
            {currentUser.name}
          </div>
          <div className="text-[11px] font-medium text-[#F3B6C6] truncate">
            {USER_ROLES_INFO[currentUser.role].label}
          </div>
          <div className="text-[11px] text-rose-200/75 truncate mt-0.5">
            {permissions.isSuperAdmin ? (
              'Acesso exclusivo: Empresas e Administradores'
            ) : (
              <>
                {activeBranch?.province || activeCompany.province} · Regime{' '}
                {activeCompany.taxRegime === 'GERAL'
                  ? 'Geral (14%)'
                  : activeCompany.taxRegime === 'SIMPLIFICADO'
                  ? 'Simplificado (7%)'
                  : 'Exclusão (Isento)'}
              </>
            )}
          </div>
        </div>

        <DesktopInstallButton variant="dark" />

        <div className="flex items-center gap-2">
          {onOpenShortcuts && (
            <button
              type="button"
              onClick={() => {
                onCloseMobile();
                onOpenShortcuts();
              }}
              className="hidden lg:inline-flex items-center justify-center p-2 bg-white/10 hover:bg-white/18 border border-white/15 rounded-lg text-rose-100 transition-colors cursor-pointer shrink-0"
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
            className="flex-1 min-h-[38px] flex items-center justify-center gap-2 px-3 py-2 bg-white/10 hover:bg-white hover:text-[#6B122B] border border-white/20 rounded-lg text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span>Sair</span>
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
            className="fixed inset-0 bg-[#1F1216]/60 backdrop-blur-[1px]"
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
  isSuperAdmin?: boolean;
  canAccessDashboard: boolean;
  canOperatePurchases?: boolean;
  onNavigate: (route: ActiveRoute) => void;
  onOpenMore: () => void;
}

export function MobileBottomNav({
  activeRoute,
  isSuperAdmin = false,
  canAccessDashboard,
  canOperatePurchases = false,
  onNavigate,
  onOpenMore,
}: MobileBottomNavProps) {
  const tabs: { id: ActiveRoute; label: string; icon: typeof LayoutDashboard }[] = isSuperAdmin
    ? [{ id: 'super_admin_companies', label: 'Empresas', icon: ShieldCheck }]
    : canAccessDashboard
    ? [
        { id: 'dashboard', label: 'Painel', icon: LayoutDashboard },
        { id: 'invoices', label: 'Faturas', icon: FileText },
        canOperatePurchases
          ? { id: 'purchases', label: 'Compras', icon: ShoppingBag }
          : { id: 'receipts', label: 'Recibos', icon: Receipt },
        { id: 'stock', label: 'Stock', icon: Boxes },
      ]
    : [
        { id: 'invoices', label: 'Faturas', icon: FileText },
        canOperatePurchases
          ? { id: 'purchases', label: 'Compras', icon: ShoppingBag }
          : { id: 'receipts', label: 'Recibos', icon: Receipt },
        { id: 'clients', label: 'Clientes', icon: Users },
        { id: 'stock', label: 'Stock', icon: Boxes },
      ];

  return (
    <nav
      aria-label="Atalhos móveis"
      className={`lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#EADEE2] shadow-[0_-4px_16px_rgba(74,11,29,0.06)] pb-[env(safe-area-inset-bottom)] grid ${
        isSuperAdmin ? 'grid-cols-2' : 'grid-cols-5'
      } no-print`}
    >
      {tabs.map((t) => {
        const Icon = t.icon;
        const active = activeRoute === t.id;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => onNavigate(t.id)}
            aria-current={active ? 'page' : undefined}
            className={`relative min-h-[56px] flex flex-col items-center justify-center gap-0.5 text-[11px] whitespace-nowrap cursor-pointer transition-colors ${
              active
                ? 'text-[#6B122B] font-semibold bg-[#FDF2F5]/60'
                : 'text-slate-500 font-medium hover:text-[#6B122B]'
            }`}
          >
            {active && (
              <span
                aria-hidden="true"
                className="absolute top-0 inset-x-3 h-[2.5px] rounded-b-full bg-[#6B122B]"
              />
            )}
            <Icon className="w-4 h-4 shrink-0" />
            <span>{t.label}</span>
          </button>
        );
      })}
      <button
        type="button"
        onClick={onOpenMore}
        className="min-h-[56px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-slate-500 hover:text-[#6B122B] whitespace-nowrap cursor-pointer transition-colors"
      >
        <Menu className="w-4 h-4 shrink-0" />
        <span>Menu</span>
      </button>
    </nav>
  );
}
