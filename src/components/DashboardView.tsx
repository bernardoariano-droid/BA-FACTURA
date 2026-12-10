import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Calculator,
  Coins,
  Eye,
  FilePlus2,
  FileText,
  GitBranch,
  Package,
  Plus,
  Receipt,
  ShoppingBag,
  ShoppingCart,
  TrendingUp,
  Truck,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  ActiveRoute,
  Branch,
  CompanyProfile,
  FinancialAccount,
  FinancialTransaction,
  Invoice,
  InvoiceDocType,
  Product,
} from '../types/billing';
import { formatDateAO, formatKz, getTodayISO } from '../utils/formatters';
import { StatusText } from './StatusText';

interface DashboardViewProps {
  company: CompanyProfile;
  activeBranch?: Branch;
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

const DONUT_COLORS = ['#2563EB', '#F59E0B', '#10B981', '#7C3AED'];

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

  const todayISO = getTodayISO();

  const stats = useMemo(() => {
    const fiscalDocs = invoices.filter(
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

    const lowStockCount = products.filter(
      (p) => p.trackStock && p.stockQuantity <= p.minStock
    ).length;

    // Treasury balances from active accounts + paid financial transactions
    const activeAccounts = financialAccounts.filter((a) => a.active);
    const totalInitial = activeAccounts.reduce((acc, a) => acc + a.initialBalance, 0);
    const paidTxs = financialTransactions.filter((t) => t.status === 'PAGO');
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
  }, [invoices, products, financialAccounts, financialTransactions, todayISO]);

  // 6-Month Sales & Collection Series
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

    for (const inv of invoices) {
      if (
        inv.docType === 'FP' ||
        inv.docType === 'GR' ||
        inv.status === 'ANULADA' ||
        inv.status === 'RASCUNHO'
      ) {
        continue;
      }
      const key = inv.issueDate.slice(0, 7);
      const bucket = buckets.find((b) => b.key === key);
      if (bucket) {
        const sign = inv.docType === 'NC' ? -1 : 1;
        bucket.billed += sign * inv.totalPayable;
        bucket.collected += sign * inv.paidAmount;
      }
    }

    const maxVal = Math.max(100000, ...buckets.map((b) => b.billed));
    return { buckets, maxVal };
  }, [invoices]);

  // SVG Line Chart coordinates (viewBox 560 x 210)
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

  // Donut Chart breakdown ("Por Categoria") from real invoiced lines
  const categoryBreakdown = useMemo(() => {
    const totals = new Map<string, number>();

    for (const inv of invoices) {
      if (
        inv.docType === 'FP' ||
        inv.docType === 'GR' ||
        inv.status === 'ANULADA' ||
        inv.status === 'RASCUNHO'
      ) {
        continue;
      }
      const sign = inv.docType === 'NC' ? -1 : 1;
      for (const line of inv.lines) {
        const label =
          line.type === 'S'
            ? 'Serviços'
            : line.taxRate === 0
            ? 'Produtos Isentos'
            : line.taxRate <= 7
            ? 'Taxa Reduzida'
            : 'Produtos (IVA 14%)';
        totals.set(label, (totals.get(label) || 0) + sign * line.total);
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
  }, [invoices]);

  const topClients = useMemo(() => {
    const map = new Map<string, { name: string; nif: string; total: number; count: number }>();
    for (const inv of invoices) {
      if (
        inv.docType === 'FP' ||
        inv.docType === 'GR' ||
        inv.status === 'ANULADA' ||
        inv.status === 'RASCUNHO'
      )
        continue;
      const existing = map.get(inv.clientId) ?? {
        name: inv.clientSnapshot.name,
        nif: inv.clientSnapshot.nif,
        total: 0,
        count: 0,
      };
      const sign = inv.docType === 'NC' ? -1 : 1;
      existing.total += sign * inv.totalPayable;
      existing.count += 1;
      map.set(inv.clientId, existing);
    }
    return Array.from(map.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 3);
  }, [invoices]);

  const recentInvoices = invoices.slice(0, 5);
  const activeBucket = monthlySeries.buckets[selectedMonthIdx] || monthlySeries.buckets[5];

  const donutRadius = 46;
  const donutCircumference = 2 * Math.PI * donutRadius;

  return (
    <div className="space-y-6">
      {/* 4 Vibrant Color-Coded KPI Cards (Matching Reference Screenshot) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* 1. Emerald Card */}
        <button
          type="button"
          onClick={() => onNavigate('invoices')}
          className="bg-gradient-to-br from-emerald-600 to-emerald-700 hover:from-emerald-600 hover:to-emerald-800 text-white rounded-xl p-5 text-left shadow-sm transition-all cursor-pointer group"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="w-11 h-11 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
              <ShoppingCart className="w-5 h-5 text-white" />
            </div>
            <ArrowRight className="w-4 h-4 text-white/60 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
          </div>
          <div className="mt-3 text-xs font-medium text-emerald-100">
            Volume Facturado
          </div>
          <div className="mt-1 font-mono text-xl sm:text-2xl font-bold tabular-nums truncate">
            {formatKz(stats.grossBilled)}
          </div>
          <div className="mt-2 text-[11px] font-medium text-emerald-100 tabular-nums">
            {stats.billedToday > 0
              ? `Hoje: ${formatKz(stats.billedToday)}`
              : `${stats.docCount} ${stats.docCount === 1 ? 'documento fiscal' : 'documentos fiscais'}`}
          </div>
        </button>

        {/* 2. Royal Blue Card */}
        <button
          type="button"
          onClick={() => onNavigate('receipts')}
          className="bg-gradient-to-br from-blue-600 to-blue-700 hover:from-blue-600 hover:to-blue-800 text-white rounded-xl p-5 text-left shadow-sm transition-all cursor-pointer group"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="w-11 h-11 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
              <ShoppingBag className="w-5 h-5 text-white" />
            </div>
            <ArrowRight className="w-4 h-4 text-white/60 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
          </div>
          <div className="mt-3 text-xs font-medium text-blue-100">
            Por Receber (Em Aberto)
          </div>
          <div className="mt-1 font-mono text-xl sm:text-2xl font-bold tabular-nums truncate">
            {formatKz(stats.openReceivable)}
          </div>
          <div className="mt-2 text-[11px] font-medium text-blue-100 tabular-nums">
            {stats.openInvoicesCount}{' '}
            {stats.openInvoicesCount === 1 ? 'fatura por liquidar' : 'faturas por liquidar'}
          </div>
        </button>

        {/* 3. Warm Amber/Orange Card */}
        <button
          type="button"
          onClick={() => onNavigate(canAccessFinance ? 'finance' : 'stock')}
          className="bg-gradient-to-br from-amber-500 to-orange-500 hover:from-amber-500 hover:to-orange-600 text-white rounded-xl p-5 text-left shadow-sm transition-all cursor-pointer group"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="w-11 h-11 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
              <Coins className="w-5 h-5 text-white" />
            </div>
            <ArrowRight className="w-4 h-4 text-white/60 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
          </div>
          <div className="mt-3 text-xs font-medium text-amber-50">
            {canAccessFinance ? 'Saldo em Caixa e Bancos' : 'Alertas de Stock'}
          </div>
          <div className="mt-1 font-mono text-xl sm:text-2xl font-bold tabular-nums truncate">
            {canAccessFinance
              ? formatKz(stats.totalCashBalance)
              : `${stats.lowStockCount} ${stats.lowStockCount === 1 ? 'artigo' : 'artigos'}`}
          </div>
          <div className="mt-2 text-[11px] font-medium text-amber-50 tabular-nums">
            {canAccessFinance
              ? `${stats.activeAccountsCount} ${stats.activeAccountsCount === 1 ? 'conta activa' : 'contas activas'}`
              : stats.lowStockCount === 0
              ? 'Inventário dentro dos limites'
              : 'Stock igual ou abaixo do mínimo'}
          </div>
        </button>

        {/* 4. Violet Card */}
        <button
          type="button"
          onClick={() => onNavigate(canAccessSaft ? 'saft' : 'invoices')}
          className="bg-gradient-to-br from-violet-600 to-purple-700 hover:from-violet-600 hover:to-purple-800 text-white rounded-xl p-5 text-left shadow-sm transition-all cursor-pointer group"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="w-11 h-11 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5 text-white" />
            </div>
            <ArrowRight className="w-4 h-4 text-white/60 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
          </div>
          <div className="mt-3 text-xs font-medium text-violet-100">
            Facturas Emitidas
          </div>
          <div className="mt-1 font-mono text-xl sm:text-2xl font-bold tabular-nums">
            {stats.docCount}
          </div>
          <div className="mt-2 text-[11px] font-medium text-violet-100 tabular-nums truncate">
            IVA liquidado: {formatKz(stats.totalTaxCollected)}
          </div>
        </button>
      </div>

      {/* 1-Tap Quick Operational Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <button
          type="button"
          onClick={() => onCreateInvoice('FT')}
          className="bg-[#0A1E36] hover:bg-[#102A49] text-white rounded-xl p-3.5 text-left transition-colors cursor-pointer flex items-center gap-3"
        >
          <span className="w-9 h-9 rounded-lg bg-emerald-600 flex items-center justify-center shrink-0">
            <FilePlus2 className="w-4 h-4 text-white" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-semibold truncate">Nova Fatura (FT)</div>
            <div className="text-[11px] text-slate-300 truncate">Venda a prazo</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onCreateInvoice('FR')}
          className="bg-white hover:bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-left transition-colors cursor-pointer flex items-center gap-3"
        >
          <span className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
            <Receipt className="w-4 h-4 text-emerald-700" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900 truncate">Fatura-Recibo</div>
            <div className="text-[11px] text-slate-500 truncate">Pronto pagamento</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onCreateInvoice('GR')}
          className="bg-white hover:bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-left transition-colors cursor-pointer flex items-center gap-3"
        >
          <span className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
            <Truck className="w-4 h-4 text-slate-700" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900 truncate">Guia Remessa</div>
            <div className="text-[11px] text-slate-500 truncate">Circulação bens</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('clients')}
          className="bg-white hover:bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-left transition-colors cursor-pointer flex items-center gap-3"
        >
          <span className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
            <Users className="w-4 h-4 text-slate-700" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900 truncate">Clientes</div>
            <div className="text-[11px] text-slate-500 font-mono tabular-nums truncate">
              {clientsCount} registados
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('products')}
          className="bg-white hover:bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-left transition-colors cursor-pointer flex items-center gap-3"
        >
          <span className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
            <Package className="w-4 h-4 text-slate-700" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900 truncate">Catálogo</div>
            <div className="text-[11px] text-slate-500 font-mono tabular-nums truncate">
              {products.length} artigos
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('branches_sellers')}
          className="bg-white hover:bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-left transition-colors cursor-pointer flex items-center gap-3"
        >
          <span className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
            <GitBranch className="w-4 h-4 text-slate-700" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900 truncate">Filiais / Equipa</div>
            <div className="text-[11px] text-slate-500 font-mono tabular-nums truncate">
              {branchesCount} fil. · {sellersCount} util.
            </div>
          </div>
        </button>
      </div>

      {/* Middle Analytics Split: 6-Month Area Line Chart + Category Donut Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Vendas dos Últimos 6 Meses */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between shadow-2xs">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
                <TrendingUp className="w-4 h-4 text-emerald-600" />
              </span>
              <div>
                <h2 className="font-display font-bold text-base text-slate-900">
                  Vendas dos Últimos 6 Meses
                </h2>
                <p className="text-xs text-slate-500">
                  Clique ou passe sobre um mês para ver o detalhe
                </p>
              </div>
            </div>

            {activeBucket && (
              <div className="bg-white border border-slate-200 rounded-xl px-3.5 py-2 shadow-xs text-right">
                <div className="text-xs font-medium text-slate-500">
                  {activeBucket.fullLabel}
                </div>
                <div className="font-mono text-sm sm:text-base font-bold text-slate-900 tabular-nums">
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
                <linearGradient id="baEmeraldArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#16A34A" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#16A34A" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {/* Horizontal Gridlines & Y Labels */}
              {chartGeometry.yTicks.map((tick) => (
                <g key={tick.label + tick.y}>
                  <line
                    x1={chartGeometry.padL}
                    y1={tick.y}
                    x2={chartGeometry.W - chartGeometry.padR}
                    y2={tick.y}
                    stroke="#E2E8F0"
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

              {/* Area + Line */}
              {chartGeometry.areaPath && (
                <path d={chartGeometry.areaPath} fill="url(#baEmeraldArea)" />
              )}
              {chartGeometry.linePath && (
                <path
                  d={chartGeometry.linePath}
                  fill="none"
                  stroke="#16A34A"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* Interactive Month Nodes & Labels */}
              {chartGeometry.points.map((pt, idx) => {
                const isSelected = idx === selectedMonthIdx;
                return (
                  <g
                    key={pt.bucket.key}
                    className="cursor-pointer"
                    onMouseEnter={() => setSelectedMonthIdx(idx)}
                    onClick={() => setSelectedMonthIdx(idx)}
                  >
                    {/* Vertical highlight line on selected */}
                    {isSelected && (
                      <line
                        x1={pt.x}
                        y1={pt.y}
                        x2={pt.x}
                        y2={chartGeometry.baselineY}
                        stroke="#16A34A"
                        strokeWidth="1"
                        strokeDasharray="3 3"
                        opacity="0.5"
                      />
                    )}
                    {/* Wide invisible hit column for easy pointer/touch interaction */}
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
                      fill={isSelected ? '#16A34A' : '#FFFFFF'}
                      stroke="#16A34A"
                      strokeWidth="2.5"
                    />
                    <text
                      x={pt.x}
                      y={chartGeometry.baselineY + 20}
                      textAnchor="middle"
                      className={`text-[12px] ${
                        isSelected
                          ? 'fill-emerald-700 font-bold'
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
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between shadow-2xs">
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
              Sem faturas emitidas para agrupar por categoria.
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

      {/* Bottom Operational Split: Últimas Vendas + Resumo Financeiro */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Últimas Vendas */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display font-bold text-base text-slate-900">
                Últimas Vendas
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Documentos recentes da série {company.invoiceSeries}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('invoices')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Ver Todas</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentInvoices.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-medium text-slate-900">
                Ainda não existem documentos emitidos para esta empresa.
              </p>
              <button
                type="button"
                onClick={() => onCreateInvoice('FT')}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Emitir Primeiro Documento</span>
              </button>
            </div>
          ) : (
            <>
              {/* Mobile Cards */}
              <div className="divide-y divide-slate-100 md:hidden">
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
                          <div className="font-mono text-xs font-semibold text-emerald-700">
                            {inv.fullNumber}
                          </div>
                          <div className="font-medium text-sm text-slate-900 truncate">
                            {inv.clientSnapshot.name}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono text-sm font-bold text-slate-900 tabular-nums">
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
                              className="px-2.5 py-1 text-xs font-medium text-emerald-700 bg-emerald-50 rounded-lg cursor-pointer"
                            >
                              Recibo
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onPreviewInvoice(inv)}
                            className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg cursor-pointer"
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
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-500">
                      <th className="py-3 px-4 whitespace-nowrap">Data / Doc.</th>
                      <th className="py-3 px-4 whitespace-nowrap">Cliente</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Valor</th>
                      <th className="py-3 px-4 whitespace-nowrap">Estado</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Acções</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {recentInvoices.map((inv) => {
                      const canPay =
                        inv.docType === 'FT' &&
                        (inv.status === 'EMITIDA' ||
                          inv.status === 'PARCIAL' ||
                          inv.status === 'VENCIDA');

                      return (
                        <tr key={inv.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                              <div>
                                <div className="font-mono text-xs font-medium text-slate-700 tabular-nums">
                                  {formatDateAO(inv.issueDate)}
                                </div>
                                <div className="font-mono text-[11px] font-semibold text-emerald-700">
                                  {inv.fullNumber}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 min-w-[160px]">
                            <div className="font-medium text-slate-900 truncate max-w-[200px]">
                              {inv.clientSnapshot.name}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-xs sm:text-sm font-bold text-slate-900 tabular-nums whitespace-nowrap">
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
                                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50 rounded-md transition-colors cursor-pointer"
                                  title="Emitir Recibo"
                                >
                                  <Receipt className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onPreviewInvoice(inv)}
                                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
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
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 shadow-2xs flex flex-col justify-between gap-5">
          {canAccessFinance ? (
            <div>
              <div className="flex items-center justify-between gap-2 mb-4">
                <h2 className="font-display font-bold text-base text-slate-900">
                  Resumo Financeiro
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('finance')}
                  className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-xs font-semibold rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Ver Detalhes</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 text-center">
                  <div className="w-7 h-7 mx-auto rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                    <ArrowUp className="w-4 h-4" />
                  </div>
                  <div className="mt-2 text-xs text-slate-500 font-medium">Receitas</div>
                  <div className="mt-0.5 font-mono text-xs sm:text-sm font-bold text-slate-900 tabular-nums truncate">
                    {formatKz(stats.totalReceitas)}
                  </div>
                </div>

                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 text-center">
                  <div className="w-7 h-7 mx-auto rounded-full bg-red-100 text-red-700 flex items-center justify-center">
                    <ArrowDown className="w-4 h-4" />
                  </div>
                  <div className="mt-2 text-xs text-slate-500 font-medium">Despesas</div>
                  <div className="mt-0.5 font-mono text-xs sm:text-sm font-bold text-slate-900 tabular-nums truncate">
                    {formatKz(stats.totalDespesas)}
                  </div>
                </div>

                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 text-center">
                  <div className="w-7 h-7 mx-auto rounded-full bg-blue-100 text-blue-700 flex items-center justify-center">
                    <Calculator className="w-4 h-4" />
                  </div>
                  <div className="mt-2 text-xs text-slate-500 font-medium">Saldo</div>
                  <div className="mt-0.5 font-mono text-xs sm:text-sm font-bold text-slate-900 tabular-nums truncate">
                    {formatKz(stats.totalCashBalance)}
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          <div className={canAccessFinance ? 'pt-4 border-t border-slate-100' : ''}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display font-semibold text-sm text-slate-900">
                Principais Clientes
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('clients')}
                className="text-xs font-medium text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Ver todos</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {topClients.length === 0 ? (
              <div className="py-4 text-center text-xs text-slate-500">
                Sem clientes facturados ainda.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {topClients.map((client) => (
                  <div
                    key={client.nif + client.name}
                    className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 truncate">
                        {client.name}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                        NIF {client.nif} · {client.count} doc.
                      </div>
                    </div>
                    <div className="font-mono text-xs font-bold text-slate-900 tabular-nums shrink-0">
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
