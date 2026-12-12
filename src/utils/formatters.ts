import type {
  CompanyProfile,
  Invoice,
  InvoiceDocType,
  InvoiceStatus,
  PaymentMethod,
  Receipt,
} from '../types/billing';

export function formatKz(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat('pt-AO', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
  return `${formatted} Kz`;
}

function threeDigitsToPt(n: number): string {
  const units = [
    '',
    'um',
    'dois',
    'três',
    'quatro',
    'cinco',
    'seis',
    'sete',
    'oito',
    'nove',
    'dez',
    'onze',
    'doze',
    'treze',
    'catorze',
    'quinze',
    'dezasseis',
    'dezassete',
    'dezoito',
    'dezanove',
  ];
  const tens = [
    '',
    '',
    'vinte',
    'trinta',
    'quarenta',
    'cinquenta',
    'sessenta',
    'setenta',
    'oitenta',
    'noventa',
  ];
  const hundreds = [
    '',
    'cento',
    'duzentos',
    'trezentos',
    'quatrocentos',
    'quinhentos',
    'seiscentos',
    'setecentos',
    'oitocentos',
    'novecentos',
  ];

  if (n === 0) return '';
  if (n === 100) return 'cem';

  const parts: string[] = [];
  const c = Math.floor(n / 100);
  const rem = n % 100;
  if (c > 0) parts.push(hundreds[c]);
  if (rem > 0) {
    if (rem < 20) {
      parts.push(units[rem]);
    } else {
      const t = Math.floor(rem / 10);
      const u = rem % 10;
      parts.push(u > 0 ? `${tens[t]} e ${units[u]}` : tens[t]);
    }
  }
  return parts.join(' e ');
}

function integerToPtWords(num: number): string {
  if (!Number.isFinite(num) || num <= 0) return 'zero';
  if (num > 999_999_999_999_999) {
    return new Intl.NumberFormat('pt-AO', { maximumFractionDigits: 0 }).format(num);
  }

  const scales = [
    { singular: '', plural: '' },
    { singular: 'mil', plural: 'mil' },
    { singular: 'milhão', plural: 'milhões' },
    { singular: 'mil milhões', plural: 'mil milhões' },
    { singular: 'bilião', plural: 'biliões' },
  ];

  const groups: number[] = [];
  let n = Math.floor(num);
  while (n > 0) {
    groups.push(n % 1000);
    n = Math.floor(n / 1000);
  }

  const parts: string[] = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    const val = groups[i];
    if (val === 0) continue;
    if (i === 1 && val === 1) {
      parts.push('mil');
    } else {
      const text = threeDigitsToPt(val);
      const scaleEntry = scales[i];
      const scale =
        i > 0 && scaleEntry
          ? ` ${val === 1 ? scaleEntry.singular : scaleEntry.plural}`
          : '';
      parts.push(`${text}${scale}`);
    }
  }

  if (parts.length > 1) {
    const last = parts[parts.length - 1];
    const lastGroup = groups[0];
    const sep = lastGroup > 0 && (lastGroup < 100 || lastGroup % 100 === 0) ? ' e ' : ', ';
    return parts.slice(0, -1).join(', ') + sep + last;
  }
  return parts[0] || '';
}

export function amountInWordsKz(amount: number): string {
  const safe = Math.max(0, Number.isFinite(amount) ? amount : 0);
  const rounded = Math.round(safe * 100);
  const intPart = Math.floor(rounded / 100);
  const cents = rounded % 100;

  const intWords = integerToPtWords(intPart);
  const currencyLabel = intPart === 1 ? 'Kwanza' : 'Kwanzas';
  const capitalized = intWords.charAt(0).toUpperCase() + intWords.slice(1);

  if (cents > 0) {
    const centsWords = integerToPtWords(cents);
    const centLabel = cents === 1 ? 'cêntimo' : 'cêntimos';
    return `${capitalized} ${currencyLabel} e ${centsWords} ${centLabel}`;
  }
  return `${capitalized} ${currencyLabel}`;
}

export function formatNumber(amount: number, decimals = 2): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('pt-AO', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safe);
}

export function formatDateAO(isoDate: string): string {
  if (!isoDate || typeof isoDate !== 'string') return '—';
  const parts = isoDate.split('T')[0].split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatTimeHMS(isoOrDate?: string | Date): string {
  let d: Date | null = null;
  if (isoOrDate instanceof Date) {
    d = isoOrDate;
  } else if (typeof isoOrDate === 'string' && (isoOrDate.includes('T') || isoOrDate.includes(':'))) {
    const parsed = new Date(isoOrDate);
    if (!Number.isNaN(parsed.getTime())) {
      d = parsed;
    }
  }
  const safe = d && !Number.isNaN(d.getTime()) ? d : new Date();
  const hh = String(safe.getHours()).padStart(2, '0');
  const mm = String(safe.getMinutes()).padStart(2, '0');
  const ss = String(safe.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export function formatDocumentDateTimeAO(issueDate: string, createdAt?: string): string {
  const datePart = issueDate ? formatDateAO(issueDate) : formatDateAO(getTodayISO());
  const timePart = formatTimeHMS(createdAt);
  return `${datePart} ${timePart}`;
}

export function formatNowDateTimeAO(date: Date = new Date()): string {
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}/${month}/${year} ${formatTimeHMS(date)}`;
}

export function formatFilenameTimestamp(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${year}${month}${day}_${hh}${mm}${ss}`;
}

export function sanitizeFilenamePart(text: string, maxLength = 36): string {
  const normalized = (text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, maxLength);
  return normalized || 'Cliente';
}

export function getTodayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDaysISO(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function validateAngolanNif(nif: string): { valid: boolean; message?: string } {
  const cleaned = nif.trim();
  if (!cleaned) {
    return { valid: false, message: 'O NIF é obrigatório.' };
  }
  if (cleaned === '999999999') {
    return { valid: true };
  }
  if (!/^[A-Za-z0-9]{9,14}$/.test(cleaned)) {
    return {
      valid: false,
      message: 'O NIF angolano deve conter entre 9 e 14 caracteres alfanuméricos.',
    };
  }
  return { valid: true };
}

export function computeHashCode(seed: string): string {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  let val = h >>> 0;
  for (let i = 0; i < 4; i++) {
    out += chars[val % chars.length];
    val = Math.floor(val / chars.length) ^ (h >>> (i * 5));
  }
  return out;
}

export function getStatusLabel(status: InvoiceStatus, docType?: InvoiceDocType): string {
  if (docType === 'FP' && status === 'EMITIDA') return 'Proposta Activa';
  switch (status) {
    case 'PAGA':
      return 'Paga';
    case 'PARCIAL':
      return 'Parcial';
    case 'EMITIDA':
      return 'Emitida';
    case 'VENCIDA':
      return 'Vencida';
    case 'ANULADA':
      return 'Anulada';
    case 'RASCUNHO':
      return 'Rascunho';
    default:
      return String(status || 'Emitida');
  }
}

export function getPaymentMethodLabel(method: PaymentMethod): string {
  switch (method) {
    case 'TRANSFERENCIA':
      return 'Transferência Bancária';
    case 'MULTICAIXA':
      return 'Multicaixa Express';
    case 'TPA':
      return 'TPA / Cartão';
    case 'NUMERARIO':
      return 'Numerário (Kz)';
    case 'CHEQUE':
      return 'Cheque';
    default:
      return 'Transferência Bancária';
  }
}

export function generateDeterministicQrMatrix(payload: string, size = 21): boolean[][] {
  const matrix: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const placeFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        matrix[r0 + r][c0 + c] = isBorder || isInner;
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    matrix[6][i] = i % 2 === 0;
    matrix[i][6] = i % 2 === 0;
  }

  // Deterministic pseudo-hash fill for data area
  let seed = 0x811c9dc5;
  for (let i = 0; i < payload.length; i++) {
    seed ^= payload.charCodeAt(i);
    seed = Math.imul(seed, 0x01000193);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inTopLeft = r < 8 && c < 8;
      const inTopRight = r < 8 && c >= size - 8;
      const inBottomLeft = r >= size - 8 && c < 8;
      const isTiming = r === 6 || c === 6;
      if (inTopLeft || inTopRight || inBottomLeft || isTiming) continue;

      seed ^= (r * 31 + c * 17 + 7) >>> 0;
      seed = Math.imul(seed, 1664525) + 1013904223;
      matrix[r][c] = ((seed >>> 24) & 1) === 1;
    }
  }

  return matrix;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function generateSaftAoXml(
  company: CompanyProfile,
  invoices: Invoice[],
  startDate: string,
  endDate: string,
  receipts: Receipt[] = []
): string {
  const fiscalInvoices = invoices.filter(
    (inv) =>
      inv.companyId === company.id &&
      inv.docType !== 'FP' &&
      inv.docType !== 'GR' &&
      inv.status !== 'RASCUNHO' &&
      inv.issueDate >= startDate &&
      inv.issueDate <= endDate
  );

  const periodReceipts = receipts.filter(
    (rc) =>
      rc.companyId === company.id &&
      rc.issueDate >= startDate &&
      rc.issueDate <= endDate
  );

  const uniqueClients = new Map<string, Invoice['clientSnapshot'] & { id: string }>();
  const uniqueProducts = new Map<
    string,
    { code: string; description: string; type: string; unit: string }
  >();

  let totalDebit = 0;
  let totalCredit = 0;

  for (const inv of fiscalInvoices) {
    const snap = inv.clientSnapshot ?? {
      name: 'Consumidor Final',
      nif: '999999999',
      address: '',
      province: company.province || 'Luanda',
      city: company.municipality || 'Luanda',
    };
    if (!uniqueClients.has(inv.clientId)) {
      uniqueClients.set(inv.clientId, { id: inv.clientId, ...snap });
    }
    for (const line of inv.lines || []) {
      if (!uniqueProducts.has(line.code)) {
        uniqueProducts.set(line.code, {
          code: line.code || 'ART',
          description: line.description || 'Artigo',
          type: line.type || 'P',
          unit: line.unit || 'UN',
        });
      }
    }
    if (inv.status !== 'ANULADA') {
      const base = Number(inv.taxableBase) || 0;
      if (inv.docType === 'NC') {
        totalDebit += base;
      } else {
        totalCredit += base;
      }
    }
  }

  const fiscalYear = startDate.slice(0, 4) || String(new Date().getFullYear());
  const dateCreated = getTodayISO();

  const customersXml = Array.from(uniqueClients.values())
    .map(
      (c) => `      <Customer>
        <CustomerID>${escapeXml(c.id)}</CustomerID>
        <AccountID>Desconhecido</AccountID>
        <CustomerTaxID>${escapeXml(c.nif || '999999999')}</CustomerTaxID>
        <CompanyName>${escapeXml(c.name)}</CompanyName>
        <BillingAddress>
          <AddressDetail>${escapeXml(c.address || 'Luanda')}</AddressDetail>
          <City>${escapeXml(c.city || c.province || 'Luanda')}</City>
          <Country>AO</Country>
        </BillingAddress>
        <SelfBillingIndicator>0</SelfBillingIndicator>
      </Customer>`
    )
    .join('\n');

  const productsXml = Array.from(uniqueProducts.values())
    .map(
      (p) => `      <Product>
        <ProductType>${escapeXml(p.type)}</ProductType>
        <ProductCode>${escapeXml(p.code)}</ProductCode>
        <ProductDescription>${escapeXml(p.description)}</ProductDescription>
        <ProductNumberCode>${escapeXml(p.code)}</ProductNumberCode>
      </Product>`
    )
    .join('\n');

  const invoicesXml = fiscalInvoices
    .map((inv) => {
      const invStatus = inv.status === 'ANULADA' ? 'A' : 'N';
      const linesXml = inv.lines
        .map(
          (l, idx) => `          <Line>
            <LineNumber>${idx + 1}</LineNumber>
            <ProductCode>${escapeXml(l.code)}</ProductCode>
            <ProductDescription>${escapeXml(l.description)}</ProductDescription>
            <Quantity>${l.quantity.toFixed(2)}</Quantity>
            <UnitOfMeasure>${escapeXml(l.unit)}</UnitOfMeasure>
            <UnitPrice>${l.unitPrice.toFixed(2)}</UnitPrice>
            <TaxPointDate>${inv.issueDate}</TaxPointDate>
            <Description>${escapeXml(l.description)}</Description>
            ${
              inv.docType === 'NC'
                ? `<DebitAmount>${l.taxableBase.toFixed(2)}</DebitAmount>`
                : `<CreditAmount>${l.taxableBase.toFixed(2)}</CreditAmount>`
            }
            <Tax>
              <TaxType>IVA</TaxType>
              <TaxCountryRegion>AO</TaxCountryRegion>
              <TaxCode>${
                l.taxRate === 0
                  ? 'ISE'
                  : l.taxRate === 14
                  ? 'NOR'
                  : l.taxRate === 5
                  ? 'RED5'
                  : l.taxRate === 2
                  ? 'RED2'
                  : 'RED'
              }</TaxCode>
              <TaxPercentage>${l.taxRate.toFixed(2)}</TaxPercentage>
            </Tax>
            ${
              l.taxRate === 0 && l.exemptionCode
                ? `<TaxExemptionReason>${escapeXml(l.exemptionCode)}</TaxExemptionReason>
            <TaxExemptionCode>${escapeXml(l.exemptionCode)}</TaxExemptionCode>`
                : ''
            }
            <SettlementAmount>${l.discountAmount.toFixed(2)}</SettlementAmount>
          </Line>`
        )
        .join('\n');

      return `        <Invoice>
          <InvoiceNo>${escapeXml(inv.fullNumber)}</InvoiceNo>
          <DocumentStatus>
            <InvoiceStatus>${invStatus}</InvoiceStatus>
            <InvoiceStatusDate>${inv.issueDate}T12:00:00</InvoiceStatusDate>
            <SourceID>BA_FACTURA</SourceID>
            <SourceBilling>P</SourceBilling>
          </DocumentStatus>
          <Hash>${escapeXml(inv.hashCode)}00000000000000000000000000000000</Hash>
          <HashControl>1</HashControl>
          <Period>${Number(inv.issueDate.slice(5, 7)) || 1}</Period>
          <InvoiceDate>${inv.issueDate}</InvoiceDate>
          <InvoiceType>${inv.docType}</InvoiceType>
          <SpecialRegimes>
            <SelfBillingIndicator>0</SelfBillingIndicator>
            <CashVATSchemeIndicator>0</CashVATSchemeIndicator>
            <ThirdPartiesBillingIndicator>0</ThirdPartiesBillingIndicator>
          </SpecialRegimes>
          <SourceID>BA_FACTURA</SourceID>
          <SystemEntryDate>${inv.createdAt.slice(0, 19)}</SystemEntryDate>
          <CustomerID>${escapeXml(inv.clientId)}</CustomerID>
${linesXml}
          <DocumentTotals>
            <TaxPayable>${inv.totalTax.toFixed(2)}</TaxPayable>
            <NetTotal>${inv.taxableBase.toFixed(2)}</NetTotal>
            <GrossTotal>${(inv.taxableBase + inv.totalTax).toFixed(2)}</GrossTotal>
          </DocumentTotals>
        </Invoice>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<AuditFile xmlns="urn:OECD:StandardAuditFile-Tax:AO_1.01_01">
  <Header>
    <AuditFileVersion>1.01_01</AuditFileVersion>
    <CompanyID>${escapeXml(company.nif)}</CompanyID>
    <TaxRegistrationNumber>${escapeXml(company.nif)}</TaxRegistrationNumber>
    <TaxAccountingBasis>F</TaxAccountingBasis>
    <CompanyName>${escapeXml(company.name)}</CompanyName>
    <CompanyAddress>
      <AddressDetail>${escapeXml(company.address)}</AddressDetail>
      <City>${escapeXml(company.municipality || company.province)}</City>
      <Province>${escapeXml(company.province)}</Province>
      <Country>AO</Country>
    </CompanyAddress>
    <FiscalYear>${fiscalYear}</FiscalYear>
    <StartDate>${startDate}</StartDate>
    <EndDate>${endDate}</EndDate>
    <CurrencyCode>AOA</CurrencyCode>
    <DateCreated>${dateCreated}</DateCreated>
    <TaxEntity>Global</TaxEntity>
    <ProductCompanyTaxID>5000000000</ProductCompanyTaxID>
    <SoftwareValidationNumber>${escapeXml(company.agtCertificateNumber || '000/AGT/2026')}</SoftwareValidationNumber>
    <ProductID>BA FACTURA/BA Sistemas</ProductID>
    <ProductVersion>1.0.0</ProductVersion>
  </Header>
  <MasterFiles>
${customersXml}
${productsXml}
    <TaxTable>
      <TaxTableEntry>
        <TaxType>IVA</TaxType>
        <TaxCountryRegion>AO</TaxCountryRegion>
        <TaxCode>NOR</TaxCode>
        <Description>Taxa Normal Angola</Description>
        <TaxPercentage>14.00</TaxPercentage>
      </TaxTableEntry>
      <TaxTableEntry>
        <TaxType>IVA</TaxType>
        <TaxCountryRegion>AO</TaxCountryRegion>
        <TaxCode>RED</TaxCode>
        <Description>Taxa Reduzida / Regime Simplificado</Description>
        <TaxPercentage>7.00</TaxPercentage>
      </TaxTableEntry>
      <TaxTableEntry>
        <TaxType>IVA</TaxType>
        <TaxCountryRegion>AO</TaxCountryRegion>
        <TaxCode>RED5</TaxCode>
        <Description>Taxa Reduzida Cesta Básica / Insumos</Description>
        <TaxPercentage>5.00</TaxPercentage>
      </TaxTableEntry>
      <TaxTableEntry>
        <TaxType>IVA</TaxType>
        <TaxCountryRegion>AO</TaxCountryRegion>
        <TaxCode>RED2</TaxCode>
        <Description>Regime Especial de Cabinda</Description>
        <TaxPercentage>2.00</TaxPercentage>
      </TaxTableEntry>
      <TaxTableEntry>
        <TaxType>IVA</TaxType>
        <TaxCountryRegion>AO</TaxCountryRegion>
        <TaxCode>ISE</TaxCode>
        <Description>Isento de IVA</Description>
        <TaxPercentage>0.00</TaxPercentage>
      </TaxTableEntry>
    </TaxTable>
  </MasterFiles>
  <SourceDocuments>
    <SalesInvoices>
      <NumberOfEntries>${fiscalInvoices.length}</NumberOfEntries>
      <TotalDebit>${totalDebit.toFixed(2)}</TotalDebit>
      <TotalCredit>${totalCredit.toFixed(2)}</TotalCredit>
${invoicesXml}
    </SalesInvoices>${
      periodReceipts.length > 0
        ? `
    <Payments>
      <NumberOfEntries>${periodReceipts.length}</NumberOfEntries>
      <TotalDebit>0.00</TotalDebit>
      <TotalCredit>${periodReceipts.reduce((s, r) => s + r.amount, 0).toFixed(2)}</TotalCredit>
${periodReceipts
  .map(
    (rc) => `      <Payment>
        <PaymentRefNo>${escapeXml(rc.fullNumber)}</PaymentRefNo>
        <Period>${Number(rc.issueDate.slice(5, 7)) || 1}</Period>
        <TransactionDate>${rc.issueDate}</TransactionDate>
        <PaymentType>RG</PaymentType>
        <DocumentStatus>
          <PaymentStatus>N</PaymentStatus>
          <PaymentStatusDate>${rc.issueDate}T12:00:00</PaymentStatusDate>
          <SourceID>BA_FACTURA</SourceID>
          <SourcePayment>P</SourcePayment>
        </DocumentStatus>
        <PaymentMethod>
          <PaymentMechanism>${
            rc.paymentMethod === 'NUMERARIO'
              ? 'NU'
              : rc.paymentMethod === 'CHEQUE'
              ? 'CH'
              : rc.paymentMethod === 'TPA' || rc.paymentMethod === 'MULTICAIXA'
              ? 'CC'
              : 'TB'
          }</PaymentMechanism>
          <PaymentAmount>${rc.amount.toFixed(2)}</PaymentAmount>
          <PaymentDate>${rc.issueDate}</PaymentDate>
        </PaymentMethod>
        <SourceID>BA_FACTURA</SourceID>
        <SystemEntryDate>${rc.createdAt.slice(0, 19)}</SystemEntryDate>
        <CustomerID>${escapeXml(rc.clientId)}</CustomerID>
        <Line>
          <LineNumber>1</LineNumber>
          <SourceDocumentID>
            <OriginatingON>${escapeXml(rc.invoiceFullNumber)}</OriginatingON>
            <InvoiceDate>${rc.issueDate}</InvoiceDate>
          </SourceDocumentID>
          <CreditAmount>${rc.amount.toFixed(2)}</CreditAmount>
        </Line>
        <DocumentTotals>
          <TaxPayable>0.00</TaxPayable>
          <NetTotal>${rc.amount.toFixed(2)}</NetTotal>
          <GrossTotal>${rc.amount.toFixed(2)}</GrossTotal>
        </DocumentTotals>
      </Payment>`
  )
  .join('\n')}
    </Payments>`
        : ''
    }
  </SourceDocuments>
</AuditFile>`;
}

export function generateCsvSummary(invoices: Invoice[]): string {
  const headers = [
    'Documento',
    'Tipo',
    'Data Emissão',
    'Vencimento',
    'Cliente',
    'NIF Cliente',
    'Base Tributável (Kz)',
    'IVA (Kz)',
    'Retenção II 6.5% (Kz)',
    'Total a Pagar (Kz)',
    'Valor Pago (Kz)',
    'Estado',
  ];

  const rows = invoices.map((inv) => {
    const clientName = inv.clientSnapshot?.name || 'Consumidor Final';
    const clientNif = inv.clientSnapshot?.nif || '999999999';
    return [
      inv.fullNumber || '',
      inv.docType || 'FT',
      inv.issueDate || '',
      inv.dueDate || '',
      `"${clientName.replace(/"/g, '""')}"`,
      clientNif,
      (Number(inv.taxableBase) || 0).toFixed(2),
      (Number(inv.totalTax) || 0).toFixed(2),
      (Number(inv.withholdingTaxAmount) || 0).toFixed(2),
      (Number(inv.totalPayable) || 0).toFixed(2),
      (Number(inv.paidAmount) || 0).toFixed(2),
      inv.status || 'EMITIDA',
    ];
  });

  return [headers.join(';'), ...rows.map((r) => r.join(';'))].join('\n');
}

export function triggerFileDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
