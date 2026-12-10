import { Eye, Plus, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Invoice, Receipt } from '../types/billing';
import { formatDateAO, formatKz, getPaymentMethodLabel } from '../utils/formatters';

interface ReceiptsViewProps {
  receipts: Receipt[];
  openInvoices: Invoice[];
  onIssueReceiptForInvoice: (invoice: Invoice) => void;
  onPreviewReceipt: (receipt: Receipt) => void;
}

export function ReceiptsView({
  receipts,
  openInvoices,
  onIssueReceiptForInvoice,
  onPreviewReceipt,
}: ReceiptsViewProps) {
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return receipts;
    return receipts.filter(
      (r) =>
        r.fullNumber.toLowerCase().includes(q) ||
        r.invoiceFullNumber.toLowerCase().includes(q) ||
        r.clientName.toLowerCase().includes(q) ||
        r.reference.toLowerCase().includes(q)
    );
  }, [receipts, search]);

  const totalReceived = useMemo(
    () => receipts.reduce((sum, r) => sum + r.amount, 0),
    [receipts]
  );

  return (
    <div className="space-y-6">
      {/* Pending Invoices Ready for Settlement */}
      {openInvoices.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h3 className="font-display font-semibold text-base text-slate-900">
                Faturas Pendentes de Liquidação ({openInvoices.length})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Emita um recibo (RC) para registar pagamentos totais ou parciais de faturas em aberto
              </p>
            </div>
          </div>
          <div className="divide-y divide-slate-100">
            {openInvoices.map((inv) => {
              const remaining = Math.max(0, inv.totalPayable - inv.paidAmount);
              return (
                <div
                  key={inv.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm">
                      <span className="font-mono font-semibold text-slate-900">
                        {inv.fullNumber}
                      </span>
                      <span className="text-slate-400" aria-hidden="true">·</span>
                      <span className="font-medium text-slate-900 truncate">
                        {inv.clientSnapshot.name}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                      Vencimento {formatDateAO(inv.dueDate)} · Por pagar: {formatKz(remaining)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onIssueReceiptForInvoice(inv)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Emitir Recibo</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Search + Total */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar recibo, fatura ou referência..."
            className="w-full sm:w-80 pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
        </div>
        <div className="text-sm text-slate-600 font-mono tabular-nums">
          Total recebido em recibos: <strong className="text-slate-900">{formatKz(totalReceived)}</strong>
        </div>
      </div>

      {/* Receipts List */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900">
              Sem recibos emitidos até ao momento.
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Os recibos emitidos para liquidar faturas (FT) aparecerão registados aqui.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="divide-y divide-slate-100 md:hidden">
              {filtered.map((rc) => (
                <div key={rc.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onPreviewReceipt(rc)}
                        className="font-mono text-xs font-semibold text-emerald-700 cursor-pointer"
                      >
                        {rc.fullNumber}
                      </button>
                      <div className="font-medium text-sm text-slate-900 truncate">
                        {rc.clientName}
                      </div>
                      <div className="text-xs text-slate-500 font-mono">
                        Fatura {rc.invoiceFullNumber} · {formatDateAO(rc.issueDate)}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono text-sm font-bold text-emerald-700 tabular-nums">
                        {formatKz(rc.amount)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
                    <span>{getPaymentMethodLabel(rc.paymentMethod)}</span>
                    <button
                      type="button"
                      onClick={() => onPreviewReceipt(rc)}
                      className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg cursor-pointer"
                    >
                      Ver / Imprimir
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-3 px-4 whitespace-nowrap">Recibo</th>
                    <th className="py-3 px-4 whitespace-nowrap">Fatura Liquidada</th>
                    <th className="py-3 px-4 whitespace-nowrap">Cliente</th>
                    <th className="py-3 px-4 whitespace-nowrap">Data</th>
                    <th className="py-3 px-4 whitespace-nowrap">Meio / Referência</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Valor Recebido</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Acções</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filtered.map((rc) => (
                    <tr key={rc.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onPreviewReceipt(rc)}
                          className="text-emerald-700 hover:underline cursor-pointer"
                        >
                          {rc.fullNumber}
                        </button>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs font-medium text-slate-700 whitespace-nowrap">
                        {rc.invoiceFullNumber}
                      </td>
                      <td className="py-3 px-4 min-w-[180px]">
                        <div className="font-medium text-slate-900">{rc.clientName}</div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums">
                          NIF {rc.clientNif}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {formatDateAO(rc.issueDate)}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700">
                        <div>{getPaymentMethodLabel(rc.paymentMethod)}</div>
                        {rc.reference && (
                          <div className="font-mono text-[11px] text-slate-500">
                            Ref. {rc.reference}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-sm font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                        {formatKz(rc.amount)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onPreviewReceipt(rc)}
                          className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                          title="Visualizar / Imprimir Recibo"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
