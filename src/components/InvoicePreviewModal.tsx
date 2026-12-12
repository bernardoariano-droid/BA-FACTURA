import { ArrowRightLeft, FileDown, Printer, Receipt as ReceiptIcon, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  AGT_EXEMPTION_REASONS,
  DOC_TYPE_INFO,
  TAX_REGIMES,
} from '../data/angolaConstants';
import type { CompanyProfile, Invoice } from '../types/billing';
import {
  amountInWordsKz,
  formatDateAO,
  formatDocumentDateTimeAO,
  formatFilenameTimestamp,
  formatKz,
  formatNowDateTimeAO,
  formatNumber,
  generateDeterministicQrMatrix,
  getPaymentMethodLabel,
  sanitizeFilenamePart,
} from '../utils/formatters';
import { exportInvoicePdf } from '../utils/pdfExport';

interface InvoicePreviewModalProps {
  company: CompanyProfile;
  invoice: Invoice;
  onClose: () => void;
  onIssueReceipt?: (invoice: Invoice) => void;
  onConvertProforma?: (invoice: Invoice, targetType: 'FT' | 'FR') => void;
}

export function InvoicePreviewModal({
  company,
  invoice,
  onClose,
  onIssueReceipt,
  onConvertProforma,
}: InvoicePreviewModalProps) {
  const [formatMode, setFormatMode] = useState<'A4' | 'POS80'>('A4');
  const [copyMode, setCopyMode] = useState<'ORIGINAL' | 'DUPLICADO' | 'SEGUNDA_VIA'>(
    'ORIGINAL'
  );
  const [generatedAt, setGeneratedAt] = useState<Date>(() => new Date());
  const [pdfError, setPdfError] = useState('');

  const docInfo = DOC_TYPE_INFO[invoice.docType] ?? DOC_TYPE_INFO.FT;
  const regimeInfo = TAX_REGIMES.find((t) => t.value === company.taxRegime);
  const clientSnap = invoice.clientSnapshot ?? {
    name: 'Consumidor Final',
    nif: '999999999',
    address: '',
    city: company.province || 'Luanda',
    province: company.province || 'Luanda',
    phone: '',
  };
  const safeClientName = clientSnap.name || 'Consumidor Final';
  const safeClientNif = clientSnap.nif || '999999999';
  const safeLines = Array.isArray(invoice.lines) ? invoice.lines : [];
  const safeTotalPayable = Number(invoice.totalPayable) || 0;
  const safeTotalTax = Number(invoice.totalTax) || 0;
  const emissionDateTime = formatDocumentDateTimeAO(invoice.issueDate, invoice.createdAt);
  const generatedDateTime = formatNowDateTimeAO(generatedAt);
  const copyLabel =
    copyMode === 'ORIGINAL'
      ? 'Original'
      : copyMode === 'DUPLICADO'
      ? 'Duplicado'
      : '2.ª Via em conformidade com a original';

  const taxSummary = useMemo(() => {
    const map = new Map<
      string,
      { rate: number; exemptionCode?: string; base: number; tax: number }
    >();
    for (const l of safeLines) {
      const rate = Number(l.taxRate) || 0;
      const key = `${rate}-${l.exemptionCode || ''}`;
      const existing = map.get(key) ?? {
        rate,
        exemptionCode: l.exemptionCode,
        base: 0,
        tax: 0,
      };
      existing.base += Number(l.taxableBase) || 0;
      existing.tax += Number(l.taxAmount) || 0;
      map.set(key, existing);
    }
    return Array.from(map.values());
  }, [safeLines]);

  const qrMatrix = useMemo(() => {
    const payload = `NIF:${company.nif}|DOC:${invoice.fullNumber}|DT:${emissionDateTime}|CLI:${safeClientName}|TOT:${safeTotalPayable.toFixed(2)}|IVA:${safeTotalTax.toFixed(2)}|H:${invoice.hashCode || '0000'}`;
    return generateDeterministicQrMatrix(payload, 21);
  }, [company.nif, emissionDateTime, invoice.fullNumber, invoice.hashCode, safeClientName, safeTotalPayable, safeTotalTax]);

  const handleDownloadPdf = () => {
    try {
      setPdfError('');
      setGeneratedAt(new Date());
      exportInvoicePdf(company, invoice, copyLabel);
    } catch (err) {
      setPdfError(
        err instanceof Error
          ? `Não foi possível gerar o PDF: ${err.message}`
          : 'Não foi possível gerar o PDF do documento.'
      );
    }
  };

  const handlePrint = () => {
    try {
      setPdfError('');
      const now = new Date();
      setGeneratedAt(now);
      const previousTitle = document.title;
      const safeDoc = sanitizeFilenamePart(invoice.fullNumber || 'DOC', 28);
      const safeClient = sanitizeFilenamePart(safeClientName, 32);
      document.title = `${safeDoc}_${safeClient}_${formatFilenameTimestamp(now)}`;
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

  const canPay =
    invoice.docType === 'FT' &&
    (invoice.status === 'EMITIDA' ||
      invoice.status === 'PARCIAL' ||
      invoice.status === 'VENCIDA');

  return (
    <div className="fixed inset-0 z-50 bg-[#1F1216]/75 flex flex-col overflow-y-auto print-only-container">
      {/* Top Toolbar (Hidden when printing) */}
      <div className="sticky top-0 z-20 bg-[#4A0B1D] text-white px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 no-print">
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <span className="font-mono text-sm font-semibold">{invoice.fullNumber}</span>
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
                formatMode === 'POS80' ? 'bg-white text-[#6B122B]' : 'text-rose-100/80 hover:text-white'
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
          {invoice.docType === 'FP' && invoice.status !== 'ANULADA' && onConvertProforma && (
            <>
              <button
                type="button"
                onClick={() => onConvertProforma(invoice, 'FT')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#6B122B] hover:bg-[#881637] text-white text-xs font-medium rounded-lg cursor-pointer"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
                <span>Converter em Fatura (FT)</span>
              </button>
              <button
                type="button"
                onClick={() => onConvertProforma(invoice, 'FR')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white text-xs font-medium rounded-lg cursor-pointer"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
                <span>Converter em FR</span>
              </button>
            </>
          )}
          {canPay && onIssueReceipt && (
            <button
              type="button"
              onClick={() => onIssueReceipt(invoice)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white text-xs font-medium rounded-lg cursor-pointer"
            >
              <ReceiptIcon className="w-3.5 h-3.5" />
              <span>Emitir Recibo</span>
            </button>
          )}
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
            aria-label="Fechar pré-visualização"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Optional PDF/Print Error Banner */}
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

      {/* Printable Document Canvas */}
      <div className="flex-1 p-3 sm:p-8 flex justify-center print-only-container">
        {formatMode === 'A4' ? (
          <div className="bg-white text-slate-900 w-full max-w-[820px] min-h-[1060px] p-6 sm:p-10 shadow-xl border border-slate-200 flex flex-col justify-between print-only-container relative">
            {invoice.status === 'ANULADA' && (
              <div className="mb-4 py-2 px-4 bg-red-50 border border-red-300 text-red-800 text-xs font-semibold text-center uppercase tracking-wider">
                Documento Fiscalmente Anulado — {invoice.reason || 'Sem valor comercial'}
              </div>
            )}

            <div>
              {/* Header */}
              <div className="flex flex-col sm:flex-row justify-between gap-6 pb-6 border-b border-slate-300">
                <div className="space-y-1.5 max-w-md">
                  {company.logoDataUrl ? (
                    <img
                      src={company.logoDataUrl}
                      alt={company.name}
                      className="h-12 w-auto object-contain mb-2"
                    />
                  ) : null}
                  <div className="font-display font-bold text-lg text-slate-900">
                    {company.name}
                  </div>
                  <div className="text-xs text-slate-600 space-y-0.5 leading-relaxed">
                    <div>
                      <span className="font-semibold text-slate-800">NIF:</span>{' '}
                      <span className="font-mono">{company.nif}</span>
                    </div>
                    {invoice.branchName && (
                      <div className="font-medium text-slate-800">
                        Estabelecimento: {invoice.branchName}
                      </div>
                    )}
                    <div>{company.address}</div>
                    <div>
                      {company.municipality ? `${company.municipality}, ` : ''}
                      {company.province} · Angola
                    </div>
                    <div>
                      {company.phone ? `Tel: ${company.phone}` : ''}{' '}
                      {company.email ? `· ${company.email}` : ''}
                    </div>
                    {company.conservatoria && (
                      <div className="text-[11px] text-slate-500">
                        {company.conservatoria}
                        {company.matricula ? ` · Mat. ${company.matricula}` : ''}
                        {company.capitalSocial ? ` · Cap. Social ${company.capitalSocial}` : ''}
                      </div>
                    )}
                  </div>
                </div>

                <div className="sm:text-right space-y-1.5 shrink-0">
                  <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    {docInfo.isFiscal ? 'Documento Fiscal' : 'Documento Não Fiscal'}
                  </div>
                  <div className="font-display text-2xl font-bold text-[#4A0B1D]">
                    {docInfo.name}
                  </div>
                  <div className="font-mono text-base font-semibold text-[#6B122B]">
                    {invoice.fullNumber}
                  </div>
                  <div className="text-xs text-slate-600 pt-1">
                    {copyLabel} · Moeda: AOA (Kwanzas)
                  </div>
                </div>
              </div>

              {/* Client + Metadata */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 py-6 border-b border-slate-200">
                <div>
                  <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                    Exmo.(s) Sr.(s) / Cliente
                  </div>
                  <div className="text-sm font-bold text-slate-900">
                    {safeClientName}
                  </div>
                  <div className="text-xs text-slate-700 mt-1 space-y-0.5">
                    <div>
                      <span className="font-semibold">NIF:</span>{' '}
                      <span className="font-mono">{safeClientNif}</span>
                    </div>
                    {clientSnap.address && <div>{clientSnap.address}</div>}
                    <div>
                      {[clientSnap.city, clientSnap.province].filter(Boolean).join(', ') || 'Luanda'} · Angola
                    </div>
                    {clientSnap.phone && <div>Tel: {clientSnap.phone}</div>}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-y-2.5 gap-x-4 text-xs sm:border-l sm:border-slate-200 sm:pl-6">
                  <div>
                    <div className="text-slate-500">Data e Hora de Emissão</div>
                    <div className="font-mono font-semibold text-slate-900 mt-0.5 tabular-nums">
                      {emissionDateTime}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Data de Vencimento</div>
                    <div className="font-mono font-semibold text-slate-900 mt-0.5">
                      {formatDateAO(invoice.dueDate)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Meio de Pagamento</div>
                    <div className="font-medium text-slate-900 mt-0.5">
                      {getPaymentMethodLabel(invoice.paymentMethod)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Operador / Vendedor</div>
                    <div className="font-medium text-slate-900 mt-0.5">
                      {invoice.sellerName || 'Sede'}
                    </div>
                  </div>
                  {invoice.referenceDocNumber && (
                    <div className="col-span-2">
                      <div className="text-slate-500">Documento de Origem / Motivo</div>
                      <div className="font-mono text-slate-900 mt-0.5">
                        {invoice.referenceDocNumber} {invoice.reason ? `— ${invoice.reason}` : ''}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {invoice.transportInfo && (
                <div className="mt-4 p-3.5 bg-slate-50 border border-slate-200 rounded-lg grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div>
                    <div className="text-slate-500">Local de Carga</div>
                    <div className="font-medium text-slate-900 mt-0.5">
                      {invoice.transportInfo.origin}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Local de Descarga</div>
                    <div className="font-medium text-slate-900 mt-0.5">
                      {invoice.transportInfo.destination}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Matrícula da Viatura</div>
                    <div className="font-mono font-medium text-slate-900 mt-0.5">
                      {invoice.transportInfo.vehiclePlate || '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Motorista / Portador</div>
                    <div className="font-medium text-slate-900 mt-0.5">
                      {invoice.transportInfo.driverName || '—'}
                    </div>
                  </div>
                </div>
              )}

              {/* Lines */}
              <div className="py-6 overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b-2 border-[#6B122B] text-[11px] font-semibold text-[#4A0B1D] uppercase">
                      <th className="py-2 pr-2">Cód.</th>
                      <th className="py-2 px-2">Descrição</th>
                      <th className="py-2 px-2 text-right">Qtd.</th>
                      <th className="py-2 px-2">Un.</th>
                      <th className="py-2 px-2 text-right">Preço Unit.</th>
                      <th className="py-2 px-2 text-right">Desc.</th>
                      <th className="py-2 px-2 text-right">IVA</th>
                      <th className="py-2 pl-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-xs">
                    {safeLines.map((line) => (
                      <tr key={line.id}>
                        <td className="py-2.5 pr-2 font-mono text-slate-600 align-top">
                          {line.code}
                        </td>
                        <td className="py-2.5 px-2 text-slate-900 align-top">
                          <div className="font-medium">{line.description}</div>
                          {line.taxRate === 0 && line.exemptionCode && (
                            <div className="text-[10px] text-slate-500 mt-0.5">
                              Isento ({line.exemptionCode})
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums align-top">
                          {formatNumber(Number(line.quantity) || 0, 2)}
                        </td>
                        <td className="py-2.5 px-2 font-mono text-slate-600 align-top">
                          {line.unit}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums align-top">
                          {formatNumber(Number(line.unitPrice) || 0)}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums align-top">
                          {(Number(line.discountPercent) || 0) > 0 ? `${line.discountPercent}%` : '—'}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums align-top">
                          {Number(line.taxRate) || 0}%
                        </td>
                        <td className="py-2.5 pl-2 text-right font-mono font-semibold tabular-nums align-top whitespace-nowrap">
                          {formatNumber(Number(line.total) || 0)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Tax Breakdown + Totals */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 pt-4 border-t border-slate-200">
                <div className="sm:col-span-7 space-y-4">
                  <div>
                    <div className="text-[11px] font-semibold text-slate-700 uppercase mb-1.5">
                      Quadro Resumo de Impostos (IVA)
                    </div>
                    <table className="w-full text-left border border-slate-200 text-[11px]">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                          <th className="py-1.5 px-2">Taxa</th>
                          <th className="py-1.5 px-2 text-right">Incidência</th>
                          <th className="py-1.5 px-2 text-right">Valor IVA</th>
                          <th className="py-1.5 px-2">Motivo / Isenção</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {taxSummary.map((t, idx) => {
                          const reasonObj = AGT_EXEMPTION_REASONS.find(
                            (r) => r.code === t.exemptionCode
                          );
                          return (
                            <tr key={idx}>
                              <td className="py-1.5 px-2 font-mono">{t.rate}%</td>
                              <td className="py-1.5 px-2 text-right font-mono tabular-nums">
                                {formatNumber(t.base)}
                              </td>
                              <td className="py-1.5 px-2 text-right font-mono tabular-nums">
                                {formatNumber(t.tax)}
                              </td>
                              <td className="py-1.5 px-2 text-slate-600">
                                {t.rate === 0
                                  ? reasonObj?.label || t.exemptionCode || 'Isento'
                                  : 'Liquidação Normal'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {company.iban && (
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs">
                      <div className="font-semibold text-slate-800 mb-1">
                        Coordenadas Bancárias para Pagamento
                      </div>
                      <div className="text-slate-600">{company.bankName}</div>
                      <div className="font-mono text-slate-900 font-medium mt-0.5">
                        IBAN: {company.iban}
                      </div>
                      {company.bankAccount && (
                        <div className="font-mono text-slate-600 text-[11px]">
                          Conta N.º: {company.bankAccount}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="sm:col-span-5 space-y-2 text-xs">
                  <div className="flex justify-between py-1 text-slate-600">
                    <span>Total Ilíquido</span>
                    <span className="font-mono tabular-nums">{formatKz(invoice.subtotalGross)}</span>
                  </div>
                  <div className="flex justify-between py-1 text-slate-600">
                    <span>Descontos</span>
                    <span className="font-mono tabular-nums">{formatKz(invoice.totalDiscount)}</span>
                  </div>
                  <div className="flex justify-between py-1 text-slate-700">
                    <span>Total Incidência</span>
                    <span className="font-mono tabular-nums">{formatKz(invoice.taxableBase)}</span>
                  </div>
                  <div className="flex justify-between py-1 text-slate-700">
                    <span>Total IVA</span>
                    <span className="font-mono tabular-nums">{formatKz(invoice.totalTax)}</span>
                  </div>
                  {invoice.withholdingTaxAmount > 0 && (
                    <div className="flex justify-between py-1 text-slate-700">
                      <span>Retenção na Fonte ({invoice.withholdingTaxRate}%)</span>
                      <span className="font-mono tabular-nums">
                        - {formatKz(invoice.withholdingTaxAmount)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between py-2.5 border-t-2 border-[#6B122B] text-sm font-bold text-[#4A0B1D]">
                    <span>Total a Pagar</span>
                    <span className="font-mono tabular-nums text-base text-[#6B122B]">
                      {formatKz(invoice.totalPayable)}
                    </span>
                  </div>
                  {invoice.paidAmount > 0 && invoice.docType === 'FT' && (
                    <div className="flex justify-between py-1 text-emerald-700 font-medium">
                      <span>Valor Liquidado</span>
                      <span className="font-mono tabular-nums">{formatKz(invoice.paidAmount)}</span>
                    </div>
                  )}
                  <div className="pt-2 border-t border-slate-200 text-[11px] text-slate-600 leading-snug">
                    <span className="font-semibold text-slate-800">Por extenso: </span>
                    {amountInWordsKz(invoice.totalPayable)}.
                  </div>
                </div>
              </div>

              {invoice.notes && (
                <div className="mt-6 text-xs text-slate-600 border-t border-slate-200 pt-3">
                  <span className="font-semibold text-slate-800">Observações: </span>
                  {invoice.notes}
                </div>
              )}
            </div>

            <div className="mt-10 pt-4 border-t border-slate-300 flex items-end justify-between gap-4">
              <div className="text-[11px] text-slate-600 space-y-1">
                {docInfo.isFiscal ? (
                  <div className="font-mono font-semibold text-slate-800">
                    {invoice.hashCode}-Processado por programa validado n.º{' '}
                    {company.agtCertificateNumber || '000/AGT/2026'} — BA FACTURA
                  </div>
                ) : (
                  <div className="font-semibold text-slate-800">
                    {invoice.docType === 'GR'
                      ? 'Guia de Remessa válida para acompanhamento de mercadorias em trânsito (não serve de fatura).'
                      : 'Este documento não serve de fatura nem confere direito à dedução de IVA.'}
                  </div>
                )}
                {regimeInfo && (
                  <div className="text-slate-600">
                    Enquadramento Fiscal: <span className="font-medium">{regimeInfo.label}</span>
                  </div>
                )}
                <div className="font-mono text-[10.5px] text-slate-700 pt-0.5">
                  Cliente: <span className="font-semibold text-slate-900">{safeClientName}</span> · Emissão: {emissionDateTime} · PDF/Impressão: {generatedDateTime}
                </div>
                <div>
                  Os bens/serviços foram colocados à disposição do adquirente na data e local do documento.
                </div>
              </div>

              <div className="shrink-0 flex flex-col items-center">
                <svg
                  width="68"
                  height="68"
                  viewBox={`0 0 ${qrMatrix.length} ${qrMatrix.length}`}
                  className="border border-slate-200 p-0.5 bg-white"
                  aria-label="Código QR de verificação do documento"
                >
                  {qrMatrix.map((row, r) =>
                    row.map((cell, c) =>
                      cell ? (
                        <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#0F172A" />
                      ) : null
                    )
                  )}
                </svg>
              </div>
            </div>
          </div>
        ) : (
          /* 80mm Thermal POS Ticket */
          <div className="bg-white text-slate-900 w-[320px] p-5 shadow-xl border border-slate-200 font-mono text-xs space-y-3 print-only-container">
            <div className="text-center space-y-1 border-b border-dashed border-slate-400 pb-3">
              <div className="font-bold text-sm">{company.name}</div>
              {invoice.branchName && <div className="text-[11px]">{invoice.branchName}</div>}
              <div>NIF: {company.nif}</div>
              <div className="text-[11px]">{company.address}</div>
              <div className="text-[11px]">
                {company.province} · {company.phone}
              </div>
            </div>

            <div className="text-center border-b border-dashed border-slate-400 pb-3 space-y-0.5">
              <div className="font-bold text-sm">{docInfo.name.toUpperCase()}</div>
              <div className="font-bold">{invoice.fullNumber}</div>
              <div className="text-[10px]">{copyLabel}</div>
              <div className="text-[11px] tabular-nums">Data/Hora: {emissionDateTime}</div>
              {invoice.sellerName && (
                <div className="text-[11px]">Vendedor: {invoice.sellerName}</div>
              )}
            </div>

            <div className="border-b border-dashed border-slate-400 pb-3 space-y-0.5 text-[11px]">
              <div>Cliente: {safeClientName}</div>
              <div>NIF: {safeClientNif}</div>
              {invoice.transportInfo && (
                <>
                  <div>Carga: {invoice.transportInfo.origin}</div>
                  <div>Descarga: {invoice.transportInfo.destination}</div>
                  {invoice.transportInfo.vehiclePlate && (
                    <div>Viatura: {invoice.transportInfo.vehiclePlate}</div>
                  )}
                </>
              )}
            </div>

            <div className="border-b border-dashed border-slate-400 pb-3 space-y-2">
              {safeLines.map((l) => (
                <div key={l.id}>
                  <div className="font-semibold">{l.description}</div>
                  <div className="flex justify-between text-[11px] tabular-nums">
                    <span>
                      {l.quantity} {l.unit} x {formatNumber(Number(l.unitPrice) || 0)} (IVA {Number(l.taxRate) || 0}%)
                    </span>
                    <span>{formatNumber(Number(l.total) || 0)}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-1 text-[11px] tabular-nums border-b border-dashed border-slate-400 pb-3">
              <div className="flex justify-between">
                <span>Incidência:</span>
                <span>{formatKz(invoice.taxableBase)}</span>
              </div>
              <div className="flex justify-between">
                <span>IVA:</span>
                <span>{formatKz(invoice.totalTax)}</span>
              </div>
              {invoice.withholdingTaxAmount > 0 && (
                <div className="flex justify-between">
                  <span>Retenção 6,5%:</span>
                  <span>-{formatKz(invoice.withholdingTaxAmount)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-sm pt-1">
                <span>TOTAL:</span>
                <span>{formatKz(invoice.totalPayable)}</span>
              </div>
            </div>

            <div className="text-center text-[10px] space-y-2 pt-1">
              <div>{invoice.hashCode} — BA FACTURA</div>
              <div className="flex justify-center">
                <svg
                  width="64"
                  height="64"
                  viewBox={`0 0 ${qrMatrix.length} ${qrMatrix.length}`}
                  aria-label="QR Code"
                >
                  {qrMatrix.map((row, r) =>
                    row.map((cell, c) =>
                      cell ? (
                        <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#0F172A" />
                      ) : null
                    )
                  )}
                </svg>
              </div>
              <div className="text-[10px] text-slate-600 space-y-0.5">
                <div>Cliente: {safeClientName}</div>
                <div className="tabular-nums">Gerado: {generatedDateTime}</div>
              </div>
              <div>Obrigado pela preferência!</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
