import {
  ArrowRightLeft,
  Ban,
  CheckCircle,
  ClipboardCheck,
  Eye,
  FileDown,
  FileMinus2,
  Plus,
  Printer,
  Receipt as ReceiptIcon,
  Search,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { DOC_TYPE_INFO, PAYMENT_METHODS } from '../data/angolaConstants';
import type {
  CompanyProfile,
  Invoice,
  InvoiceDocType,
  InvoiceStatus,
  PaymentMethod,
  Receipt,
} from '../types/billing';
import { formatDateAO, formatKz, getTodayISO } from '../utils/formatters';
import { exportSalesHistoryPdf } from '../utils/pdfExport';
import { StatusText } from './StatusText';

interface InvoicesViewProps {
  invoices: Invoice[];
  receipts: Receipt[];
  company?: CompanyProfile;
  companyName?: string;
  onCreateInvoice: (docType?: InvoiceDocType) => void;
  onCreateCreditNote: (sourceInvoice: Invoice) => void;
  onConvertProforma: (invoice: Invoice, targetType: 'FT' | 'FR') => void;
  onPreviewInvoice: (invoice: Invoice) => void;
  onIssueReceipt: (invoice: Invoice) => void;
  onFinalizeDraft: (invoiceId: string) => void;
  onCancelInvoice: (invoiceId: string, reason: string) => void;
}

type TypeFilter = 'ALL' | InvoiceDocType;
type StatusFilter = 'ALL' | InvoiceStatus;

export function InvoicesView({
  invoices,
  receipts,
  company,
  companyName,
  onCreateInvoice,
  onCreateCreditNote,
  onConvertProforma,
  onPreviewInvoice,
  onIssueReceipt,
  onFinalizeDraft,
  onCancelInvoice,
}: InvoicesViewProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [cancelTarget, setCancelTarget] = useState<Invoice | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cashCloseOpen, setCashCloseOpen] = useState(false);
  const [cashCloseDate, setCashCloseDate] = useState(getTodayISO());

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (typeFilter !== 'ALL' && inv.docType !== typeFilter) return false;
      if (statusFilter !== 'ALL' && inv.status !== statusFilter) return false;
      if (!q) return true;
      return (
        inv.fullNumber.toLowerCase().includes(q) ||
        inv.clientSnapshot.name.toLowerCase().includes(q) ||
        inv.clientSnapshot.nif.toLowerCase().includes(q) ||
        (inv.sellerName || '').toLowerCase().includes(q) ||
        (inv.branchName || '').toLowerCase().includes(q)
      );
    });
  }, [invoices, search, typeFilter, statusFilter]);

  const dailyClosing = useMemo(() => {
    const byMethod = new Map<PaymentMethod, { count: number; total: number }>();
    for (const pm of PAYMENT_METHODS) {
      byMethod.set(pm.value, { count: 0, total: 0 });
    }

    const dayFr = invoices.filter(
      (i) =>
        i.docType === 'FR' &&
        i.status !== 'ANULADA' &&
        i.status !== 'RASCUNHO' &&
        i.issueDate === cashCloseDate
    );
    const dayRc = receipts.filter((r) => r.issueDate === cashCloseDate);
    const dayFt = invoices.filter(
      (i) =>
        i.docType === 'FT' &&
        i.status !== 'ANULADA' &&
        i.status !== 'RASCUNHO' &&
        i.issueDate === cashCloseDate
    );
    const dayNc = invoices.filter(
      (i) =>
        i.docType === 'NC' &&
        i.status !== 'ANULADA' &&
        i.status !== 'RASCUNHO' &&
        i.issueDate === cashCloseDate
    );

    let totalCollected = 0;
    for (const fr of dayFr) {
      const entry = byMethod.get(fr.paymentMethod) ?? { count: 0, total: 0 };
      entry.count += 1;
      entry.total += fr.totalPayable;
      byMethod.set(fr.paymentMethod, entry);
      totalCollected += fr.totalPayable;
    }
    for (const rc of dayRc) {
      const entry = byMethod.get(rc.paymentMethod) ?? { count: 0, total: 0 };
      entry.count += 1;
      entry.total += rc.amount;
      byMethod.set(rc.paymentMethod, entry);
      totalCollected += rc.amount;
    }

    const totalCreditSales = dayFt.reduce((s, i) => s + i.totalPayable, 0);
    const totalCreditNotes = dayNc.reduce((s, i) => s + i.totalPayable, 0);

    return {
      byMethod: PAYMENT_METHODS.map((pm) => ({
        ...pm,
        ...(byMethod.get(pm.value) ?? { count: 0, total: 0 }),
      })),
      totalCollected,
      frCount: dayFr.length,
      rcCount: dayRc.length,
      ftCount: dayFt.length,
      totalCreditSales,
      totalCreditNotes,
    };
  }, [invoices, receipts, cashCloseDate]);

  const handleConfirmCancel = () => {
    if (!cancelTarget) return;
    onCancelInvoice(cancelTarget.id, cancelReason.trim() || 'Anulação administrativa');
    setCancelTarget(null);
    setCancelReason('');
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto">
          {(
            [
              { id: 'ALL', label: 'Todos' },
              { id: 'FT', label: 'Faturas (FT)' },
              { id: 'FR', label: 'Fatura-Recibo (FR)' },
              { id: 'FP', label: 'Pró-Forma (FP)' },
              { id: 'GR', label: 'Guias Remessa (GR)' },
              { id: 'NC', label: 'Notas Crédito (NC)' },
              { id: 'ND', label: 'Notas Débito (ND)' },
            ] as { id: TypeFilter; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTypeFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                typeFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar n.º, cliente, NIF..."
              className="w-full sm:w-56 pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            aria-label="Filtrar por estado"
            className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-600 cursor-pointer"
          >
            <option value="ALL">Todos os estados</option>
            <option value="EMITIDA">Emitida</option>
            <option value="PAGA">Paga</option>
            <option value="PARCIAL">Pagamento Parcial</option>
            <option value="VENCIDA">Vencida</option>
            <option value="RASCUNHO">Rascunho</option>
            <option value="ANULADA">Anulada</option>
          </select>

          <button
            type="button"
            onClick={() => setCashCloseOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ClipboardCheck className="w-4 h-4 text-emerald-700" />
            <span>Fecho de Caixa</span>
          </button>

          {company && (
            <button
              type="button"
              disabled={filtered.length === 0}
              onClick={() =>
                exportSalesHistoryPdf({
                  company,
                  invoices: filtered,
                })
              }
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 text-slate-800 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              title="Exportar lista de vendas filtrada em PDF"
            >
              <FileDown className="w-4 h-4 text-[#0A1E36]" />
              <span>Exportar PDF</span>
            </button>
          )}
        </div>
      </div>

      {/* Invoices List */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-slate-900">
              Nenhum documento encontrado com os critérios actuais.
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Ajuste os filtros ou emita um novo documento fiscal.
            </p>
            <button
              type="button"
              onClick={() => onCreateInvoice(typeFilter === 'ALL' ? 'FT' : typeFilter)}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Emitir Documento</span>
            </button>
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="divide-y divide-slate-100 md:hidden">
              {filtered.map((inv) => {
                const canPay =
                  inv.docType === 'FT' &&
                  (inv.status === 'EMITIDA' || inv.status === 'PARCIAL' || inv.status === 'VENCIDA');
                const canCredit =
                  (inv.docType === 'FT' || inv.docType === 'FR') &&
                  inv.status !== 'ANULADA' &&
                  inv.status !== 'RASCUNHO';

                return (
                  <div key={inv.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onPreviewInvoice(inv)}
                          className="font-mono text-xs font-semibold text-emerald-700 cursor-pointer"
                        >
                          {inv.fullNumber}
                        </button>
                        <div className="font-medium text-sm text-slate-900 truncate">
                          {inv.clientSnapshot.name}
                        </div>
                        <div className="text-xs text-slate-500 font-mono">
                          NIF {inv.clientSnapshot.nif} · {formatDateAO(inv.issueDate)}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                          {formatKz(inv.totalPayable)}
                        </div>
                        <div className="mt-1">
                          <StatusText status={inv.status} docType={inv.docType} />
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="text-[11px] text-slate-500">
                        {inv.branchName || 'Sede'}
                        {inv.sellerName ? ` · ${inv.sellerName}` : ''}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {inv.docType === 'FP' && inv.status !== 'ANULADA' && (
                          <>
                            <button
                              type="button"
                              onClick={() => onConvertProforma(inv, 'FT')}
                              className="px-2.5 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 rounded-lg cursor-pointer"
                            >
                              Converter FT
                            </button>
                            <button
                              type="button"
                              onClick={() => onConvertProforma(inv, 'FR')}
                              className="px-2.5 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 rounded-lg cursor-pointer"
                            >
                              Converter FR
                            </button>
                          </>
                        )}
                        {inv.status === 'RASCUNHO' && (
                          <button
                            type="button"
                            onClick={() => onFinalizeDraft(inv.id)}
                            className="px-2.5 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 rounded-lg cursor-pointer"
                          >
                            Emitir
                          </button>
                        )}
                        {canPay && (
                          <button
                            type="button"
                            onClick={() => onIssueReceipt(inv)}
                            className="px-2.5 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 rounded-lg cursor-pointer"
                          >
                            Recibo
                          </button>
                        )}
                        {canCredit && (
                          <button
                            type="button"
                            onClick={() => onCreateCreditNote(inv)}
                            className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg cursor-pointer"
                          >
                            NC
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
                    <th className="py-3 px-4 whitespace-nowrap">Tipo</th>
                    <th className="py-3 px-4 whitespace-nowrap">Cliente / NIF</th>
                    <th className="py-3 px-4 whitespace-nowrap">Filial / Vendedor</th>
                    <th className="py-3 px-4 whitespace-nowrap">Emissão</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Total</th>
                    <th className="py-3 px-4 whitespace-nowrap">Estado</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Acções</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filtered.map((inv) => {
                    const canPay =
                      inv.docType === 'FT' &&
                      (inv.status === 'EMITIDA' || inv.status === 'PARCIAL' || inv.status === 'VENCIDA');
                    const canCredit =
                      (inv.docType === 'FT' || inv.docType === 'FR') &&
                      inv.status !== 'ANULADA' &&
                      inv.status !== 'RASCUNHO';
                    const canCancel = inv.status !== 'ANULADA';

                    return (
                      <tr key={inv.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onPreviewInvoice(inv)}
                            className="font-mono text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
                          >
                            {inv.fullNumber}
                          </button>
                          {inv.referenceDocNumber && (
                            <div className="text-[11px] text-slate-500 font-mono">
                              Ref. {inv.referenceDocNumber}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                          {DOC_TYPE_INFO[inv.docType].shortName}
                        </td>
                        <td className="py-3 px-4 min-w-[180px]">
                          <div className="font-medium text-slate-900 truncate max-w-[220px]">
                            {inv.clientSnapshot.name}
                          </div>
                          <div className="text-xs text-slate-500 font-mono tabular-nums">
                            {inv.clientSnapshot.nif}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          <div className="truncate max-w-[150px]">{inv.branchName || 'Sede'}</div>
                          {inv.sellerName && (
                            <div className="text-slate-500">{inv.sellerName}</div>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          <div>{formatDateAO(inv.issueDate)}</div>
                          {inv.docType === 'FT' && (
                            <div className="text-[11px] text-slate-400">
                              Venc. {formatDateAO(inv.dueDate)}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-sm font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          <div>{formatKz(inv.totalPayable)}</div>
                          {inv.status === 'PARCIAL' && (
                            <div className="text-[11px] text-amber-700 font-normal">
                              Pago: {formatKz(inv.paidAmount)}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <StatusText status={inv.status} docType={inv.docType} />
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1">
                            {inv.docType === 'FP' && inv.status !== 'ANULADA' && (
                              <button
                                type="button"
                                onClick={() => onConvertProforma(inv, 'FT')}
                                className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-md transition-colors cursor-pointer"
                                title="Converter Pró-Forma em Fatura (FT)"
                              >
                                <ArrowRightLeft className="w-4 h-4" />
                              </button>
                            )}
                            {inv.status === 'RASCUNHO' && (
                              <button
                                type="button"
                                onClick={() => onFinalizeDraft(inv.id)}
                                className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-md transition-colors cursor-pointer"
                                title="Finalizar e Emitir Documento"
                              >
                                <CheckCircle className="w-4 h-4" />
                              </button>
                            )}
                            {canPay && (
                              <button
                                type="button"
                                onClick={() => onIssueReceipt(inv)}
                                className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-md transition-colors cursor-pointer"
                                title="Emitir Recibo de Pagamento"
                              >
                                <ReceiptIcon className="w-4 h-4" />
                              </button>
                            )}
                            {canCredit && (
                              <button
                                type="button"
                                onClick={() => onCreateCreditNote(inv)}
                                className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                                title="Emitir Nota de Crédito"
                              >
                                <FileMinus2 className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onPreviewInvoice(inv)}
                              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                              title="Visualizar / Imprimir PDF A4"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            {canCancel && (
                              <button
                                type="button"
                                onClick={() => setCancelTarget(inv)}
                                className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                                title="Anular Documento"
                              >
                                <Ban className="w-4 h-4" />
                              </button>
                            )}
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

      {/* Cancel Modal */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="font-display font-semibold text-lg text-slate-900">
              Anular {cancelTarget.fullNumber}
            </h3>
            <p className="text-sm text-slate-600">
              A anulação marca o documento como fiscalmente anulado (estado <span className="font-mono">A</span> no ficheiro SAF-T), mantendo a sequência numérica intacta conforme as regras da AGT.
            </p>
            <div>
              <label htmlFor="cancel-reason" className="block text-xs font-medium text-slate-700 mb-1.5">
                Motivo da Anulação
              </label>
              <input
                id="cancel-reason"
                type="text"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Ex.: Erro na identificação do NIF ou duplicação"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setCancelTarget(null);
                  setCancelReason('');
                }}
                className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={handleConfirmCancel}
                className="px-4 py-2 text-sm font-medium text-white bg-red-700 hover:bg-red-800 rounded-lg cursor-pointer"
              >
                Confirmar Anulação
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Daily Cash Closing (Fecho de Caixa) Modal */}
      {cashCloseOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-3 sm:p-4 overflow-y-auto print-only-container">
          <div className="bg-white border border-slate-200 rounded-xl max-w-xl w-full overflow-hidden my-auto print-only-container">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display font-bold text-lg text-slate-900">
                  Fecho de Caixa Diário
                </h3>
                <p className="text-xs text-slate-500">
                  {companyName || 'BA FACTURA'} · Apuramento de recebimentos por meio de pagamento
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCashCloseOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md no-print cursor-pointer"
                aria-label="Fechar fecho de caixa"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Data de Conferência
                  </label>
                  <input
                    type="date"
                    value={cashCloseDate}
                    onChange={(e) => setCashCloseDate(e.target.value)}
                    className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm font-mono"
                  />
                </div>
                <div className="text-right">
                  <div className="text-xs text-slate-500">Total Entradas em Caixa / Bancos</div>
                  <div className="font-mono text-xl font-bold text-emerald-700 tabular-nums">
                    {formatKz(dailyClosing.totalCollected)}
                  </div>
                </div>
              </div>

              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                      <th className="py-2.5 px-4">Meio de Pagamento</th>
                      <th className="py-2.5 px-3 text-right">Operações</th>
                      <th className="py-2.5 px-4 text-right">Total Recebido</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dailyClosing.byMethod.map((row) => (
                      <tr key={row.value}>
                        <td className="py-2.5 px-4 text-slate-800 font-medium">{row.label}</td>
                        <td className="py-2.5 px-3 text-right font-mono text-xs text-slate-500 tabular-nums">
                          {row.count}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                          {formatKz(row.total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="text-slate-500">Fatura-Recibo (FR) + Recibos (RC)</div>
                  <div className="font-mono font-semibold text-slate-900 mt-1">
                    {dailyClosing.frCount} FR · {dailyClosing.rcCount} RC
                  </div>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="text-slate-500">Facturação a Crédito (FT)</div>
                  <div className="font-mono font-semibold text-slate-900 mt-1 tabular-nums">
                    {formatKz(dailyClosing.totalCreditSales)} ({dailyClosing.ftCount})
                  </div>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="text-slate-500">Notas de Crédito (NC)</div>
                  <div className="font-mono font-semibold text-red-700 mt-1 tabular-nums">
                    {formatKz(dailyClosing.totalCreditNotes)}
                  </div>
                </div>
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 no-print">
              <button
                type="button"
                onClick={() => setCashCloseOpen(false)}
                className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200/70 rounded-lg cursor-pointer"
              >
                Fechar
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium rounded-lg cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Imprimir Folha de Fecho</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
