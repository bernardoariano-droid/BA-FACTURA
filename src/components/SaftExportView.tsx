import { Calculator, CalendarClock, Check, Download, FileCode2, FileSpreadsheet, Landmark } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ANGOLA_FISCAL_OBLIGATIONS } from '../data/angolaConstants';
import type { CompanyProfile, FinancialCategory, Invoice, Receipt } from '../types/billing';
import {
  formatKz,
  generateCsvSummary,
  generateSaftAoXml,
  triggerFileDownload,
} from '../utils/formatters';

interface SaftExportViewProps {
  company: CompanyProfile;
  invoices: Invoice[];
  receipts: Receipt[];
  canAccessFinance?: boolean;
  onCreateTaxPayable?: (params: {
    description: string;
    amount: number;
    category: FinancialCategory;
    reference: string;
  }) => void;
}

export function SaftExportView({
  company,
  invoices,
  receipts,
  canAccessFinance = false,
  onCreateTaxPayable,
}: SaftExportViewProps) {
  const now = new Date();
  const [selectedYear, setSelectedYear] = useState(String(now.getFullYear()));
  const [selectedMonth, setSelectedMonth] = useState(
    String(now.getMonth() + 1).padStart(2, '0')
  );
  const [showXmlPreview, setShowXmlPreview] = useState(false);

  // INSS & IRT Simulator state
  const [grossPayroll, setGrossPayroll] = useState('1500000');
  const [estimatedIrt, setEstimatedIrt] = useState('135000');
  const [launchedNotice, setLaunchedNotice] = useState('');

  const periodRange = useMemo(() => {
    const yearNum = Number(selectedYear) || now.getFullYear();
    const monthNum = Number(selectedMonth) || now.getMonth() + 1;
    const lastDay = new Date(yearNum, monthNum, 0).getDate();
    const startDate = `${selectedYear}-${selectedMonth}-01`;
    const endDate = `${selectedYear}-${selectedMonth}-${String(lastDay).padStart(2, '0')}`;
    return { startDate, endDate };
  }, [selectedYear, selectedMonth]);

  const periodInvoices = useMemo(() => {
    return invoices.filter(
      (inv) =>
        inv.docType !== 'FP' &&
        inv.docType !== 'GR' &&
        inv.status !== 'RASCUNHO' &&
        inv.issueDate >= periodRange.startDate &&
        inv.issueDate <= periodRange.endDate
    );
  }, [invoices, periodRange]);

  const periodReceipts = useMemo(() => {
    return receipts.filter(
      (rc) =>
        rc.issueDate >= periodRange.startDate &&
        rc.issueDate <= periodRange.endDate
    );
  }, [receipts, periodRange]);

  const taxSummary = useMemo(() => {
    let taxableBase = 0;
    let totalIva = 0;
    let totalWithholding = 0;
    let cancelledCount = 0;
    let totalCollectedInPeriod = 0;

    for (const inv of periodInvoices) {
      if (inv.status === 'ANULADA') {
        cancelledCount += 1;
        continue;
      }
      const sign = inv.docType === 'NC' ? -1 : 1;
      taxableBase += sign * inv.taxableBase;
      totalIva += sign * inv.totalTax;
      totalWithholding += sign * inv.withholdingTaxAmount;
      if (inv.docType === 'FR') {
        totalCollectedInPeriod += inv.totalPayable;
      }
    }

    for (const rc of periodReceipts) {
      totalCollectedInPeriod += rc.amount;
    }

    // Verba 23.3 Imposto de Selo (1% on receipts for non-IVA / simplified awareness)
    const stampDutyEstimate = Number((totalCollectedInPeriod * 0.01).toFixed(2));

    return {
      totalDocs: periodInvoices.length,
      receiptsCount: periodReceipts.length,
      cancelledCount,
      taxableBase,
      totalIva,
      totalWithholding,
      totalCollectedInPeriod,
      stampDutyEstimate,
    };
  }, [periodInvoices, periodReceipts]);

  const inssCalc = useMemo(() => {
    const gross = Math.max(0, Number(grossPayroll) || 0);
    const employer8 = Number((gross * 0.08).toFixed(2));
    const worker3 = Number((gross * 0.03).toFixed(2));
    const total11 = Number((employer8 + worker3).toFixed(2));
    const irt = Math.max(0, Number(estimatedIrt) || 0);
    return { gross, employer8, worker3, total11, irt };
  }, [grossPayroll, estimatedIrt]);

  const xmlPreview = useMemo(() => {
    if (!showXmlPreview) return '';
    return generateSaftAoXml(
      company,
      invoices,
      periodRange.startDate,
      periodRange.endDate,
      receipts
    );
  }, [showXmlPreview, company, invoices, receipts, periodRange]);

  const handleDownloadSaft = () => {
    const xml = generateSaftAoXml(
      company,
      invoices,
      periodRange.startDate,
      periodRange.endDate,
      receipts
    );
    const filename = `SAFT_AO_${company.nif}_${selectedYear}_${selectedMonth}.xml`;
    triggerFileDownload(filename, xml, 'application/xml;charset=utf-8');
  };

  const handleDownloadCsv = () => {
    const csv = generateCsvSummary(periodInvoices);
    const filename = `Mapa_Faturacao_${company.nif}_${selectedYear}_${selectedMonth}.csv`;
    triggerFileDownload(filename, '\uFEFF' + csv, 'text/csv;charset=utf-8');
  };

  const handleCreateObligation = (
    description: string,
    amount: number,
    category: FinancialCategory,
    reference: string
  ) => {
    if (!onCreateTaxPayable || amount <= 0) return;
    onCreateTaxPayable({ description, amount, category, reference });
    setLaunchedNotice(description);
    setTimeout(() => setLaunchedNotice(''), 3500);
  };

  const months = [
    { value: '01', label: 'Janeiro' },
    { value: '02', label: 'Fevereiro' },
    { value: '03', label: 'Março' },
    { value: '04', label: 'Abril' },
    { value: '05', label: 'Maio' },
    { value: '06', label: 'Junho' },
    { value: '07', label: 'Julho' },
    { value: '08', label: 'Agosto' },
    { value: '09', label: 'Setembro' },
    { value: '10', label: 'Outubro' },
    { value: '11', label: 'Novembro' },
    { value: '12', label: 'Dezembro' },
  ];

  return (
    <div className="space-y-6">
      {/* Period Selector & Export Actions */}
      <div className="bg-white border border-[#EADEE2] rounded-xl p-5 sm:p-6 space-y-5 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <h2 className="font-display font-bold text-lg text-[#1F1216]">
              Ficheiro SAF-T (AO) e Apuramento Mensal de IVA
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Gere o ficheiro XML normalizado (Standard Audit File for Tax — Angola, incluindo vendas e recibos) e mapas contabilísticos para submissão no Portal da AGT.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              aria-label="Mês de apuramento"
              className="px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B] cursor-pointer"
            >
              {months.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>

            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              aria-label="Ano fiscal"
              className="px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono bg-white text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B] cursor-pointer"
            >
              <option value="2025">2025</option>
              <option value="2026">2026</option>
              <option value="2027">2027</option>
            </select>
          </div>
        </div>

        {/* 4-Column Tax Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
          <div className="p-4 bg-[#FAF7F8] border border-[#EADEE2] rounded-xl">
            <div className="text-xs font-medium text-slate-500">Documentos Fiscais no Mês</div>
            <div className="mt-1.5 font-mono text-xl font-semibold text-[#1F1216] tabular-nums">
              {taxSummary.totalDocs} <span className="text-xs font-normal text-slate-500">+ {taxSummary.receiptsCount} RC</span>
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {taxSummary.cancelledCount} anulado(s)
            </div>
          </div>

          <div className="p-4 bg-[#FAF7F8] border border-[#EADEE2] rounded-xl">
            <div className="text-xs font-medium text-slate-500">Base Tributável Líquida</div>
            <div className="mt-1.5 font-mono text-xl font-semibold text-[#1F1216] tabular-nums">
              {formatKz(taxSummary.taxableBase)}
            </div>
            <div className="mt-1 text-xs text-slate-500">Vendas + Serviços - NC</div>
          </div>

          <div className="p-4 bg-[#FDF2F5] border border-[#E8C5D0] rounded-xl">
            <div className="text-xs font-medium text-[#6B122B]">IVA Liquidado no Período</div>
            <div className="mt-1.5 font-mono text-xl font-semibold text-[#4A0B1D] tabular-nums">
              {formatKz(taxSummary.totalIva)}
            </div>
            <div className="mt-1 text-xs text-slate-600">Declaração Periódica</div>
          </div>

          <div className="p-4 bg-[#FAF7F8] border border-[#EADEE2] rounded-xl">
            <div className="text-xs font-medium text-slate-500">Retenção 6,5% / Selo (1%)</div>
            <div className="mt-1.5 font-mono text-xl font-semibold text-[#1F1216] tabular-nums">
              {formatKz(taxSummary.totalWithholding)}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {company.taxRegime !== 'GERAL'
                ? `Selo Verba 23.3 (1%): ${formatKz(taxSummary.stampDutyEstimate)}`
                : 'Imposto Industrial retido'}
            </div>
          </div>
        </div>

        {/* Download Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#EADEE2]">
          <button
            type="button"
            onClick={() => setShowXmlPreview(!showXmlPreview)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#6B122B] bg-[#FDF2F5] hover:bg-[#F9E4EA] border border-[#E8C5D0] rounded-lg cursor-pointer transition-colors"
          >
            <FileCode2 className="w-4 h-4" />
            <span>{showXmlPreview ? 'Ocultar Pré-visualização XML' : 'Inspeccionar XML SAF-T'}</span>
          </button>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-[#DFCFD4] hover:bg-[#FAF7F8] rounded-lg cursor-pointer transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#6B122B]" />
              <span>Exportar Mapa CSV</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadSaft}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#6B122B] hover:bg-[#881637] rounded-lg cursor-pointer shadow-xs transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Descarregar SAF-T (AO).xml</span>
            </button>
          </div>
        </div>
      </div>

      {/* XML Inspector */}
      {showXmlPreview && (
        <div className="bg-[#2B0813] text-rose-50 rounded-xl border border-[#4A0B1D] overflow-hidden shadow-md">
          <div className="px-4 py-2.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-rose-200/80">
            <span>SAFT_AO_{company.nif}_{selectedYear}_{selectedMonth}.xml</span>
            <span>Período: {periodRange.startDate} a {periodRange.endDate}</span>
          </div>
          <pre className="p-4 text-xs font-mono overflow-x-auto max-h-96 leading-relaxed app-scroll">
            {xmlPreview}
          </pre>
        </div>
      )}

      {/* Angolan Fiscal Calendar + INSS / IRT Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* INSS & IRT Quick Simulator */}
        <div className="lg:col-span-6 bg-white border border-[#EADEE2] rounded-xl p-5 sm:p-6 space-y-4 shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#FDF2F5] border border-[#E8C5D0] text-[#6B122B] flex items-center justify-center shrink-0">
              <Calculator className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display font-semibold text-base text-[#1F1216]">
                Simulador INSS & IRT (Segurança Social Angola)
              </h3>
              <p className="text-xs text-slate-500">
                Cálculo rápido da contribuição obrigatória: 8% Entidade Empregadora + 3% Trabalhador.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Massa Salarial Bruta Mensal (Kz)
              </label>
              <input
                type="number"
                min="0"
                step="1000"
                value={grossPayroll}
                onChange={(e) => setGrossPayroll(e.target.value)}
                className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                IRT Apurado na Folha (Kz)
              </label>
              <input
                type="number"
                min="0"
                step="500"
                value={estimatedIrt}
                onChange={(e) => setEstimatedIrt(e.target.value)}
                className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 bg-[#FAF7F8] border border-[#EADEE2] rounded-xl text-xs">
            <div>
              <div className="text-slate-500">INSS Entidade (8%)</div>
              <div className="font-mono font-semibold text-[#1F1216] mt-1 tabular-nums">
                {formatKz(inssCalc.employer8)}
              </div>
            </div>
            <div>
              <div className="text-slate-500">INSS Trabalhador (3%)</div>
              <div className="font-mono font-semibold text-[#1F1216] mt-1 tabular-nums">
                {formatKz(inssCalc.worker3)}
              </div>
            </div>
            <div>
              <div className="text-[#6B122B] font-medium">Total Guia INSS (11%)</div>
              <div className="font-mono font-bold text-[#4A0B1D] mt-1 tabular-nums">
                {formatKz(inssCalc.total11)}
              </div>
            </div>
          </div>

          {canAccessFinance && onCreateTaxPayable && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                disabled={inssCalc.total11 <= 0}
                onClick={() =>
                  handleCreateObligation(
                    `Guia INSS (11%) — ${selectedMonth}/${selectedYear}`,
                    inssCalc.total11,
                    'SALARIOS',
                    `INSS-${selectedYear}${selectedMonth}`
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#6B122B] bg-[#FDF2F5] border border-[#E8C5D0] hover:bg-[#F9E4EA] rounded-lg disabled:opacity-40 cursor-pointer transition-colors"
              >
                <Landmark className="w-3.5 h-3.5" />
                <span>Lançar INSS em Contas a Pagar</span>
              </button>
              <button
                type="button"
                disabled={inssCalc.irt <= 0}
                onClick={() =>
                  handleCreateObligation(
                    `Liquidação IRT — ${selectedMonth}/${selectedYear}`,
                    inssCalc.irt,
                    'IMPOSTOS_AGT',
                    `IRT-${selectedYear}${selectedMonth}`
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-[#DFCFD4] hover:bg-[#FAF7F8] rounded-lg disabled:opacity-40 cursor-pointer transition-colors"
              >
                <span>Lançar IRT em Contas a Pagar</span>
              </button>
            </div>
          )}
        </div>

        {/* Angolan Statutory Fiscal Calendar */}
        <div className="lg:col-span-6 bg-white border border-[#EADEE2] rounded-xl p-5 sm:p-6 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-[#FDF2F5] border border-[#E8C5D0] text-[#6B122B] flex items-center justify-center shrink-0">
                <CalendarClock className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-display font-semibold text-base text-[#1F1216]">
                  Calendário de Obrigações Fiscais (Angola)
                </h3>
                <p className="text-xs text-slate-500">
                  Prazos regulares junto da AGT e INSS para o período seleccionado.
                </p>
              </div>
            </div>
            {launchedNotice && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                <Check className="w-3.5 h-3.5" />
                Lançado no Financeiro
              </span>
            )}
          </div>

          <div className="divide-y divide-[#F2E7EB] border border-[#EADEE2] rounded-xl overflow-hidden">
            {ANGOLA_FISCAL_OBLIGATIONS.map((ob) => {
              const periodAmount =
                ob.id === 'iva-saft'
                  ? taxSummary.totalIva
                  : ob.id === 'ii-retencao'
                  ? taxSummary.totalWithholding
                  : ob.id === 'inss'
                  ? inssCalc.total11
                  : inssCalc.irt;

              return (
                <div
                  key={ob.id}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-[#FAF7F8]/60 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#1F1216]">{ob.title}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {ob.authority} · <span className="font-medium text-slate-700">{ob.deadlineRule}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-xs font-semibold text-[#1F1216] tabular-nums">
                      {formatKz(periodAmount)}
                    </span>
                    {canAccessFinance && onCreateTaxPayable && periodAmount > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          handleCreateObligation(
                            `${ob.title.split('(')[0].trim()} — ${selectedMonth}/${selectedYear}`,
                            periodAmount,
                            ob.category,
                            `${ob.id.toUpperCase()}-${selectedYear}${selectedMonth}`
                          )
                        }
                        className="px-2.5 py-1 text-[11px] font-medium text-[#6B122B] bg-[#FDF2F5] border border-[#E8C5D0] hover:bg-[#F9E4EA] rounded-md cursor-pointer transition-colors"
                      >
                        Lançar
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
