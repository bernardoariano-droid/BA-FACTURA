import {
  BarChart3,
  Download,
  FileDown,
  FileSpreadsheet,
  FileText,
  Filter,
  ShoppingBag,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  Branch,
  CompanyProfile,
  FinancialTransaction,
  Invoice,
  PayrollRun,
  Product,
  StockMovement,
  Supplier,
  SystemUser,
} from '../types/billing';
import {
  formatDateAO,
  formatKz,
  generateCsvSummary,
  getTodayISO,
  triggerFileDownload,
} from '../utils/formatters';
import {
  exportExecutiveReportPdf,
  exportPayrollSheetPdf,
  exportPayslipPdf,
  exportPurchaseHistoryPdf,
  exportSalesHistoryPdf,
} from '../utils/pdfExport';

interface ReportsExportViewProps {
  currentUser: SystemUser;
  company: CompanyProfile;
  branches: Branch[];
  activeBranchId?: string;
  invoices: Invoice[];
  products: Product[];
  stockMovements: StockMovement[];
  financialTransactions: FinancialTransaction[];
  suppliers: Supplier[];
  payrollRuns: PayrollRun[];
}

export function ReportsExportView({
  currentUser,
  company,
  branches,
  activeBranchId,
  invoices,
  products,
  stockMovements,
  financialTransactions,
  suppliers,
  payrollRuns,
}: ReportsExportViewProps) {
  const isAdmin =
    currentUser.role === 'ADMIN' || currentUser.role === 'SUPER_ADMIN';
  const today = getTodayISO();
  const [startDate, setStartDate] = useState(`${today.slice(0, 4)}-01-01`);
  const [endDate, setEndDate] = useState(today);
  const [branchFilter, setBranchFilter] = useState<string>(
    isAdmin ? 'ALL' : currentUser.branchId || activeBranchId || 'ALL'
  );
  const [salesStatusFilter, setSalesStatusFilter] = useState<string>('ALL');
  const [selectedRunId, setSelectedRunId] = useState<string>(payrollRuns[0]?.id || '');
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>('');

  const branchLabel = useMemo(() => {
    if (branchFilter === 'ALL') return 'Todas as Filiais';
    return branches.find((b) => b.id === branchFilter)?.name || 'Filial Seleccionada';
  }, [branchFilter, branches]);

  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      if (startDate && inv.issueDate < startDate) return false;
      if (endDate && inv.issueDate > endDate) return false;
      if (branchFilter !== 'ALL' && inv.branchId !== branchFilter) return false;
      if (salesStatusFilter !== 'ALL' && inv.status !== salesStatusFilter) return false;
      return true;
    });
  }, [invoices, startDate, endDate, branchFilter, salesStatusFilter]);

  const filteredStockMovements = useMemo(() => {
    return stockMovements.filter((m) => {
      if (startDate && m.date < startDate) return false;
      if (endDate && m.date > endDate) return false;
      if (branchFilter !== 'ALL' && m.branchId !== branchFilter) return false;
      return true;
    });
  }, [stockMovements, startDate, endDate, branchFilter]);

  const filteredTransactions = useMemo(() => {
    return financialTransactions.filter((t) => {
      if (startDate && t.date < startDate) return false;
      if (endDate && t.date > endDate) return false;
      if (branchFilter !== 'ALL' && t.branchId && t.branchId !== branchFilter) return false;
      return true;
    });
  }, [financialTransactions, startDate, endDate, branchFilter]);

  const activePayrollRun = useMemo(() => {
    return payrollRuns.find((r) => r.id === selectedRunId) || payrollRuns[0];
  }, [payrollRuns, selectedRunId]);

  const selectedEntry = useMemo(() => {
    if (!activePayrollRun) return undefined;
    return (
      activePayrollRun.entries.find((e) => e.employeeId === selectedEmployeeId) ||
      activePayrollRun.entries[0]
    );
  }, [activePayrollRun, selectedEmployeeId]);

  // Metrics for previews
  const salesMetrics = useMemo(() => {
    const fiscal = filteredInvoices.filter(
      (i) => i.docType !== 'FP' && i.docType !== 'GR' && i.status !== 'ANULADA' && i.status !== 'RASCUNHO'
    );
    const total = fiscal.reduce(
      (s, i) => s + (i.docType === 'NC' ? -i.totalPayable : i.totalPayable),
      0
    );
    const tax = fiscal.reduce(
      (s, i) => s + (i.docType === 'NC' ? -i.totalTax : i.totalTax),
      0
    );
    const paid = fiscal.reduce(
      (s, i) => s + (i.docType === 'NC' ? -i.paidAmount : i.paidAmount),
      0
    );
    return { count: filteredInvoices.length, total, tax, paid };
  }, [filteredInvoices]);

  const purchaseMetrics = useMemo(() => {
    const entries = filteredStockMovements.filter((m) => m.type === 'ENTRADA');
    const stockCost = entries.reduce(
      (s, m) => s + Math.abs(m.quantityDelta) * (m.unitCost || 0),
      0
    );
    const supplierTx = filteredTransactions.filter(
      (t) => t.type === 'DESPESA' && t.category === 'FORNECEDORES'
    );
    const paidTx = supplierTx
      .filter((t) => t.status === 'PAGO')
      .reduce((s, t) => s + t.amount, 0);
    const pendingTx = supplierTx
      .filter((t) => t.status === 'PENDENTE')
      .reduce((s, t) => s + t.amount, 0);
    return {
      entriesCount: entries.length,
      txCount: supplierTx.length,
      stockCost,
      paidTx,
      pendingTx,
      entries: entries.slice(0, 5),
      supplierTx: supplierTx.slice(0, 5),
    };
  }, [filteredStockMovements, filteredTransactions]);

  const executiveMetrics = useMemo(() => {
    const inflows = filteredTransactions
      .filter((t) => t.type === 'RECEITA' && t.status === 'PAGO')
      .reduce((s, t) => s + t.amount, 0);
    const outflows = filteredTransactions
      .filter((t) => t.type === 'DESPESA' && t.status === 'PAGO')
      .reduce((s, t) => s + t.amount, 0);
    const stockValuation = products
      .filter((p) => p.type === 'P' || p.trackStock)
      .reduce((s, p) => s + p.stockQuantity * (p.costPrice || 0), 0);
    return {
      inflows,
      outflows,
      netCash: inflows - outflows,
      stockValuation,
    };
  }, [filteredTransactions, products]);

  const handleExportSalesCsv = () => {
    const csv = generateCsvSummary(filteredInvoices);
    triggerFileDownload(`Historico_Vendas_${company.nif}_${today}.csv`, csv, 'text/csv;charset=utf-8;');
  };

  return (
    <div className="space-y-6">
      {/* Global Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-700">
              <Filter className="w-3.5 h-3.5" />
              <span>Centro de Relatórios e Exportação Documental PDF</span>
            </div>
            <h2 className="font-display font-bold text-lg text-slate-900 mt-1">
              Emissão de Mapas Oficiais, Folhas Salariais e Históricos
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Defina o intervalo de datas e filial para gerar documentos PDF prontos a imprimir ou partilhar.
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">Data Início</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">Data Fim</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
              />
            </div>
            {isAdmin && (
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Filial</label>
                <select
                  value={branchFilter}
                  onChange={(e) => setBranchFilter(e.target.value)}
                  className="px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-700 cursor-pointer"
                >
                  <option value="ALL">Todas as Filiais</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 4 PDF Report Modules Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. PAYROLL & PAYSLIPS PDF */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-[#0A1E36] text-emerald-400 shrink-0">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-base text-slate-900">
                    Folhas Salariais & Recibos (PDF)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Mapa mensal de vencimentos, subsídios, faltas, INSS (3%/8%) e IRT
                  </p>
                </div>
              </div>
            </div>

            {payrollRuns.length === 0 ? (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-500">
                Ainda não existem folhas salariais guardadas. Processe uma folha no módulo de Recursos Humanos.
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Seleccionar Folha Salarial Processada
                  </label>
                  <select
                    value={activePayrollRun?.id || ''}
                    onChange={(e) => {
                      setSelectedRunId(e.target.value);
                      setSelectedEmployeeId('');
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    {payrollRuns.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.periodLabel} — {r.entries.length} func. ({r.status}) — Líquido: {formatKz(r.totalNet)}
                      </option>
                    ))}
                  </select>
                </div>

                {activePayrollRun && (
                  <>
                    <div className="grid grid-cols-3 gap-2.5 p-3 bg-slate-50 border border-slate-200/80 rounded-lg text-xs">
                      <div>
                        <span className="text-slate-500">Total Ilíquido</span>
                        <div className="font-mono font-bold text-slate-900 mt-0.5 tabular-nums">
                          {formatKz(activePayrollRun.totalGross)}
                        </div>
                      </div>
                      <div>
                        <span className="text-slate-500">INSS 11% + IRT</span>
                        <div className="font-mono font-bold text-amber-700 mt-0.5 tabular-nums">
                          {formatKz(
                            activePayrollRun.totalInssEmployee +
                              activePayrollRun.totalInssEmployer +
                              activePayrollRun.totalIrt
                          )}
                        </div>
                      </div>
                      <div>
                        <span className="text-slate-500">Total Líquido</span>
                        <div className="font-mono font-bold text-emerald-700 mt-0.5 tabular-nums">
                          {formatKz(activePayrollRun.totalNet)}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2">
                      <div className="flex-1">
                        <label className="block text-[11px] font-medium text-slate-600 mb-1">
                          Recibo Individual de Funcionário
                        </label>
                        <select
                          value={selectedEntry?.employeeId || ''}
                          onChange={(e) => setSelectedEmployeeId(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                        >
                          {activePayrollRun.entries.map((entry) => (
                            <option key={entry.employeeId} value={entry.employeeId}>
                              {entry.employeeCode} — {entry.employeeName} ({formatKz(entry.netSalary)})
                            </option>
                          ))}
                        </select>
                      </div>
                      <button
                        type="button"
                        disabled={!selectedEntry}
                        onClick={() =>
                          activePayrollRun &&
                          selectedEntry &&
                          exportPayslipPdf(company, activePayrollRun, selectedEntry)
                        }
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium rounded-lg cursor-pointer whitespace-nowrap"
                      >
                        <FileText className="w-3.5 h-3.5 text-[#0A1E36]" />
                        <span>Recibo PDF</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 flex justify-end">
            <button
              type="button"
              disabled={!activePayrollRun}
              onClick={() => activePayrollRun && exportPayrollSheetPdf(company, activePayrollRun)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-medium rounded-lg cursor-pointer shadow-xs"
            >
              <Download className="w-4 h-4" />
              <span>Exportar Folha Salarial Completa (PDF)</span>
            </button>
          </div>
        </div>

        {/* 2. EXECUTIVE REPORT PDF */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-700 shrink-0">
                <BarChart3 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display font-bold text-base text-slate-900">
                  Relatório Executivo Consolidado (PDF)
                </h3>
                <p className="text-xs text-slate-500">
                  Resumo financeiro, facturação, IVA, valorização de inventário e encargos de RH
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-lg">
                <div className="text-[11px] text-slate-500">Entradas em Tesouraria</div>
                <div className="font-mono text-sm font-bold text-emerald-700 mt-0.5 tabular-nums">
                  {formatKz(executiveMetrics.inflows)}
                </div>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-lg">
                <div className="text-[11px] text-slate-500">Saídas Pagas</div>
                <div className="font-mono text-sm font-bold text-red-700 mt-0.5 tabular-nums">
                  {formatKz(executiveMetrics.outflows)}
                </div>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-lg">
                <div className="text-[11px] text-slate-500">Saldo Líquido de Caixa</div>
                <div className="font-mono text-sm font-bold text-slate-900 mt-0.5 tabular-nums">
                  {formatKz(executiveMetrics.netCash)}
                </div>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-lg">
                <div className="text-[11px] text-slate-500">Valorização de Stock (Custo)</div>
                <div className="font-mono text-sm font-bold text-slate-900 mt-0.5 tabular-nums">
                  {formatKz(executiveMetrics.stockValuation)}
                </div>
              </div>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed">
              O relatório inclui o apuramento fiscal de IVA liquidado, contas a receber em aberto, discriminação de despesas por categoria e resumo da última folha de salários.
            </p>
          </div>

          <div className="pt-3 border-t border-slate-100 flex justify-end">
            <button
              type="button"
              onClick={() =>
                exportExecutiveReportPdf({
                  company,
                  invoices: filteredInvoices,
                  products,
                  financialTransactions: filteredTransactions,
                  payrollRuns,
                  startDate,
                  endDate,
                })
              }
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#0A1E36] hover:bg-[#102A4C] text-white text-xs font-medium rounded-lg cursor-pointer shadow-xs"
            >
              <FileDown className="w-4 h-4 text-emerald-400" />
              <span>Exportar Relatório Executivo (PDF)</span>
            </button>
          </div>
        </div>

        {/* 3. SALES HISTORY PDF & CSV */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-blue-50 text-blue-700 shrink-0">
                  <TrendingUp className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-base text-slate-900">
                    Histórico de Vendas e Facturação (PDF)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Faturas, Fatura-Recibos, Notas de Crédito e valores recebidos
                  </p>
                </div>
              </div>

              <select
                value={salesStatusFilter}
                onChange={(e) => setSalesStatusFilter(e.target.value)}
                aria-label="Filtrar estado das vendas"
                className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs text-slate-700"
              >
                <option value="ALL">Todos os Estados</option>
                <option value="PAGA">Pagas</option>
                <option value="EMITIDA">Emitidas</option>
                <option value="PARCIAL">Parciais</option>
                <option value="VENCIDA">Vencidas</option>
                <option value="ANULADA">Anuladas</option>
              </select>
            </div>

            <div className="grid grid-cols-3 gap-2.5 p-3 bg-slate-50 border border-slate-200/80 rounded-lg text-xs">
              <div>
                <span className="text-slate-500">Documentos</span>
                <div className="font-mono font-bold text-slate-900 mt-0.5">
                  {salesMetrics.count} reg.
                </div>
              </div>
              <div>
                <span className="text-slate-500">Total Facturado</span>
                <div className="font-mono font-bold text-slate-900 mt-0.5 tabular-nums">
                  {formatKz(salesMetrics.total)}
                </div>
              </div>
              <div>
                <span className="text-slate-500">IVA Liquidado</span>
                <div className="font-mono font-bold text-emerald-700 mt-0.5 tabular-nums">
                  {formatKz(salesMetrics.tax)}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                    <th className="py-2 px-3">Documento</th>
                    <th className="py-2 px-3">Data</th>
                    <th className="py-2 px-3">Cliente</th>
                    <th className="py-2 px-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredInvoices.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-5 text-center text-slate-500">
                        Sem vendas no intervalo seleccionado.
                      </td>
                    </tr>
                  ) : (
                    filteredInvoices.slice(0, 5).map((inv) => (
                      <tr key={inv.id}>
                        <td className="py-2 px-3 font-mono font-semibold text-emerald-700">
                          {inv.fullNumber}
                        </td>
                        <td className="py-2 px-3 font-mono text-slate-500">
                          {formatDateAO(inv.issueDate)}
                        </td>
                        <td className="py-2 px-3 text-slate-800 truncate max-w-[160px]">
                          {inv.clientSnapshot.name}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-semibold tabular-nums">
                          {formatKz(inv.totalPayable)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex flex-wrap justify-end gap-2">
            <button
              type="button"
              disabled={filteredInvoices.length === 0}
              onClick={handleExportSalesCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 text-slate-700 text-xs font-medium rounded-lg cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-slate-600" />
              <span>Exportar CSV</span>
            </button>
            <button
              type="button"
              disabled={filteredInvoices.length === 0}
              onClick={() =>
                exportSalesHistoryPdf({
                  company,
                  invoices: filteredInvoices,
                  startDate,
                  endDate,
                  branchLabel,
                })
              }
              className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-medium rounded-lg cursor-pointer shadow-xs"
            >
              <Download className="w-4 h-4" />
              <span>Exportar Histórico Vendas (PDF)</span>
            </button>
          </div>
        </div>

        {/* 4. PURCHASE HISTORY PDF */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-amber-50 text-amber-700 shrink-0">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display font-bold text-base text-slate-900">
                  Histórico de Compras e Fornecedores (PDF)
                </h3>
                <p className="text-xs text-slate-500">
                  Entradas de mercadoria em armazém e pagamentos a fornecedores
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 p-3 bg-slate-50 border border-slate-200/80 rounded-lg text-xs">
              <div>
                <span className="text-slate-500">Entradas Stock</span>
                <div className="font-mono font-bold text-slate-900 mt-0.5">
                  {purchaseMetrics.entriesCount} lotes
                </div>
              </div>
              <div>
                <span className="text-slate-500">Custo Mercadorias</span>
                <div className="font-mono font-bold text-slate-900 mt-0.5 tabular-nums">
                  {formatKz(purchaseMetrics.stockCost)}
                </div>
              </div>
              <div>
                <span className="text-slate-500">Pago Fornecedores</span>
                <div className="font-mono font-bold text-amber-700 mt-0.5 tabular-nums">
                  {formatKz(purchaseMetrics.paidTx)}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                    <th className="py-2 px-3">Data</th>
                    <th className="py-2 px-3">Ref. / Artigo</th>
                    <th className="py-2 px-3">Fornecedor</th>
                    <th className="py-2 px-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {purchaseMetrics.entries.length === 0 && purchaseMetrics.supplierTx.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-5 text-center text-slate-500">
                        Sem compras ou entradas registadas no período.
                      </td>
                    </tr>
                  ) : (
                    <>
                      {purchaseMetrics.entries.map((m) => (
                        <tr key={m.id}>
                          <td className="py-2 px-3 font-mono text-slate-500">
                            {formatDateAO(m.date)}
                          </td>
                          <td className="py-2 px-3 text-slate-800 truncate max-w-[160px]">
                            {m.productName} ({Math.abs(m.quantityDelta)})
                          </td>
                          <td className="py-2 px-3 text-slate-600 truncate max-w-[130px]">
                            {m.supplierName || 'Compra Directa'}
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-semibold tabular-nums">
                            {formatKz(Math.abs(m.quantityDelta) * (m.unitCost || 0))}
                          </td>
                        </tr>
                      ))}
                      {purchaseMetrics.supplierTx.slice(0, 2).map((t) => (
                        <tr key={t.id}>
                          <td className="py-2 px-3 font-mono text-slate-500">
                            {formatDateAO(t.date)}
                          </td>
                          <td className="py-2 px-3 text-slate-800 truncate max-w-[160px]">
                            {t.description}
                          </td>
                          <td className="py-2 px-3 text-slate-600 truncate max-w-[130px]">
                            {t.entityName || 'Fornecedor'}
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-semibold tabular-nums">
                            {formatKz(t.amount)}
                          </td>
                        </tr>
                      ))}
                    </>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex justify-end">
            <button
              type="button"
              onClick={() =>
                exportPurchaseHistoryPdf({
                  company,
                  stockMovements: filteredStockMovements,
                  financialTransactions: filteredTransactions,
                  suppliers,
                  startDate,
                  endDate,
                })
              }
              className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium rounded-lg cursor-pointer shadow-xs"
            >
              <Download className="w-4 h-4" />
              <span>Exportar Histórico Compras (PDF)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
