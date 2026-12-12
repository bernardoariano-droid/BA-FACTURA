import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { AGT_EXEMPTION_REASONS, DOC_TYPE_INFO, TAX_REGIMES } from '../data/angolaConstants';
import type {
  CompanyProfile,
  FinancialTransaction,
  Invoice,
  PayrollEntry,
  PayrollRun,
  Product,
  Purchase,
  Receipt,
  StockMovement,
  Supplier,
} from '../types/billing';
import {
  amountInWordsKz,
  formatDateAO,
  formatDocumentDateTimeAO,
  formatFilenameTimestamp,
  formatKz,
  formatNowDateTimeAO,
  formatNumber,
  getPaymentMethodLabel,
  getTodayISO,
  sanitizeFilenamePart,
} from './formatters';

const WINE_DARK: [number, number, number] = [74, 11, 29];
const WINE_PRIMARY: [number, number, number] = [107, 18, 43];
const SLATE_TEXT: [number, number, number] = [45, 29, 34];
const LIGHT_BG: [number, number, number] = [250, 247, 248];
const BORDER_ROSE: [number, number, number] = [234, 222, 226];

function drawPdfHeader(
  doc: jsPDF,
  company: CompanyProfile,
  title: string,
  subtitle: string
): number {
  const pageWidth = doc.internal.pageSize.getWidth();

  // Top Deep Wine Brand Banner
  doc.setFillColor(...WINE_DARK);
  doc.rect(0, 0, pageWidth, 24, 'F');

  doc.setFillColor(...WINE_PRIMARY);
  doc.rect(0, 24, pageWidth, 1.8, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(company.name, 14, 10.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(248, 224, 232);
  const companyMeta = `NIF: ${company.nif}  |  ${company.province}, Angola${company.phone ? `  |  ${company.phone}` : ''}`;
  doc.text(companyMeta, 14, 17);

  // Right Document Title
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(title, pageWidth - 14, 10.5, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(243, 182, 198);
  doc.text(subtitle, pageWidth - 14, 17, { align: 'right' });

  return 32;
}

function drawPdfFooters(
  doc: jsPDF,
  company: CompanyProfile,
  options?: { clientName?: string; generatedAt?: Date }
) {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const generatedStamp = formatNowDateTimeAO(options?.generatedAt ?? new Date());
  const generatedLabel = `Gerado em ${generatedStamp} · BA FACTURA`;
  const leftLabel = options?.clientName
    ? `${company.name} · NIF ${company.nif} · Cliente: ${options.clientName}`
    : `${company.name} · NIF ${company.nif}`;

  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(...BORDER_ROSE);
    doc.line(14, pageHeight - 12, pageWidth - 14, pageHeight - 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(leftLabel, 14, pageHeight - 7, { maxWidth: pageWidth * 0.52 });
    doc.text(`${generatedLabel}  |  Página ${i} de ${totalPages}`, pageWidth - 14, pageHeight - 7, {
      align: 'right',
    });
  }
}

function drawSummaryBox(
  doc: jsPDF,
  y: number,
  items: { label: string; value: string }[]
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const usableW = pageWidth - 28;
  const colW = usableW / items.length;

  doc.setFillColor(...LIGHT_BG);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(14, y, usableW, 16, 2, 2, 'FD');

  items.forEach((item, idx) => {
    const x = 14 + idx * colW + 4;
    if (idx > 0) {
      doc.setDrawColor(203, 213, 225);
      doc.line(14 + idx * colW, y + 3, 14 + idx * colW, y + 13);
    }
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(item.label, x, y + 6);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(item.value, x, y + 12.2);
  });

  return y + 22;
}

export function exportPayrollSheetPdf(company: CompanyProfile, run: PayrollRun) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  let y = drawPdfHeader(
    doc,
    company,
    'FOLHA SALARIAL MENSAL',
    `Período: ${run.periodLabel} · Estado: ${run.status}`
  );

  const totalInss11 = run.totalInssEmployee + run.totalInssEmployer;
  y = drawSummaryBox(doc, y, [
    { label: 'Colaboradores', value: `${run.entries.length} func.` },
    { label: 'Total Ilíquido', value: formatKz(run.totalGross) },
    { label: 'Desc. Faltas', value: formatKz(run.totalAbsenceDeductions) },
    { label: 'INSS Trab. (3%)', value: formatKz(run.totalInssEmployee) },
    { label: 'INSS Ent. (8%) / Guia 11%', value: formatKz(totalInss11) },
    { label: 'IRT Retido', value: formatKz(run.totalIrt) },
    { label: 'Total Líquido', value: formatKz(run.totalNet) },
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14, bottom: 18 },
    theme: 'grid',
    styles: {
      fontSize: 7.5,
      cellPadding: 2.2,
      textColor: SLATE_TEXT,
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: WINE_DARK,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.5,
    },
    footStyles: {
      fillColor: [253, 242, 245],
      textColor: [74, 11, 29],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 18 },
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right' },
      6: { halign: 'right' },
      7: { halign: 'right' },
      8: { halign: 'right' },
      9: { halign: 'right' },
      10: { halign: 'right', fontStyle: 'bold' },
    },
    head: [
      [
        'Cód.',
        'Nome do Funcionário',
        'Cargo / Filial',
        'Base (Kz)',
        'Subsídios (Kz)',
        'Faltas (Kz)',
        'Bruto (Kz)',
        'INSS 3%',
        'INSS 8%',
        'IRT (Kz)',
        'Líquido (Kz)',
      ],
    ],
    body: run.entries.map((e) => [
      e.employeeCode,
      e.employeeName,
      `${e.jobTitle}\n${e.branchName || 'Sede'}`,
      formatNumber(e.baseSalary),
      formatNumber(e.foodAllowance + e.transportAllowance + e.otherAllowances + e.bonusOrCommission),
      e.absenceDeduction > 0 ? `-${formatNumber(e.absenceDeduction)}` : '0,00',
      formatNumber(e.grossSalary),
      formatNumber(e.inssEmployee3),
      formatNumber(e.inssEmployer8),
      formatNumber(e.irtAmount),
      formatNumber(e.netSalary),
    ]),
    foot: [
      [
        'TOTAIS',
        `${run.entries.length} Trabalhadores`,
        `Data: ${formatDateAO(run.issueDate)}`,
        formatNumber(run.entries.reduce((s, e) => s + e.baseSalary, 0)),
        formatNumber(
          run.entries.reduce(
            (s, e) => s + e.foodAllowance + e.transportAllowance + e.otherAllowances + e.bonusOrCommission,
            0
          )
        ),
        formatNumber(run.totalAbsenceDeductions),
        formatNumber(run.totalGross),
        formatNumber(run.totalInssEmployee),
        formatNumber(run.totalInssEmployer),
        formatNumber(run.totalIrt),
        formatNumber(run.totalNet),
      ],
    ],
  });

  drawPdfFooters(doc, company);
  doc.save(`Folha_Salarial_${company.nif}_${run.period}.pdf`);
}

export function exportPayslipPdf(
  company: CompanyProfile,
  run: PayrollRun,
  entry: PayrollEntry
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  let y = drawPdfHeader(
    doc,
    company,
    'RECIBO DE VENCIMENTO',
    `${run.periodLabel} · ${entry.employeeCode}`
  );

  // Employee Info Card
  doc.setFillColor(...LIGHT_BG);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(14, y, 182, 26, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(entry.employeeName, 18, y + 7);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...SLATE_TEXT);
  doc.text(`Cargo: ${entry.jobTitle}  ·  Departamento: ${entry.department}`, 18, y + 13);
  doc.text(
    `NIF / BI: ${entry.nif || '—'}  ·  N.º INSS: ${entry.inssNumber || '—'}`,
    18,
    y + 18.5
  );
  doc.text(
    `Filial: ${entry.branchName || 'Sede'}  ·  Processamento: ${formatDateAO(run.issueDate)}`,
    18,
    y + 23.5
  );

  y += 33;

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    theme: 'grid',
    styles: { fontSize: 9, cellPadding: 3, textColor: SLATE_TEXT },
    headStyles: { fillColor: WINE_DARK, textColor: [255, 255, 255], fontStyle: 'bold' },
    columnStyles: {
      1: { halign: 'right' },
      2: { halign: 'right' },
    },
    head: [['Rubrica / Descrição', 'Abonos (Kz)', 'Descontos (Kz)']],
    body: [
      ['Vencimento Base Mensal', formatNumber(entry.baseSalary), '—'],
      ['Subsídio de Alimentação (Isento IRT até 30.000 Kz)', formatNumber(entry.foodAllowance), '—'],
      ['Subsídio de Transporte (Isento IRT até 30.000 Kz)', formatNumber(entry.transportAllowance), '—'],
      ['Outros Subsídios', formatNumber(entry.otherAllowances), '—'],
      ...(entry.bonusOrCommission > 0
        ? [['Prémios / Comissões / Horas Extras', formatNumber(entry.bonusOrCommission), '—']]
        : []),
      ...(entry.absenceDeduction > 0
        ? [
            [
              `Desconto por Faltas Injustificadas (${entry.unjustifiedAbsenceDays} dia(s))`,
              '—',
              formatNumber(entry.absenceDeduction),
            ],
          ]
        : []),
      ['Segurança Social — INSS Trabalhador (3%)', '—', formatNumber(entry.inssEmployee3)],
      [
        `Imposto sobre Rendimento do Trabalho (IRT — Base ${formatNumber(entry.irtTaxableBase)} Kz)`,
        '—',
        formatNumber(entry.irtAmount),
      ],
      ...(entry.otherDeductions > 0
        ? [['Outros Descontos / Adiantamentos', '—', formatNumber(entry.otherDeductions)]]
        : []),
    ],
    foot: [
      [
        'TOTAIS DO RECIBO',
        formatNumber(entry.grossSalary),
        formatNumber(
          entry.absenceDeduction +
            entry.inssEmployee3 +
            entry.irtAmount +
            entry.otherDeductions
        ),
      ],
    ],
    footStyles: { fillColor: LIGHT_BG, textColor: [15, 23, 42], fontStyle: 'bold' },
  });

  const finalY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 155;

  // Net Salary Box
  doc.setFillColor(253, 242, 245);
  doc.setDrawColor(...WINE_PRIMARY);
  doc.roundedRect(14, finalY + 8, 182, 22, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...WINE_DARK);
  doc.text('VALOR LÍQUIDO A RECEBER:', 19, finalY + 16);

  doc.setFontSize(14);
  doc.text(formatKz(entry.netSalary), 191, finalY + 16.5, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`Por extenso: ${amountInWordsKz(entry.netSalary)}.`, 19, finalY + 24);

  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Encargo Patronal INSS (8%): ${formatKz(entry.inssEmployer8)}  ·  Base Contributiva INSS: ${formatKz(entry.inssTaxableBase)}`,
    14,
    finalY + 38
  );

  // Signatures
  doc.setDrawColor(148, 163, 184);
  doc.line(20, finalY + 62, 92, finalY + 62);
  doc.line(118, finalY + 62, 190, finalY + 62);
  doc.setFontSize(8.5);
  doc.text('Pela Entidade Empregadora', 56, finalY + 67, { align: 'center' });
  doc.text('O(A) Trabalhador(a)', 154, finalY + 67, { align: 'center' });

  drawPdfFooters(doc, company);
  const safeName = entry.employeeName.replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`Recibo_Vencimento_${safeName}_${run.period}.pdf`);
}

export function exportSalesHistoryPdf(params: {
  company: CompanyProfile;
  invoices: Invoice[];
  startDate?: string;
  endDate?: string;
  branchLabel?: string;
}) {
  const { company, invoices, startDate, endDate, branchLabel = 'Todas as Filiais' } = params;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

  const periodStr =
    startDate && endDate
      ? `Período: ${formatDateAO(startDate)} a ${formatDateAO(endDate)}`
      : 'Todo o Histórico';

  let y = drawPdfHeader(
    doc,
    company,
    'HISTÓRICO DE VENDAS E FACTURAÇÃO',
    `${periodStr} · ${branchLabel}`
  );

  const validFiscal = invoices.filter(
    (i) => i.docType !== 'FP' && i.docType !== 'GR' && i.status !== 'ANULADA' && i.status !== 'RASCUNHO'
  );
  const totalBase = validFiscal.reduce(
    (s, i) => s + (i.docType === 'NC' ? -i.taxableBase : i.taxableBase),
    0
  );
  const totalIva = validFiscal.reduce(
    (s, i) => s + (i.docType === 'NC' ? -i.totalTax : i.totalTax),
    0
  );
  const totalPayable = validFiscal.reduce(
    (s, i) => s + (i.docType === 'NC' ? -i.totalPayable : i.totalPayable),
    0
  );
  const totalPaid = validFiscal.reduce(
    (s, i) => s + (i.docType === 'NC' ? -i.paidAmount : i.paidAmount),
    0
  );

  y = drawSummaryBox(doc, y, [
    { label: 'Documentos Listados', value: `${invoices.length} doc.` },
    { label: 'Base Tributável Líq.', value: formatKz(totalBase) },
    { label: 'IVA Liquidado', value: formatKz(totalIva) },
    { label: 'Total Facturado', value: formatKz(totalPayable) },
    { label: 'Total Recebido', value: formatKz(totalPaid) },
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14, bottom: 18 },
    theme: 'grid',
    styles: {
      fontSize: 7.5,
      cellPadding: 2.2,
      textColor: SLATE_TEXT,
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    headStyles: { fillColor: WINE_DARK, textColor: [255, 255, 255], fontStyle: 'bold' },
    columnStyles: {
      5: { halign: 'right' },
      6: { halign: 'right' },
      7: { halign: 'right', fontStyle: 'bold' },
      8: { halign: 'right' },
    },
    head: [
      [
        'Documento',
        'Data / Hora',
        'Cliente / NIF',
        'Filial',
        'Vendedor',
        'Base (Kz)',
        'IVA (Kz)',
        'Total (Kz)',
        'Pago (Kz)',
        'Estado',
      ],
    ],
    body: invoices.map((inv) => {
      const snap = inv.clientSnapshot ?? { name: 'Consumidor Final', nif: '999999999' };
      return [
        inv.fullNumber || '—',
        formatDocumentDateTimeAO(inv.issueDate, inv.createdAt),
        `${snap.name || 'Consumidor Final'}\nNIF: ${snap.nif || '999999999'}`,
        inv.branchName || 'Sede',
        inv.sellerName || '—',
        formatNumber(Number(inv.taxableBase) || 0),
        formatNumber(Number(inv.totalTax) || 0),
        formatNumber(Number(inv.totalPayable) || 0),
        formatNumber(Number(inv.paidAmount) || 0),
        inv.status || 'EMITIDA',
      ];
    }),
  });

  drawPdfFooters(doc, company);
  doc.save(`Historico_Vendas_${company.nif}_${formatFilenameTimestamp()}.pdf`);
}

export function exportPurchaseHistoryPdf(params: {
  company: CompanyProfile;
  stockMovements: StockMovement[];
  financialTransactions: FinancialTransaction[];
  suppliers: Supplier[];
  startDate?: string;
  endDate?: string;
}) {
  const { company, stockMovements, financialTransactions, suppliers, startDate, endDate } =
    params;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

  const periodStr =
    startDate && endDate
      ? `Período: ${formatDateAO(startDate)} a ${formatDateAO(endDate)}`
      : 'Todo o Histórico';

  let y = drawPdfHeader(
    doc,
    company,
    'HISTÓRICO DE COMPRAS E FORNECEDORES',
    `${periodStr} · Entradas de Mercadoria & Pagamentos`
  );

  const stockPurchases = stockMovements.filter((m) => m.type === 'ENTRADA');
  const supplierPayments = financialTransactions.filter(
    (t) => t.type === 'DESPESA' && t.category === 'FORNECEDORES'
  );

  const totalStockPurchased = stockPurchases.reduce(
    (s, m) => s + Math.abs(m.quantityDelta) * (m.unitCost || 0),
    0
  );
  const totalFinPaid = supplierPayments
    .filter((t) => t.status === 'PAGO')
    .reduce((s, t) => s + t.amount, 0);
  const totalFinPending = supplierPayments
    .filter((t) => t.status === 'PENDENTE')
    .reduce((s, t) => s + t.amount, 0);

  y = drawSummaryBox(doc, y, [
    { label: 'Fornecedores Registados', value: `${suppliers.length}` },
    { label: 'Compras de Stock (Entradas)', value: `${stockPurchases.length} reg.` },
    { label: 'Custo Total em Stock', value: formatKz(totalStockPurchased) },
    { label: 'Pagamentos Liquidados', value: formatKz(totalFinPaid) },
    { label: 'Compras por Pagar', value: formatKz(totalFinPending) },
  ]);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...WINE_DARK);
  doc.text('1. Registos de Entradas / Compras de Mercadoria em Stock', 14, y + 2);

  autoTable(doc, {
    startY: y + 5,
    margin: { left: 14, right: 14, bottom: 18 },
    theme: 'grid',
    styles: { fontSize: 7.8, cellPadding: 2.2, textColor: SLATE_TEXT },
    headStyles: { fillColor: WINE_DARK, textColor: [255, 255, 255], fontStyle: 'bold' },
    columnStyles: {
      4: { halign: 'right' },
      5: { halign: 'right' },
      6: { halign: 'right', fontStyle: 'bold' },
    },
    head: [['Data', 'Ref. / Guia / Fatura', 'Artigo', 'Fornecedor / Filial', 'Qtd.', 'Custo Unit.', 'Total Compra (Kz)']],
    body:
      stockPurchases.length > 0
        ? stockPurchases.map((m) => {
            const qty = Math.abs(m.quantityDelta);
            const unitCost = m.unitCost || 0;
            return [
              formatDateAO(m.date),
              m.reference,
              `${m.productCode} — ${m.productName}`,
              `${m.supplierName || 'Compra Directa'}\n${m.branchName || 'Armazém Central'}`,
              formatNumber(qty, 0),
              formatNumber(unitCost),
              formatNumber(qty * unitCost),
            ];
          })
        : [['—', 'Sem entradas de stock registadas no período', '—', '—', '0', '0,00', '0,00']],
  });

  const afterTable1 =
    (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 35;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...WINE_DARK);
  doc.text('2. Lançamentos Financeiros de Compras a Fornecedores', 14, afterTable1 + 9);

  autoTable(doc, {
    startY: afterTable1 + 12,
    margin: { left: 14, right: 14, bottom: 18 },
    theme: 'grid',
    styles: { fontSize: 7.8, cellPadding: 2.2, textColor: SLATE_TEXT },
    headStyles: { fillColor: WINE_PRIMARY, textColor: [255, 255, 255], fontStyle: 'bold' },
    columnStyles: { 4: { halign: 'right', fontStyle: 'bold' } },
    head: [['Data', 'Descrição', 'Fornecedor', 'Conta / Referência', 'Valor (Kz)', 'Estado']],
    body:
      supplierPayments.length > 0
        ? supplierPayments.map((t) => [
            formatDateAO(t.date),
            t.description,
            t.entityName || '—',
            `${t.accountName} · ${t.reference}`,
            formatNumber(t.amount),
            t.status === 'PAGO' ? 'Pago' : 'Pendente',
          ])
        : [['—', 'Sem pagamentos a fornecedores registados no período', '—', '—', '0,00', '—']],
  });

  drawPdfFooters(doc, company);
  doc.save(`Historico_Compras_${company.nif}_${getTodayISO()}.pdf`);
}

export function exportExecutiveReportPdf(params: {
  company: CompanyProfile;
  invoices: Invoice[];
  products: Product[];
  financialTransactions: FinancialTransaction[];
  payrollRuns: PayrollRun[];
  startDate?: string;
  endDate?: string;
}) {
  const { company, invoices, products, financialTransactions, payrollRuns, startDate, endDate } =
    params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const periodStr =
    startDate && endDate
      ? `Período: ${formatDateAO(startDate)} a ${formatDateAO(endDate)}`
      : 'Relatório Geral Consolidado';

  let y = drawPdfHeader(
    doc,
    company,
    'RELATÓRIO EXECUTIVO DE GESTÃO',
    periodStr
  );

  const fiscal = invoices.filter(
    (i) => i.docType !== 'FP' && i.docType !== 'GR' && i.status !== 'ANULADA' && i.status !== 'RASCUNHO'
  );
  const totalSales = fiscal.reduce(
    (s, i) => s + (i.docType === 'NC' ? -i.totalPayable : i.totalPayable),
    0
  );
  const totalIva = fiscal.reduce(
    (s, i) => s + (i.docType === 'NC' ? -i.totalTax : i.totalTax),
    0
  );
  const totalReceivable = fiscal
    .filter((i) => i.docType === 'FT' || i.docType === 'ND')
    .reduce((s, i) => s + Math.max(0, i.totalPayable - i.paidAmount), 0);

  const paidInflows = financialTransactions
    .filter((t) => t.type === 'RECEITA' && t.status === 'PAGO')
    .reduce((s, t) => s + t.amount, 0);
  const paidOutflows = financialTransactions
    .filter((t) => t.type === 'DESPESA' && t.status === 'PAGO')
    .reduce((s, t) => s + t.amount, 0);

  const trackedProducts = products.filter((p) => p.type === 'P' || p.trackStock);
  const stockCost = trackedProducts.reduce(
    (s, p) => s + p.stockQuantity * (p.costPrice || 0),
    0
  );
  const stockRetail = trackedProducts.reduce((s, p) => s + p.stockQuantity * p.unitPrice, 0);

  const latestPayroll = payrollRuns[0];

  y = drawSummaryBox(doc, y, [
    { label: 'Volume de Vendas', value: formatKz(totalSales) },
    { label: 'Entradas Tesouraria', value: formatKz(paidInflows) },
    { label: 'Saídas Tesouraria', value: formatKz(paidOutflows) },
    { label: 'Stock (Custo)', value: formatKz(stockCost) },
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    theme: 'grid',
    styles: { fontSize: 8.8, cellPadding: 2.8, textColor: SLATE_TEXT },
    headStyles: { fillColor: WINE_DARK, textColor: [255, 255, 255], fontStyle: 'bold' },
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
    head: [['Indicador Consolidado da Empresa', 'Valor / Posição']],
    body: [
      ['Facturação Bruta (Documentos Fiscais)', formatKz(totalSales)],
      ['IVA Liquidado a Declarar (AGT)', formatKz(totalIva)],
      ['Contas a Receber de Clientes (Em Aberto)', formatKz(totalReceivable)],
      ['Receitas Pagas em Caixa / Bancos', formatKz(paidInflows)],
      ['Despesas Liquidadas no Período', formatKz(paidOutflows)],
      ['Resultado Líquido de Fluxo de Caixa', formatKz(paidInflows - paidOutflows)],
      ['Valorização de Stock a Preço de Custo', formatKz(stockCost)],
      ['Potencial de Venda do Stock em Armazém', formatKz(stockRetail)],
      [
        'Última Folha Salarial Processada',
        latestPayroll
          ? `${latestPayroll.periodLabel} — Líquido: ${formatKz(latestPayroll.totalNet)}`
          : 'Sem folhas processadas',
      ],
      [
        'Obrigações Sociais da Folha (INSS 11% + IRT)',
        latestPayroll
          ? formatKz(
              latestPayroll.totalInssEmployee +
                latestPayroll.totalInssEmployer +
                latestPayroll.totalIrt
            )
          : '0,00 Kz',
      ],
    ],
  });

  const afterMain =
    (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 150;

  // Expenses by category breakdown
  const catTotals = new Map<string, number>();
  for (const t of financialTransactions) {
    if (t.type !== 'DESPESA' || t.status !== 'PAGO') continue;
    catTotals.set(t.category, (catTotals.get(t.category) || 0) + t.amount);
  }
  const catRows = Array.from(catTotals.entries()).sort((a, b) => b[1] - a[1]);

  if (catRows.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...WINE_DARK);
    doc.text('Discriminação de Despesas Liquidadas por Categoria', 14, afterMain + 10);

    autoTable(doc, {
      startY: afterMain + 13,
      margin: { left: 14, right: 14, bottom: 18 },
      theme: 'grid',
      styles: { fontSize: 8.5, cellPadding: 2.5, textColor: SLATE_TEXT },
      headStyles: { fillColor: WINE_PRIMARY, textColor: [255, 255, 255], fontStyle: 'bold' },
      columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
      head: [['Categoria de Despesa', 'Montante Pago (Kz)']],
      body: catRows.map(([cat, amt]) => [cat.replace(/_/g, ' '), formatKz(amt)]),
    });
  }

  drawPdfFooters(doc, company);
  doc.save(`Relatorio_Executivo_${company.nif}_${formatFilenameTimestamp()}.pdf`);
}

export function exportInvoicePdf(
  company: CompanyProfile,
  invoice: Invoice,
  copyLabel = 'Original'
) {
  const generatedAt = new Date();
  const emissionDateTime = formatDocumentDateTimeAO(invoice.issueDate, invoice.createdAt);
  const generatedDateTime = formatNowDateTimeAO(generatedAt);
  const docInfo = DOC_TYPE_INFO[invoice.docType] ?? DOC_TYPE_INFO.FT;
  const regimeInfo = TAX_REGIMES.find((t) => t.value === company.taxRegime);
  const snap = invoice.clientSnapshot ?? {
    name: 'Consumidor Final',
    nif: '999999999',
    address: '',
    city: company.province || 'Luanda',
    province: company.province || 'Luanda',
    phone: '',
  };
  const safeClientName = snap.name || 'Consumidor Final';
  const safeClientNif = snap.nif || '999999999';
  const safeLines = Array.isArray(invoice.lines) ? invoice.lines : [];

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  let y = drawPdfHeader(
    doc,
    company,
    `${docInfo.name.toUpperCase()} · ${invoice.fullNumber || ''}`,
    `${copyLabel} · Moeda: AOA (Kwanzas)`
  );

  // Cancelled Banner
  if (invoice.status === 'ANULADA') {
    doc.setFillColor(254, 242, 242);
    doc.setDrawColor(239, 68, 68);
    doc.roundedRect(14, y, pageWidth - 28, 8, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(185, 28, 28);
    doc.text(
      `DOCUMENTO FISCALMENTE ANULADO — ${invoice.reason || 'Sem valor comercial'}`,
      pageWidth / 2,
      y + 5.2,
      { align: 'center' }
    );
    y += 12;
  }

  // Client + Document Metadata Card
  const cardH = invoice.referenceDocNumber ? 35 : 30;
  doc.setFillColor(...LIGHT_BG);
  doc.setDrawColor(...BORDER_ROSE);
  doc.roundedRect(14, y, pageWidth - 28, cardH, 2, 2, 'FD');
  doc.line(108, y + 3, 108, y + cardH - 3);

  // Left: Client Details
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(...WINE_PRIMARY);
  doc.text('EXMO.(S) SR.(S) / CLIENTE', 18, y + 6);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(31, 18, 22);
  doc.text(safeClientName, 18, y + 11.8, { maxWidth: 86 });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...SLATE_TEXT);
  doc.text(`NIF: ${safeClientNif}`, 18, y + 17.2);
  const clientAddressLine = [
    snap.address,
    [snap.city, snap.province].filter(Boolean).join(', '),
  ]
    .filter(Boolean)
    .join(' · ');
  if (clientAddressLine) {
    doc.text(clientAddressLine, 18, y + 22, { maxWidth: 86 });
  }
  if (snap.phone) {
    doc.text(`Tel: ${snap.phone}`, 18, y + 27);
  }

  // Right: Emission Date & Time (HH:mm:ss) + Metadata
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(...WINE_PRIMARY);
  doc.text('DATA E HORA DE EMISSÃO', 112, y + 6);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(31, 18, 22);
  doc.text(emissionDateTime, 112, y + 11);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(100, 116, 139);
  doc.text('VENCIMENTO', 158, y + 6);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(31, 18, 22);
  doc.text(formatDateAO(invoice.dueDate), 158, y + 11);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(100, 116, 139);
  doc.text('MEIO DE PAGAMENTO', 112, y + 17.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(31, 18, 22);
  doc.text(getPaymentMethodLabel(invoice.paymentMethod), 112, y + 22);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(100, 116, 139);
  doc.text('OPERADOR / FILIAL', 158, y + 17.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(31, 18, 22);
  doc.text(`${invoice.sellerName || 'Sede'}`, 158, y + 22, { maxWidth: 35 });

  if (invoice.referenceDocNumber) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(...SLATE_TEXT);
    doc.text(
      `Doc. Origem: ${invoice.referenceDocNumber}${invoice.reason ? ` — ${invoice.reason}` : ''}`,
      112,
      y + 30.5,
      { maxWidth: 82 }
    );
  }

  y += cardH + 5;

  // Optional Transport Info (GR)
  if (invoice.transportInfo) {
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...BORDER_ROSE);
    doc.roundedRect(14, y, pageWidth - 28, 12, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(...SLATE_TEXT);
    doc.text(
      `Carga: ${invoice.transportInfo.origin}   |   Descarga: ${invoice.transportInfo.destination}`,
      18,
      y + 5
    );
    doc.text(
      `Viatura: ${invoice.transportInfo.vehiclePlate || '—'}   |   Motorista: ${invoice.transportInfo.driverName || '—'}`,
      18,
      y + 9.5
    );
    y += 16;
  }

  // Items Table
  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14, bottom: 20 },
    theme: 'grid',
    styles: {
      fontSize: 8,
      cellPadding: 2.4,
      textColor: SLATE_TEXT,
      lineColor: BORDER_ROSE,
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: WINE_DARK,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.8,
    },
    columnStyles: {
      0: { cellWidth: 18 },
      2: { halign: 'right', cellWidth: 14 },
      3: { cellWidth: 12 },
      4: { halign: 'right', cellWidth: 24 },
      5: { halign: 'right', cellWidth: 14 },
      6: { halign: 'right', cellWidth: 14 },
      7: { halign: 'right', fontStyle: 'bold', cellWidth: 26 },
    },
    head: [['Cód.', 'Descrição', 'Qtd.', 'Un.', 'Preço Unit.', 'Desc.', 'IVA', 'Total (Kz)']],
    body: safeLines.map((line) => [
      line.code || 'ART',
      line.taxRate === 0 && line.exemptionCode
        ? `${line.description || ''}\n(Isento: ${line.exemptionCode})`
        : line.description || '',
      formatNumber(Number(line.quantity) || 0, 2),
      line.unit || 'UN',
      formatNumber(Number(line.unitPrice) || 0),
      (Number(line.discountPercent) || 0) > 0 ? `${line.discountPercent}%` : '—',
      `${Number(line.taxRate) || 0}%`,
      formatNumber(Number(line.total) || 0),
    ]),
  });

  let afterItemsY =
    (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 40;
  afterItemsY += 6;

  // Ensure enough room for tax summary + totals + footer
  if (afterItemsY > pageHeight - 90) {
    doc.addPage();
    afterItemsY = 20;
  }

  // Tax Summary calculation
  const taxMap = new Map<
    string,
    { rate: number; exemptionCode?: string; base: number; tax: number }
  >();
  for (const l of safeLines) {
    const rate = Number(l.taxRate) || 0;
    const key = `${rate}-${l.exemptionCode || ''}`;
    const existing = taxMap.get(key) ?? {
      rate,
      exemptionCode: l.exemptionCode,
      base: 0,
      tax: 0,
    };
    existing.base += Number(l.taxableBase) || 0;
    existing.tax += Number(l.taxAmount) || 0;
    taxMap.set(key, existing);
  }
  const taxRows = Array.from(taxMap.values()).map((t) => {
    const reasonObj = AGT_EXEMPTION_REASONS.find((r) => r.code === t.exemptionCode);
    return [
      `${t.rate}%`,
      formatNumber(t.base),
      formatNumber(t.tax),
      t.rate === 0 ? reasonObj?.label || t.exemptionCode || 'Isento' : 'Liquidação Normal',
    ];
  });

  // Left: Tax Breakdown Table (width ~102mm)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...WINE_DARK);
  doc.text('Quadro Resumo de Impostos (IVA)', 14, afterItemsY);

  autoTable(doc, {
    startY: afterItemsY + 2.5,
    margin: { left: 14, right: 94, bottom: 20 },
    theme: 'grid',
    styles: { fontSize: 7.4, cellPadding: 1.8, textColor: SLATE_TEXT, lineColor: BORDER_ROSE },
    headStyles: { fillColor: WINE_PRIMARY, textColor: [255, 255, 255], fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 13 },
      1: { halign: 'right', cellWidth: 23 },
      2: { halign: 'right', cellWidth: 22 },
    },
    head: [['Taxa', 'Incidência', 'IVA (Kz)', 'Motivo / Isenção']],
    body: taxRows,
  });

  const afterTaxY =
    (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ??
    afterItemsY + 24;

  // Right: Totals Box
  const totalsX = 122;
  const totalsW = pageWidth - 14 - totalsX;
  const totalsRows: [string, string][] = [
    ['Total Ilíquido', formatKz(invoice.subtotalGross)],
    ['Descontos', formatKz(invoice.totalDiscount)],
    ['Total Incidência', formatKz(invoice.taxableBase)],
    ['Total IVA', formatKz(invoice.totalTax)],
  ];
  if (invoice.withholdingTaxAmount > 0) {
    totalsRows.push([
      `Retenção (${invoice.withholdingTaxRate}%)`,
      `- ${formatKz(invoice.withholdingTaxAmount)}`,
    ]);
  }

  let ty = afterItemsY + 2.5;
  doc.setFontSize(8);
  for (const [label, val] of totalsRows) {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(label, totalsX, ty + 3);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(31, 18, 22);
    doc.text(val, pageWidth - 14, ty + 3, { align: 'right' });
    ty += 5.5;
  }

  // Highlighted Total Payable Bar
  doc.setFillColor(253, 242, 245);
  doc.setDrawColor(...WINE_PRIMARY);
  doc.roundedRect(totalsX - 2, ty + 1, totalsW + 2, 11, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...WINE_DARK);
  doc.text('TOTAL A PAGAR', totalsX + 1, ty + 7.8);
  doc.setFontSize(10.5);
  doc.setTextColor(...WINE_PRIMARY);
  doc.text(formatKz(invoice.totalPayable), pageWidth - 16, ty + 7.8, { align: 'right' });
  ty += 15;

  if (invoice.paidAmount > 0 && invoice.docType === 'FT') {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(4, 120, 87);
    doc.text('Valor Liquidado', totalsX, ty + 2);
    doc.text(formatKz(invoice.paidAmount), pageWidth - 14, ty + 2, { align: 'right' });
    ty += 6;
  }

  // Bank Details (Left under tax table)
  let leftEndY = afterTaxY + 4;
  if (company.iban) {
    doc.setFillColor(...LIGHT_BG);
    doc.setDrawColor(...BORDER_ROSE);
    doc.roundedRect(14, leftEndY, 102, 16, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...WINE_DARK);
    doc.text('Coordenadas Bancárias para Pagamento', 17, leftEndY + 5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(...SLATE_TEXT);
    doc.text(company.bankName || 'Banco Comercial', 17, leftEndY + 9.5);
    doc.setFont('helvetica', 'bold');
    doc.text(`IBAN: ${company.iban}`, 17, leftEndY + 13.8);
    leftEndY += 20;
  }

  let blockY = Math.max(leftEndY, ty) + 4;
  if (blockY > pageHeight - 44) {
    doc.addPage();
    blockY = 20;
  }

  // Amount in words
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(31, 18, 22);
  doc.text('Por extenso:', 14, blockY);
  doc.setFont('helvetica', 'normal');
  doc.text(`${amountInWordsKz(invoice.totalPayable)}.`, 34, blockY, { maxWidth: pageWidth - 48 });
  blockY += 6;

  if (invoice.notes) {
    doc.setFont('helvetica', 'bold');
    doc.text('Observações:', 14, blockY);
    doc.setFont('helvetica', 'normal');
    doc.text(invoice.notes, 35, blockY, { maxWidth: pageWidth - 49 });
    blockY += 7;
  }

  // Registration & AGT Validation Strip (explicitly records Client Name + Date/Time HH:mm:ss)
  doc.setFillColor(...LIGHT_BG);
  doc.setDrawColor(...BORDER_ROSE);
  doc.roundedRect(14, blockY + 2, pageWidth - 28, 22, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...WINE_DARK);
  const agtLine = docInfo.isFiscal
    ? `${invoice.hashCode}-Processado por programa validado n.º ${company.agtCertificateNumber || '000/AGT/2026'} — BA FACTURA`
    : invoice.docType === 'GR'
    ? 'Guia de Remessa válida para acompanhamento de mercadorias em trânsito (não serve de fatura).'
    : 'Este documento não serve de fatura nem confere direito à dedução de IVA.';
  doc.text(agtLine, 18, blockY + 8, { maxWidth: pageWidth - 36 });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(...SLATE_TEXT);
  doc.text(
    `Registo PDF — Cliente: ${safeClientName} (NIF ${safeClientNif})`,
    18,
    blockY + 13.5,
    { maxWidth: pageWidth - 36 }
  );
  doc.text(
    `Emissão: ${emissionDateTime}   |   PDF gerado em: ${generatedDateTime}${regimeInfo ? `   |   ${regimeInfo.label}` : ''}`,
    18,
    blockY + 18.8,
    { maxWidth: pageWidth - 36 }
  );

  drawPdfFooters(doc, company, {
    clientName: safeClientName,
    generatedAt,
  });

  const safeDocNum = sanitizeFilenamePart(invoice.fullNumber || 'DOC', 28);
  const safeClient = sanitizeFilenamePart(safeClientName, 32);
  doc.save(`${safeDocNum}_${safeClient}_${formatFilenameTimestamp(generatedAt)}.pdf`);
}

export function exportReceiptPdf(
  company: CompanyProfile,
  receipt: Receipt,
  copyLabel = 'Original'
) {
  const generatedAt = new Date();
  const emissionDateTime = formatDocumentDateTimeAO(receipt.issueDate, receipt.createdAt);
  const generatedDateTime = formatNowDateTimeAO(generatedAt);
  const safeClientName = receipt.clientName || 'Consumidor Final';
  const safeClientNif = receipt.clientNif || '999999999';

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  let y = drawPdfHeader(
    doc,
    company,
    `RECIBO · ${receipt.fullNumber || ''}`,
    `${copyLabel} · Documento de Quitação · Moeda: AOA`
  );

  // Client & Receipt Metadata Card
  doc.setFillColor(...LIGHT_BG);
  doc.setDrawColor(...BORDER_ROSE);
  doc.roundedRect(14, y, pageWidth - 28, 30, 2, 2, 'FD');
  doc.line(108, y + 3, 108, y + 27);

  // Left: Client Details
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...WINE_PRIMARY);
  doc.text('RECEBEMOS DE (CLIENTE)', 18, y + 6.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(31, 18, 22);
  doc.text(safeClientName, 18, y + 13.5, { maxWidth: 86 });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...SLATE_TEXT);
  doc.text(`NIF: ${safeClientNif}`, 18, y + 20);

  // Right: Emission Date & Time (HH:mm:ss) + Payment Details
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...WINE_PRIMARY);
  doc.text('DATA E HORA DE EMISSÃO', 112, y + 6.5);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(31, 18, 22);
  doc.text(emissionDateTime, 112, y + 12);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('MEIO DE PAGAMENTO', 112, y + 18.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(31, 18, 22);
  doc.text(getPaymentMethodLabel(receipt.paymentMethod), 112, y + 23.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('REFERÊNCIA / BORDERÔ', 158, y + 18.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(31, 18, 22);
  doc.text(receipt.reference || '—', 158, y + 23.5, { maxWidth: 35 });

  y += 36;

  // Settled Invoice Table
  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    theme: 'grid',
    styles: { fontSize: 9, cellPadding: 3, textColor: SLATE_TEXT, lineColor: BORDER_ROSE },
    headStyles: { fillColor: WINE_DARK, textColor: [255, 255, 255], fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 40, fontStyle: 'bold', textColor: WINE_PRIMARY },
      2: { halign: 'right', fontStyle: 'bold', cellWidth: 42 },
    },
    head: [['Documento Liquidado', 'Descrição', 'Valor Recebido (Kz)']],
    body: [
      [
        receipt.invoiceFullNumber,
        `Liquidação total ou parcial referente ao documento ${receipt.invoiceFullNumber}`,
        formatKz(receipt.amount),
      ],
    ],
  });

  const afterTableY =
    (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 28;

  // Highlighted Total Received Box
  const summaryH = receipt.notes ? 28 : 22;
  doc.setFillColor(253, 242, 245);
  doc.setDrawColor(...WINE_PRIMARY);
  doc.roundedRect(14, afterTableY + 8, pageWidth - 28, summaryH, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...WINE_DARK);
  doc.text('TOTAL RECEBIDO:', 19, afterTableY + 16);

  doc.setFontSize(14);
  doc.setTextColor(...WINE_PRIMARY);
  doc.text(formatKz(receipt.amount), pageWidth - 19, afterTableY + 16.5, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(31, 18, 22);
  doc.text(
    `Importância por extenso: ${amountInWordsKz(receipt.amount)}.`,
    19,
    afterTableY + 24,
    { maxWidth: pageWidth - 38 }
  );

  if (receipt.notes) {
    doc.setFontSize(8);
    doc.setTextColor(...SLATE_TEXT);
    doc.text(`Observações: ${receipt.notes}`, 19, afterTableY + 31, {
      maxWidth: pageWidth - 38,
    });
  }

  // Registration Box (explicitly records Client Name + Date/Time HH:mm:ss)
  const regY = afterTableY + summaryH + 16;
  doc.setFillColor(...LIGHT_BG);
  doc.setDrawColor(...BORDER_ROSE);
  doc.roundedRect(14, regY, pageWidth - 28, 20, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...WINE_DARK);
  doc.text(
    `Processado por programa validado n.º ${company.agtCertificateNumber || '000/AGT/2026'} — BA FACTURA`,
    18,
    regY + 6
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...SLATE_TEXT);
  doc.text(
    `Registo PDF — Cliente: ${safeClientName} (NIF ${safeClientNif})`,
    18,
    regY + 11.5,
    { maxWidth: pageWidth - 36 }
  );
  doc.text(
    `Emissão do Recibo: ${emissionDateTime}   |   PDF gerado em: ${generatedDateTime}`,
    18,
    regY + 16.5,
    { maxWidth: pageWidth - 36 }
  );

  // Signature Area
  const sigY = regY + 42;
  doc.setDrawColor(148, 163, 184);
  doc.line(pageWidth - 82, sigY, pageWidth - 18, sigY);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Assinatura e Carimbo', pageWidth - 50, sigY + 5, { align: 'center' });

  doc.setFontSize(8);
  doc.text(
    'Recibo emitido para efeitos de quitação financeira nos termos da lei angolana.',
    14,
    sigY + 5
  );

  drawPdfFooters(doc, company, {
    clientName: safeClientName,
    generatedAt,
  });

  const safeDocNum = sanitizeFilenamePart(receipt.fullNumber || 'RC', 28);
  const safeClient = sanitizeFilenamePart(safeClientName, 32);
  doc.save(`Recibo_${safeDocNum}_${safeClient}_${formatFilenameTimestamp(generatedAt)}.pdf`);
}

export function exportPurchasePdf(
  company: CompanyProfile,
  purchase: Purchase
) {
  const generatedAt = new Date();
  const emissionDateTime = formatDocumentDateTimeAO(purchase.issueDate, purchase.createdAt);
  const generatedDateTime = formatNowDateTimeAO(generatedAt);
  const safeSupplierName = purchase.supplierName || 'Fornecedor Diversos';
  const safeItems = Array.isArray(purchase.items) ? purchase.items : [];

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  let y = drawPdfHeader(
    doc,
    company,
    `NOTA DE COMPRA & ENTRADA · ${purchase.fullNumber}`,
    `Reposição de Stock · Moeda: AOA (Kwanzas)`
  );

  if (purchase.status === 'ANULADA') {
    doc.setFillColor(254, 242, 242);
    doc.setDrawColor(239, 68, 68);
    doc.roundedRect(14, y, pageWidth - 28, 8, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(185, 28, 28);
    doc.text(
      `COMPRA ANULADA — ${purchase.cancelReason || 'Stock estornado'}`,
      pageWidth / 2,
      y + 5.2,
      { align: 'center' }
    );
    y += 12;
  }

  doc.setFillColor(...LIGHT_BG);
  doc.setDrawColor(...BORDER_ROSE);
  doc.roundedRect(14, y, pageWidth - 28, 30, 2, 2, 'FD');
  doc.line(108, y + 3, 108, y + 27);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(...WINE_PRIMARY);
  doc.text('FORNECEDOR / ORIGEM', 18, y + 6);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(31, 18, 22);
  doc.text(safeSupplierName, 18, y + 12, { maxWidth: 86 });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...SLATE_TEXT);
  doc.text(`NIF: ${purchase.supplierNif || '—'}`, 18, y + 17.5);
  doc.text(`Doc. Fornecedor: ${purchase.supplierDocNumber || '—'}`, 18, y + 22.5, {
    maxWidth: 86,
  });
  doc.text(`Armazém / Filial: ${purchase.branchName || 'Sede Principal'}`, 18, y + 27, {
    maxWidth: 86,
  });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(...WINE_PRIMARY);
  doc.text('DATA E HORA DE REGISTO', 112, y + 6);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(31, 18, 22);
  doc.text(emissionDateTime, 112, y + 11.2);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(100, 116, 139);
  doc.text('PAGAMENTO', 112, y + 17.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(31, 18, 22);
  doc.text(
    `${getPaymentMethodLabel(purchase.paymentMethod)} (${purchase.paymentStatus === 'PAGO' ? 'Pago' : 'Pendente'})`,
    112,
    y + 22.5,
    { maxWidth: 44 }
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(100, 116, 139);
  doc.text('OPERADOR', 158, y + 17.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(31, 18, 22);
  doc.text(purchase.operatorName || 'Operador', 158, y + 22.5, { maxWidth: 35 });

  y += 35;

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14, bottom: 20 },
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 2.4, textColor: SLATE_TEXT, lineColor: BORDER_ROSE },
    headStyles: { fillColor: WINE_DARK, textColor: [255, 255, 255], fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 20 },
      2: { halign: 'right', cellWidth: 16 },
      3: { cellWidth: 12 },
      4: { halign: 'right', cellWidth: 26 },
      5: { halign: 'right', cellWidth: 24 },
      6: { halign: 'right', fontStyle: 'bold', cellWidth: 28 },
    },
    head: [['Cód.', 'Artigo Recebido', 'Qtd.', 'Un.', 'Custo Unit.', 'Stock Ant. → Novo', 'Total (Kz)']],
    body: safeItems.map((item) => [
      item.productCode || 'ART',
      item.productName,
      formatNumber(item.quantity, 2),
      item.unit || 'UN',
      formatNumber(item.unitCost),
      `${formatNumber(item.previousStock, 0)} → ${formatNumber(item.newStock, 0)}`,
      formatNumber(item.totalCost),
    ]),
  });

  const afterItemsY =
    (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 36;

  doc.setFillColor(253, 242, 245);
  doc.setDrawColor(...WINE_PRIMARY);
  doc.roundedRect(14, afterItemsY + 6, pageWidth - 28, 16, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...WINE_DARK);
  doc.text('TOTAL DA COMPRA:', 18, afterItemsY + 15.5);
  doc.setFontSize(12);
  doc.setTextColor(...WINE_PRIMARY);
  doc.text(formatKz(purchase.totalAmount), pageWidth - 18, afterItemsY + 15.8, { align: 'right' });

  const notesY = afterItemsY + 28;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...SLATE_TEXT);
  doc.text(
    `Por extenso: ${amountInWordsKz(purchase.totalAmount)}.`,
    14,
    notesY,
    { maxWidth: pageWidth - 28 }
  );
  if (purchase.notes) {
    doc.text(`Observações: ${purchase.notes}`, 14, notesY + 5.5, { maxWidth: pageWidth - 28 });
  }

  doc.setFontSize(7.6);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Registo PDF — Operador: ${purchase.operatorName || 'Sistema'} · Emissão: ${emissionDateTime} · PDF gerado em: ${generatedDateTime}`,
    14,
    notesY + (purchase.notes ? 12 : 6),
    { maxWidth: pageWidth - 28 }
  );

  drawPdfFooters(doc, company, {
    clientName: safeSupplierName,
    generatedAt,
  });

  const safeNum = sanitizeFilenamePart(purchase.fullNumber || 'CP', 28);
  const safeSup = sanitizeFilenamePart(safeSupplierName, 32);
  doc.save(`Compra_${safeNum}_${safeSup}_${formatFilenameTimestamp(generatedAt)}.pdf`);
}
