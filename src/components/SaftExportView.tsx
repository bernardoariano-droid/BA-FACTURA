import { Download, FileCode2, FileSpreadsheet } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { CompanyProfile, Invoice } from '../types/billing';
import {
  formatKz,
  generateCsvSummary,
  generateSaftAoXml,
  triggerFileDownload,
} from '../utils/formatters';

interface SaftExportViewProps {
  company: CompanyProfile;
  invoices: Invoice[];
}

export function SaftExportView({ company, invoices }: SaftExportViewProps) {
  const now = new Date();
  const [selectedYear, setSelectedYear] = useState(String(now.getFullYear()));
  const [selectedMonth, setSelectedMonth] = useState(
    String(now.getMonth() + 1).padStart(2, '0')
  );
  const [showXmlPreview, setShowXmlPreview] = useState(false);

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
        inv.status !== 'RASCUNHO' &&
        inv.issueDate >= periodRange.startDate &&
        inv.issueDate <= periodRange.endDate
    );
  }, [invoices, periodRange]);

  const taxSummary = useMemo(() => {
    let taxableBase = 0;
    let totalIva = 0;
    let totalWithholding = 0;
    let cancelledCount = 0;

    for (const inv of periodInvoices) {
      if (inv.status === 'ANULADA') {
        cancelledCount += 1;
        continue;
      }
      const sign = inv.docType === 'NC' ? -1 : 1;
      taxableBase += sign * inv.taxableBase;
      totalIva += sign * inv.totalTax;
      totalWithholding += sign * inv.withholdingTaxAmount;
    }

    return {
      totalDocs: periodInvoices.length,
      cancelledCount,
      taxableBase,
      totalIva,
      totalWithholding,
    };
  }, [periodInvoices]);

  const xmlPreview = useMemo(() => {
    if (!showXmlPreview) return '';
    return generateSaftAoXml(
      company,
      invoices,
      periodRange.startDate,
      periodRange.endDate
    );
  }, [showXmlPreview, company, invoices, periodRange]);

  const handleDownloadSaft = () => {
    const xml = generateSaftAoXml(
      company,
      invoices,
      periodRange.startDate,
      periodRange.endDate
    );
    const filename = `SAFT_AO_${company.nif}_${selectedYear}_${selectedMonth}.xml`;
    triggerFileDownload(filename, xml, 'application/xml;charset=utf-8');
  };

  const handleDownloadCsv = () => {
    const csv = generateCsvSummary(periodInvoices);
    const filename = `Mapa_Faturacao_${company.nif}_${selectedYear}_${selectedMonth}.csv`;
    triggerFileDownload(filename, '\uFEFF' + csv, 'text/csv;charset=utf-8');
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
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <h2 className="font-display font-bold text-lg text-slate-900">
              Ficheiro SAF-T (AO) e Apuramento Mensal de IVA
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Gere o ficheiro XML normalizado (Standard Audit File for Tax — Angola) e mapas contabilísticos para submissão fiscal.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              aria-label="Mês de apuramento"
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-700 cursor-pointer"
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
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono bg-white focus:outline-none focus:ring-2 focus:ring-blue-700 cursor-pointer"
            >
              <option value="2025">2025</option>
              <option value="2026">2026</option>
              <option value="2027">2027</option>
            </select>
          </div>
        </div>

        {/* 4-Column Tax Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
            <div className="text-xs font-medium text-slate-500">Documentos Fiscais no Mês</div>
            <div className="mt-1.5 font-mono text-xl font-semibold text-slate-900 tabular-nums">
              {taxSummary.totalDocs}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {taxSummary.cancelledCount} anulado(s)
            </div>
          </div>

          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
            <div className="text-xs font-medium text-slate-500">Base Tributável Líquida</div>
            <div className="mt-1.5 font-mono text-xl font-semibold text-slate-900 tabular-nums">
              {formatKz(taxSummary.taxableBase)}
            </div>
            <div className="mt-1 text-xs text-slate-500">Vendas + Serviços - NC</div>
          </div>

          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
            <div className="text-xs font-medium text-slate-500">IVA Liquidado no Período</div>
            <div className="mt-1.5 font-mono text-xl font-semibold text-blue-700 tabular-nums">
              {formatKz(taxSummary.totalIva)}
            </div>
            <div className="mt-1 text-xs text-slate-500">Declaração Periódica</div>
          </div>

          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
            <div className="text-xs font-medium text-slate-500">Retenção na Fonte (6,5%)</div>
            <div className="mt-1.5 font-mono text-xl font-semibold text-slate-900 tabular-nums">
              {formatKz(taxSummary.totalWithholding)}
            </div>
            <div className="mt-1 text-xs text-slate-500">Imposto Industrial retido</div>
          </div>
        </div>

        {/* Download Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
          <button
            type="button"
            onClick={() => setShowXmlPreview(!showXmlPreview)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer"
          >
            <FileCode2 className="w-4 h-4" />
            <span>{showXmlPreview ? 'Ocultar Pré-visualização XML' : 'Inspeccionar XML SAF-T'}</span>
          </button>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Exportar Mapa CSV</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadSaft}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Descarregar SAF-T (AO).xml</span>
            </button>
          </div>
        </div>
      </div>

      {/* XML Inspector */}
      {showXmlPreview && (
        <div className="bg-slate-900 text-slate-100 rounded-xl border border-slate-800 overflow-hidden">
          <div className="px-4 py-2.5 border-b border-slate-800 flex items-center justify-between text-xs font-mono text-slate-400">
            <span>SAFT_AO_{company.nif}_{selectedYear}_{selectedMonth}.xml</span>
            <span>Período: {periodRange.startDate} a {periodRange.endDate}</span>
          </div>
          <pre className="p-4 text-xs font-mono overflow-x-auto max-h-96 leading-relaxed">
            {xmlPreview}
          </pre>
        </div>
      )}
    </div>
  );
}
