import { Eye, FileDown, Plus, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { CompanyProfile, Invoice, Receipt } from '../types/billing';
import {
  formatDateAO,
  formatDocumentDateTimeAO,
  formatKz,
  getPaymentMethodLabel,
} from '../utils/formatters';
import { exportReceiptPdf } from '../utils/pdfExport';

interface ReceiptsViewProps {
  company?: CompanyProfile;
  receipts: Receipt[];
  openInvoices: Invoice[];
  onIssueReceiptForInvoice: (invoice: Invoice) => void;
  onPreviewReceipt: (receipt: Receipt) => void;
}

export function ReceiptsView({
  company,
  receipts,
  openInvoices,
  onIssueReceiptForInvoice,
  onPreviewReceipt,
}: ReceiptsViewProps) {
  const [search, setSearch] = useState('');
  const [pdfError, setPdfError] = useState('');

  const handleExportPdf = (rc: Receipt) => {
    if (!company) return;
    try {
      setPdfError('');
      exportReceiptPdf(company, rc);
    } catch (err) {
      setPdfError(
        err instanceof Error ? `Erro ao gerar recibo PDF: ${err.message}` : 'Erro ao gerar recibo PDF.'
      );
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return receipts;
    return receipts.filter(
      (r) =>
        (r.fullNumber || '').toLowerCase().includes(q) ||
        (r.invoiceFullNumber || '').toLowerCase().includes(q) ||
        (r.clientName || '').toLowerCase().includes(q) ||
        (r.reference || '').toLowerCase().includes(q)
    );
  }, [receipts, search]);

  const totalReceived = useMemo(
    () => receipts.reduce((sum, r) => sum + (Number(r.amount) || 0), 0),
    [receipts]
  );

  return (
    <div className="space-y-6">
      {pdfError && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-xl flex items-center justify-between gap-3">
          <span>{pdfError}</span>
          <button
            type="button"
            onClick={() => setPdfError('')}
            className="font-semibold underline cursor-pointer shrink-0"
          >
            Fechar
          </button>
        </div>
      )}
      {/* Pending Invoices Ready for Settlement */}
      {openInvoices.length > 0 && (
        <div className="bg-white border border-[#EADEE2] rounded-xl overflow-hidden shadow-2xs">
          <div className="px-5 py-4 border-b border-[#EADEE2] bg-[#FAF7F8] flex items-center justify-between gap-4">
            <div>
              <h3 className="font-display font-semibold text-base text-[#1F1216]">
                Faturas Pendentes de Liquidação ({openInvoices.length})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Emita um recibo (RC) para registar pagamentos totais ou parciais de faturas em aberto
              </p>
            </div>
          </div>
          <div className="divide-y divide-[#F2E7EB]">
            {openInvoices.map((inv) => {
              const remaining = Math.max(0, inv.totalPayable - inv.paidAmount);
              return (
                <div
                  key={inv.id}
                  className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FDF2F5]/45"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm">
                      <span className="font-mono font-semibold text-[#6B122B]">
                        {inv.fullNumber}
                      </span>
                      <span className="text-slate-400" aria-hidden="true">·</span>
                      <span className="font-medium text-[#1F1216] truncate">
                        {inv.clientSnapshot?.name || 'Consumidor Final'}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                      Vencimento {formatDateAO(inv.dueDate)} · Por pagar: {formatKz(remaining)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onIssueReceiptForInvoice(inv)}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-[#6B122B] hover:bg-[#881637] text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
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
            className="w-full sm:w-80 pl-9 pr-3 py-2 bg-white border border-[#EADEE2] rounded-lg text-sm text-[#1F1216] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
          />
        </div>
        <div className="text-sm text-slate-600 font-mono tabular-nums">
          Total recebido em recibos: <strong className="text-[#6B122B]">{formatKz(totalReceived)}</strong>
        </div>
      </div>

      {/* Receipts List */}
      <div className="bg-white border border-[#EADEE2] rounded-xl overflow-hidden shadow-2xs">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-[#1F1216]">
              Sem recibos emitidos até ao momento.
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Os recibos emitidos para liquidar faturas (FT) aparecerão registados aqui.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="divide-y divide-[#F2E7EB] md:hidden">
              {filtered.map((rc) => (
                <div key={rc.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onPreviewReceipt(rc)}
                        className="font-mono text-xs font-semibold text-[#6B122B] cursor-pointer"
                      >
                        {rc.fullNumber}
                      </button>
                      <div className="font-medium text-sm text-[#1F1216] truncate">
                        {rc.clientName}
                      </div>
                      <div className="text-xs text-slate-500 font-mono tabular-nums">
                        Fatura {rc.invoiceFullNumber} · {formatDocumentDateTimeAO(rc.issueDate, rc.createdAt)}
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
                    <div className="flex items-center gap-1.5">
                      {company && (
                        <button
                          type="button"
                          onClick={() => handleExportPdf(rc)}
                          className="px-2.5 py-1.5 text-xs font-medium text-white bg-[#6B122B] hover:bg-[#881637] rounded-lg cursor-pointer"
                        >
                          PDF
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onPreviewReceipt(rc)}
                        className="px-2.5 py-1.5 text-xs font-medium text-[#4A0B1D] bg-[#FDF2F5] border border-[#EADEE2] rounded-lg cursor-pointer"
                      >
                        Ver / Imprimir
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto app-scroll">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#EADEE2] bg-[#FAF7F8] text-xs font-medium text-slate-500">
                    <th className="py-3 px-4 whitespace-nowrap">Recibo</th>
                    <th className="py-3 px-4 whitespace-nowrap">Fatura Liquidada</th>
                    <th className="py-3 px-4 whitespace-nowrap">Cliente</th>
                    <th className="py-3 px-4 whitespace-nowrap">Data</th>
                    <th className="py-3 px-4 whitespace-nowrap">Meio / Referência</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Valor Recebido</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Acções</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2E7EB] text-sm">
                  {filtered.map((rc) => (
                    <tr key={rc.id} className="hover:bg-[#FDF2F5]/45 transition-colors">
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-[#1F1216] whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onPreviewReceipt(rc)}
                          className="text-[#6B122B] hover:underline cursor-pointer"
                        >
                          {rc.fullNumber}
                        </button>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs font-medium text-slate-700 whitespace-nowrap">
                        {rc.invoiceFullNumber}
                      </td>
                      <td className="py-3 px-4 min-w-[180px]">
                        <div className="font-medium text-[#1F1216]">{rc.clientName}</div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums">
                          NIF {rc.clientNif}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {formatDocumentDateTimeAO(rc.issueDate, rc.createdAt)}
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
                        <div className="inline-flex items-center justify-end gap-1">
                          {company && (
                            <button
                              type="button"
                              onClick={() => handleExportPdf(rc)}
                              className="p-1.5 text-[#6B122B] hover:bg-[#FDF2F5] rounded-md transition-colors cursor-pointer"
                              title="Descarregar Recibo em PDF"
                            >
                              <FileDown className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onPreviewReceipt(rc)}
                            className="p-1.5 text-slate-600 hover:text-[#6B122B] hover:bg-[#FDF2F5] rounded-md transition-colors cursor-pointer"
                            title="Visualizar / Imprimir Recibo"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </div>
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
