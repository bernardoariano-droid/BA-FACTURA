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

    onSubmit({
      invoiceId: invoice.id,
      amount: Number(numericAmount.toFixed(2)),
      issueDate,
      paymentMethod,
      reference: reference.trim(),
      notes: notes.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="font-display font-semibold text-lg text-slate-900">
              Emitir Recibo ({nextReceiptNumber})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 font-mono">
              Fatura {invoice.fullNumber} · {invoice.clientSnapshot.name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-lg">
              {error}
            </div>
          )}

          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-xs">
            <span className="text-slate-600">Saldo em aberto na fatura</span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums text-sm">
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
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600"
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
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600"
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
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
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
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600"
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
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer"
            >
              Confirmar Recibo
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
