import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Award,
  Boxes,
  Calculator,
  Coins,
  Eye,
  FilePlus2,
  FileText,
  Filter,
  GitBranch,
  Package,
  Plus,
  Receipt,
  RotateCcw,
  ShoppingBag,
  ShoppingCart,
  TrendingUp,
  Truck,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type {
  ActiveRoute,
  Branch,
  CompanyProfile,
  FinancialAccount,
  FinancialTransaction,
  Invoice,
  InvoiceDocType,
  Product,
  SystemUser,
} from '../types/billing';
import { formatDateAO, formatKz, formatNumber, getTodayISO } from '../utils/formatters';
import { StatusText } from './StatusText';

interface DashboardViewProps {
  company: CompanyProfile;
  activeBranch?: Branch;
  branches: Branch[];
  users: SystemUser[];
  isAdmin?: boolean;
  invoices: Invoice[];
  products: Product[];
  financialAccounts: FinancialAccount[];
  financialTransactions: FinancialTransaction[];
  clientsCount: number;
  suppliersCount: number;
  branchesCount: number;
  sellersCount: number;
  canAccessSuppliers?: boolean;
  canAccessFinance?: boolean;
  canAccessSaft?: boolean;
  canAccessCompanySettings?: boolean;
  onNavigate: (route: ActiveRoute) => void;
  onCreateInvoice: (docType?: InvoiceDocType) => void;
  onPreviewInvoice: (invoice: Invoice) => void;
  onIssueReceipt: (invoice: Invoice) => void;
}

const DONUT_COLORS = ['#6B122B', '#A63A56', '#C98A9C', '#380715'];

const FULL_MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

const SHORT_MONTH_NAMES = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

export function DashboardView({
  company,
  branches,
  users,
  isAdmin = false,
  invoices,
  products,
  financialAccounts,
  financialTransactions,
  clientsCount,
  branchesCount,
  sellersCount,
  canAccessFinance = true,
  canAccessSaft = true,
  onNavigate,
  onCreateInvoice,
  onPreviewInvoice,
  onIssueReceipt,
}: DashboardViewProps) {
  const [selectedMonthIdx, setSelectedMonthIdx] = useState(5);
  const [selectedBranchId, setSelectedBranchId] = useState<string>('ALL');
  const [selectedSellerId, setSelectedSellerId] = useState<string>('ALL');

  useEffect(() => {
    setSelectedBranchId('ALL');
    setSelectedSellerId('ALL');
  }, [company.id]);

  const todayISO = getTodayISO();

  const sellersList = useMemo(
    () =>
      users.filter(
        (u) =>
          (u.role === 'VENDEDOR' ||
            u.role === 'GERENTE_FILIAL' ||
            u.role === 'ADMIN') &&
          (selectedBranchId === 'ALL' || !u.branchId || u.branchId === selectedBranchId)
      ),
    [users, selectedBranchId]
  );

  // Scoped Invoices, Products, Financial data according to Admin branch/seller filter
  const scopedInvoices = useMemo(
    () =>
      invoices.filter((inv) => {
        if (selectedBranchId !== 'ALL' && inv.branchId !== selectedBranchId) return false;
        if (selectedSellerId !== 'ALL' && inv.sellerId !== selectedSellerId) return false;
        return true;
      }),
    [invoices, selectedBranchId, selectedSellerId]
  );

  const scopedProducts = useMemo(
    () =>
      products.filter((p) => {
        if (selectedBranchId === 'ALL') return true;
        return !p.branchId || p.branchId === selectedBranchId;
      }),
    [products, selectedBranchId]
  );

  const scopedAccounts = useMemo(
    () =>
      financialAccounts.filter((a) => {
        if (selectedBranchId === 'ALL') return true;
        return !a.branchId || a.branchId === selectedBranchId;
      }),
    [financialAccounts, selectedBranchId]
  );

  const scopedTransactions = useMemo(
    () =>
      financialTransactions.filter((t) => {
        if (selectedBranchId === 'ALL') return true;
        return !t.branchId || t.branchId === selectedBranchId;
      }),
    [financialTransactions, selectedBranchId]
  );

  const stats = useMemo(() => {
    const fiscalDocs = scopedInvoices.filter(
      (i) =>
        i.docType !== 'FP' &&
        i.docType !== 'GR' &&
        i.status !== 'ANULADA' &&
        i.status !== 'RASCUNHO'
    );

    const grossBilled = fiscalDocs.reduce((acc, inv) => {
      return inv.docType === 'NC' ? acc - inv.totalPayable : acc + inv.totalPayable;
    }, 0);

    const billedToday = fiscalDocs
      .filter((inv) => inv.issueDate === todayISO)
      .reduce((acc, inv) => {
        return inv.docType === 'NC' ? acc - inv.totalPayable : acc + inv.totalPayable;
      }, 0);

    const totalTaxCollected = fiscalDocs.reduce((acc, inv) => {
      return inv.docType === 'NC' ? acc - inv.totalTax : acc + inv.totalTax;
    }, 0);

    const openDocs = fiscalDocs.filter(
      (i) =>
        (i.docType === 'FT' || i.docType === 'ND') &&
        Math.max(0, i.totalPayable - i.paidAmount) > 0.01
    );

    const openReceivable = openDocs.reduce(
      (acc, inv) => acc + Math.max(0, inv.totalPayable - inv.paidAmount),
      0
    );

    const trackedProducts = scopedProducts.filter((p) => p.type === 'P' || p.trackStock);
    const lowStockCount = trackedProducts.filter(
      (p) => p.trackStock && p.stockQuantity <= p.minStock
    ).length;

    const activeAccounts = scopedAccounts.filter((a) => a.active);
    const totalInitial = activeAccounts.reduce((acc, a) => acc + a.initialBalance, 0);
    const paidTxs = scopedTransactions.filter((t) => t.status === 'PAGO');
    const totalReceitas = paidTxs
      .filter((t) => t.type === 'RECEITA')
      .reduce((acc, t) => acc + t.amount, 0);
    const totalDespesas = paidTxs
      .filter((t) => t.type === 'DESPESA')
      .reduce((acc, t) => acc + t.amount, 0);
    const totalCashBalance = totalInitial + totalReceitas - totalDespesas;

    return {
      grossBilled,
      billedToday,
      totalTaxCollected,
      openReceivable,
      openInvoicesCount: openDocs.length,
      lowStockCount,
      docCount: fiscalDocs.length,
      totalCashBalance,
      activeAccountsCount: activeAccounts.length,
      totalReceitas,
      totalDespesas,
      netFlow: totalReceitas - totalDespesas,
    };
  }, [scopedInvoices, scopedProducts, scopedAccounts, scopedTransactions, todayISO]);

  // Company-wide & Branch-level Stock Breakdown
  const stockControl = useMemo(() => {
    const tracked = products.filter((p) => p.type === 'P' || p.trackStock);
    const scopedTracked = scopedProducts.filter((p) => p.type === 'P' || p.trackStock);

    let scopedUnits = 0;
    let scopedCost = 0;
    let scopedRetail = 0;
    let scopedLowCount = 0;

    for (const p of scopedTracked) {
      scopedUnits += p.stockQuantity;
      scopedCost += p.stockQuantity * (p.costPrice || 0);
      scopedRetail += p.stockQuantity * p.unitPrice;
      if (p.trackStock && p.stockQuantity <= p.minStock) scopedLowCount += 1;
    }

    type BranchStockRow = {
      id: string;
      name: string;
      code: string;
      isGlobal?: boolean;
      itemCount: number;
      totalUnits: number;
      costValue: number;
      retailValue: number;
      lowCount: number;
    };

    const branchRows: BranchStockRow[] = [];

    const globalItems = tracked.filter((p) => !p.branchId);
    if (globalItems.length > 0 || branches.length === 0) {
      branchRows.push({
        id: 'GLOBAL',
        name: 'Catálogo Global (Todas as Filiais)',
        code: 'GLOBAL',
        isGlobal: true,
        itemCount: globalItems.length,
        totalUnits: globalItems.reduce((s, p) => s + p.stockQuantity, 0),
        costValue: globalItems.reduce((s, p) => s + p.stockQuantity * (p.costPrice || 0), 0),
        retailValue: globalItems.reduce((s, p) => s + p.stockQuantity * p.unitPrice, 0),
        lowCount: globalItems.filter((p) => p.trackStock && p.stockQuantity <= p.minStock).length,
      });
    }

    for (const b of branches) {
      const bItems = tracked.filter((p) => p.branchId === b.id);
      branchRows.push({
        id: b.id,
        name: b.name,
        code: b.code,
        itemCount: bItems.length,
        totalUnits: bItems.reduce((s, p) => s + p.stockQuantity, 0),
        costValue: bItems.reduce((s, p) => s + p.stockQuantity * (p.costPrice || 0), 0),
        retailValue: bItems.reduce((s, p) => s + p.stockQuantity * p.unitPrice, 0),
        lowCount: bItems.filter((p) => p.trackStock && p.stockQuantity <= p.minStock).length,
      });
    }

    const lowStockItems = scopedTracked
      .filter((p) => p.trackStock && p.stockQuantity <= p.minStock)
      .sort((a, b) => a.stockQuantity - b.stockQuantity)
      .slice(0, 6);

    return {
      scopedTrackedCount: scopedTracked.length,
      scopedUnits,
      scopedCost,
      scopedRetail,
      scopedLowCount,
      branchRows,
      lowStockItems,
    };
  }, [products, scopedProducts, branches]);

  // Sales Breakdown by Branch (Always computed on company invoices so Admin can compare branches)
  const branchSalesBreakdown = useMemo(() => {
    const fiscal = invoices.filter(
      (i) =>
        i.docType !== 'FP' &&
        i.docType !== 'GR' &&
        i.status !== 'ANULADA' &&
        i.status !== 'RASCUNHO'
    );

    const map = new Map<
      string,
      {
        id: string;
        name: string;
        code: string;
        docCount: number;
        totalBilled: number;
        totalCollected: number;
        totalOpen: number;
      }
    >();

    for (const b of branches) {
      map.set(b.id, {
        id: b.id,
        name: b.name,
        code: b.code,
        docCount: 0,
        totalBilled: 0,
        totalCollected: 0,
        totalOpen: 0,
      });
    }

    for (const inv of fiscal) {
      const key = inv.branchId || 'UNASSIGNED';
      const entry = map.get(key) ?? {
        id: key,
        name: inv.branchName || 'Sede / Geral',
        code: 'SEDE',
        docCount: 0,
        totalBilled: 0,
        totalCollected: 0,
        totalOpen: 0,
      };
      const sign = inv.docType === 'NC' ? -1 : 1;
      entry.docCount += 1;
      entry.totalBilled += sign * inv.totalPayable;
      entry.totalCollected += sign * inv.paidAmount;
      if (inv.docType === 'FT' || inv.docType === 'ND') {
        entry.totalOpen += Math.max(0, inv.totalPayable - inv.paidAmount);
      }
      map.set(key, entry);
    }

    const rows = Array.from(map.values()).sort((a, b) => b.totalBilled - a.totalBilled);
    const maxBilled = Math.max(1, ...rows.map((r) => r.totalBilled));
    return { rows, maxBilled };
  }, [invoices, branches]);

  // Sales Breakdown by Seller (Filtered by selectedBranchId when a branch is active)
  const sellerSalesBreakdown = useMemo(() => {
    const fiscal = invoices.filter(
      (i) =>
        i.docType !== 'FP' &&
        i.docType !== 'GR' &&
        i.status !== 'ANULADA' &&
        i.status !== 'RASCUNHO' &&
        (selectedBranchId === 'ALL' || i.branchId === selectedBranchId)
    );

    const map = new Map<
      string,
      {
        id: string;
        name: string;
        code: string;
        branchName: string;
        commissionPercent: number;
        docCount: number;
        totalBilled: number;
        totalPaid: number;
      }
    >();

    for (const u of users) {
      if (u.role !== 'VENDEDOR' && u.role !== 'GERENTE_FILIAL') continue;
      if (selectedBranchId !== 'ALL' && u.branchId && u.branchId !== selectedBranchId) continue;
      const bName = branches.find((b) => b.id === u.branchId)?.name || 'Todas as Filiais';
      map.set(u.id, {
        id: u.id,
        name: u.name,
        code: u.code,
        branchName: bName,
        commissionPercent: u.commissionPercent || 0,
        docCount: 0,
        totalBilled: 0,
        totalPaid: 0,
      });
    }

    for (const inv of fiscal) {
      const key = inv.sellerId || 'DIRECT';
      const userObj = users.find((u) => u.id === inv.sellerId);
      const bName =
        branches.find((b) => b.id === (userObj?.branchId || inv.branchId))?.name ||
        inv.branchName ||
        'Sede';
      const entry = map.get(key) ?? {
        id: key,
        name: inv.sellerName || 'Venda Directa / Administração',
        code: userObj?.code || 'GERAL',
        branchName: bName,
        commissionPercent: userObj?.commissionPercent || 0,
        docCount: 0,
        totalBilled: 0,
        totalPaid: 0,
      };
      const sign = inv.docType === 'NC' ? -1 : 1;
      entry.docCount += 1;
      entry.totalBilled += sign * inv.totalPayable;
      entry.totalPaid += sign * inv.paidAmount;
      map.set(key, entry);
    }

    const rows = Array.from(map.values()).sort((a, b) => b.totalBilled - a.totalBilled);
    const maxSellerBilled = Math.max(1, ...rows.map((r) => r.totalBilled));
    return { rows, maxSellerBilled };
  }, [invoices, users, branches, selectedBranchId]);

  // 6-Month Sales & Collection Series (Scoped)
  const monthlySeries = useMemo(() => {
    const now = new Date();
    const buckets: {
      key: string;
      shortLabel: string;
      fullLabel: string;
      billed: number;
      collected: number;
    }[] = [];

    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      buckets.push({
        key: `${y}-${m}`,
        shortLabel: SHORT_MONTH_NAMES[d.getMonth()],
        fullLabel: FULL_MONTH_NAMES[d.getMonth()],
        billed: 0,
        collected: 0,
      });
    }

    for (const inv of scopedInvoices) {
      if (
        inv.docType === 'FP' ||
        inv.docType === 'GR' ||
        inv.status === 'ANULADA' ||
        inv.status === 'RASCUNHO'
      ) {
        continue;
      }
      const key = typeof inv.issueDate === 'string' ? inv.issueDate.slice(0, 7) : '';
      const bucket = buckets.find((b) => b.key === key);
      if (bucket) {
        const sign = inv.docType === 'NC' ? -1 : 1;
        bucket.billed += sign * (Number(inv.totalPayable) || 0);
        bucket.collected += sign * (Number(inv.paidAmount) || 0);
      }
    }

    const maxVal = Math.max(100000, ...buckets.map((b) => b.billed));
    return { buckets, maxVal };
  }, [scopedInvoices]);

  const chartGeometry = useMemo(() => {
    const W = 560;
    const H = 200;
    const padL = 52;
    const padR = 20;
    const padT = 16;
    const padB = 30;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;
    const maxV = monthlySeries.maxVal;

    const points = monthlySeries.buckets.map((b, idx) => {
      const x = padL + (idx / Math.max(1, monthlySeries.buckets.length - 1)) * innerW;
      const ratio = Math.max(0, Math.min(1, b.billed / maxV));
      const y = padT + innerH * (1 - ratio);
      return { x, y, bucket: b };
    });

    const linePath = points
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');

    const baselineY = padT + innerH;
    const areaPath =
      points.length > 0
        ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${baselineY} L ${points[0].x.toFixed(1)} ${baselineY} Z`
        : '';

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const val = maxV * t;
      const y = padT + innerH * (1 - t);
      const label =
        val >= 1_000_000
          ? `${(val / 1_000_000).toFixed(val % 1_000_000 === 0 ? 0 : 1)}M`
          : val >= 1000
          ? `${Math.round(val / 1000)}k`
          : '0';
      return { y, label };
    });

    return { W, H, padL, padR, baselineY, points, linePath, areaPath, yTicks };
  }, [monthlySeries]);

  const categoryBreakdown = useMemo(() => {
    const totals = new Map<string, number>();

    for (const inv of scopedInvoices) {
      if (
        inv.docType === 'FP' ||
        inv.docType === 'GR' ||
        inv.status === 'ANULADA' ||
        inv.status === 'RASCUNHO'
      ) {
        continue;
      }
      const sign = inv.docType === 'NC' ? -1 : 1;
      for (const line of Array.isArray(inv.lines) ? inv.lines : []) {
        const label =
          line.type === 'S'
            ? 'Serviços'
            : line.taxRate === 0
            ? 'Produtos Isentos'
            : line.taxRate <= 7
            ? 'Taxa Reduzida'
            : 'Produtos (IVA 14%)';
        totals.set(label, (totals.get(label) || 0) + sign * (Number(line.total) || 0));
      }
    }

    const entries = Array.from(totals.entries())
      .filter(([, val]) => val > 0)
      .sort((a, b) => b[1] - a[1]);

    const grandTotal = entries.reduce((acc, [, v]) => acc + v, 0);
    if (grandTotal <= 0) {
      return { segments: [], grandTotal: 0 };
    }

    let cumulativePct = 0;
    const segments = entries.slice(0, 4).map(([label, value], idx) => {
      const pct = Math.round((value / grandTotal) * 100);
      const startPct = cumulativePct;
      cumulativePct += (value / grandTotal) * 100;
      return {
        label,
        value,
        pct,
        startPct,
        fraction: value / grandTotal,
        color: DONUT_COLORS[idx % DONUT_COLORS.length],
      };
    });

    return { segments, grandTotal };
  }, [scopedInvoices]);

  const topClients = useMemo(() => {
    const map = new Map<string, { name: string; nif: string; total: number; count: number }>();
    for (const inv of scopedInvoices) {
      if (
        inv.docType === 'FP' ||
        inv.docType === 'GR' ||
        inv.status === 'ANULADA' ||
        inv.status === 'RASCUNHO'
      )
        continue;
      const existing = map.get(inv.clientId) ?? {
        name: inv.clientSnapshot?.name || 'Consumidor Final',
        nif: inv.clientSnapshot?.nif || '999999999',
        total: 0,
        count: 0,
      };
      const sign = inv.docType === 'NC' ? -1 : 1;
      existing.total += sign * (Number(inv.totalPayable) || 0);
      existing.count += 1;
      map.set(inv.clientId, existing);
    }
    return Array.from(map.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 3);
  }, [scopedInvoices]);

  const recentInvoices = scopedInvoices.slice(0, 5);
  const activeBucket = monthlySeries.buckets[selectedMonthIdx] || monthlySeries.buckets[5];
  const hasActiveFilter = selectedBranchId !== 'ALL' || selectedSellerId !== 'ALL';

  const donutRadius = 46;
  const donutCircumference = 2 * Math.PI * donutRadius;

  const selectedBranchName =
    selectedBranchId === 'ALL'
      ? 'Todas as Filiais (Visão Geral)'
      : branches.find((b) => b.id === selectedBranchId)?.name || 'Filial';
  const selectedSellerName =
    selectedSellerId === 'ALL'
      ? 'Todos os Vendedores'
      : users.find((u) => u.id === selectedSellerId)?.name || 'Vendedor';

  return (
    <div className="space-y-6">
      {/* Admin / Manager Control Scope Bar */}
      {(isAdmin || branches.length > 0) && (
        <div className="bg-white border border-[#EADEE2] rounded-xl px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-[#6B122B] text-white flex items-center justify-center shrink-0">
              <Filter className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#1F1216] truncate">
                {isAdmin ? 'Controlo Geral do Administrador' : 'Controlo Operacional'}
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                {selectedBranchName} · {selectedSellerName}
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2">
            {branches.length > 0 && (
              <select
                value={selectedBranchId}
                onChange={(e) => {
                  const nextBranch = e.target.value;
                  setSelectedBranchId(nextBranch);
                  if (nextBranch !== 'ALL' && selectedSellerId !== 'ALL') {
                    const sellerObj = users.find((u) => u.id === selectedSellerId);
                    if (sellerObj?.branchId && sellerObj.branchId !== nextBranch) {
                      setSelectedSellerId('ALL');
                    }
                  }
                }}
                aria-label="Filtrar painel por filial"
                className="px-3 py-2 sm:py-1.5 bg-[#FAF7F8] border border-[#EADEE2] rounded-lg text-xs font-medium text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B] cursor-pointer"
              >
                <option value="ALL">Todas as Filiais (Geral)</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    Filial: {b.name}
                  </option>
                ))}
              </select>
            )}

            <select
              value={selectedSellerId}
              onChange={(e) => setSelectedSellerId(e.target.value)}
              aria-label="Filtrar painel por vendedor"
              className="px-3 py-2 sm:py-1.5 bg-[#FAF7F8] border border-[#EADEE2] rounded-lg text-xs font-medium text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B] cursor-pointer"
            >
              <option value="ALL">Todos os Vendedores</option>
              {sellersList.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.code})
                </option>
              ))}
            </select>

            {hasActiveFilter && (
              <button
                type="button"
                onClick={() => {
                  setSelectedBranchId('ALL');
                  setSelectedSellerId('ALL');
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 text-xs font-semibold text-[#6B122B] bg-[#FDF2F5] hover:bg-[#F9E4EA] border border-[#E8C5D0] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Visão Geral</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* 4 Executive White & Wine KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* 1. Primary Hero Wine Card */}
        <button
          type="button"
          onClick={() => onNavigate('invoices')}
          className="bg-gradient-to-br from-[#6B122B] to-[#4A0B1D] hover:from-[#881637] hover:to-[#560E23] text-white rounded-xl p-5 text-left shadow-sm transition-all cursor-pointer group border border-[#560E23]"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <ShoppingCart className="w-5 h-5 text-white" />
            </div>
            <ArrowRight className="w-4 h-4 text-rose-200/70 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
          </div>
          <div className="mt-3 text-xs font-medium text-rose-100/90">
            Volume Facturado
          </div>
          <div className="mt-1 font-mono text-xl sm:text-2xl font-bold tabular-nums truncate">
            {formatKz(stats.grossBilled)}
          </div>
          <div className="mt-2 text-[11px] font-medium text-rose-200/90 tabular-nums">
            {stats.billedToday > 0
              ? `Hoje: ${formatKz(stats.billedToday)}`
              : `${stats.docCount} ${stats.docCount === 1 ? 'documento fiscal' : 'documentos fiscais'}`}
          </div>
        </button>

        {/* 2. White & Wine Card — Por Receber */}
        <button
          type="button"
          onClick={() => onNavigate('receipts')}
          className="bg-white hover:border-[#C78EA0] border border-[#EADEE2] text-[#1F1216] rounded-xl p-5 text-left shadow-2xs transition-all cursor-pointer group"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FDF2F5] border border-[#F1D2DC] flex items-center justify-center shrink-0">
              <ShoppingBag className="w-5 h-5 text-[#6B122B]" />
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#6B122B] group-hover:translate-x-0.5 transition-all" />
          </div>
          <div className="mt-3 text-xs font-medium text-slate-500">
            Por Receber (Em Aberto)
          </div>
          <div className="mt-1 font-mono text-xl sm:text-2xl font-bold text-[#1F1216] tabular-nums truncate">
            {formatKz(stats.openReceivable)}
          </div>
          <div className="mt-2 text-[11px] font-medium text-[#6B122B] tabular-nums">
            {stats.openInvoicesCount}{' '}
            {stats.openInvoicesCount === 1 ? 'fatura por liquidar' : 'faturas por liquidar'}
          </div>
        </button>

        {/* 3. White & Wine Card — Saldo em Caixa */}
        <button
          type="button"
          onClick={() => onNavigate(canAccessFinance ? 'finance' : 'stock')}
          className="bg-white hover:border-[#C78EA0] border border-[#EADEE2] text-[#1F1216] rounded-xl p-5 text-left shadow-2xs transition-all cursor-pointer group"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FDF2F5] border border-[#F1D2DC] flex items-center justify-center shrink-0">
              <Coins className="w-5 h-5 text-[#6B122B]" />
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#6B122B] group-hover:translate-x-0.5 transition-all" />
          </div>
          <div className="mt-3 text-xs font-medium text-slate-500">
            {canAccessFinance ? 'Saldo em Caixa e Bancos' : 'Alertas de Stock'}
          </div>
          <div className="mt-1 font-mono text-xl sm:text-2xl font-bold text-[#1F1216] tabular-nums truncate">
            {canAccessFinance
              ? formatKz(stats.totalCashBalance)
              : `${stats.lowStockCount} ${stats.lowStockCount === 1 ? 'artigo' : 'artigos'}`}
          </div>
          <div className="mt-2 text-[11px] font-medium text-slate-500 tabular-nums">
            {canAccessFinance
              ? `${stats.activeAccountsCount} ${stats.activeAccountsCount === 1 ? 'conta activa' : 'contas activas'}`
              : stats.lowStockCount === 0
              ? 'Inventário dentro dos limites'
              : 'Stock igual ou abaixo do mínimo'}
          </div>
        </button>

        {/* 4. White & Wine Card — Facturas Emitidas */}
        <button
          type="button"
          onClick={() => onNavigate(canAccessSaft ? 'saft' : 'invoices')}
          className="bg-white hover:border-[#C78EA0] border border-[#EADEE2] text-[#1F1216] rounded-xl p-5 text-left shadow-2xs transition-all cursor-pointer group"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FDF2F5] border border-[#F1D2DC] flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5 text-[#6B122B]" />
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#6B122B] group-hover:translate-x-0.5 transition-all" />
          </div>
          <div className="mt-3 text-xs font-medium text-slate-500">
            Facturas Emitidas
          </div>
          <div className="mt-1 font-mono text-xl sm:text-2xl font-bold text-[#1F1216] tabular-nums">
            {stats.docCount}
          </div>
          <div className="mt-2 text-[11px] font-medium text-slate-500 tabular-nums truncate">
            IVA liquidado: <span className="text-[#6B122B] font-semibold">{formatKz(stats.totalTaxCollected)}</span>
          </div>
        </button>
      </div>

      {/* 1-Tap Quick Operational Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <button
          type="button"
          onClick={() => onCreateInvoice('FT')}
          className="bg-[#4A0B1D] hover:bg-[#6B122B] text-white rounded-xl p-3.5 text-left transition-colors cursor-pointer flex items-center gap-3 shadow-xs"
        >
          <span className="w-9 h-9 rounded-lg bg-white text-[#6B122B] flex items-center justify-center shrink-0">
            <FilePlus2 className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-semibold truncate">Nova Fatura (FT)</div>
            <div className="text-[11px] text-rose-200/85 truncate">Venda a prazo</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onCreateInvoice('FR')}
          className="bg-white hover:bg-[#FDF2F5] border border-[#EADEE2] rounded-xl p-3.5 text-left transition-colors cursor-pointer flex items-center gap-3"
        >
          <span className="w-9 h-9 rounded-lg bg-[#FDF2F5] border border-[#F1D2DC] flex items-center justify-center shrink-0">
            <Receipt className="w-4 h-4 text-[#6B122B]" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#1F1216] truncate">Fatura-Recibo</div>
            <div className="text-[11px] text-slate-500 truncate">Pronto pagamento</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('purchases')}
          className="bg-white hover:bg-[#FDF2F5] border border-[#EADEE2] rounded-xl p-3.5 text-left transition-colors cursor-pointer flex items-center gap-3"
        >
          <span className="w-9 h-9 rounded-lg bg-[#FAF7F8] border border-[#EADEE2] flex items-center justify-center shrink-0">
            <ShoppingBag className="w-4 h-4 text-[#6B122B]" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#1F1216] truncate">Nova Compra</div>
            <div className="text-[11px] text-slate-500 truncate">Repor stock</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('clients')}
          className="bg-white hover:bg-[#FDF2F5] border border-[#EADEE2] rounded-xl p-3.5 text-left transition-colors cursor-pointer flex items-center gap-3"
        >
          <span className="w-9 h-9 rounded-lg bg-[#FAF7F8] border border-[#EADEE2] flex items-center justify-center shrink-0">
            <Users className="w-4 h-4 text-[#6B122B]" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#1F1216] truncate">Clientes</div>
            <div className="text-[11px] text-slate-500 font-mono tabular-nums truncate">
              {clientsCount} registados
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('stock')}
          className="bg-white hover:bg-[#FDF2F5] border border-[#EADEE2] rounded-xl p-3.5 text-left transition-colors cursor-pointer flex items-center gap-3"
        >
          <span className="w-9 h-9 rounded-lg bg-[#FAF7F8] border border-[#EADEE2] flex items-center justify-center shrink-0">
            <Boxes className="w-4 h-4 text-[#6B122B]" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#1F1216] truncate">Controlo Stock</div>
            <div className="text-[11px] text-slate-500 font-mono tabular-nums truncate">
              {formatNumber(stockControl.scopedUnits, 0)} un. em armazém
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('branches_sellers')}
          className="bg-white hover:bg-[#FDF2F5] border border-[#EADEE2] rounded-xl p-3.5 text-left transition-colors cursor-pointer flex items-center gap-3"
        >
          <span className="w-9 h-9 rounded-lg bg-[#FAF7F8] border border-[#EADEE2] flex items-center justify-center shrink-0">
            <GitBranch className="w-4 h-4 text-[#6B122B]" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#1F1216] truncate">Filiais / Equipa</div>
            <div className="text-[11px] text-slate-500 font-mono tabular-nums truncate">
              {branchesCount} fil. · {sellersCount} util.
            </div>
          </div>
        </button>
      </div>

      {/* Middle Analytics Split: 6-Month Area Line Chart + Category Donut Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Vendas dos Últimos 6 Meses */}
        <div className="lg:col-span-7 bg-white border border-[#EADEE2] rounded-xl p-5 flex flex-col justify-between shadow-2xs">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-lg bg-[#FDF2F5] border border-[#F1D2DC] flex items-center justify-center shrink-0">
                <TrendingUp className="w-4 h-4 text-[#6B122B]" />
              </span>
              <div>
                <h2 className="font-display font-bold text-base text-[#1F1216]">
                  Vendas dos Últimos 6 Meses
                </h2>
                <p className="text-xs text-slate-500">
                  {hasActiveFilter
                    ? `${selectedBranchName} · ${selectedSellerName}`
                    : 'Clique ou passe sobre um mês para ver o detalhe'}
                </p>
              </div>
            </div>

            {activeBucket && (
              <div className="bg-[#FAF7F8] border border-[#EADEE2] rounded-xl px-3.5 py-2 text-right">
                <div className="text-xs font-medium text-slate-500">
                  {activeBucket.fullLabel}
                </div>
                <div className="font-mono text-sm sm:text-base font-bold text-[#6B122B] tabular-nums">
                  {formatKz(activeBucket.billed)}
                </div>
              </div>
            )}
          </div>

          <div className="w-full overflow-hidden">
            <svg
              viewBox={`0 0 ${chartGeometry.W} ${chartGeometry.H}`}
              className="w-full h-52 sm:h-56 overflow-visible"
              role="img"
              aria-label="Gráfico de vendas dos últimos 6 meses"
            >
              <defs>
                <linearGradient id="baWineArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6B122B" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="#6B122B" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {chartGeometry.yTicks.map((tick) => (
                <g key={tick.label + tick.y}>
                  <line
                    x1={chartGeometry.padL}
                    y1={tick.y}
                    x2={chartGeometry.W - chartGeometry.padR}
                    y2={tick.y}
                    stroke="#EFE4E8"
                    strokeWidth="1"
                  />
                  <text
                    x={chartGeometry.padL - 10}
                    y={tick.y + 4}
                    textAnchor="end"
                    className="fill-slate-500 text-[11px] font-mono"
                  >
                    {tick.label}
                  </text>
                </g>
              ))}

              {chartGeometry.areaPath && (
                <path d={chartGeometry.areaPath} fill="url(#baWineArea)" />
              )}
              {chartGeometry.linePath && (
                <path
                  d={chartGeometry.linePath}
                  fill="none"
                  stroke="#6B122B"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {chartGeometry.points.map((pt, idx) => {
                const isSelected = idx === selectedMonthIdx;
                return (
                  <g
                    key={pt.bucket.key}
                    className="cursor-pointer"
                    onMouseEnter={() => setSelectedMonthIdx(idx)}
                    onClick={() => setSelectedMonthIdx(idx)}
                  >
                    {isSelected && (
                      <line
                        x1={pt.x}
                        y1={pt.y}
                        x2={pt.x}
                        y2={chartGeometry.baselineY}
                        stroke="#6B122B"
                        strokeWidth="1"
                        strokeDasharray="3 3"
                        opacity="0.45"
                      />
                    )}
                    <rect
                      x={pt.x - 35}
                      y={0}
                      width="70"
                      height={chartGeometry.H}
                      fill="transparent"
                    />
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isSelected ? 6.5 : 4.5}
                      fill={isSelected ? '#6B122B' : '#FFFFFF'}
                      stroke="#6B122B"
                      strokeWidth="2.5"
                    />
                    <text
                      x={pt.x}
                      y={chartGeometry.baselineY + 20}
                      textAnchor="middle"
                      className={`text-[12px] ${
                        isSelected
                          ? 'fill-[#6B122B] font-bold'
                          : 'fill-slate-600 font-medium'
                      }`}
                    >
                      {pt.bucket.shortLabel}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Right: Por Categoria (Donut Chart) */}
        <div className="lg:col-span-5 bg-white border border-[#EADEE2] rounded-xl p-5 flex flex-col justify-between shadow-2xs">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display font-bold text-base text-slate-900">
                Por Categoria
              </h2>
              <p className="text-xs text-slate-500">
                Distribuição do volume facturado
              </p>
            </div>
            <span className="font-mono text-xs font-semibold text-slate-500 tabular-nums">
              {formatKz(categoryBreakdown.grandTotal)}
            </span>
          </div>

          {categoryBreakdown.segments.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-10 text-center text-sm text-slate-500">
              Sem faturas emitidas para agrupar por categoria neste filtro.
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row items-center justify-center gap-6 my-auto py-2">
              <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
                <svg
                  viewBox="0 0 120 120"
                  className="w-36 h-36 -rotate-90"
                  role="img"
                  aria-label="Distribuição por categoria"
                >
                  <circle
                    cx="60"
                    cy="60"
                    r={donutRadius}
                    fill="none"
                    stroke="#F1F5F9"
                    strokeWidth="22"
                  />
                  {categoryBreakdown.segments.map((seg) => {
                    const dashLen = seg.fraction * donutCircumference;
                    const dashOffset = -(seg.startPct / 100) * donutCircumference;
                    return (
                      <circle
                        key={seg.label}
                        cx="60"
                        cy="60"
                        r={donutRadius}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth="22"
                        strokeDasharray={`${dashLen} ${donutCircumference}`}
                        strokeDashoffset={dashOffset}
                      />
                    );
                  })}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                  <span className="text-[10px] font-medium text-slate-500 uppercase">
                    Total
                  </span>
                  <span className="font-mono text-xs font-bold text-slate-900">
                    100%
                  </span>
                </div>
              </div>

              <div className="w-full space-y-2.5">
                {categoryBreakdown.segments.map((seg) => (
                  <div
                    key={seg.label}
                    className="flex items-center justify-between gap-3 text-xs"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: seg.color }}
                      />
                      <span className="font-medium text-slate-700 truncate">
                        {seg.label}
                      </span>
                    </span>
                    <span className="font-mono font-bold text-slate-900 tabular-nums shrink-0">
                      {seg.pct}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ADMIN COMMAND SECTION: CONTROLO DE VENDAS POR FILIAL E POR VENDEDOR */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Vendas por Filial */}
        <div className="lg:col-span-6 bg-white border border-[#EADEE2] rounded-xl shadow-2xs overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#EADEE2] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-lg bg-[#FDF2F5] border border-[#F1D2DC] flex items-center justify-center shrink-0">
                <GitBranch className="w-4 h-4 text-[#6B122B]" />
              </span>
              <div>
                <h2 className="font-display font-bold text-base text-[#1F1216]">
                  Vendas por Filial
                </h2>
                <p className="text-xs text-slate-500">
                  Comparativo de facturação e cobrança por estabelecimento
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('branches_sellers')}
              className="text-xs font-semibold text-[#6B122B] hover:text-[#881637] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Filiais</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {branchSalesBreakdown.rows.length === 0 ? (
            <div className="px-6 py-10 text-center text-xs text-slate-500">
              Sem filiais registadas.
            </div>
          ) : (
            <div className="divide-y divide-[#F2E7EB]">
              {branchSalesBreakdown.rows.map((row) => {
                const isSelected = selectedBranchId === row.id;
                const sharePct = Math.max(
                  0,
                  Math.min(100, Math.round((row.totalBilled / branchSalesBreakdown.maxBilled) * 100))
                );
                return (
                  <div
                    key={row.id}
                    className={`px-5 py-3.5 space-y-2 transition-colors ${
                      isSelected ? 'bg-[#FDF2F5]' : 'hover:bg-[#FAF7F8]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] font-semibold text-slate-500">
                            {row.code}
                          </span>
                          <span className="font-semibold text-sm text-[#1F1216] truncate">
                            {row.name}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                          {row.docCount} {row.docCount === 1 ? 'documento' : 'documentos'} · Cobrado:{' '}
                          <span className="text-emerald-700">{formatKz(row.totalCollected)}</span>
                          {row.totalOpen > 0 ? ` · Aberto: ${formatKz(row.totalOpen)}` : ''}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                        <div className="font-mono text-xs sm:text-sm font-bold text-[#1F1216] tabular-nums">
                          {formatKz(row.totalBilled)}
                        </div>
                        {row.id !== 'UNASSIGNED' && (
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedBranchId(isSelected ? 'ALL' : row.id)
                            }
                            className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                              isSelected
                                ? 'bg-[#6B122B] text-white'
                                : 'bg-[#FAF7F8] border border-[#EADEE2] hover:bg-[#FDF2F5] text-slate-700 hover:text-[#6B122B]'
                            }`}
                          >
                            {isSelected ? 'Activa' : 'Filtrar'}
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="w-full h-1.5 bg-[#F2E7EB] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#6B122B] rounded-full transition-all"
                        style={{ width: `${sharePct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Vendas por Vendedor */}
        <div className="lg:col-span-6 bg-white border border-[#EADEE2] rounded-xl shadow-2xs overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#EADEE2] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-lg bg-[#FDF2F5] border border-[#F1D2DC] flex items-center justify-center shrink-0">
                <Award className="w-4 h-4 text-[#6B122B]" />
              </span>
              <div>
                <h2 className="font-display font-bold text-base text-[#1F1216]">
                  Desempenho por Vendedor
                </h2>
                <p className="text-xs text-slate-500">
                  Vendas e comissões por operador comercial
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('branches_sellers')}
              className="text-xs font-semibold text-[#6B122B] hover:text-[#881637] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Equipa</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {sellerSalesBreakdown.rows.length === 0 ? (
            <div className="px-6 py-10 text-center text-xs text-slate-500">
              Sem vendas registadas por vendedor neste filtro.
            </div>
          ) : (
            <div className="divide-y divide-[#F2E7EB]">
              {sellerSalesBreakdown.rows.map((seller) => {
                const isSelected = selectedSellerId === seller.id;
                const commissionAmt = (seller.totalBilled * seller.commissionPercent) / 100;
                const sharePct = Math.max(
                  0,
                  Math.min(
                    100,
                    Math.round((seller.totalBilled / sellerSalesBreakdown.maxSellerBilled) * 100)
                  )
                );
                return (
                  <div
                    key={seller.id}
                    className={`px-5 py-3.5 space-y-2 transition-colors ${
                      isSelected ? 'bg-[#FDF2F5]' : 'hover:bg-[#FAF7F8]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] font-semibold text-slate-500">
                            {seller.code}
                          </span>
                          <span className="font-semibold text-sm text-[#1F1216] truncate">
                            {seller.name}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                          {seller.branchName} · {seller.docCount}{' '}
                          {seller.docCount === 1 ? 'venda' : 'vendas'}
                          {seller.commissionPercent > 0
                            ? ` · Com. ${seller.commissionPercent}% (${formatKz(commissionAmt)})`
                            : ''}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                        <div className="font-mono text-xs sm:text-sm font-bold text-[#1F1216] tabular-nums">
                          {formatKz(seller.totalBilled)}
                        </div>
                        {seller.id !== 'DIRECT' && (
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedSellerId(isSelected ? 'ALL' : seller.id)
                            }
                            className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                              isSelected
                                ? 'bg-[#6B122B] text-white'
                                : 'bg-[#FAF7F8] border border-[#EADEE2] hover:bg-[#FDF2F5] text-slate-700 hover:text-[#6B122B]'
                            }`}
                          >
                            {isSelected ? 'Activo' : 'Filtrar'}
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="w-full h-1.5 bg-[#F2E7EB] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#A63A56] rounded-full transition-all"
                        style={{ width: `${sharePct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ADMIN COMMAND SECTION: CONTROLO DE STOCK GERAL E POR FILIAL */}
      <div className="bg-white border border-[#EADEE2] rounded-xl shadow-2xs overflow-hidden">
        <div className="px-5 py-4 border-b border-[#EADEE2] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-[#FDF2F5] border border-[#F1D2DC] flex items-center justify-center shrink-0">
              <Package className="w-4 h-4 text-[#6B122B]" />
            </span>
            <div>
              <h2 className="font-display font-bold text-base text-[#1F1216]">
                Controlo de Stock — Geral e por Filial
              </h2>
              <p className="text-xs text-slate-500">
                Inventário em armazém, valorização em Kwanzas e alertas de reposição
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('stock')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#6B122B] hover:bg-[#881637] text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Gerir Inventário</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 4-Metric Hairline Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#EADEE2] border-b border-[#EADEE2] bg-[#FAF7F8]">
          <div className="px-4 sm:px-5 py-3.5">
            <div className="text-xs text-slate-500">Artigos em Inventário</div>
            <div className="font-mono text-lg font-bold text-[#1F1216] tabular-nums mt-0.5">
              {stockControl.scopedTrackedCount}
            </div>
          </div>
          <div className="px-4 sm:px-5 py-3.5">
            <div className="text-xs text-slate-500">Unidades Totais (Stock)</div>
            <div className="font-mono text-lg font-bold text-[#1F1216] tabular-nums mt-0.5">
              {formatNumber(stockControl.scopedUnits, 0)} un.
            </div>
          </div>
          <div className="px-4 sm:px-5 py-3.5">
            <div className="text-xs text-slate-500">Valorização (Custo / Venda)</div>
            <div className="font-mono text-sm sm:text-base font-bold text-[#1F1216] tabular-nums mt-0.5 truncate">
              {formatKz(stockControl.scopedCost)}
            </div>
            <div className="text-[11px] font-mono text-slate-500 tabular-nums">
              Venda: {formatKz(stockControl.scopedRetail)}
            </div>
          </div>
          <div className="px-4 sm:px-5 py-3.5">
            <div className="text-xs text-slate-500">Alertas de Stock Mínimo</div>
            <div
              className={`font-mono text-lg font-bold tabular-nums mt-0.5 ${
                stockControl.scopedLowCount > 0 ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              {stockControl.scopedLowCount}{' '}
              {stockControl.scopedLowCount === 1 ? 'artigo' : 'artigos'}
            </div>
          </div>
        </div>

        {/* Stock Breakdown Table by Branch */}
        <div className="overflow-x-auto app-scroll">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#EADEE2] bg-[#FAF7F8] text-xs font-semibold text-slate-600">
                <th className="py-3 px-5 whitespace-nowrap">Filial / Armazém</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Artigos</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Unidades</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Valor em Custo</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Potencial Venda</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Stock Baixo</th>
                <th className="py-3 px-5 text-right whitespace-nowrap">Acção</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2E7EB] text-sm">
              {stockControl.branchRows.map((row) => {
                const isSelected = selectedBranchId === row.id;
                return (
                  <tr
                    key={row.id}
                    className={
                      isSelected ? 'bg-[#FDF2F5]' : 'hover:bg-[#FAF7F8] transition-colors'
                    }
                  >
                    <td className="py-3 px-5">
                      <div className="font-medium text-[#1F1216]">{row.name}</div>
                      <div className="text-[11px] font-mono text-slate-500">{row.code}</div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {row.itemCount}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-[#1F1216]">
                      {formatNumber(row.totalUnits, 0)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {formatKz(row.costValue)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-[#1F1216] whitespace-nowrap">
                      {formatKz(row.retailValue)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      <span
                        className={
                          row.lowCount > 0
                            ? 'font-semibold text-amber-700'
                            : 'text-emerald-700'
                        }
                      >
                        {row.lowCount}
                      </span>
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      {row.isGlobal ? (
                        <button
                          type="button"
                          onClick={() => onNavigate('stock')}
                          className="text-xs font-semibold text-[#6B122B] hover:underline cursor-pointer"
                        >
                          Ver Global
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedBranchId(isSelected ? 'ALL' : row.id)
                          }
                          className={`px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                            isSelected
                              ? 'bg-[#6B122B] text-white'
                              : 'text-slate-700 bg-[#FAF7F8] border border-[#EADEE2] hover:bg-[#FDF2F5] hover:text-[#6B122B]'
                          }`}
                        >
                          {isSelected ? 'Filtrada' : 'Filtrar Filial'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Low Stock Alert Strip */}
        {stockControl.lowStockItems.length > 0 && (
          <div className="px-5 py-3.5 bg-amber-50/60 border-t border-amber-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-2.5 min-w-0">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
              <div className="text-xs text-amber-900 min-w-0">
                <span className="font-semibold">Atenção à reposição: </span>
                {stockControl.lowStockItems.map((item, idx) => (
                  <span key={item.id}>
                    {idx > 0 ? ' · ' : ''}
                    <span className="font-medium">{item.name}</span>{' '}
                    <span className="font-mono text-amber-800">
                      ({item.stockQuantity}/{item.minStock} {item.unit})
                    </span>
                  </span>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('stock')}
              className="text-xs font-semibold text-amber-900 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Repor Stock →
            </button>
          </div>
        )}
      </div>

      {/* Bottom Operational Split: Últimas Vendas + Resumo Financeiro */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Últimas Vendas */}
        <div className="lg:col-span-7 bg-white border border-[#EADEE2] rounded-xl overflow-hidden shadow-2xs flex flex-col">
          <div className="px-5 py-4 border-b border-[#EADEE2] flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display font-bold text-base text-[#1F1216]">
                Últimas Vendas
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {hasActiveFilter
                  ? `${selectedBranchName} · ${selectedSellerName}`
                  : `Documentos recentes da série ${company.invoiceSeries}`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('invoices')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#6B122B] hover:bg-[#881637] text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Ver Todas</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentInvoices.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-medium text-[#1F1216]">
                Nenhum documento encontrado para este filtro.
              </p>
              <button
                type="button"
                onClick={() => onCreateInvoice('FT')}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-[#6B122B] hover:bg-[#881637] text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Emitir Documento</span>
              </button>
            </div>
          ) : (
            <>
              {/* Mobile Cards */}
              <div className="divide-y divide-[#F2E7EB] md:hidden">
                {recentInvoices.map((inv) => {
                  const canPay =
                    inv.docType === 'FT' &&
                    (inv.status === 'EMITIDA' ||
                      inv.status === 'PARCIAL' ||
                      inv.status === 'VENCIDA');
                  return (
                    <div key={inv.id} className="p-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-mono text-xs font-semibold text-[#6B122B]">
                            {inv.fullNumber}
                          </div>
                          <div className="font-medium text-sm text-[#1F1216] truncate">
                            {inv.clientSnapshot?.name || 'Consumidor Final'}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {inv.branchName || 'Sede'}
                            {inv.sellerName ? ` · ${inv.sellerName}` : ''}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono text-sm font-bold text-[#1F1216] tabular-nums">
                            {formatKz(inv.totalPayable)}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500">
                            {formatDateAO(inv.issueDate)}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <StatusText status={inv.status} docType={inv.docType} />
                        <div className="flex items-center gap-2">
                          {canPay && (
                            <button
                              type="button"
                              onClick={() => onIssueReceipt(inv)}
                              className="px-2.5 py-1 text-xs font-semibold text-[#6B122B] bg-[#FDF2F5] border border-[#E8C5D0] rounded-lg cursor-pointer"
                            >
                              Recibo
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onPreviewInvoice(inv)}
                            className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-[#FAF7F8] border border-[#EADEE2] rounded-lg cursor-pointer"
                          >
                            Ver A4
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto app-scroll">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#EADEE2] bg-[#FAF7F8] text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4 whitespace-nowrap">Data / Doc.</th>
                      <th className="py-3 px-4 whitespace-nowrap">Cliente / Filial</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Valor</th>
                      <th className="py-3 px-4 whitespace-nowrap">Estado</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Acções</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2E7EB] text-sm">
                    {recentInvoices.map((inv) => {
                      const canPay =
                        inv.docType === 'FT' &&
                        (inv.status === 'EMITIDA' ||
                          inv.status === 'PARCIAL' ||
                          inv.status === 'VENCIDA');

                      return (
                        <tr key={inv.id} className="hover:bg-[#FAF7F8] transition-colors">
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <FileText className="w-4 h-4 text-[#6B122B]/65 shrink-0" />
                              <div>
                                <div className="font-mono text-xs font-medium text-slate-700 tabular-nums">
                                  {formatDateAO(inv.issueDate)}
                                </div>
                                <div className="font-mono text-[11px] font-semibold text-[#6B122B]">
                                  {inv.fullNumber}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 min-w-[160px]">
                            <div className="font-medium text-[#1F1216] truncate max-w-[200px]">
                              {inv.clientSnapshot?.name || 'Consumidor Final'}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate max-w-[200px]">
                              {inv.branchName || 'Sede'}
                              {inv.sellerName ? ` · ${inv.sellerName}` : ''}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-xs sm:text-sm font-bold text-[#1F1216] tabular-nums whitespace-nowrap">
                            {formatKz(inv.totalPayable)}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <StatusText status={inv.status} docType={inv.docType} />
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1">
                              {canPay && (
                                <button
                                  type="button"
                                  onClick={() => onIssueReceipt(inv)}
                                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#6B122B] hover:bg-[#FDF2F5] rounded-md transition-colors cursor-pointer"
                                  title="Emitir Recibo"
                                >
                                  <Receipt className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onPreviewInvoice(inv)}
                                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-[#FAF7F8] rounded-md transition-colors cursor-pointer"
                                title="Visualizar A4"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Ver</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {/* Right: Resumo Financeiro + Principais Clientes */}
        <div className="lg:col-span-5 bg-white border border-[#EADEE2] rounded-xl p-5 shadow-2xs flex flex-col justify-between gap-5">
          {canAccessFinance ? (
            <div>
              <div className="flex items-center justify-between gap-2 mb-4">
                <h2 className="font-display font-bold text-base text-[#1F1216]">
                  Resumo Financeiro
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('finance')}
                  className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#FDF2F5] hover:bg-[#F9E4EA] border border-[#E8C5D0] text-[#6B122B] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Ver Detalhes</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-[#FAF7F8] border border-[#EADEE2] rounded-xl p-3 text-center">
                  <div className="w-7 h-7 mx-auto rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                    <ArrowUp className="w-4 h-4" />
                  </div>
                  <div className="mt-2 text-xs text-slate-500 font-medium">Receitas</div>
                  <div className="mt-0.5 font-mono text-xs sm:text-sm font-bold text-[#1F1216] tabular-nums truncate">
                    {formatKz(stats.totalReceitas)}
                  </div>
                </div>

                <div className="bg-[#FAF7F8] border border-[#EADEE2] rounded-xl p-3 text-center">
                  <div className="w-7 h-7 mx-auto rounded-lg bg-red-100 text-red-700 flex items-center justify-center">
                    <ArrowDown className="w-4 h-4" />
                  </div>
                  <div className="mt-2 text-xs text-slate-500 font-medium">Despesas</div>
                  <div className="mt-0.5 font-mono text-xs sm:text-sm font-bold text-[#1F1216] tabular-nums truncate">
                    {formatKz(stats.totalDespesas)}
                  </div>
                </div>

                <div className="bg-[#FDF2F5] border border-[#E8C5D0] rounded-xl p-3 text-center">
                  <div className="w-7 h-7 mx-auto rounded-lg bg-[#6B122B] text-white flex items-center justify-center">
                    <Calculator className="w-4 h-4" />
                  </div>
                  <div className="mt-2 text-xs text-[#6B122B] font-medium">Saldo</div>
                  <div className="mt-0.5 font-mono text-xs sm:text-sm font-bold text-[#1F1216] tabular-nums truncate">
                    {formatKz(stats.totalCashBalance)}
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          <div className={canAccessFinance ? 'pt-4 border-t border-[#F2E7EB]' : ''}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display font-semibold text-sm text-[#1F1216]">
                Principais Clientes
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('clients')}
                className="text-xs font-semibold text-[#6B122B] hover:text-[#881637] inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Ver todos</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {topClients.length === 0 ? (
              <div className="py-4 text-center text-xs text-slate-500">
                Sem clientes facturados neste filtro.
              </div>
            ) : (
              <div className="divide-y divide-[#F2E7EB]">
                {topClients.map((client) => (
                  <div
                    key={client.nif + client.name}
                    className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#1F1216] truncate">
                        {client.name}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                        NIF {client.nif} · {client.count} doc.
                      </div>
                    </div>
                    <div className="font-mono text-xs font-bold text-[#6B122B] tabular-nums shrink-0">
                      {formatKz(client.total)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
