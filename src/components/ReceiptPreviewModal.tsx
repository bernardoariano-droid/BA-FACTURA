import { FileDown, Printer, X } from 'lucide-react';
import { useState } from 'react';
import type { CompanyProfile, Receipt } from '../types/billing';
import {
  amountInWordsKz,
  formatDocumentDateTimeAO,
  formatFilenameTimestamp,
  formatKz,
  formatNowDateTimeAO,
  getPaymentMethodLabel,
  sanitizeFilenamePart,
} from '../utils/formatters';
import { exportReceiptPdf } from '../utils/pdfExport';

interface ReceiptPreviewModalProps {
  company: CompanyProfile;
  receipt: Receipt;
  onClose: () => void;
}

export function ReceiptPreviewModal({
  company,
  receipt,
  onClose,
}: ReceiptPreviewModalProps) {
  const [formatMode, setFormatMode] = useState<'A4' | 'POS80'>('A4');
  const [copyMode, setCopyMode] = useState<'ORIGINAL' | 'DUPLICADO' | 'SEGUNDA_VIA'>(
    'ORIGINAL'
  );
  const [generatedAt, setGeneratedAt] = useState<Date>(() => new Date());
  const [pdfError, setPdfError] = useState('');

  const safeClientName = receipt.clientName || 'Consumidor Final';
  const safeClientNif = receipt.clientNif || '999999999';
  const emissionDateTime = formatDocumentDateTimeAO(receipt.issueDate, receipt.createdAt);
  const generatedDateTime = formatNowDateTimeAO(generatedAt);

  const copyLabel =
    copyMode === 'ORIGINAL'
      ? 'Original'
      : copyMode === 'DUPLICADO'
      ? 'Duplicado'
      : '2.ª Via em conformidade com a original';

  const handleDownloadPdf = () => {
    try {
      setPdfError('');
      setGeneratedAt(new Date());
      exportReceiptPdf(company, receipt, copyLabel);
    } catch (err) {
      setPdfError(
        err instanceof Error
          ? `Não foi possível gerar o PDF: ${err.message}`
          : 'Não foi possível gerar o PDF do recibo.'
      );
    }
  };

  const handlePrint = () => {
    try {
      setPdfError('');
      const now = new Date();
      setGeneratedAt(now);
      const previousTitle = document.title;
      const safeDoc = sanitizeFilenamePart(receipt.fullNumber || 'RC', 28);
      const safeClient = sanitizeFilenamePart(safeClientName, 32);
      document.title = `Recibo_${safeDoc}_${safeClient}_${formatFilenameTimestamp(now)}`;
      const restoreTitle = () => {
        document.title = previousTitle;
        window.removeEventListener('afterprint', restoreTitle);
      };
      window.addEventListener('afterprint', restoreTitle);
      window.setTimeout(() => {
        window.print();
        window.setTimeout(restoreTitle, 1500);
      }, 60);
    } catch (err) {
      setPdfError(
        err instanceof Error
          ? `Não foi possível iniciar a impressão: ${err.message}`
          : 'Não foi possível iniciar a impressão.'
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#1F1216]/75 flex flex-col overflow-y-auto print-only-container">
      {/* Top Toolbar */}
      <div className="sticky top-0 z-20 bg-[#4A0B1D] text-white px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 no-print">
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <span className="font-mono text-sm font-semibold">{receipt.fullNumber}</span>
          <div className="flex items-center gap-1 p-0.5 bg-[#380715] rounded-lg">
            <button
              type="button"
              onClick={() => setFormatMode('A4')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                formatMode === 'A4' ? 'bg-white text-[#6B122B]' : 'text-rose-100/80 hover:text-white'
              }`}
            >
              Formato A4
            </button>
            <button
              type="button"
              onClick={() => setFormatMode('POS80')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                formatMode === 'POS80'
                  ? 'bg-white text-[#6B122B]'
                  : 'text-rose-100/80 hover:text-white'
              }`}
            >
              Talão 80mm
            </button>
          </div>

          <div className="flex items-center gap-1 p-0.5 bg-[#380715] rounded-lg">
            {(
              [
                { id: 'ORIGINAL', label: 'Original' },
                { id: 'DUPLICADO', label: 'Duplicado' },
                { id: 'SEGUNDA_VIA', label: '2.ª Via' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setCopyMode(opt.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  copyMode === opt.id ? 'bg-[#6B122B] text-white' : 'text-rose-100/80 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#6B122B] hover:bg-[#881637] text-white text-xs font-semibold rounded-lg cursor-pointer shadow-xs border border-white/15"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Descarregar PDF</span>
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-white hover:bg-[#FDF2F5] text-[#6B122B] text-xs font-semibold rounded-lg cursor-pointer shadow-xs"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Imprimir / PDF</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-rose-100/80 hover:text-white hover:bg-white/10 rounded-lg cursor-pointer"
            aria-label="Fechar pré-visualização do recibo"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {pdfError && (
        <div className="bg-red-50 border-b border-red-200 px-4 sm:px-6 py-2.5 text-xs text-red-800 flex items-center justify-between gap-3 no-print">
          <span>{pdfError}</span>
          <button
            type="button"
            onClick={() => setPdfError('')}
            className="font-semibold text-red-900 underline cursor-pointer shrink-0"
          >
            Fechar
          </button>
        </div>
      )}

      {/* Printable Body */}
      <div className="flex-1 p-3 sm:p-8 flex justify-center print-only-container">
        {formatMode === 'A4' ? (
          <div className="bg-white text-slate-900 w-full max-w-[780px] p-6 sm:p-10 shadow-xl border border-slate-200 flex flex-col justify-between min-h-[620px] print-only-container">
            <div className="space-y-6">
              {/* Header */}
              <div className="flex flex-col sm:flex-row justify-between gap-6 pb-6 border-b border-slate-300">
                <div className="space-y-1.5 max-w-md">
                  {company.logoDataUrl && (
                    <img
                      src={company.logoDataUrl}
                      alt={company.name}
                      className="h-12 w-auto object-contain mb-2"
                    />
                  )}
                  <div className="font-display font-bold text-lg text-slate-900">
                    {company.name}
                  </div>
                  <div className="text-xs text-slate-600 space-y-0.5">
                    <div>
                      <span className="font-semibold text-slate-800">NIF:</span>{' '}
                      <span className="font-mono">{company.nif}</span>
                    </div>
                    <div>{company.address}</div>
                    <div>
                      {company.municipality ? `${company.municipality}, ` : ''}
                      {company.province} · Angola
                    </div>
                    <div>
                      {company.phone ? `Tel: ${company.phone}` : ''}{' '}
                      {company.email ? `· ${company.email}` : ''}
                    </div>
                  </div>
                </div>

                <div className="sm:text-right space-y-1 shrink-0">
                  <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Documento de Quitação
                  </div>
                  <div className="font-display text-2xl font-bold text-[#4A0B1D]">Recibo</div>
                  <div className="font-mono text-base font-semibold text-[#6B122B]">
                    {receipt.fullNumber}
                  </div>
                  <div className="text-xs text-slate-600 pt-1">
                    {copyLabel} · Moeda: AOA (Kwanzas)
                  </div>
                </div>
              </div>

              {/* Client & Receipt Meta */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 py-4 border-b border-slate-200 text-xs">
                <div>
                  <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">
                    Recebemos de (Cliente)
                  </div>
                  <div className="text-sm font-bold text-slate-900">{safeClientName}</div>
                  <div className="font-mono text-slate-700 mt-1">NIF: {safeClientNif}</div>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:border-l sm:border-slate-200 sm:pl-6">
                  <div>
                    <div className="text-slate-500">Data e Hora de Emissão</div>
                    <div className="font-mono font-semibold text-slate-900 mt-0.5 tabular-nums">
                      {emissionDateTime}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Meio de Pagamento</div>
                    <div className="font-medium text-slate-900 mt-0.5">
                      {getPaymentMethodLabel(receipt.paymentMethod)}
                    </div>
                  </div>
                  <div className="col-span-2">
                    <div className="text-slate-500">Referência / Borderô Bancário</div>
                    <div className="font-mono text-slate-900 mt-0.5">
                      {receipt.reference || '—'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Settled Invoice Table */}
              <div>
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b-2 border-[#6B122B] text-[11px] font-semibold text-[#4A0B1D] uppercase">
                      <th className="py-2 pr-3">Documento Liquidado</th>
                      <th className="py-2 px-3">Descrição</th>
                      <th className="py-2 pl-3 text-right">Valor Recebido (Kz)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    <tr>
                      <td className="py-3 pr-3 font-mono font-semibold text-[#6B122B]">
                        {receipt.invoiceFullNumber}
                      </td>
                      <td className="py-3 px-3 text-slate-700">
                        Liquidação total ou parcial referente ao documento {receipt.invoiceFullNumber}
                      </td>
                      <td className="py-3 pl-3 text-right font-mono font-bold text-[#1F1216] tabular-nums">
                        {formatKz(receipt.amount)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Amount Summary & In Words */}
              <div className="p-4 bg-[#FDF2F5] border border-[#E8C5D0] rounded-lg space-y-2">
                <div className="flex items-center justify-between text-sm font-bold text-[#4A0B1D]">
                  <span>Total Recebido</span>
                  <span className="font-mono text-lg text-[#6B122B] tabular-nums">{formatKz(receipt.amount)}</span>
                </div>
                <div className="text-xs text-slate-700 border-t border-slate-200 pt-2">
                  <span className="font-semibold">Importância por extenso: </span>
                  {amountInWordsKz(receipt.amount)}.
                </div>
                {receipt.notes && (
                  <div className="text-xs text-slate-600 pt-1">
                    <span className="font-semibold">Observações: </span>
                    {receipt.notes}
                  </div>
                )}
              </div>
            </div>

            {/* Footer & Signature */}
            <div className="mt-10 pt-6 border-t border-slate-300 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
              <div className="text-[11px] text-slate-600 space-y-1">
                <div className="font-mono font-semibold text-slate-800">
                  Processado por programa validado n.º{' '}
                  {company.agtCertificateNumber || '000/AGT/2026'} — BA FACTURA
                </div>
                <div className="font-mono text-[10.5px] text-slate-700 pt-0.5">
                  Cliente: <span className="font-semibold text-slate-900">{receipt.clientName}</span> · Emissão: {emissionDateTime} · PDF/Impressão: {generatedDateTime}
                </div>
                <div>Recibo emitido para efeitos de quitação financeira nos termos da lei angolana.</div>
              </div>

              <div className="w-56 text-center shrink-0">
                <div className="border-b border-slate-400 h-8 mb-1.5" />
                <div className="text-[11px] text-slate-600">Assinatura e Carimbo</div>
              </div>
            </div>
          </div>
        ) : (
          /* 80mm POS Receipt */
          <div className="bg-white text-slate-900 w-[320px] p-5 shadow-xl border border-slate-200 font-mono text-xs space-y-3 print-only-container">
            <div className="text-center space-y-1 border-b border-dashed border-slate-400 pb-3">
              <div className="font-bold text-sm">{company.name}</div>
              <div>NIF: {company.nif}</div>
              <div className="text-[11px]">{company.address}</div>
            </div>

            <div className="text-center border-b border-dashed border-slate-400 pb-3 space-y-0.5">
              <div className="font-bold text-sm">RECIBO</div>
              <div className="font-bold">{receipt.fullNumber}</div>
              <div className="text-[10px]">{copyLabel}</div>
              <div className="text-[11px] tabular-nums">Data/Hora: {emissionDateTime}</div>
            </div>

            <div className="border-b border-dashed border-slate-400 pb-3 space-y-0.5 text-[11px]">
              <div>Cliente: {receipt.clientName}</div>
              <div>NIF: {receipt.clientNif}</div>
              <div>Fatura Ref.: {receipt.invoiceFullNumber}</div>
              <div>Meio: {getPaymentMethodLabel(receipt.paymentMethod)}</div>
              {receipt.reference && <div>Ref.: {receipt.reference}</div>}
            </div>

            <div className="space-y-1 text-xs tabular-nums border-b border-dashed border-slate-400 pb-3">
              <div className="flex justify-between font-bold text-sm">
                <span>TOTAL PAGO:</span>
                <span>{formatKz(receipt.amount)}</span>
              </div>
              <div className="text-[10px] text-slate-700 pt-1">
                {amountInWordsKz(receipt.amount)}.
              </div>
            </div>

            <div className="text-center text-[10px] space-y-1 pt-1">
              <div>BA FACTURA — {company.agtCertificateNumber || '000/AGT/2026'}</div>
              <div className="text-slate-600">Cliente: {receipt.clientName}</div>
              <div className="text-slate-600 tabular-nums">Gerado: {generatedDateTime}</div>
              <div>Obrigado pela preferência!</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
