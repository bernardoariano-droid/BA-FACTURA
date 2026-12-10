import {
  ArrowRight,
  Eye,
  FilePlus2,
  GitBranch,
  Package,
  Plus,
  Receipt,
  Truck,
  Users,
} from 'lucide-react';
import { useMemo } from 'react';
import type {
  ActiveRoute,
  Branch,
  CompanyProfile,
  Invoice,
  InvoiceDocType,
  Product,
} from '../types/billing';
import { formatDateAO, formatKz } from '../utils/formatters';
import { StatusText } from './StatusText';

interface DashboardViewProps {
  company: CompanyProfile;
  activeBranch?: Branch;
  invoices: Invoice[];
  products: Product[];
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

export function DashboardView({
  company,
  activeBranch,
  invoices,
  products,
  clientsCount,
  suppliersCount,
  branchesCount,
  sellersCount,
  canAccessSuppliers = true,
  canAccessFinance = true,
  canAccessSaft = true,
  canAccessCompanySettings = true,
  onNavigate,
  onCreateInvoice,
  onPreviewInvoice,
  onIssueReceipt,
}: DashboardViewProps) {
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

    const totalTaxCollected = fiscalDocs.reduce((acc, inv) => {
      return inv.docType === 'NC' ? acc - inv.totalTax : acc + inv.totalTax;
    }, 0);

    const openReceivable = fiscalDocs
      .filter((i) => i.docType === 'FT' || i.docType === 'ND')
      .reduce((acc, inv) => acc + Math.max(0, inv.totalPayable - inv.paidAmount), 0);

    const lowStockCount = products.filter(
      (p) => p.trackStock && p.stockQuantity <= p.minStock
    ).length;

    return {
      grossBilled,
      totalTaxCollected,
      openReceivable,
      lowStockCount,
      docCount: fiscalDocs.length,
    };
  }, [invoices, products]);

  const monthlySeries = useMemo(() => {
    const monthNames = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    const now = new Date();
    const buckets: { key: string; label: string; billed: number; collected: number }[] = [];

    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      buckets.push({
        key: `${y}-${m}`,
        label: `${monthNames[d.getMonth()]}`,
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
      )
        continue;
      const key = inv.issueDate.slice(0, 7);
      const bucket = buckets.find((b) => b.key === key);
      if (bucket) {
        const sign = inv.docType === 'NC' ? -1 : 1;
        bucket.billed += sign * inv.totalPayable;
        bucket.collected += sign * inv.paidAmount;
      }
    }

    const maxVal = Math.max(100000, ...buckets.map((b) => Math.max(b.billed, b.collected)));
    return { buckets, maxVal };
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
      .slice(0, 4);
  }, [invoices]);

  const recentInvoices = invoices.slice(0, 6);

  return (
    <div className="space-y-6">
      {/* Page Intro Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900 tracking-tight text-balance">
            Painel Executivo
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            <span>{company.name}</span>
            {activeBranch && (
              <>
                <span className="mx-1.5 text-slate-400" aria-hidden="true">·</span>
                <span>{activeBranch.name}</span>
              </>
            )}
            <span className="mx-1.5 text-slate-400" aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">NIF {company.nif}</span>
          </p>
        </div>

        {(canAccessFinance || canAccessSaft || canAccessCompanySettings) && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {canAccessFinance && (
              <button
                type="button"
                onClick={() => onNavigate('finance')}
                className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Gestão Financeira
              </button>
            )}
            {canAccessSaft && (
              <button
                type="button"
                onClick={() => onNavigate('saft')}
                className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Exportar SAF-T (AO)
              </button>
            )}
            {canAccessCompanySettings && (
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Configurar Empresa
              </button>
            )}
          </div>
        )}
      </div>

      {/* Intuitive 1-Tap Operational Shortcuts */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <button
          type="button"
          onClick={() => onCreateInvoice('FT')}
          className="bg-blue-700 hover:bg-blue-800 text-white rounded-xl p-3.5 text-left transition-colors cursor-pointer min-h-[76px] flex flex-col justify-between"
        >
          <FilePlus2 className="w-5 h-5" />
          <div className="mt-2">
            <div className="text-xs font-semibold">Nova Fatura (FT)</div>
            <div className="text-[11px] text-blue-100">Venda a prazo</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onCreateInvoice('FR')}
          className="bg-white hover:bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-left transition-colors cursor-pointer min-h-[76px] flex flex-col justify-between"
        >
          <Receipt className="w-5 h-5 text-blue-700" />
          <div className="mt-2">
            <div className="text-xs font-semibold text-slate-900">Fatura-Recibo (FR)</div>
            <div className="text-[11px] text-slate-500">Pagamento imediato</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onCreateInvoice('GR')}
          className="bg-white hover:bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-left transition-colors cursor-pointer min-h-[76px] flex flex-col justify-between"
        >
          <Truck className="w-5 h-5 text-slate-700" />
          <div className="mt-2">
            <div className="text-xs font-semibold text-slate-900">Guia de Remessa</div>
            <div className="text-[11px] text-slate-500">Transporte de bens</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('clients')}
          className="bg-white hover:bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-left transition-colors cursor-pointer min-h-[76px] flex flex-col justify-between"
        >
          <Users className="w-5 h-5 text-slate-700" />
          <div className="mt-2">
            <div className="text-xs font-semibold text-slate-900">Clientes</div>
            <div className="text-[11px] text-slate-500 font-mono tabular-nums">
              {clientsCount} registados
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('products')}
          className="bg-white hover:bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-left transition-colors cursor-pointer min-h-[76px] flex flex-col justify-between"
        >
          <Package className="w-5 h-5 text-slate-700" />
          <div className="mt-2">
            <div className="text-xs font-semibold text-slate-900">Produtos e Serviços</div>
            <div className="text-[11px] text-slate-500 font-mono tabular-nums">
              {products.length} no catálogo
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('branches_sellers')}
          className="bg-white hover:bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-left transition-colors cursor-pointer min-h-[76px] flex flex-col justify-between"
        >
          <GitBranch className="w-5 h-5 text-slate-700" />
          <div className="mt-2">
            <div className="text-xs font-semibold text-slate-900">Filiais e Equipa</div>
            <div className="text-[11px] text-slate-500 font-mono tabular-nums">
              {branchesCount} fil. · {sellersCount} vend.
            </div>
          </div>
        </button>
      </div>

      {/* 4-Column Interactive KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('invoices')}
          className="bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 text-left transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Volume Facturado</span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-700 transition-colors" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatKz(stats.grossBilled)}
          </div>
          <div className="mt-2 text-xs text-slate-500 tabular-nums">
            {stats.docCount} {stats.docCount === 1 ? 'documento fiscal' : 'documentos fiscais'} emitidos
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('receipts')}
          className="bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 text-left transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Por Receber (Em Aberto)</span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-700 transition-colors" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatKz(stats.openReceivable)}
          </div>
          <div className="mt-2 text-xs text-slate-500">
            Liquidar faturas pendentes
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate(canAccessSaft ? 'saft' : 'invoices')}
          className="bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 text-left transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>IVA Liquidado</span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-700 transition-colors" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatKz(stats.totalTaxCollected)}
          </div>
          <div className="mt-2 text-xs text-slate-500">
            Apuramento fiscal acumulado
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('stock')}
          className="bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 text-left transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Alertas de Stock</span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-700 transition-colors" />
          </div>
          <div
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              stats.lowStockCount > 0 ? 'text-amber-700' : 'text-slate-900'
            }`}
          >
            {stats.lowStockCount}
          </div>
          <div className="mt-2 text-xs text-slate-500">
            {stats.lowStockCount === 0
              ? 'Inventário dentro dos limites'
              : 'Artigos abaixo do mínimo definido'}
          </div>
        </button>
      </div>

      {/* Main Analytics + Top Clients Split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <div>
              <h3 className="font-display font-semibold text-base text-slate-900">
                Facturação vs. Recebimentos (6 Meses)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Evolução mensal em Kwanzas (excluindo pró-formas e anuladas)
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600 shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-slate-900 inline-block" />
                Facturado
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-blue-600 inline-block" />
                Recebido
              </span>
            </div>
          </div>

          <div className="w-full pt-2">
            <div className="grid grid-cols-6 gap-3 sm:gap-5 items-end h-48 border-b border-slate-200 pb-3">
              {monthlySeries.buckets.map((bucket) => {
                const billedHeight = Math.max(
                  bucket.billed > 0 ? 6 : 0,
                  Math.round((bucket.billed / monthlySeries.maxVal) * 100)
                );
                const collectedHeight = Math.max(
                  bucket.collected > 0 ? 6 : 0,
                  Math.round((bucket.collected / monthlySeries.maxVal) * 100)
                );

                return (
                  <div key={bucket.key} className="flex flex-col items-center h-full justify-end">
                    <div className="w-full flex items-end justify-center gap-1.5 h-full">
                      <div
                        className="w-3.5 sm:w-6 bg-slate-900 rounded-t transition-all duration-200"
                        style={{ height: `${billedHeight}%` }}
                        title={`Facturado: ${formatKz(bucket.billed)}`}
                      />
                      <div
                        className="w-3.5 sm:w-6 bg-blue-600 rounded-t transition-all duration-200"
                        style={{ height: `${collectedHeight}%` }}
                        title={`Recebido: ${formatKz(bucket.collected)}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="grid grid-cols-6 gap-3 sm:gap-5 pt-2.5">
              {monthlySeries.buckets.map((bucket) => (
                <div key={bucket.key} className="text-center">
                  <div className="text-xs font-medium text-slate-700">{bucket.label}</div>
                  <div className="text-[11px] font-mono tabular-nums text-slate-500 truncate">
                    {bucket.billed > 0 ? `${Math.round(bucket.billed / 1000)}k` : '0'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display font-semibold text-base text-slate-900">
              Principais Clientes
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('clients')}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <span>Ver todos</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {topClients.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8 text-sm text-slate-500">
              Sem clientes facturados ainda.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {topClients.map((client) => (
                <div key={client.nif + client.name} className="py-3 first:pt-1 last:pb-1">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 truncate">
                        {client.name}
                      </div>
                      <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                        NIF {client.nif} · {client.count} doc.
                      </div>
                    </div>
                    <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums shrink-0">
                      {formatKz(client.total)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Invoices Table / Mobile Cards */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h3 className="font-display font-semibold text-base text-slate-900">
              Documentos Recentes
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Últimos documentos emitidos na série {company.invoiceSeries}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('invoices')}
            className="text-xs font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Gerir faturação</span>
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
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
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
                  (inv.status === 'EMITIDA' || inv.status === 'PARCIAL' || inv.status === 'VENCIDA');
                return (
                  <div key={inv.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-mono text-xs font-semibold text-blue-700">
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
                            className="px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 rounded-lg cursor-pointer"
                          >
                            Recibo
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onPreviewInvoice(inv)}
                          className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg cursor-pointer"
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
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-3 px-4 whitespace-nowrap">Documento</th>
                    <th className="py-3 px-4 whitespace-nowrap">Cliente</th>
                    <th className="py-3 px-4 whitespace-nowrap">Filial / Vendedor</th>
                    <th className="py-3 px-4 whitespace-nowrap">Emissão</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Total</th>
                    <th className="py-3 px-4 whitespace-nowrap">Estado</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Acções</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {recentInvoices.map((inv) => {
                    const canPay =
                      inv.docType === 'FT' &&
                      (inv.status === 'EMITIDA' || inv.status === 'PARCIAL' || inv.status === 'VENCIDA');

                    return (
                      <tr key={inv.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                          {inv.fullNumber}
                        </td>
                        <td className="py-3 px-4 min-w-[190px]">
                          <div className="font-medium text-slate-900 truncate max-w-[230px]">
                            {inv.clientSnapshot.name}
                          </div>
                          <div className="text-xs text-slate-500 font-mono tabular-nums">
                            NIF {inv.clientSnapshot.nif}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          <div className="truncate max-w-[170px]">{inv.branchName || 'Sede'}</div>
                          {inv.sellerName && (
                            <div className="text-slate-500">{inv.sellerName}</div>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          {formatDateAO(inv.issueDate)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-sm font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatKz(inv.totalPayable)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <StatusText status={inv.status} docType={inv.docType} />
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {canPay && (
                              <button
                                type="button"
                                onClick={() => onIssueReceipt(inv)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50 rounded-md transition-colors cursor-pointer"
                                title="Emitir Recibo"
                              >
                                <Receipt className="w-3.5 h-3.5" />
                                <span>Recibo</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onPreviewInvoice(inv)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                              title="Visualizar e Imprimir A4"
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
    </div>
  );
}
