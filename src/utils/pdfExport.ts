import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  CompanyProfile,
  FinancialTransaction,
  Invoice,
  PayrollEntry,
  PayrollRun,
  Product,
  StockMovement,
  Supplier,
} from '../types/billing';
import { amountInWordsKz, formatDateAO, formatKz, formatNumber, getTodayISO } from './formatters';

const WINE_DARK: [number, number, number] = [74, 11, 29];
const WINE_PRIMARY: [number, number, number] = [107, 18, 43];
const SLATE_TEXT: [number, number, number] = [45, 29, 34];
const LIGHT_BG: [number, number, number] = [250, 247, 248];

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

function drawPdfFooters(doc: jsPDF, company: CompanyProfile) {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const generatedLabel = `Emitido em ${formatDateAO(getTodayISO())} · BA FACTURA`;

  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.line(14, pageHeight - 12, pageWidth - 14, pageHeight - 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(`${company.name} · NIF ${company.nif}`, 14, pageHeight - 7);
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
        'Data',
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
    body: invoices.map((inv) => [
      inv.fullNumber,
      formatDateAO(inv.issueDate),
      `${inv.clientSnapshot.name}\nNIF: ${inv.clientSnapshot.nif}`,
      inv.branchName || 'Sede',
      inv.sellerName || '—',
      formatNumber(inv.taxableBase),
      formatNumber(inv.totalTax),
      formatNumber(inv.totalPayable),
      formatNumber(inv.paidAmount),
      inv.status,
    ]),
  });

  drawPdfFooters(doc, company);
  doc.save(`Historico_Vendas_${company.nif}_${getTodayISO()}.pdf`);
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
  doc.save(`Relatorio_Executivo_${company.nif}_${getTodayISO()}.pdf`);
}
