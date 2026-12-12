import {
  ArrowRight,
  Boxes,
  Building2,
  FileCode2,
  FileDown,
  FilePlus2,
  FileText,
  GitBranch,
  Landmark,
  LayoutDashboard,
  Package,
  Receipt,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Truck,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  ActiveRoute,
  Client,
  CompanyProfile,
  Invoice,
  InvoiceDocType,
  Product,
  SystemUser,
} from '../types/billing';
import { formatDateAO, formatKz } from '../utils/formatters';
import type { SidebarPermissions } from './Sidebar';

interface CommandPaletteModalProps {
  open: boolean;
  permissions: SidebarPermissions;
  companies?: CompanyProfile[];
  companyAdmins?: SystemUser[];
  invoices: Invoice[];
  clients: Client[];
  products: Product[];
  onClose: () => void;
  onNavigate: (route: ActiveRoute) => void;
  onCreateInvoice: (docType: InvoiceDocType) => void;
  onPreviewInvoice: (invoice: Invoice) => void;
}

interface PaletteItem {
  id: string;
  group: string;
  title: string;
  subtitle?: string;
  rightText?: string;
  shortcut?: string;
  icon: typeof Search;
  action: () => void;
}

export function CommandPaletteModal({
  open,
  permissions,
  companies = [],
  companyAdmins = [],
  invoices,
  clients,
  products,
  onClose,
  onNavigate,
  onCreateInvoice,
  onPreviewInvoice,
}: CommandPaletteModalProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const canOperateSales = permissions.canOperateSales ?? !permissions.isSuperAdmin;
  const canOperatePurchases =
    permissions.canOperatePurchases ?? (canOperateSales && !permissions.isSuperAdmin);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();
    const list: PaletteItem[] = [];

    // 1. Quick Create Actions (Operational Users Only)
    const quickActions: PaletteItem[] = canOperateSales
      ? [
      {
        id: 'act-ft',
        group: 'Acções Rápidas',
        title: 'Emitir Nova Fatura (FT)',
        subtitle: 'Venda a prazo / crédito para cliente',
        shortcut: 'F2',
        icon: FilePlus2,
        action: () => {
          onClose();
          onCreateInvoice('FT');
        },
      },
      {
        id: 'act-fr',
        group: 'Acções Rápidas',
        title: 'Emitir Fatura-Recibo (FR)',
        subtitle: 'Venda com pagamento imediato',
        icon: FilePlus2,
        action: () => {
          onClose();
          onCreateInvoice('FR');
        },
      },
      {
        id: 'act-fp',
        group: 'Acções Rápidas',
        title: 'Emitir Pró-Forma / Orçamento (FP)',
        subtitle: 'Proposta comercial sem efeito fiscal',
        icon: FilePlus2,
        action: () => {
          onClose();
          onCreateInvoice('FP');
        },
      },
      {
        id: 'act-gr',
        group: 'Acções Rápidas',
        title: 'Emitir Guia de Remessa (GR)',
        subtitle: 'Acompanhamento de bens em circulação',
        icon: Truck,
        action: () => {
          onClose();
          onCreateInvoice('GR');
        },
      },
      ...(canOperatePurchases
        ? [
            {
              id: 'act-purchase',
              group: 'Acções Rápidas',
              title: 'Registar Nova Compra / Entrada',
              subtitle: 'Compra a fornecedor sincronizada com o stock',
              shortcut: 'Alt+7',
              icon: ShoppingBag,
              action: () => {
                onClose();
                onNavigate('purchases');
              },
            },
          ]
        : []),
    ]
      : [];

    // 2. Navigation Destinations (filtered by RBAC permissions)
    const navDefs: {
      route: ActiveRoute;
      title: string;
      subtitle: string;
      shortcut?: string;
      icon: typeof Search;
      allowed: boolean;
    }[] = [
      {
        route: 'super_admin_companies',
        title: 'Empresas e Administradores',
        subtitle: 'Cadastrar novas empresas, gerir NIFs e atribuir administradores',
        icon: ShieldCheck,
        allowed: Boolean(permissions.canManageCompanies),
      },
      {
        route: 'dashboard',
        title: 'Painel Geral',
        subtitle: 'Resumo executivo, indicadores e gráficos',
        shortcut: 'Alt+1',
        icon: LayoutDashboard,
        allowed: permissions.canAccessDashboard,
      },
      {
        route: 'invoices',
        title: 'Faturação',
        subtitle: 'Faturas, Pró-Formas, Guias, Notas de Crédito e Fecho de Caixa',
        shortcut: 'Alt+2',
        icon: FileText,
        allowed: canOperateSales,
      },
      {
        route: 'purchases',
        title: 'Compras e Reposição de Stock',
        subtitle: 'Registar compras a fornecedores e actualizar stock automaticamente',
        shortcut: 'Alt+7',
        icon: ShoppingBag,
        allowed: canOperatePurchases,
      },
      {
        route: 'receipts',
        title: 'Recibos e Recebimentos',
        subtitle: 'Liquidar faturas pendentes e imprimir recibos',
        shortcut: 'Alt+3',
        icon: Receipt,
        allowed: canOperateSales,
      },
      {
        route: 'finance',
        title: 'Gestão Financeira',
        subtitle: 'Caixas, Bancos, TPA, Fluxo de Caixa e Contas a Pagar',
        shortcut: 'Alt+4',
        icon: Landmark,
        allowed: permissions.canAccessFinance,
      },
      {
        route: 'clients',
        title: 'Clientes',
        subtitle: 'Cadastro e conta corrente de clientes',
        icon: Users,
        allowed: canOperateSales,
      },
      {
        route: 'products',
        title: 'Produtos e Serviços',
        subtitle: 'Catálogo de artigos, preços e taxas de IVA',
        shortcut: 'Alt+5',
        icon: Package,
        allowed: permissions.canManageProducts,
      },
      {
        route: 'stock',
        title: 'Controlo de Stock',
        subtitle: 'Inventário, alertas de mínimo e movimentações',
        shortcut: 'Alt+6',
        icon: Boxes,
        allowed: canOperateSales,
      },
      {
        route: 'suppliers',
        title: 'Fornecedores',
        subtitle: 'Directório de fornecedores e dados bancários',
        icon: Truck,
        allowed: permissions.canAccessSuppliers,
      },
      {
        route: 'hr',
        title: 'Recursos Humanos e Salários',
        subtitle: 'Colaboradores, faltas, folha salarial, subsídios, INSS e IRT',
        icon: UserCog,
        allowed: Boolean(permissions.canAccessHR),
      },
      {
        route: 'reports',
        title: 'Relatórios e Exportação PDF',
        subtitle: 'Folhas salariais, recibos, relatórios executivos, compras e vendas em PDF',
        icon: FileDown,
        allowed: Boolean(permissions.canAccessReports),
      },
      {
        route: 'branches_sellers',
        title: 'Filiais e Equipa',
        subtitle: 'Gerir filiais, vendedores, gerentes e funcionários',
        icon: GitBranch,
        allowed: permissions.canManageBranchesAndTeam,
      },
      {
        route: 'saft',
        title: 'SAF-T (AO) e Obrigações Fiscais',
        subtitle: 'XML AGT, Mapas CSV, Calendário Fiscal e Simulador INSS',
        icon: FileCode2,
        allowed: permissions.canAccessSaft,
      },
      {
        route: 'settings',
        title: 'Empresa e Impostos',
        subtitle: 'NIF, Regime IVA, Logotipo, IBAN e Câmbios BNA',
        icon: Settings,
        allowed: permissions.canAccessCompanySettings,
      },
    ];

    const navItems: PaletteItem[] = navDefs
      .filter((n) => n.allowed)
      .map((n) => ({
        id: `nav-${n.route}`,
        group: 'Ir para Módulo',
        title: n.title,
        subtitle: n.subtitle,
        shortcut: n.shortcut,
        icon: n.icon,
        action: () => {
          onClose();
          onNavigate(n.route);
        },
      }));

    if (!q) {
      return [...quickActions, ...navItems];
    }

    for (const a of quickActions) {
      if (
        a.title.toLowerCase().includes(q) ||
        (a.subtitle || '').toLowerCase().includes(q)
      ) {
        list.push(a);
      }
    }

    for (const n of navItems) {
      if (
        n.title.toLowerCase().includes(q) ||
        (n.subtitle || '').toLowerCase().includes(q)
      ) {
        list.push(n);
      }
    }

    // Super Admin only searches companies and company administrators
    if (permissions.isSuperAdmin) {
      const matchedCompanies = companies
        .filter(
          (c) =>
            (c.name || '').toLowerCase().includes(q) ||
            (c.nif || '').toLowerCase().includes(q) ||
            (c.province || '').toLowerCase().includes(q) ||
            (c.email || '').toLowerCase().includes(q)
        )
        .slice(0, 6);

      for (const c of matchedCompanies) {
        list.push({
          id: `comp-${c.id}`,
          group: 'Empresas Cadastradas',
          title: c.name,
          subtitle: `NIF ${c.nif} · ${c.province}`,
          icon: Building2,
          action: () => {
            onClose();
            onNavigate('super_admin_companies');
          },
        });
      }

      const matchedAdmins = companyAdmins
        .filter(
          (u) =>
            (u.name || '').toLowerCase().includes(q) ||
            (u.email || '').toLowerCase().includes(q)
        )
        .slice(0, 6);

      for (const u of matchedAdmins) {
        const companyName = companies.find((c) => c.id === u.companyId)?.name || 'Empresa';
        list.push({
          id: `adm-${u.id}`,
          group: 'Administradores das Empresas',
          title: u.name,
          subtitle: `${u.email} · ${companyName}`,
          icon: ShieldCheck,
          action: () => {
            onClose();
            onNavigate('super_admin_companies');
          },
        });
      }

      return list;
    }

    if (!canOperateSales) {
      return list;
    }

    // 3. Matching Invoices
    const matchedInvoices = invoices
      .filter(
        (inv) =>
          (inv.fullNumber || '').toLowerCase().includes(q) ||
          (inv.clientSnapshot?.name || '').toLowerCase().includes(q) ||
          (inv.clientSnapshot?.nif || '').toLowerCase().includes(q)
      )
      .slice(0, 5);

    for (const inv of matchedInvoices) {
      const clientName = inv.clientSnapshot?.name || 'Consumidor Final';
      const clientNif = inv.clientSnapshot?.nif || '999999999';
      list.push({
        id: `inv-${inv.id}`,
        group: 'Documentos',
        title: `${inv.fullNumber} — ${clientName}`,
        subtitle: `${formatDateAO(inv.issueDate)} · NIF ${clientNif}`,
        rightText: formatKz(inv.totalPayable),
        icon: FileText,
        action: () => {
          onClose();
          onPreviewInvoice(inv);
        },
      });
    }

    // 4. Matching Clients
    const matchedClients = clients
      .filter(
        (c) =>
          (c.name || '').toLowerCase().includes(q) ||
          (c.nif || '').toLowerCase().includes(q) ||
          (c.province || '').toLowerCase().includes(q)
      )
      .slice(0, 4);

    for (const c of matchedClients) {
      list.push({
        id: `cli-${c.id}`,
        group: 'Clientes',
        title: c.name,
        subtitle: `NIF ${c.nif} · ${c.province}`,
        icon: Users,
        action: () => {
          onClose();
          onNavigate('clients');
        },
      });
    }

    // 5. Matching Products
    const matchedProducts = products
      .filter(
        (p) =>
          (p.name || '').toLowerCase().includes(q) ||
          (p.code || '').toLowerCase().includes(q)
      )
      .slice(0, 4);

    for (const p of matchedProducts) {
      list.push({
        id: `prod-${p.id}`,
        group: 'Catálogo / Stock',
        title: `${p.code} — ${p.name}`,
        subtitle: p.trackStock
          ? `Stock disponível: ${p.stockQuantity} ${p.unit}`
          : 'Serviço / Sem controlo de stock',
        rightText: formatKz(p.unitPrice),
        icon: Package,
        action: () => {
          onClose();
          onNavigate(permissions.canManageProducts ? 'products' : 'stock');
        },
      });
    }

    return list;
  }, [
    query,
    permissions,
    canOperateSales,
    canOperatePurchases,
    companies,
    companyAdmins,
    invoices,
    clients,
    products,
    onClose,
    onCreateInvoice,
    onNavigate,
    onPreviewInvoice,
  ]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (items.length > 0 ? (prev + 1) % items.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) =>
        items.length > 0 ? (prev - 1 + items.length) % items.length : 0
      );
    } else if (e.key === 'Enter' && items[selectedIndex]) {
      e.preventDefault();
      items[selectedIndex].action();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  // Group items while preserving order
  const groups: { name: string; entries: { item: PaletteItem; flatIndex: number }[] }[] = [];
  items.forEach((item, idx) => {
    const existing = groups.find((g) => g.name === item.group);
    if (existing) {
      existing.entries.push({ item, flatIndex: idx });
    } else {
      groups.push({ name: item.group, entries: [{ item, flatIndex: idx }] });
    }
  });

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1F1216]/55 backdrop-blur-[1px] flex items-start justify-center p-3 sm:p-6 pt-12 sm:pt-20 overflow-y-auto no-print"
      onClick={onClose}
    >
      <div
        className="bg-white border border-[#EADEE2] rounded-xl max-w-2xl w-full shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        role="dialog"
        aria-modal="true"
        aria-label="Pesquisa rápida e navegação"
      >
        {/* Search Bar */}
        <div className="px-4 py-3.5 border-b border-[#EADEE2] flex items-center gap-3">
          <Search className="w-4 h-4 text-[#6B122B] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              permissions.isSuperAdmin
                ? 'Pesquisar empresas cadastradas ou administradores...'
                : 'Pesquisar páginas, faturas, clientes, artigos ou emitir documento...'
            }
            className="flex-1 bg-transparent text-sm text-[#1F1216] placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-[#6B122B] rounded-md cursor-pointer"
            aria-label="Fechar pesquisa rápida"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-[60vh] overflow-y-auto app-scroll p-2 space-y-3">
          {items.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              Nenhum módulo, documento ou registo encontrado para "{query}".
            </div>
          ) : (
            groups.map((grp) => (
              <div key={grp.name}>
                <div className="px-3 py-1.5 text-[11px] font-semibold text-slate-400">
                  {grp.name}
                </div>
                <div className="space-y-0.5">
                  {grp.entries.map(({ item, flatIndex }) => {
                    const Icon = item.icon;
                    const active = flatIndex === selectedIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => setSelectedIndex(flatIndex)}
                        onClick={item.action}
                        className={`w-full px-3 py-2.5 rounded-lg flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                          active ? 'bg-[#6B122B] text-white' : 'text-[#1F1216] hover:bg-[#FDF2F5]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              active ? 'text-[#F3B6C6]' : 'text-[#6B122B]/70'
                            }`}
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-medium truncate">{item.title}</div>
                            {item.subtitle && (
                              <div
                                className={`text-xs truncate ${
                                  active ? 'text-rose-100/85' : 'text-slate-500'
                                }`}
                              >
                                {item.subtitle}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {item.rightText && (
                            <span
                              className={`font-mono text-xs font-semibold tabular-nums ${
                                active ? 'text-white' : 'text-[#1F1216]'
                              }`}
                            >
                              {item.rightText}
                            </span>
                          )}
                          {item.shortcut && (
                            <kbd
                              className={`px-1.5 py-0.5 text-[10px] font-mono rounded border ${
                                active
                                  ? 'bg-[#4A0B1D] border-white/20 text-rose-100'
                                  : 'bg-[#FAF7F8] border-[#EADEE2] text-slate-500'
                              }`}
                            >
                              {item.shortcut}
                            </kbd>
                          )}
                          <ArrowRight
                            className={`w-3.5 h-3.5 ${
                              active ? 'text-white' : 'text-slate-300'
                            }`}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer Hints */}
        <div className="px-4 py-2.5 border-t border-[#EADEE2] bg-[#FAF7F8] flex items-center justify-between text-[11px] text-slate-500">
          <div className="flex items-center gap-3">
            <span>↑↓ Navegar</span>
            <span>Enter Abrir</span>
            <span>Esc Fechar</span>
          </div>
          <span className="hidden sm:inline font-mono">Ctrl + K</span>
        </div>
      </div>
    </div>
  );
}
