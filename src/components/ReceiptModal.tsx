import { X } from 'lucide-react';
import { useState } from 'react';
import { PAYMENT_METHODS } from '../data/angolaConstants';
import type { Invoice, PaymentMethod } from '../types/billing';
import { formatKz, getTodayISO } from '../utils/formatters';

interface ReceiptModalProps {
  invoice: Invoice;
  nextReceiptNumber: string;
  onClose: () => void;
  onSubmit: (params: {
    invoiceId: string;
    amount: number;
    issueDate: string;
    paymentMethod: PaymentMethod;
    reference: string;
    notes: string;
  }) => void;
}

export function ReceiptModal({
  invoice,
  nextReceiptNumber,
  onClose,
  onSubmit,
}: ReceiptModalProps) {
  const remaining = Math.max(0, Number((invoice.totalPayable - invoice.paidAmount).toFixed(2)));
  const [amount, setAmount] = useState(String(remaining));
  const [issueDate, setIssueDate] = useState(getTodayISO());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(invoice.paymentMethod);
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState(`Liquidação referente a ${invoice.fullNumber}.`);
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount.replace(',', '.'));
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Indique um valor recebido superior a zero.');
      return;
    }
    if (numericAmount > remaining + 0.01) {
      setError(`O valor não pode exceder o saldo em dívida (${formatKz(remaining)}).`);
      return;
    }

    try {
      setError('');
      onSubmit({
        invoiceId: invoice.id,
        amount: Number(numericAmount.toFixed(2)),
        issueDate,
        paymentMethod,
        reference: reference.trim(),
        notes: notes.trim(),
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Ocorreu um erro ao emitir o recibo.'
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#1F1216]/55 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white border border-[#EADEE2] rounded-2xl max-w-md w-full overflow-hidden shadow-2xl my-auto">
        <div className="px-5 sm:px-6 py-4 bg-[#4A0B1D] text-white flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display font-semibold text-base sm:text-lg truncate">
              Emitir Recibo ({nextReceiptNumber})
            </h3>
            <p className="text-xs text-rose-100/80 mt-0.5 font-mono truncate">
              Fatura {invoice.fullNumber} · {invoice.clientSnapshot?.name || 'Consumidor Final'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-rose-100/80 hover:text-white hover:bg-white/10 rounded-md cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 max-h-[82vh] overflow-y-auto app-scroll">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-lg">
              {error}
            </div>
          )}

          <div className="p-3 bg-[#FDF2F5] border border-[#E8C5D0] rounded-lg flex items-center justify-between text-xs">
            <span className="text-[#4A0B1D] font-medium">Saldo em aberto na fatura</span>
            <span className="font-mono font-bold text-[#6B122B] tabular-nums text-sm">
              {formatKz(remaining)}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Valor Recebido (Kz) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                max={remaining}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Data do Recebimento
              </label>
              <input
                type="date"
                required
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Meio de Pagamento
            </label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Referência Bancária / Borderô
            </label>
            <input
              type="text"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="Ex.: TRF-BAI-882310"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Observações
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-[#F2E7EB]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-[#FAF7F8] rounded-lg cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-semibold text-white bg-[#6B122B] hover:bg-[#881637] rounded-lg cursor-pointer shadow-xs"
            >
              Confirmar Recibo
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
