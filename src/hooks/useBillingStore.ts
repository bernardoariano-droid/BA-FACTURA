import type { User as SupabaseAuthUser } from '@supabase/supabase-js';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createInitialSeedState,
  DEFAULT_COMPANY_PROFILE,
  isAdminRole,
  isSuperAdminEmail,
} from '../data/angolaConstants';
import {
  isSupabaseConfigured,
  provisionCompanyAdminAuthAccount,
  supabase,
  translateSupabaseError,
} from '../lib/supabaseClient';
import {
  fetchUserWorkspaceFromSupabase,
  pushFullWorkspaceToSupabase,
  subscribeToWorkspaceRealtime,
  syncWorkspaceDeltaToSupabase,
  type RemoteDeltaEvent,
  type SupabaseProfileRow,
} from '../lib/supabaseSync';
import type {
  AttendanceRecord,
  BillingStoreState,
  Branch,
  Client,
  CompanyProfile,
  Employee,
  FinancialAccount,
  FinancialAccountType,
  FinancialCategory,
  FinancialTransaction,
  FinancialTransactionStatus,
  FinancialTransactionType,
  Invoice,
  InvoiceDocType,
  InvoiceLine,
  InvoiceStatus,
  PaymentMethod,
  PayrollEntry,
  PayrollRun,
  Product,
  Purchase,
  PurchaseLine,
  PurchaseStatus,
  Receipt,
  StockMovement,
  StockMovementType,
  Supplier,
  SystemUser,
  UserRole,
} from '../types/billing';
import { formatPayrollPeriodLabel } from '../utils/angolaPayroll';
import { hashPassword } from '../utils/authCrypto';
import { computeHashCode, getTodayISO } from '../utils/formatters';

const LEGACY_STORAGE_KEY = 'ba_factura_store_v1';
const USER_CACHE_PREFIX = 'ba_factura_cache_';

export type CloudSyncState =
  | 'idle'
  | 'syncing'
  | 'synced'
  | 'schema_missing'
  | 'offline'
  | 'error';

interface LegacySeller {
  id: string;
  companyId: string;
  code: string;
  name: string;
  phone: string;
  email: string;
  branchId?: string;
  commissionPercent: number;
  active: boolean;
  createdAt: string;
}

function toSafeNumber(val: unknown, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function toSafeString(val: unknown, fallback = ''): string {
  return typeof val === 'string' ? val : val == null ? fallback : String(val);
}

const VALID_DOC_TYPES: InvoiceDocType[] = ['FT', 'FR', 'FP', 'NC', 'ND', 'GR'];
const VALID_INVOICE_STATUSES: InvoiceStatus[] = [
  'EMITIDA',
  'PAGA',
  'PARCIAL',
  'VENCIDA',
  'ANULADA',
  'RASCUNHO',
];

function normalizeCompanyProfile(raw: Partial<CompanyProfile> | null | undefined): CompanyProfile {
  const c = raw ?? {};
  return {
    ...DEFAULT_COMPANY_PROFILE,
    ...c,
    id: toSafeString(c.id, DEFAULT_COMPANY_PROFILE.id) || DEFAULT_COMPANY_PROFILE.id,
    name: toSafeString(c.name, DEFAULT_COMPANY_PROFILE.name) || DEFAULT_COMPANY_PROFILE.name,
    nif: toSafeString(c.nif, DEFAULT_COMPANY_PROFILE.nif) || DEFAULT_COMPANY_PROFILE.nif,
    province: toSafeString(c.province, 'Luanda') || 'Luanda',
    municipality: toSafeString(c.municipality, toSafeString(c.province, 'Luanda')),
    address: toSafeString(c.address, ''),
    phone: toSafeString(c.phone, ''),
    email: toSafeString(c.email, ''),
    invoiceSeries: toSafeString(c.invoiceSeries, String(new Date().getFullYear())),
    defaultPaymentDays: Math.max(0, toSafeNumber(c.defaultPaymentDays, 15)),
    agtCertificateNumber: toSafeString(c.agtCertificateNumber, '000/AGT/2026') || '000/AGT/2026',
    exchangeRates: {
      usdToAoa: toSafeNumber(c.exchangeRates?.usdToAoa, 915),
      eurToAoa: toSafeNumber(c.exchangeRates?.eurToAoa, 985),
    },
    nextNumbers: {
      FT: Math.max(1, toSafeNumber(c.nextNumbers?.FT, 1)),
      FR: Math.max(1, toSafeNumber(c.nextNumbers?.FR, 1)),
      FP: Math.max(1, toSafeNumber(c.nextNumbers?.FP, 1)),
      NC: Math.max(1, toSafeNumber(c.nextNumbers?.NC, 1)),
      ND: Math.max(1, toSafeNumber(c.nextNumbers?.ND, 1)),
      RC: Math.max(1, toSafeNumber(c.nextNumbers?.RC, 1)),
      GR: Math.max(1, toSafeNumber(c.nextNumbers?.GR, 1)),
      CP: Math.max(1, toSafeNumber(c.nextNumbers?.CP, 1)),
    },
  };
}

function normalizeProduct(raw: Partial<Product> | null | undefined): Product {
  const p = raw ?? {};
  const prodType = p.type === 'S' ? 'S' : 'P';
  return {
    id: toSafeString(p.id, `prod-${Math.random().toString(36).slice(2, 8)}`),
    companyId: toSafeString(p.companyId, DEFAULT_COMPANY_PROFILE.id),
    branchId: p.branchId ? toSafeString(p.branchId) : undefined,
    supplierId: p.supplierId ? toSafeString(p.supplierId) : undefined,
    code: toSafeString(p.code, 'ART-001'),
    name: toSafeString(p.name, 'Artigo'),
    description: toSafeString(p.description, ''),
    type: prodType,
    unit: p.unit || 'UN',
    unitPrice: toSafeNumber(p.unitPrice, 0),
    costPrice: toSafeNumber(p.costPrice, 0),
    taxRate: toSafeNumber(p.taxRate, 14),
    exemptionCode: p.exemptionCode ? toSafeString(p.exemptionCode) : undefined,
    trackStock: typeof p.trackStock === 'boolean' ? p.trackStock : prodType === 'P',
    stockQuantity: toSafeNumber(p.stockQuantity, 0),
    minStock: toSafeNumber(p.minStock, prodType === 'P' ? 5 : 0),
    active: p.active !== false,
  };
}

function normalizeClient(raw: Partial<Client> | null | undefined): Client {
  const c = raw ?? {};
  return {
    id: toSafeString(c.id, `cli-${Math.random().toString(36).slice(2, 8)}`),
    companyId: toSafeString(c.companyId, DEFAULT_COMPANY_PROFILE.id),
    name: toSafeString(c.name, 'Consumidor Final') || 'Consumidor Final',
    nif: toSafeString(c.nif, '999999999') || '999999999',
    type: c.type === 'EMPRESA' ? 'EMPRESA' : 'PARTICULAR',
    email: toSafeString(c.email, ''),
    phone: toSafeString(c.phone, ''),
    address: toSafeString(c.address, ''),
    province: toSafeString(c.province, 'Luanda') || 'Luanda',
    city: toSafeString(c.city, toSafeString(c.province, 'Luanda')),
    createdAt: toSafeString(c.createdAt, new Date().toISOString()),
  };
}

function normalizeInvoiceLine(raw: Partial<InvoiceLine> | null | undefined, idx: number): InvoiceLine {
  const l = raw ?? {};
  return {
    id: toSafeString(l.id, `line-${idx}-${Math.random().toString(36).slice(2, 6)}`),
    productId: l.productId ? toSafeString(l.productId) : undefined,
    code: toSafeString(l.code, `ART-${String(idx + 1).padStart(3, '0')}`),
    description: toSafeString(l.description, 'Artigo / Serviço'),
    type: l.type === 'S' ? 'S' : 'P',
    unit: l.unit || 'UN',
    quantity: toSafeNumber(l.quantity, 1),
    unitPrice: toSafeNumber(l.unitPrice, 0),
    discountPercent: toSafeNumber(l.discountPercent, 0),
    taxRate: toSafeNumber(l.taxRate, 0),
    exemptionCode: l.exemptionCode ? toSafeString(l.exemptionCode) : undefined,
    grossTotal: toSafeNumber(l.grossTotal, 0),
    discountAmount: toSafeNumber(l.discountAmount, 0),
    taxableBase: toSafeNumber(l.taxableBase, 0),
    taxAmount: toSafeNumber(l.taxAmount, 0),
    total: toSafeNumber(l.total, 0),
  };
}

function normalizeInvoice(raw: Partial<Invoice> | null | undefined): Invoice {
  const inv = raw ?? {};
  const docType: InvoiceDocType = VALID_DOC_TYPES.includes(inv.docType as InvoiceDocType)
    ? (inv.docType as InvoiceDocType)
    : 'FT';
  const status: InvoiceStatus = VALID_INVOICE_STATUSES.includes(inv.status as InvoiceStatus)
    ? (inv.status as InvoiceStatus)
    : 'EMITIDA';
  const snap = inv.clientSnapshot ?? ({} as Partial<Invoice['clientSnapshot']>);
  const lines = Array.isArray(inv.lines)
    ? inv.lines.map((l, idx) => normalizeInvoiceLine(l, idx))
    : [];
  const today = getTodayISO();
  const issueDate = toSafeString(inv.issueDate, today) || today;

  return {
    id: toSafeString(inv.id, `inv-${Math.random().toString(36).slice(2, 8)}`),
    companyId: toSafeString(inv.companyId, DEFAULT_COMPANY_PROFILE.id),
    branchId: inv.branchId ? toSafeString(inv.branchId) : undefined,
    branchName: inv.branchName ? toSafeString(inv.branchName) : undefined,
    sellerId: inv.sellerId ? toSafeString(inv.sellerId) : undefined,
    sellerName: inv.sellerName ? toSafeString(inv.sellerName) : undefined,
    docType,
    series: toSafeString(inv.series, String(new Date().getFullYear())),
    number: Math.max(1, toSafeNumber(inv.number, 1)),
    fullNumber: toSafeString(inv.fullNumber, `${docType} ${new Date().getFullYear()}/1`),
    issueDate,
    dueDate: toSafeString(inv.dueDate, issueDate) || issueDate,
    clientId: toSafeString(inv.clientId, 'unknown'),
    clientSnapshot: {
      name: toSafeString(snap.name, 'Consumidor Final') || 'Consumidor Final',
      nif: toSafeString(snap.nif, '999999999') || '999999999',
      address: toSafeString(snap.address, ''),
      province: toSafeString(snap.province, 'Luanda') || 'Luanda',
      city: toSafeString(snap.city, toSafeString(snap.province, 'Luanda')),
      phone: toSafeString(snap.phone, ''),
      email: toSafeString(snap.email, ''),
    },
    lines,
    currency: 'AOA',
    subtotalGross: toSafeNumber(inv.subtotalGross, 0),
    totalDiscount: toSafeNumber(inv.totalDiscount, 0),
    taxableBase: toSafeNumber(inv.taxableBase, 0),
    totalTax: toSafeNumber(inv.totalTax, 0),
    withholdingTaxRate: toSafeNumber(inv.withholdingTaxRate, 0),
    withholdingTaxAmount: toSafeNumber(inv.withholdingTaxAmount, 0),
    totalPayable: toSafeNumber(inv.totalPayable, 0),
    paidAmount: toSafeNumber(inv.paidAmount, 0),
    status,
    paymentMethod: inv.paymentMethod || 'TRANSFERENCIA',
    referenceDocNumber: inv.referenceDocNumber ? toSafeString(inv.referenceDocNumber) : undefined,
    reason: inv.reason ? toSafeString(inv.reason) : undefined,
    transportInfo: inv.transportInfo,
    notes: toSafeString(inv.notes, ''),
    hashCode: toSafeString(inv.hashCode, '0000'),
    createdAt: toSafeString(inv.createdAt, new Date().toISOString()),
  };
}

function normalizeReceipt(raw: Partial<Receipt> | null | undefined): Receipt {
  const r = raw ?? {};
  const today = getTodayISO();
  return {
    id: toSafeString(r.id, `rc-${Math.random().toString(36).slice(2, 8)}`),
    companyId: toSafeString(r.companyId, DEFAULT_COMPANY_PROFILE.id),
    branchId: r.branchId ? toSafeString(r.branchId) : undefined,
    series: toSafeString(r.series, String(new Date().getFullYear())),
    number: Math.max(1, toSafeNumber(r.number, 1)),
    fullNumber: toSafeString(r.fullNumber, `RC ${new Date().getFullYear()}/1`),
    invoiceId: toSafeString(r.invoiceId, ''),
    invoiceFullNumber: toSafeString(r.invoiceFullNumber, ''),
    clientId: toSafeString(r.clientId, 'unknown'),
    clientName: toSafeString(r.clientName, 'Consumidor Final') || 'Consumidor Final',
    clientNif: toSafeString(r.clientNif, '999999999') || '999999999',
    issueDate: toSafeString(r.issueDate, today) || today,
    amount: toSafeNumber(r.amount, 0),
    paymentMethod: r.paymentMethod || 'TRANSFERENCIA',
    reference: toSafeString(r.reference, ''),
    notes: toSafeString(r.notes, ''),
    createdAt: toSafeString(r.createdAt, new Date().toISOString()),
  };
}

function normalizeStockMovement(raw: Partial<StockMovement> | null | undefined): StockMovement {
  const m = raw ?? {};
  const today = getTodayISO();
  return {
    id: toSafeString(m.id, `mov-${Math.random().toString(36).slice(2, 8)}`),
    companyId: toSafeString(m.companyId, DEFAULT_COMPANY_PROFILE.id),
    productId: toSafeString(m.productId, ''),
    productCode: toSafeString(m.productCode, 'ART'),
    productName: toSafeString(m.productName, 'Artigo'),
    branchId: m.branchId ? toSafeString(m.branchId) : undefined,
    branchName: m.branchName ? toSafeString(m.branchName) : undefined,
    supplierId: m.supplierId ? toSafeString(m.supplierId) : undefined,
    supplierName: m.supplierName ? toSafeString(m.supplierName) : undefined,
    type: m.type || 'ENTRADA',
    quantityDelta: toSafeNumber(m.quantityDelta, 0),
    previousStock: toSafeNumber(m.previousStock, 0),
    newStock: toSafeNumber(m.newStock, 0),
    unitCost: m.unitCost !== undefined ? toSafeNumber(m.unitCost, 0) : undefined,
    reference: toSafeString(m.reference, ''),
    notes: toSafeString(m.notes, ''),
    operatorName: m.operatorName ? toSafeString(m.operatorName) : undefined,
    purchaseId: m.purchaseId ? toSafeString(m.purchaseId) : undefined,
    purchaseFullNumber: m.purchaseFullNumber ? toSafeString(m.purchaseFullNumber) : undefined,
    purchaseStatus: m.purchaseStatus === 'ANULADA' ? 'ANULADA' : m.purchaseStatus === 'RECEBIDA' ? 'RECEBIDA' : undefined,
    supplierDocNumber: m.supplierDocNumber ? toSafeString(m.supplierDocNumber) : undefined,
    paymentMethod: m.paymentMethod || undefined,
    paymentStatus: m.paymentStatus === 'PENDENTE' ? 'PENDENTE' : m.paymentStatus === 'PAGO' ? 'PAGO' : undefined,
    purchaseCancelReason: m.purchaseCancelReason ? toSafeString(m.purchaseCancelReason) : undefined,
    date: toSafeString(m.date, today) || today,
    createdAt: toSafeString(m.createdAt, new Date().toISOString()),
  };
}

function normalizePurchaseLine(
  raw: Partial<PurchaseLine> | null | undefined,
  idx: number
): PurchaseLine {
  const l = raw ?? {};
  const quantity = Math.max(0, toSafeNumber(l.quantity, 0));
  const unitCost = Math.max(0, toSafeNumber(l.unitCost, 0));
  const totalCost =
    l.totalCost !== undefined
      ? toSafeNumber(l.totalCost, quantity * unitCost)
      : Number((quantity * unitCost).toFixed(2));
  return {
    id: toSafeString(l.id, `purl-${idx}-${Math.random().toString(36).slice(2, 6)}`),
    productId: toSafeString(l.productId, ''),
    productCode: toSafeString(l.productCode, 'ART'),
    productName: toSafeString(l.productName, 'Artigo'),
    unit: l.unit || 'UN',
    quantity,
    unitCost,
    totalCost,
    previousStock: toSafeNumber(l.previousStock, 0),
    newStock: toSafeNumber(l.newStock, 0),
  };
}

function normalizePurchase(raw: Partial<Purchase> | null | undefined): Purchase {
  const p = raw ?? {};
  const today = getTodayISO();
  const items = Array.isArray(p.items)
    ? p.items.map((item, idx) => normalizePurchaseLine(item, idx))
    : [];
  const computedTotal = items.reduce((s, item) => s + item.totalCost, 0);
  const num = Math.max(1, toSafeNumber(p.number, 1));
  const series = toSafeString(p.series, String(new Date().getFullYear()));
  return {
    id: toSafeString(p.id, `pur-${Math.random().toString(36).slice(2, 8)}`),
    companyId: toSafeString(p.companyId, DEFAULT_COMPANY_PROFILE.id),
    branchId: p.branchId ? toSafeString(p.branchId) : undefined,
    branchName: p.branchName ? toSafeString(p.branchName) : undefined,
    operatorId: p.operatorId ? toSafeString(p.operatorId) : undefined,
    operatorName: p.operatorName ? toSafeString(p.operatorName) : undefined,
    supplierId: p.supplierId ? toSafeString(p.supplierId) : undefined,
    supplierName: toSafeString(p.supplierName, 'Fornecedor Diversos') || 'Fornecedor Diversos',
    supplierNif: p.supplierNif ? toSafeString(p.supplierNif) : undefined,
    supplierDocNumber: p.supplierDocNumber ? toSafeString(p.supplierDocNumber) : undefined,
    series,
    number: num,
    fullNumber: toSafeString(p.fullNumber, `CP ${series}/${num}`),
    issueDate: toSafeString(p.issueDate, today) || today,
    paymentMethod: p.paymentMethod || 'TRANSFERENCIA',
    paymentStatus: p.paymentStatus === 'PENDENTE' ? 'PENDENTE' : 'PAGO',
    financialTransactionId: p.financialTransactionId
      ? toSafeString(p.financialTransactionId)
      : undefined,
    items,
    totalAmount:
      p.totalAmount !== undefined ? toSafeNumber(p.totalAmount, computedTotal) : computedTotal,
    status: p.status === 'ANULADA' ? 'ANULADA' : 'RECEBIDA',
    cancelReason: p.cancelReason ? toSafeString(p.cancelReason) : undefined,
    notes: toSafeString(p.notes, ''),
    createdAt: toSafeString(p.createdAt, new Date().toISOString()),
  };
}

function reconstructPurchasesFromMovements(
  existingPurchases: Purchase[],
  movements: StockMovement[],
  transactions: FinancialTransaction[],
  suppliers: Supplier[],
  products: Product[]
): Purchase[] {
  const byId = new Map<string, Purchase>();
  for (const p of existingPurchases) {
    byId.set(p.id, p);
  }

  const grouped = new Map<string, StockMovement[]>();
  for (const m of movements) {
    if (!m.purchaseId || m.type !== 'ENTRADA') continue;
    const list = grouped.get(m.purchaseId) ?? [];
    list.push(m);
    grouped.set(m.purchaseId, list);
  }

  for (const [purchaseId, movs] of grouped.entries()) {
    if (byId.has(purchaseId)) continue;
    const first = movs[0];
    const sup = first.supplierId
      ? suppliers.find((s) => s.id === first.supplierId)
      : undefined;
    const linkedTx = transactions.find((t) => t.purchaseId === purchaseId);
    const fullNumber = first.purchaseFullNumber || first.reference || `CP ${first.date.slice(0, 4)}/1`;
    const numMatch = fullNumber.match(/\/(\d+)$/);
    const parsedNumber = numMatch ? Math.max(1, Number(numMatch[1])) : 1;
    const seriesPart = fullNumber.replace(/^CP\s+/i, '').replace(/\/\d+$/, '') || first.date.slice(0, 4);

    const items: PurchaseLine[] = movs.map((m, idx) => {
      const prod = products.find((p) => p.id === m.productId);
      const qty = Math.abs(toSafeNumber(m.quantityDelta, 0));
      const unitCost = Math.max(0, toSafeNumber(m.unitCost, 0));
      return {
        id: `purl-rec-${m.id}-${idx}`,
        productId: m.productId,
        productCode: m.productCode || prod?.code || 'ART',
        productName: m.productName || prod?.name || 'Artigo',
        unit: prod?.unit || 'UN',
        quantity: qty,
        unitCost,
        totalCost: Number((qty * unitCost).toFixed(2)),
        previousStock: toSafeNumber(m.previousStock, 0),
        newStock: toSafeNumber(m.newStock, 0),
      };
    });

    const isCancelled = movs.some((m) => m.purchaseStatus === 'ANULADA') ||
      movements.some((m) => m.purchaseId === purchaseId && m.type === 'SAIDA');

    const totalAmount = Number(items.reduce((s, l) => s + l.totalCost, 0).toFixed(2));
    byId.set(purchaseId, {
      id: purchaseId,
      companyId: first.companyId,
      branchId: first.branchId,
      branchName: first.branchName,
      operatorName: first.operatorName,
      supplierId: first.supplierId,
      supplierName: first.supplierName || sup?.name || 'Fornecedor Diversos',
      supplierNif: sup?.nif,
      supplierDocNumber: first.supplierDocNumber || (first.reference !== fullNumber ? first.reference : undefined),
      series: seriesPart,
      number: parsedNumber,
      fullNumber,
      issueDate: first.date,
      paymentMethod: first.paymentMethod || linkedTx?.paymentMethod || 'TRANSFERENCIA',
      paymentStatus: first.paymentStatus || linkedTx?.status || 'PAGO',
      financialTransactionId: linkedTx?.id,
      items,
      totalAmount,
      status: isCancelled ? ('ANULADA' as PurchaseStatus) : ('RECEBIDA' as PurchaseStatus),
      cancelReason: first.purchaseCancelReason,
      notes: first.notes || '',
      createdAt: first.createdAt,
    });
  }

  return Array.from(byId.values()).sort((a, b) =>
    String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
  );
}

function normalizeRemoteItem(stateKey: RemoteDeltaEvent['stateKey'], payload: unknown): unknown {
  if (!payload || typeof payload !== 'object') return payload;
  switch (stateKey) {
    case 'companies':
      return normalizeCompanyProfile(payload as Partial<CompanyProfile>);
    case 'products':
      return normalizeProduct(payload as Partial<Product>);
    case 'clients':
      return normalizeClient(payload as Partial<Client>);
    case 'invoices':
      return normalizeInvoice(payload as Partial<Invoice>);
    case 'receipts':
      return normalizeReceipt(payload as Partial<Receipt>);
    case 'stockMovements':
      return normalizeStockMovement(payload as Partial<StockMovement>);
    default:
      return payload;
  }
}

function loadInitialState(storageKey = LEGACY_STORAGE_KEY): BillingStoreState {
  try {
    const raw = localStorage.getItem(storageKey) ?? localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) {
      return createInitialSeedState();
    }
    const parsed = JSON.parse(raw) as Partial<BillingStoreState> & {
      sellers?: LegacySeller[];
    };
    if (!parsed || !Array.isArray(parsed.companies) || parsed.companies.length === 0) {
      return createInitialSeedState();
    }
    const seed = createInitialSeedState();
    const companies = parsed.companies.map((c) => normalizeCompanyProfile(c));
    const activeCompanyId = parsed.activeCompanyId || companies[0].id;
    const branches = Array.isArray(parsed.branches)
      ? parsed.branches
      : companies.map((c, idx) => ({
          id: idx === 0 ? 'br-1' : `br-${c.id}`,
          companyId: c.id,
          code: 'SEDE',
          name: `Sede ${c.province || 'Principal'}`,
          isHeadquarters: true,
          province: c.province || 'Luanda',
          municipality: c.municipality || c.province || 'Luanda',
          address: c.address || '',
          phone: c.phone || '',
          email: c.email || '',
          seriesSuffix: c.invoiceSeries || '2026',
          active: true,
          createdAt: new Date().toISOString(),
        }));

    const users: SystemUser[] = Array.isArray(parsed.users) ? parsed.users : [];
    // Migrate legacy sellers without password hashes only if no users array existed
    if (!Array.isArray(parsed.users) && Array.isArray(parsed.sellers)) {
      for (const s of parsed.sellers) {
        users.push({
          id: s.id,
          companyId: s.companyId,
          branchId: s.branchId,
          code: s.code,
          name: s.name,
          email: s.email || `${s.code.toLowerCase()}@empresa.co.ao`,
          passwordHash: '',
          role: 'VENDEDOR',
          phone: s.phone,
          commissionPercent: s.commissionPercent,
          active: s.active,
          createdAt: s.createdAt,
        });
      }
    }

    const products = (Array.isArray(parsed.products) ? parsed.products : seed.products).map((p) =>
      normalizeProduct(p)
    );

    const financialAccounts: FinancialAccount[] = Array.isArray(parsed.financialAccounts)
      ? parsed.financialAccounts
      : seed.financialAccounts;
    const financialTransactions: FinancialTransaction[] = Array.isArray(
      parsed.financialTransactions
    )
      ? parsed.financialTransactions
      : seed.financialTransactions;

    const stockMovements = Array.isArray(parsed.stockMovements)
      ? parsed.stockMovements.map((m) => normalizeStockMovement(m))
      : [];
    const suppliers = Array.isArray(parsed.suppliers) ? parsed.suppliers : [];
    const rawPurchases = Array.isArray(parsed.purchases)
      ? parsed.purchases.map((p) => normalizePurchase(p))
      : [];
    const purchases = reconstructPurchasesFromMovements(
      rawPurchases,
      stockMovements,
      financialTransactions,
      suppliers,
      products
    );

    return {
      activeCompanyId,
      activeBranchId:
        parsed.activeBranchId || branches.find((b) => b.companyId === activeCompanyId)?.id,
      companies,
      users,
      branches,
      suppliers,
      clients: Array.isArray(parsed.clients)
        ? parsed.clients.map((c) => normalizeClient(c))
        : [],
      products,
      stockMovements,
      purchases,
      invoices: Array.isArray(parsed.invoices)
        ? parsed.invoices.map((inv) => normalizeInvoice(inv))
        : [],
      receipts: Array.isArray(parsed.receipts)
        ? parsed.receipts.map((r) => normalizeReceipt(r))
        : [],
      financialAccounts,
      financialTransactions,
      employees: Array.isArray(parsed.employees) ? parsed.employees : seed.employees,
      attendanceRecords: Array.isArray(parsed.attendanceRecords)
        ? parsed.attendanceRecords
        : seed.attendanceRecords,
      payrollRuns: Array.isArray(parsed.payrollRuns) ? parsed.payrollRuns : seed.payrollRuns,
    };
  } catch {
    return createInitialSeedState();
  }
}

export interface CreateInvoicePayload {
  docType: InvoiceDocType;
  issueDate: string;
  dueDate: string;
  clientId: string;
  branchId?: string;
  sellerId?: string;
  lines: InvoiceLine[];
  withholdingTaxRate: number;
  paymentMethod: PaymentMethod;
  referenceDocNumber?: string;
  reason?: string;
  transportInfo?: {
    origin: string;
    destination: string;
    vehiclePlate: string;
    driverName: string;
  };
  notes: string;
  asDraft?: boolean;
}

export interface CreatePurchaseItemInput {
  productId: string;
  quantity: number;
  unitCost: number;
}

export interface CreatePurchasePayload {
  issueDate: string;
  branchId?: string;
  supplierId?: string;
  supplierName?: string;
  supplierNif?: string;
  supplierDocNumber?: string;
  paymentMethod: PaymentMethod;
  paymentStatus: 'PAGO' | 'PENDENTE';
  notes: string;
  items: CreatePurchaseItemInput[];
}

export interface SaveUserPayload {
  id?: string;
  code: string;
  name: string;
  email: string;
  password?: string;
  role: UserRole;
  branchId?: string;
  phone: string;
  commissionPercent: number;
  active: boolean;
}

export interface SaveCompanyAdminPayload {
  id?: string;
  companyId: string;
  code?: string;
  name: string;
  email: string;
  phone: string;
  password?: string;
  active: boolean;
}

export interface CreateCompanyResult {
  ok: boolean;
  company?: CompanyProfile;
  needsEmailConfirmation?: boolean;
  error?: string;
}

function buildAssignedCompanyWorkspaceFromAuthUser(
  authUser: SupabaseAuthUser
): BillingStoreState | null {
  const meta = authUser.user_metadata || {};
  const assignedCompanyId =
    typeof meta.assigned_company_id === 'string' ? meta.assigned_company_id.trim() : '';
  const companyName =
    typeof meta.company_name === 'string' ? meta.company_name.trim() : '';
  const companyNif =
    typeof meta.company_nif === 'string' ? meta.company_nif.trim() : '';

  if (!assignedCompanyId || !companyName || companyNif.length < 5) {
    return null;
  }

  const rawRegime =
    typeof meta.company_tax_regime === 'string'
      ? meta.company_tax_regime.trim().toUpperCase()
      : 'GERAL';
  const taxRegime =
    rawRegime === 'SIMPLIFICADO' || rawRegime === 'EXCLUSAO' ? rawRegime : 'GERAL';

  const province =
    typeof meta.company_province === 'string' && meta.company_province.trim()
      ? meta.company_province.trim()
      : 'Luanda';
  const municipality =
    typeof meta.company_municipality === 'string' && meta.company_municipality.trim()
      ? meta.company_municipality.trim()
      : province;
  const address =
    typeof meta.company_address === 'string' && meta.company_address.trim()
      ? meta.company_address.trim()
      : province;
  const companyPhone =
    typeof meta.company_phone === 'string' ? meta.company_phone.trim() : '';
  const companyEmail =
    typeof meta.company_email === 'string' && meta.company_email.trim()
      ? meta.company_email.trim()
      : authUser.email || '';
  const bankName =
    typeof meta.company_bank_name === 'string' ? meta.company_bank_name.trim() : '';
  const iban = typeof meta.company_iban === 'string' ? meta.company_iban.trim() : '';
  const invoiceSeries =
    typeof meta.company_invoice_series === 'string' && meta.company_invoice_series.trim()
      ? meta.company_invoice_series.trim()
      : String(new Date().getFullYear());
  const defaultPaymentDays =
    typeof meta.company_default_payment_days === 'number' &&
    Number.isFinite(meta.company_default_payment_days)
      ? Math.max(0, meta.company_default_payment_days)
      : 15;
  const defaultNotes =
    typeof meta.company_default_notes === 'string' && meta.company_default_notes.trim()
      ? meta.company_default_notes.trim()
      : 'Pagamento por transferência bancária para o IBAN indicado.';

  const nowIso = new Date().toISOString();
  const branchId = `br-${assignedCompanyId}`;

  const company: CompanyProfile = {
    ...DEFAULT_COMPANY_PROFILE,
    id: assignedCompanyId,
    name: companyName,
    nif: companyNif,
    taxRegime,
    conservatoria:
      typeof meta.company_conservatoria === 'string' ? meta.company_conservatoria.trim() : '',
    matricula: typeof meta.company_matricula === 'string' ? meta.company_matricula.trim() : '',
    capitalSocial:
      typeof meta.company_capital_social === 'string' ? meta.company_capital_social.trim() : '',
    province,
    municipality,
    address,
    phone: companyPhone,
    email: companyEmail,
    website: '',
    bankName,
    iban,
    bankAccount: '',
    invoiceSeries,
    defaultPaymentDays,
    defaultNotes,
    nextNumbers: { FT: 1, FR: 1, FP: 1, NC: 1, ND: 1, RC: 1, GR: 1, CP: 1 },
  };

  const hqBranch: Branch = {
    id: branchId,
    companyId: assignedCompanyId,
    code: 'SEDE',
    name: `Sede ${province}`,
    isHeadquarters: true,
    province,
    municipality,
    address,
    phone: companyPhone,
    email: companyEmail,
    seriesSuffix: invoiceSeries,
    active: true,
    createdAt: nowIso,
  };

  const adminName =
    typeof meta.full_name === 'string' && meta.full_name.trim()
      ? meta.full_name.trim()
      : authUser.email?.split('@')[0] || 'Administrador';
  const adminPhone = typeof meta.phone === 'string' ? meta.phone.trim() : companyPhone;

  const adminMember: SystemUser = {
    id: `usr-adm-${authUser.id}`,
    companyId: assignedCompanyId,
    code: 'ADM-01',
    name: adminName,
    email: (authUser.email || '').toLowerCase(),
    passwordHash: '',
    role: 'ADMIN',
    phone: adminPhone,
    commissionPercent: 0,
    active: true,
    createdAt: authUser.created_at || nowIso,
  };

  const defaultClient: Client = {
    id: `cli-cf-${assignedCompanyId}`,
    companyId: assignedCompanyId,
    name: 'Consumidor Final',
    nif: '999999999',
    type: 'PARTICULAR',
    province,
    city: municipality,
    address: province,
    phone: '',
    email: '',
    createdAt: nowIso,
  };

  const defaultAccounts: FinancialAccount[] = [
    {
      id: `acc-caixa-${assignedCompanyId}`,
      companyId: assignedCompanyId,
      branchId,
      name: 'Caixa Geral (Sede)',
      type: 'CAIXA',
      initialBalance: 0,
      active: true,
      createdAt: nowIso,
    },
  ];

  if (bankName) {
    defaultAccounts.push({
      id: `acc-banco-${assignedCompanyId}`,
      companyId: assignedCompanyId,
      branchId,
      name: bankName,
      type: 'BANCO',
      bankName,
      iban,
      initialBalance: 0,
      active: true,
      createdAt: nowIso,
    });
  }

  return {
    activeCompanyId: assignedCompanyId,
    activeBranchId: branchId,
    companies: [company],
    users: [adminMember],
    branches: [hqBranch],
    suppliers: [],
    clients: [defaultClient],
    products: [],
    stockMovements: [],
    purchases: [],
    invoices: [],
    receipts: [],
    financialAccounts: defaultAccounts,
    financialTransactions: [],
    employees: [],
    attendanceRecords: [],
    payrollRuns: [],
  };
}

function buildSystemUserFromSupabase(
  authUser: SupabaseAuthUser,
  profile: SupabaseProfileRow | null,
  activeCompanyId: string,
  companies: CompanyProfile[],
  teamMembers: SystemUser[]
): SystemUser {
  const email = (authUser.email || profile?.email || '').toLowerCase();
  const matchedMember = teamMembers.find((u) => u.email.toLowerCase() === email);
  const metaName =
    typeof authUser.user_metadata?.full_name === 'string'
      ? authUser.user_metadata.full_name
      : '';
  const displayName =
    profile?.full_name?.trim() ||
    metaName.trim() ||
    matchedMember?.name ||
    (isSuperAdminEmail(email) ? 'Bernardo Ariano' : email.split('@')[0]) ||
    'Administrador';

  const resolvedRole: UserRole = isSuperAdminEmail(email)
    ? 'SUPER_ADMIN'
    : profile?.role && profile.role !== 'SUPER_ADMIN'
    ? profile.role
    : matchedMember?.role && matchedMember.role !== 'SUPER_ADMIN'
    ? matchedMember.role
    : 'ADMIN';

  return {
    id: authUser.id,
    companyId: matchedMember?.companyId || activeCompanyId,
    allowedCompanyIds: companies.map((c) => c.id),
    branchId:
      resolvedRole === 'SUPER_ADMIN' || isAdminRole(resolvedRole)
        ? undefined
        : matchedMember?.branchId,
    code:
      resolvedRole === 'SUPER_ADMIN'
        ? 'SUP-01'
        : matchedMember?.code || 'ADM-01',
    name: displayName,
    email,
    passwordHash: '',
    role: resolvedRole,
    phone: profile?.phone || matchedMember?.phone || '',
    commissionPercent: matchedMember?.commissionPercent ?? 0,
    active: matchedMember ? matchedMember.active : true,
    createdAt: authUser.created_at || new Date().toISOString(),
  };
}

function hydratePartialState(partial: Partial<BillingStoreState>): BillingStoreState {
  const seed = createInitialSeedState();
  const companies =
    Array.isArray(partial.companies) && partial.companies.length > 0
      ? partial.companies.map((c) => normalizeCompanyProfile(c))
      : seed.companies;

  const activeCompanyId = partial.activeCompanyId || companies[0].id;
  const branches = Array.isArray(partial.branches) ? partial.branches : [];

  const suppliers = Array.isArray(partial.suppliers) ? partial.suppliers : [];
  const products = Array.isArray(partial.products)
    ? partial.products.map((p) => normalizeProduct(p))
    : [];
  const stockMovements = Array.isArray(partial.stockMovements)
    ? partial.stockMovements.map((m) => normalizeStockMovement(m))
    : [];
  const financialTransactions = Array.isArray(partial.financialTransactions)
    ? partial.financialTransactions
    : [];
  const rawPurchases = Array.isArray(partial.purchases)
    ? partial.purchases.map((p) => normalizePurchase(p))
    : [];
  const purchases = reconstructPurchasesFromMovements(
    rawPurchases,
    stockMovements,
    financialTransactions,
    suppliers,
    products
  );

  return {
    activeCompanyId,
    activeBranchId:
      partial.activeBranchId || branches.find((b) => b.companyId === activeCompanyId)?.id,
    companies,
    users: Array.isArray(partial.users) ? partial.users : [],
    branches,
    suppliers,
    clients: Array.isArray(partial.clients)
      ? partial.clients.map((c) => normalizeClient(c))
      : [],
    products,
    stockMovements,
    purchases,
    invoices: Array.isArray(partial.invoices)
      ? partial.invoices.map((inv) => normalizeInvoice(inv))
      : [],
    receipts: Array.isArray(partial.receipts)
      ? partial.receipts.map((r) => normalizeReceipt(r))
      : [],
    financialAccounts: Array.isArray(partial.financialAccounts)
      ? partial.financialAccounts
      : [],
    financialTransactions,
    employees: Array.isArray(partial.employees) ? partial.employees : [],
    attendanceRecords: Array.isArray(partial.attendanceRecords)
      ? partial.attendanceRecords
      : [],
    payrollRuns: Array.isArray(partial.payrollRuns) ? partial.payrollRuns : [],
  };
}

export function useBillingStore() {
  const [state, setState] = useState<BillingStoreState>(() => loadInitialState());
  const [authUser, setAuthUser] = useState<SupabaseAuthUser | null>(null);
  const [authProfile, setAuthProfile] = useState<SupabaseProfileRow | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured);
  const [passwordRecoveryMode, setPasswordRecoveryMode] = useState<boolean>(false);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<CloudSyncState>('idle');
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);

  // Refs to prevent infinite sync loops during remote updates & track synced baseline
  const lastSyncedStateRef = useRef<BillingStoreState | null>(null);
  const isHydratingRef = useRef<boolean>(false);
  const pendingCloudSyncRef = useRef<boolean>(false);
  const syncTimerRef = useRef<number | null>(null);

  const currentUser = useMemo<SystemUser | null>(() => {
    if (!authUser) return null;
    return buildSystemUserFromSupabase(
      authUser,
      authProfile,
      state.activeCompanyId,
      state.companies,
      state.users
    );
  }, [authUser, authProfile, state.activeCompanyId, state.companies, state.users]);

  const hasLegacyLocalData = useMemo(() => {
    try {
      return Boolean(localStorage.getItem(LEGACY_STORAGE_KEY));
    } catch {
      return false;
    }
  }, []);

  // Persist user-scoped local offline cache whenever state updates
  useEffect(() => {
    try {
      const cacheKey = authUser
        ? `${USER_CACHE_PREFIX}${authUser.id}`
        : LEGACY_STORAGE_KEY;
      localStorage.setItem(cacheKey, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [state, authUser]);

  // Apply incoming Realtime delta idempotently without triggering write-back loop
  const applyRemoteDelta = useCallback((delta: RemoteDeltaEvent) => {
    setState((prev) => {
      const rawList = prev[delta.stateKey];
      const currentList = Array.isArray(rawList) ? (rawList as { id: string }[]) : [];
      let nextList: { id: string }[];

      if (delta.eventType === 'DELETE') {
        if (!currentList.some((item) => item.id === delta.id)) return prev;
        nextList = currentList.filter((item) => item.id !== delta.id);
      } else {
        const incoming = normalizeRemoteItem(delta.stateKey, delta.payload) as
          | { id: string }
          | undefined;
        if (!incoming) return prev;
        const idx = currentList.findIndex((item) => item.id === delta.id);
        if (idx >= 0) {
          if (JSON.stringify(currentList[idx]) === JSON.stringify(incoming)) {
            return prev;
          }
          nextList = currentList.map((item, i) => (i === idx ? incoming : item));
        } else {
          nextList = [incoming, ...currentList];
        }
      }

      const nextState: BillingStoreState = {
        ...prev,
        [delta.stateKey]: nextList,
      };
      if (delta.stateKey === 'stockMovements') {
        nextState.purchases = reconstructPurchasesFromMovements(
          Array.isArray(prev.purchases) ? prev.purchases : [],
          nextList as StockMovement[],
          Array.isArray(prev.financialTransactions) ? prev.financialTransactions : [],
          Array.isArray(prev.suppliers) ? prev.suppliers : [],
          Array.isArray(prev.products) ? prev.products : []
        );
      }
      // Advance baseline so local delta effect doesn't re-upload remote change
      lastSyncedStateRef.current = nextState;
      return nextState;
    });
  }, []);

  // Hydrate workspace from Supabase when authenticated (preserving existing local data on first cloud login)
  const hydrateWorkspaceFromCloud = useCallback(
    async (user: SupabaseAuthUser, forcePushLocal = false) => {
      if (!supabase) return;
      isHydratingRef.current = true;
      setCloudSyncStatus('syncing');
      setCloudSyncError(null);

      try {
        const superAdmin = isSuperAdminEmail(user.email);
        const res = await fetchUserWorkspaceFromSupabase(user.id, {
          isSuperAdmin: superAdmin,
        });

        if (res.status === 'schema_missing') {
          setCloudSyncStatus('schema_missing');
          setCloudSyncError(
            'As tabelas do BA FACTURA ainda não foram criadas no Supabase. Execute o script SQL em Configurações.'
          );
          const cached = loadInitialState(`${USER_CACHE_PREFIX}${user.id}`);
          setState(cached);
          lastSyncedStateRef.current = cached;
          return;
        }

        if (res.status === 'error') {
          setCloudSyncStatus(navigator.onLine ? 'error' : 'offline');
          setCloudSyncError(res.error || 'Erro ao carregar dados do Supabase.');
          const cached = loadInitialState(`${USER_CACHE_PREFIX}${user.id}`);
          setState(cached);
          lastSyncedStateRef.current = cached;
          pendingCloudSyncRef.current = true;
          return;
        }

        if (res.profile) {
          setAuthProfile(res.profile);
        }

        const metaName =
          typeof user.user_metadata?.full_name === 'string'
            ? user.user_metadata.full_name
            : user.email?.split('@')[0] || 'Administrador';

        if (res.status === 'empty' || forcePushLocal) {
          // If this account was provisioned by the Super Administrator for a specific company,
          // initialize a clean workspace bound exclusively to that assigned company.
          const assignedWorkspace =
            !superAdmin && !forcePushLocal
              ? buildAssignedCompanyWorkspaceFromAuthUser(user)
              : null;

          let migratedState: BillingStoreState;
          if (assignedWorkspace) {
            migratedState = assignedWorkspace;
          } else {
            // Preserve existing local data (from user cache or pre-Supabase localStorage) and migrate cleanly to Supabase
            const localBase = loadInitialState(`${USER_CACHE_PREFIX}${user.id}`);
            const metaCompanyName =
              typeof user.user_metadata?.company_name === 'string' &&
              user.user_metadata.company_name.trim()
                ? user.user_metadata.company_name.trim()
                : undefined;
            const metaCompanyNif =
              typeof user.user_metadata?.company_nif === 'string' &&
              user.user_metadata.company_nif.trim()
                ? user.user_metadata.company_nif.trim()
                : undefined;
            const metaProvince =
              typeof user.user_metadata?.province === 'string' &&
              user.user_metadata.province.trim()
                ? user.user_metadata.province.trim()
                : undefined;

            migratedState =
              metaCompanyName || metaCompanyNif || metaProvince
                ? {
                    ...localBase,
                    companies: localBase.companies.map((c, idx) =>
                      idx === 0
                        ? {
                            ...c,
                            name: metaCompanyName || c.name,
                            nif: metaCompanyNif || c.nif,
                            province: metaProvince || c.province,
                            email: user.email || c.email,
                          }
                        : c
                    ),
                  }
                : localBase;
          }

          setState(migratedState);

          const resolvedSyncRole: UserRole = isSuperAdminEmail(user.email)
            ? 'SUPER_ADMIN'
            : res.profile?.role && res.profile.role !== 'SUPER_ADMIN'
            ? res.profile.role
            : 'ADMIN';

          const pushRes = await pushFullWorkspaceToSupabase(user.id, migratedState, {
            email: user.email || '',
            fullName: res.profile?.full_name || metaName,
            role: resolvedSyncRole,
          });

          if (!pushRes.ok) {
            setCloudSyncStatus(pushRes.schemaMissing ? 'schema_missing' : 'error');
            setCloudSyncError(pushRes.error || 'Erro ao migrar dados para o Supabase.');
            pendingCloudSyncRef.current = true;
          } else {
            lastSyncedStateRef.current = migratedState;
            pendingCloudSyncRef.current = false;
            setCloudSyncStatus('synced');
            setCloudSyncError(null);
          }
          return;
        }

        if (res.status === 'ok' && res.state) {
          const hydrated = hydratePartialState(res.state);
          setState(hydrated);
          lastSyncedStateRef.current = hydrated;
          pendingCloudSyncRef.current = false;
          setCloudSyncStatus('synced');
          setCloudSyncError(null);
        }
      } finally {
        isHydratingRef.current = false;
      }
    },
    []
  );

  // Supabase Auth Session Bootstrap & Listener
  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return;
    }

    let mounted = true;
    const loadingGuard = window.setTimeout(() => {
      if (mounted) setAuthLoading(false);
    }, 4000);

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        window.clearTimeout(loadingGuard);
        const sessionUser = data.session?.user ?? null;
        setAuthUser(sessionUser);
        setAuthLoading(false);
        if (sessionUser) {
          void hydrateWorkspaceFromCloud(sessionUser);
        }
      })
      .catch(() => {
        if (mounted) {
          window.clearTimeout(loadingGuard);
          setAuthLoading(false);
        }
      });

    const { data: authSub } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      const nextUser = session?.user ?? null;

      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecoveryMode(true);
        setAuthUser(nextUser);
        return;
      }

      if (event === 'SIGNED_OUT') {
        setAuthUser(null);
        setAuthProfile(null);
        setPasswordRecoveryMode(false);
        setCloudSyncStatus('idle');
        setCloudSyncError(null);
        lastSyncedStateRef.current = null;
        return;
      }

      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        setAuthUser((prev) => {
          const userChanged = prev?.id !== nextUser?.id;
          if (nextUser && (userChanged || event === 'SIGNED_IN')) {
            void hydrateWorkspaceFromCloud(nextUser);
          }
          return nextUser;
        });
      }
    });

    return () => {
      mounted = false;
      window.clearTimeout(loadingGuard);
      authSub.subscription.unsubscribe();
    };
  }, [hydrateWorkspaceFromCloud]);

  // Realtime Multi-Device Sync Subscription
  useEffect(() => {
    if (!authUser || !supabase || cloudSyncStatus === 'schema_missing') return;

    const unsubscribe = subscribeToWorkspaceRealtime(
      authUser.id,
      applyRemoteDelta,
      (status) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          if (!navigator.onLine) {
            setCloudSyncStatus('offline');
          }
        }
      },
      { isSuperAdmin: isSuperAdminEmail(authUser.email) }
    );

    return unsubscribe;
  }, [authUser, cloudSyncStatus, applyRemoteDelta]);

  // Debounced Delta Persistence to Supabase on Local State Changes
  useEffect(() => {
    if (!authUser || !supabase || isHydratingRef.current) return;
    if (cloudSyncStatus === 'schema_missing') return;

    const baseline = lastSyncedStateRef.current;
    if (!baseline || baseline === state) return;

    if (syncTimerRef.current) {
      window.clearTimeout(syncTimerRef.current);
    }

    syncTimerRef.current = window.setTimeout(async () => {
      if (!navigator.onLine) {
        pendingCloudSyncRef.current = true;
        setCloudSyncStatus('offline');
        return;
      }

      const prevBaseline = lastSyncedStateRef.current;
      if (!prevBaseline || prevBaseline === state) return;

      setCloudSyncStatus('syncing');
      const resolvedDeltaRole: UserRole = isSuperAdminEmail(authUser.email)
        ? 'SUPER_ADMIN'
        : authProfile?.role && authProfile.role !== 'SUPER_ADMIN'
        ? authProfile.role
        : 'ADMIN';
      const res = await syncWorkspaceDeltaToSupabase(authUser.id, prevBaseline, state, {
        email: authUser.email || '',
        fullName:
          authProfile?.full_name ||
          (typeof authUser.user_metadata?.full_name === 'string'
            ? authUser.user_metadata.full_name
            : authUser.email?.split('@')[0] || 'Administrador'),
        role: resolvedDeltaRole,
      });

      if (res.ok) {
        lastSyncedStateRef.current = state;
        pendingCloudSyncRef.current = false;
        setCloudSyncStatus('synced');
        setCloudSyncError(null);
      } else {
        pendingCloudSyncRef.current = true;
        setCloudSyncStatus(res.schemaMissing ? 'schema_missing' : 'error');
        setCloudSyncError(res.error || 'Falha ao sincronizar alterações.');
      }
    }, 350);

    return () => {
      if (syncTimerRef.current) {
        window.clearTimeout(syncTimerRef.current);
      }
    };
  }, [state, authUser, authProfile, cloudSyncStatus]);

  // Reconcile pending sync automatically when browser comes back online
  useEffect(() => {
    if (!authUser || !supabase) return;
    const handleOnline = () => {
      if (pendingCloudSyncRef.current) {
        const resolvedOnlineRole: UserRole = isSuperAdminEmail(authUser.email)
          ? 'SUPER_ADMIN'
          : authProfile?.role && authProfile.role !== 'SUPER_ADMIN'
          ? authProfile.role
          : 'ADMIN';
        void pushFullWorkspaceToSupabase(authUser.id, state, {
          email: authUser.email || '',
          fullName: authProfile?.full_name || authUser.email?.split('@')[0] || 'Administrador',
          role: resolvedOnlineRole,
        }).then((res) => {
          if (res.ok) {
            lastSyncedStateRef.current = state;
            pendingCloudSyncRef.current = false;
            setCloudSyncStatus('synced');
            setCloudSyncError(null);
          }
        });
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [authUser, authProfile, state]);

  const hasAdminAccount = true;

  // Scoped permissions from currentUser
  // SUPER_ADMIN ONLY registers and manages companies and company ADMINs — NO access to products, employees/HR, stock, sales, or finance
  const permissions = useMemo(() => {
    const role = currentUser?.role;
    const isSuper = role === 'SUPER_ADMIN';
    const isCompanyAdmin = role === 'ADMIN';
    return {
      isSuperAdmin: isSuper,
      isAdmin: isCompanyAdmin,
      isBranchManager: role === 'GERENTE_FILIAL',
      isSeller: role === 'VENDEDOR',
      isStaff: role === 'FUNCIONARIO',
      canManageCompanies: isSuper,
      canManageCompanyAdmins: isSuper,
      canOperateSales: !isSuper,
      canOperatePurchases: !isSuper && role !== 'FUNCIONARIO',
      canSwitchCompanies: isCompanyAdmin,
      canSwitchBranches: isCompanyAdmin,
      canAccessDashboard: isCompanyAdmin || role === 'GERENTE_FILIAL',
      canManageProducts: isCompanyAdmin || role === 'GERENTE_FILIAL',
      canAdjustStock:
        isCompanyAdmin || role === 'GERENTE_FILIAL' || role === 'FUNCIONARIO',
      canAccessSuppliers: isCompanyAdmin || role === 'GERENTE_FILIAL',
      canAccessFinance: isCompanyAdmin || role === 'GERENTE_FILIAL',
      canAccessHR: isCompanyAdmin || role === 'GERENTE_FILIAL',
      canAccessReports: isCompanyAdmin || role === 'GERENTE_FILIAL',
      canManageBranchesAndTeam: isCompanyAdmin || role === 'GERENTE_FILIAL',
      canAccessSaft: isCompanyAdmin,
      canAccessCompanySettings: isCompanyAdmin,
    };
  }, [currentUser]);

  const activeCompany = useMemo(() => {
    const companies = Array.isArray(state.companies) ? state.companies : [];
    if (
      currentUser &&
      !isAdminRole(currentUser.role) &&
      currentUser.role !== 'SUPER_ADMIN'
    ) {
      return (
        companies.find((c) => c.id === currentUser.companyId) ??
        companies[0] ??
        DEFAULT_COMPANY_PROFILE
      );
    }
    return (
      companies.find((c) => c.id === state.activeCompanyId) ??
      companies[0] ??
      DEFAULT_COMPANY_PROFILE
    );
  }, [state.companies, state.activeCompanyId, currentUser]);

  const availableCompanies = useMemo(() => {
    if (!currentUser) return state.companies;
    if (isAdminRole(currentUser.role) || currentUser.role === 'SUPER_ADMIN') {
      return state.companies;
    }
    return state.companies.filter((c) => c.id === currentUser.companyId);
  }, [state.companies, currentUser]);

  const allCompanyAdmins = useMemo(() => {
    if (!permissions.canManageCompanyAdmins) return [];
    return state.users.filter((u) => u.role === 'ADMIN');
  }, [state.users, permissions.canManageCompanyAdmins]);

  const companyBranches = useMemo(
    () => state.branches.filter((b) => b.companyId === activeCompany.id),
    [state.branches, activeCompany.id]
  );

  const activeBranch = useMemo(() => {
    if (currentUser && !isAdminRole(currentUser.role) && currentUser.branchId) {
      return (
        companyBranches.find((b) => b.id === currentUser.branchId) ?? companyBranches[0]
      );
    }
    return (
      companyBranches.find((b) => b.id === state.activeBranchId) ??
      companyBranches.find((b) => b.isHeadquarters) ??
      companyBranches[0]
    );
  }, [companyBranches, state.activeBranchId, currentUser]);

  const companyUsers = useMemo(() => {
    if (permissions.isSuperAdmin) return [];
    return state.users.filter((u) => u.companyId === activeCompany.id);
  }, [state.users, activeCompany.id, permissions.isSuperAdmin]);

  const companySellers = useMemo(
    () =>
      companyUsers.filter(
        (u) => u.role === 'VENDEDOR' || u.role === 'GERENTE_FILIAL'
      ),
    [companyUsers]
  );

  const companySuppliers = useMemo(() => {
    if (!permissions.canAccessSuppliers && !permissions.canOperatePurchases) return [];
    return state.suppliers.filter((s) => s.companyId === activeCompany.id);
  }, [state.suppliers, activeCompany.id, permissions.canAccessSuppliers, permissions.canOperatePurchases]);

  const companyClients = useMemo(() => {
    if (!permissions.canOperateSales) return [];
    return state.clients.filter((c) => c.companyId === activeCompany.id);
  }, [state.clients, activeCompany.id, permissions.canOperateSales]);

  // Branch-aware product catalog (strictly hidden from SUPER_ADMIN)
  const companyProducts = useMemo(() => {
    if (!permissions.canOperateSales) return [];
    const all = state.products.filter((p) => p.companyId === activeCompany.id);
    if (!currentUser || isAdminRole(currentUser.role)) return all;
    if (currentUser.branchId) {
      return all.filter((p) => !p.branchId || p.branchId === currentUser.branchId);
    }
    return all;
  }, [state.products, activeCompany.id, currentUser, permissions.canOperateSales]);

  const companyStockMovements = useMemo(() => {
    if (!permissions.canOperateSales) return [];
    const all = (Array.isArray(state.stockMovements) ? state.stockMovements : []).filter(
      (m) => m.companyId === activeCompany.id
    );
    const scoped =
      currentUser && !isAdminRole(currentUser.role) && currentUser.branchId
        ? all.filter((m) => !m.branchId || m.branchId === currentUser.branchId)
        : all;
    return scoped.sort((a, b) =>
      String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
    );
  }, [state.stockMovements, activeCompany.id, currentUser, permissions.canOperateSales]);

  const companyPurchases = useMemo(() => {
    if (!permissions.canOperatePurchases) return [];
    const all = (Array.isArray(state.purchases) ? state.purchases : []).filter(
      (p) => p.companyId === activeCompany.id
    );
    const scoped =
      currentUser && !isAdminRole(currentUser.role) && currentUser.branchId
        ? all.filter((p) => !p.branchId || p.branchId === currentUser.branchId)
        : all;
    return scoped.sort((a, b) =>
      String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
    );
  }, [state.purchases, activeCompany.id, currentUser, permissions.canOperatePurchases]);

  const companyInvoices = useMemo(() => {
    if (!permissions.canOperateSales) return [];
    const today = getTodayISO();
    return (Array.isArray(state.invoices) ? state.invoices : [])
      .filter((inv) => {
        if (!inv || inv.companyId !== activeCompany.id) return false;
        if (currentUser?.role === 'VENDEDOR') {
          return inv.sellerId === currentUser.id || inv.branchId === currentUser.branchId;
        }
        if (currentUser && !isAdminRole(currentUser.role) && currentUser.branchId) {
          return !inv.branchId || inv.branchId === currentUser.branchId;
        }
        return true;
      })
      .map((inv) => {
        if (
          inv.docType === 'FT' &&
          (inv.status === 'EMITIDA' || inv.status === 'PARCIAL') &&
          String(inv.dueDate || '') < today &&
          toSafeNumber(inv.paidAmount, 0) < toSafeNumber(inv.totalPayable, 0)
        ) {
          return { ...inv, status: 'VENCIDA' as InvoiceStatus };
        }
        return inv;
      })
      .sort((a, b) =>
        String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
      );
  }, [state.invoices, activeCompany.id, currentUser, permissions.canOperateSales]);

  const companyReceipts = useMemo(() => {
    if (!permissions.canOperateSales) return [];
    return (Array.isArray(state.receipts) ? state.receipts : [])
      .filter((r) => {
        if (!r || r.companyId !== activeCompany.id) return false;
        if (currentUser && !isAdminRole(currentUser.role) && currentUser.branchId) {
          return !r.branchId || r.branchId === currentUser.branchId;
        }
        return true;
      })
      .sort((a, b) =>
        String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
      );
  }, [state.receipts, activeCompany.id, currentUser, permissions.canOperateSales]);

  const companyFinancialAccounts = useMemo(() => {
    if (!permissions.canAccessFinance) return [];
    const all = (Array.isArray(state.financialAccounts) ? state.financialAccounts : []).filter(
      (a) => a.companyId === activeCompany.id
    );
    if (!currentUser || isAdminRole(currentUser.role)) return all;
    if (currentUser.branchId) {
      return all.filter((a) => !a.branchId || a.branchId === currentUser.branchId);
    }
    return all;
  }, [state.financialAccounts, activeCompany.id, currentUser, permissions.canAccessFinance]);

  const companyFinancialTransactions = useMemo(() => {
    if (!permissions.canAccessFinance) return [];
    const all = (
      Array.isArray(state.financialTransactions) ? state.financialTransactions : []
    ).filter((t) => t.companyId === activeCompany.id);
    const scoped =
      currentUser && !isAdminRole(currentUser.role) && currentUser.branchId
        ? all.filter((t) => !t.branchId || t.branchId === currentUser.branchId)
        : all;
    return scoped.sort((a, b) => {
      if (b.date !== a.date) return String(b.date || '').localeCompare(String(a.date || ''));
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    });
  }, [state.financialTransactions, activeCompany.id, currentUser, permissions.canAccessFinance]);

  const companyEmployees = useMemo(() => {
    if (!permissions.canAccessHR) return [];
    const all = (Array.isArray(state.employees) ? state.employees : []).filter(
      (e) => e.companyId === activeCompany.id
    );
    if (!currentUser || isAdminRole(currentUser.role)) return all;
    if (currentUser.branchId) {
      return all.filter((e) => !e.branchId || e.branchId === currentUser.branchId);
    }
    return all;
  }, [state.employees, activeCompany.id, currentUser, permissions.canAccessHR]);

  const companyAttendanceRecords = useMemo(() => {
    if (!permissions.canAccessHR) return [];
    const all = (Array.isArray(state.attendanceRecords) ? state.attendanceRecords : []).filter(
      (a) => a.companyId === activeCompany.id
    );
    const scoped =
      currentUser && !isAdminRole(currentUser.role) && currentUser.branchId
        ? all.filter((a) => !a.branchId || a.branchId === currentUser.branchId)
        : all;
    return scoped.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  }, [state.attendanceRecords, activeCompany.id, currentUser, permissions.canAccessHR]);

  const companyPayrollRuns = useMemo(() => {
    if (!permissions.canAccessHR) return [];
    const all = (Array.isArray(state.payrollRuns) ? state.payrollRuns : []).filter(
      (p) => p.companyId === activeCompany.id
    );
    const scoped =
      currentUser && !isAdminRole(currentUser.role) && currentUser.branchId
        ? all.filter((p) => !p.branchId || p.branchId === currentUser.branchId)
        : all;
    return scoped.sort((a, b) =>
      String(b.period || '').localeCompare(String(a.period || ''))
    );
  }, [state.payrollRuns, activeCompany.id, currentUser, permissions.canAccessHR]);

  // Supabase Authentication Actions (Sign Up, Login, Logout, Password Reset & Update)
  const registerWithSupabase = async (params: {
    adminName: string;
    email: string;
    password: string;
    companyName?: string;
    companyNif?: string;
    province?: string;
  }): Promise<{ ok: boolean; needsEmailConfirmation?: boolean; error?: string }> => {
    if (!supabase) {
      return { ok: false, error: 'Ligação ao Supabase não configurada.' };
    }
    const cleanEmail = params.email.trim().toLowerCase();
    const cleanName = params.adminName.trim();
    if (!cleanName) {
      return { ok: false, error: 'Indique o seu nome completo.' };
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, error: 'Indique um endereço de email válido.' };
    }
    if (!params.password || params.password.length < 6) {
      return { ok: false, error: 'A palavra-passe deve ter pelo menos 6 caracteres.' };
    }

    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password: params.password,
      options: {
        emailRedirectTo: window.location.origin,
        data: {
          full_name: cleanName,
          company_name: params.companyName?.trim() || '',
          company_nif: params.companyNif?.trim() || '',
          province: params.province || 'Luanda',
        },
      },
    });

    if (error) {
      return { ok: false, error: translateSupabaseError(error) };
    }

    if (data.user && !data.session) {
      return { ok: true, needsEmailConfirmation: true };
    }

    return { ok: true, needsEmailConfirmation: false };
  };

  const loginWithEmailPassword = async (
    identifier: string,
    password: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!supabase) {
      return { ok: false, error: 'Ligação ao Supabase não configurada.' };
    }
    const cleanEmail = identifier.trim().toLowerCase();
    if (!cleanEmail || !password) {
      return { ok: false, error: 'Preencha o email e a palavra-passe.' };
    }

    const { error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    if (error) {
      return { ok: false, error: translateSupabaseError(error) };
    }

    return { ok: true };
  };

  const requestPasswordResetEmail = async (
    email: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!supabase) {
      return { ok: false, error: 'Ligação ao Supabase não configurada.' };
    }
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, error: 'Indique um endereço de email válido para recuperação.' };
    }

    const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo: window.location.origin,
    });

    if (error) {
      return { ok: false, error: translateSupabaseError(error) };
    }

    return { ok: true };
  };

  const completePasswordRecovery = async (
    newPassword: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!supabase) {
      return { ok: false, error: 'Ligação ao Supabase não configurada.' };
    }
    if (!newPassword || newPassword.length < 6) {
      return { ok: false, error: 'A nova palavra-passe deve ter pelo menos 6 caracteres.' };
    }

    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      return { ok: false, error: translateSupabaseError(error) };
    }

    setPasswordRecoveryMode(false);
    if (authUser) {
      void hydrateWorkspaceFromCloud(authUser);
    }
    return { ok: true };
  };

  const logout = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setAuthUser(null);
    setAuthProfile(null);
    setPasswordRecoveryMode(false);
    setCloudSyncStatus('idle');
    setCloudSyncError(null);
    lastSyncedStateRef.current = null;
  };

  const syncNowWithCloud = async (pushLocal = false): Promise<{ ok: boolean; error?: string }> => {
    if (!authUser || !supabase) {
      return { ok: false, error: 'Sessão não autenticada no Supabase.' };
    }
    if (pushLocal) {
      setCloudSyncStatus('syncing');
      const syncRole: UserRole = isSuperAdminEmail(authUser.email)
        ? 'SUPER_ADMIN'
        : authProfile?.role && authProfile.role !== 'SUPER_ADMIN'
        ? authProfile.role
        : 'ADMIN';
      const res = await pushFullWorkspaceToSupabase(authUser.id, state, {
        email: authUser.email || '',
        fullName: authProfile?.full_name || authUser.email?.split('@')[0] || 'Administrador',
        role: syncRole,
      });
      if (res.ok) {
        lastSyncedStateRef.current = state;
        pendingCloudSyncRef.current = false;
        setCloudSyncStatus('synced');
        setCloudSyncError(null);
        return { ok: true };
      }
      setCloudSyncStatus(res.schemaMissing ? 'schema_missing' : 'error');
      setCloudSyncError(res.error || 'Erro ao enviar dados para o Supabase.');
      return { ok: false, error: res.error };
    }

    await hydrateWorkspaceFromCloud(authUser, false);
    return { ok: true };
  };

  const importLegacyLocalDataToCloud = async (): Promise<{ ok: boolean; error?: string }> => {
    if (!authUser || !supabase) {
      return { ok: false, error: 'Sessão não autenticada.' };
    }
    const legacy = loadInitialState(LEGACY_STORAGE_KEY);
    setState(legacy);
    setCloudSyncStatus('syncing');
    const syncRole: UserRole = isSuperAdminEmail(authUser.email)
      ? 'SUPER_ADMIN'
      : authProfile?.role && authProfile.role !== 'SUPER_ADMIN'
      ? authProfile.role
      : 'ADMIN';
    const res = await pushFullWorkspaceToSupabase(authUser.id, legacy, {
      email: authUser.email || '',
      fullName: authProfile?.full_name || authUser.email?.split('@')[0] || 'Administrador',
      role: syncRole,
    });
    if (res.ok) {
      lastSyncedStateRef.current = legacy;
      pendingCloudSyncRef.current = false;
      setCloudSyncStatus('synced');
      setCloudSyncError(null);
      return { ok: true };
    }
    setCloudSyncStatus(res.schemaMissing ? 'schema_missing' : 'error');
    setCloudSyncError(res.error || 'Erro ao importar dados locais.');
    return { ok: false, error: res.error };
  };

  // Users / Team CRUD (Admin or Branch Manager)
  const saveUser = async (
    payload: SaveUserPayload
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!permissions.canManageBranchesAndTeam) {
      return { ok: false, error: 'Sem permissão para gerir utilizadores.' };
    }
    const cleanEmail = payload.email.trim().toLowerCase();
    if (!cleanEmail) {
      return { ok: false, error: 'O email de acesso é obrigatório.' };
    }

    const duplicate = state.users.find(
      (u) => u.email.toLowerCase() === cleanEmail && u.id !== payload.id
    );
    if (duplicate) {
      return {
        ok: false,
        error: 'Já existe um utilizador registado com este email.',
      };
    }

    // Never allow assigning SUPER_ADMIN via team form; branch manager cannot escalate to ADMIN
    const sanitizedRole: UserRole =
      payload.role === 'SUPER_ADMIN' ? 'ADMIN' : payload.role;
    const enforcedRole: UserRole =
      currentUser?.role === 'GERENTE_FILIAL' && isAdminRole(sanitizedRole)
        ? 'FUNCIONARIO'
        : sanitizedRole;
    const enforcedBranchId =
      currentUser?.role === 'GERENTE_FILIAL'
        ? currentUser.branchId
        : payload.branchId;

    if (payload.id) {
      const existing = state.users.find((u) => u.id === payload.id);
      if (!existing) return { ok: false, error: 'Utilizador não encontrado.' };

      const nextHash =
        payload.password && payload.password.trim().length > 0
          ? await hashPassword(payload.password.trim())
          : existing.passwordHash;

      const updated: SystemUser = {
        ...existing,
        code: payload.code.trim() || existing.code,
        name: payload.name.trim(),
        email: cleanEmail,
        passwordHash: nextHash,
        role: enforcedRole,
        branchId: isAdminRole(enforcedRole) ? undefined : enforcedBranchId,
        phone: payload.phone.trim(),
        commissionPercent: payload.commissionPercent,
        active: payload.active,
      };

      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === updated.id ? updated : u)),
      }));
      return { ok: true };
    }

    if (!payload.password || payload.password.trim().length < 6) {
      return {
        ok: false,
        error: 'Defina uma senha inicial com pelo menos 6 caracteres.',
      };
    }

    const passwordHash = await hashPassword(payload.password.trim());
    const newUser: SystemUser = {
      id: `usr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      companyId: activeCompany.id,
      branchId: isAdminRole(enforcedRole) ? undefined : enforcedBranchId,
      code: payload.code.trim() || `USR-${companyUsers.length + 1}`,
      name: payload.name.trim(),
      email: cleanEmail,
      passwordHash,
      role: enforcedRole,
      phone: payload.phone.trim(),
      commissionPercent: payload.commissionPercent,
      active: payload.active,
      createdAt: new Date().toISOString(),
    };

    setState((prev) => ({
      ...prev,
      users: [newUser, ...prev.users],
    }));
    return { ok: true };
  };

  const deleteUser = (userId: string) => {
    if (!permissions.canManageBranchesAndTeam) return;
    if (currentUser?.id === userId) return; // Never delete active logged-in user
    setState((prev) => ({
      ...prev,
      users: prev.users.filter((u) => u.id !== userId),
    }));
  };

  // Super Admin Exclusive: Company Administrators CRUD (role strictly locked to 'ADMIN')
  const saveCompanyAdmin = async (
    payload: SaveCompanyAdminPayload
  ): Promise<{ ok: boolean; needsEmailConfirmation?: boolean; error?: string }> => {
    if (!permissions.canManageCompanyAdmins) {
      return {
        ok: false,
        error: 'Apenas o Super Administrador pode cadastrar ou editar administradores de empresas.',
      };
    }

    const targetCompany = state.companies.find((c) => c.id === payload.companyId);
    if (!targetCompany) {
      return { ok: false, error: 'Seleccione uma empresa válida.' };
    }

    const cleanName = payload.name.trim();
    const cleanEmail = payload.email.trim().toLowerCase();
    if (!cleanName) {
      return { ok: false, error: 'O nome completo do administrador é obrigatório.' };
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, error: 'Indique um endereço de email válido.' };
    }
    if (isSuperAdminEmail(cleanEmail)) {
      return {
        ok: false,
        error: 'Este email está reservado exclusivamente para o Super Administrador.',
      };
    }

    const duplicate = state.users.find(
      (u) => u.email.toLowerCase() === cleanEmail && u.id !== payload.id
    );
    if (duplicate) {
      return {
        ok: false,
        error: 'Já existe um administrador cadastrado com este endereço de email.',
      };
    }

    if (payload.id) {
      const existing = state.users.find((u) => u.id === payload.id);
      if (!existing || existing.role !== 'ADMIN') {
        return { ok: false, error: 'Administrador da empresa não encontrado.' };
      }

      const updated: SystemUser = {
        ...existing,
        companyId: payload.companyId,
        code: payload.code?.trim() || existing.code,
        name: cleanName,
        email: existing.email,
        passwordHash: '',
        role: 'ADMIN',
        branchId: undefined,
        phone: payload.phone.trim(),
        active: payload.active,
      };

      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === updated.id ? updated : u)),
      }));
      return { ok: true };
    }

    const cleanPassword = payload.password || '';
    if (cleanPassword.length < 6) {
      return {
        ok: false,
        error: 'A senha de acesso do Administrador é obrigatória (mínimo 6 caracteres).',
      };
    }

    // Provision a real Supabase Auth account (email + password) associated with this company
    const authRes = await provisionCompanyAdminAuthAccount({
      adminName: cleanName,
      adminEmail: cleanEmail,
      adminPassword: cleanPassword,
      adminPhone: payload.phone.trim(),
      company: targetCompany,
    });

    if (!authRes.ok) {
      return {
        ok: false,
        error: authRes.error || 'Não foi possível criar a conta de acesso do Administrador.',
      };
    }

    const companyAdminCount = state.users.filter(
      (u) => u.companyId === payload.companyId && u.role === 'ADMIN'
    ).length;

    const newAdmin: SystemUser = {
      id: authRes.authUserId
        ? `usr-adm-${authRes.authUserId}`
        : `usr-adm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      companyId: payload.companyId,
      code:
        payload.code?.trim() ||
        `ADM-${String(companyAdminCount + 1).padStart(2, '0')}`,
      name: cleanName,
      email: cleanEmail,
      passwordHash: '',
      role: 'ADMIN',
      branchId: undefined,
      phone: payload.phone.trim(),
      commissionPercent: 0,
      active: payload.active,
      createdAt: new Date().toISOString(),
    };

    setState((prev) => ({
      ...prev,
      users: [newAdmin, ...prev.users],
    }));
    return { ok: true, needsEmailConfirmation: authRes.needsEmailConfirmation };
  };

  const deleteCompanyAdmin = (userId: string): { ok: boolean; error?: string } => {
    if (!permissions.canManageCompanyAdmins) {
      return {
        ok: false,
        error: 'Apenas o Super Administrador pode remover administradores de empresas.',
      };
    }
    const existing = state.users.find((u) => u.id === userId);
    if (!existing || existing.role !== 'ADMIN') {
      return { ok: false, error: 'Administrador não encontrado.' };
    }
    setState((prev) => ({
      ...prev,
      users: prev.users.filter((u) => u.id !== userId),
    }));
    return { ok: true };
  };

  // Company & Branch Actions
  const switchCompany = (companyId: string) => {
    if (!permissions.canSwitchCompanies) return;
    setState((prev) => {
      const nextBranch = prev.branches.find((b) => b.companyId === companyId);
      return {
        ...prev,
        activeCompanyId: companyId,
        activeBranchId: nextBranch?.id,
      };
    });
  };

  const switchBranch = (branchId: string) => {
    if (!permissions.canSwitchBranches) return;
    setState((prev) => ({ ...prev, activeBranchId: branchId }));
  };

  const updateActiveCompany = (updates: Partial<CompanyProfile>) => {
    if (!permissions.canAccessCompanySettings) return;
    setState((prev) => ({
      ...prev,
      companies: prev.companies.map((c) =>
        c.id === prev.activeCompanyId ? { ...c, ...updates } : c
      ),
    }));
  };

  const createNewCompany = async (
    profileInput: Omit<CompanyProfile, 'id' | 'nextNumbers'>,
    options?: {
      activateImmediately?: boolean;
      companyAdmin?: {
        name: string;
        email: string;
        phone?: string;
        password: string;
      };
    }
  ): Promise<CreateCompanyResult> => {
    if (!permissions.canManageCompanies) {
      return {
        ok: false,
        error: 'Apenas o Super Administrador pode cadastrar novas empresas.',
      };
    }

    const adminName = options?.companyAdmin?.name?.trim() || '';
    const adminEmail = options?.companyAdmin?.email?.trim().toLowerCase() || '';
    const adminPassword = options?.companyAdmin?.password || '';
    const adminPhone = options?.companyAdmin?.phone?.trim() || '';

    if (!adminName) {
      return {
        ok: false,
        error: 'O nome completo do Administrador da empresa é obrigatório.',
      };
    }
    if (!adminEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail)) {
      return {
        ok: false,
        error: 'Indique um endereço de email válido para o Administrador da empresa.',
      };
    }
    if (isSuperAdminEmail(adminEmail)) {
      return {
        ok: false,
        error: 'O email do Super Administrador não pode ser atribuído como Administrador de uma empresa.',
      };
    }
    if (adminPassword.length < 6) {
      return {
        ok: false,
        error: 'A senha de acesso do Administrador é obrigatória (mínimo 6 caracteres).',
      };
    }

    const duplicateAdmin = state.users.find((u) => u.email.toLowerCase() === adminEmail);
    if (duplicateAdmin) {
      return {
        ok: false,
        error: `Já existe um administrador cadastrado com o email ${adminEmail}.`,
      };
    }

    const now = Date.now();
    const id = `comp-${now}`;
    const newCompany: CompanyProfile = {
      ...DEFAULT_COMPANY_PROFILE,
      ...profileInput,
      id,
      nextNumbers: { FT: 1, FR: 1, FP: 1, NC: 1, ND: 1, RC: 1, GR: 1 },
    };

    // Provision real Supabase Auth credentials (email + password) associated with this company
    const authRes = await provisionCompanyAdminAuthAccount({
      adminName,
      adminEmail,
      adminPassword,
      adminPhone: adminPhone || profileInput.phone || '',
      company: newCompany,
    });

    if (!authRes.ok) {
      return {
        ok: false,
        error: authRes.error || 'Não foi possível criar a conta de acesso do Administrador.',
      };
    }

    const hqBranch: Branch = {
      id: `br-${id}`,
      companyId: id,
      code: 'SEDE',
      name: `Sede ${profileInput.province || 'Luanda'}`,
      isHeadquarters: true,
      province: profileInput.province || 'Luanda',
      municipality: profileInput.municipality || profileInput.province || 'Luanda',
      address: profileInput.address || '',
      phone: profileInput.phone || '',
      email: profileInput.email || '',
      seriesSuffix: profileInput.invoiceSeries || String(new Date().getFullYear()),
      active: true,
      createdAt: new Date().toISOString(),
    };

    const initialAdminUser: SystemUser = {
      id: authRes.authUserId ? `usr-adm-${authRes.authUserId}` : `usr-adm-${now}`,
      companyId: id,
      code: 'ADM-01',
      name: adminName,
      email: adminEmail,
      passwordHash: '',
      role: 'ADMIN',
      phone: adminPhone || profileInput.phone || '',
      commissionPercent: 0,
      active: true,
      createdAt: new Date().toISOString(),
    };

    const shouldActivate = options?.activateImmediately !== false;

    setState((prev) => ({
      ...prev,
      activeCompanyId: shouldActivate ? id : prev.activeCompanyId,
      activeBranchId: shouldActivate ? hqBranch.id : prev.activeBranchId,
      companies: [...prev.companies, newCompany],
      branches: [...prev.branches, hqBranch],
      users: [initialAdminUser, ...prev.users],
    }));

    return {
      ok: true,
      company: newCompany,
      needsEmailConfirmation: authRes.needsEmailConfirmation,
    };
  };

  const updateCompanyById = (
    companyId: string,
    updates: Partial<CompanyProfile>
  ) => {
    if (!permissions.canManageCompanies) return;
    setState((prev) => ({
      ...prev,
      companies: prev.companies.map((c) =>
        c.id === companyId ? { ...c, ...updates } : c
      ),
    }));
  };

  const deleteCompany = (companyId: string): { ok: boolean; error?: string } => {
    if (!permissions.canManageCompanies) {
      return {
        ok: false,
        error: 'Apenas o Super Administrador pode eliminar empresas.',
      };
    }
    if (state.companies.length <= 1) {
      return {
        ok: false,
        error: 'Não é possível eliminar a única empresa activa no sistema.',
      };
    }

    setState((prev) => {
      const remainingCompanies = prev.companies.filter((c) => c.id !== companyId);
      const nextActiveCompanyId =
        prev.activeCompanyId === companyId
          ? remainingCompanies[0]?.id || ''
          : prev.activeCompanyId;
      const remainingBranches = prev.branches.filter((b) => b.companyId !== companyId);
      const nextActiveBranchId =
        prev.activeCompanyId === companyId
          ? remainingBranches.find((b) => b.companyId === nextActiveCompanyId)?.id
          : prev.activeBranchId;

      return {
        ...prev,
        activeCompanyId: nextActiveCompanyId,
        activeBranchId: nextActiveBranchId,
        companies: remainingCompanies,
        branches: remainingBranches,
        users: prev.users.filter((u) => u.companyId !== companyId),
        suppliers: prev.suppliers.filter((s) => s.companyId !== companyId),
        clients: prev.clients.filter((c) => c.companyId !== companyId),
        products: prev.products.filter((p) => p.companyId !== companyId),
        stockMovements: prev.stockMovements.filter((m) => m.companyId !== companyId),
        purchases: (prev.purchases || []).filter((p) => p.companyId !== companyId),
        invoices: prev.invoices.filter((i) => i.companyId !== companyId),
        receipts: prev.receipts.filter((r) => r.companyId !== companyId),
        financialAccounts: (prev.financialAccounts || []).filter(
          (a) => a.companyId !== companyId
        ),
        financialTransactions: (prev.financialTransactions || []).filter(
          (t) => t.companyId !== companyId
        ),
        employees: (prev.employees || []).filter((e) => e.companyId !== companyId),
        attendanceRecords: (prev.attendanceRecords || []).filter(
          (a) => a.companyId !== companyId
        ),
        payrollRuns: (prev.payrollRuns || []).filter((p) => p.companyId !== companyId),
      };
    });

    return { ok: true };
  };

  // Branches CRUD
  const saveBranch = (
    data: Omit<Branch, 'id' | 'companyId' | 'createdAt'> & { id?: string }
  ): Branch | null => {
    if (!permissions.isAdmin) return null;
    if (data.id) {
      let updated!: Branch;
      setState((prev) => ({
        ...prev,
        branches: prev.branches.map((b) => {
          if (b.id === data.id) {
            updated = { ...b, ...data };
            return updated;
          }
          return data.isHeadquarters && b.companyId === prev.activeCompanyId
            ? { ...b, isHeadquarters: false }
            : b;
        }),
      }));
      return updated!;
    }

    const newBranch: Branch = {
      ...data,
      id: `br-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      companyId: activeCompany.id,
      createdAt: new Date().toISOString(),
    };

    setState((prev) => ({
      ...prev,
      activeBranchId: prev.activeBranchId || newBranch.id,
      branches: [
        ...prev.branches.map((b) =>
          data.isHeadquarters && b.companyId === prev.activeCompanyId
            ? { ...b, isHeadquarters: false }
            : b
        ),
        newBranch,
      ],
    }));

    return newBranch;
  };

  const deleteBranch = (branchId: string) => {
    if (!permissions.isAdmin) return;
    setState((prev) => {
      const remaining = prev.branches.filter((b) => b.id !== branchId);
      const nextActive =
        prev.activeBranchId === branchId
          ? remaining.find((b) => b.companyId === prev.activeCompanyId)?.id
          : prev.activeBranchId;
      return {
        ...prev,
        activeBranchId: nextActive,
        branches: remaining,
      };
    });
  };

  // Suppliers CRUD
  const saveSupplier = (
    data: Omit<Supplier, 'id' | 'companyId' | 'createdAt'> & { id?: string }
  ): Supplier | null => {
    if (!permissions.canAccessSuppliers) return null;
    if (data.id) {
      let updated!: Supplier;
      setState((prev) => ({
        ...prev,
        suppliers: prev.suppliers.map((s) => {
          if (s.id === data.id) {
            updated = { ...s, ...data };
            return updated;
          }
          return s;
        }),
      }));
      return updated!;
    }

    const newSup: Supplier = {
      ...data,
      id: `sup-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      companyId: activeCompany.id,
      createdAt: new Date().toISOString(),
    };

    setState((prev) => ({
      ...prev,
      suppliers: [newSup, ...prev.suppliers],
    }));
    return newSup;
  };

  const deleteSupplier = (supplierId: string) => {
    if (!permissions.canAccessSuppliers) return;
    setState((prev) => ({
      ...prev,
      suppliers: prev.suppliers.filter((s) => s.id !== supplierId),
    }));
  };

  // Client Actions
  const saveClient = (
    data: Omit<Client, 'id' | 'companyId' | 'createdAt'> & { id?: string }
  ): Client => {
    if (!permissions.canOperateSales) {
      return {
        ...data,
        id: data.id || 'blocked',
        companyId: activeCompany.id,
        createdAt: new Date().toISOString(),
      };
    }
    if (data.id) {
      let updatedClient!: Client;
      setState((prev) => ({
        ...prev,
        clients: prev.clients.map((c) => {
          if (c.id === data.id) {
            updatedClient = { ...c, ...data };
            return updatedClient;
          }
          return c;
        }),
      }));
      return updatedClient!;
    }

    const newClient: Client = {
      ...data,
      id: `cli-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      companyId: activeCompany.id,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      clients: [newClient, ...prev.clients],
    }));
    return newClient;
  };

  const deleteClient = (clientId: string) => {
    if (!permissions.canManageProducts) return; // Sellers & staff don't delete clients
    setState((prev) => ({
      ...prev,
      clients: prev.clients.filter((c) => c.id !== clientId),
    }));
  };

  // Product Actions (STRICTLY BLOCKED for VENDEDOR & FUNCIONARIO; Branch-locked for GERENTE_FILIAL)
  const saveProduct = (
    data: Omit<Product, 'id' | 'companyId'> & { id?: string }
  ): Product | null => {
    if (!permissions.canManageProducts) {
      return null;
    }

    // If GERENTE_FILIAL, force branchId to their own branch
    const enforcedBranchId =
      currentUser?.role === 'GERENTE_FILIAL' ? currentUser.branchId : data.branchId;

    if (data.id) {
      const existing = state.products.find((p) => p.id === data.id);
      if (
        currentUser?.role === 'GERENTE_FILIAL' &&
        existing &&
        existing.branchId !== currentUser.branchId
      ) {
        return null; // Branch managers cannot modify global or other branches' products
      }

      let updated!: Product;
      setState((prev) => ({
        ...prev,
        products: prev.products.map((p) => {
          if (p.id === data.id) {
            updated = { ...p, ...data, branchId: enforcedBranchId };
            return updated;
          }
          return p;
        }),
      }));
      return updated!;
    }

    const newProd: Product = {
      ...data,
      branchId: enforcedBranchId,
      id: `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      companyId: activeCompany.id,
    };
    setState((prev) => ({
      ...prev,
      products: [newProd, ...prev.products],
    }));
    return newProd;
  };

  const deleteProduct = (productId: string) => {
    if (!permissions.canManageProducts) return;
    const existing = state.products.find((p) => p.id === productId);
    if (
      currentUser?.role === 'GERENTE_FILIAL' &&
      existing &&
      existing.branchId !== currentUser.branchId
    ) {
      return;
    }
    setState((prev) => ({
      ...prev,
      products: prev.products.filter((p) => p.id !== productId),
    }));
  };

  // Stock Movement Registration (ADMIN/Manager/Staff all movements; VENDEDOR allowed ENTRADA replenishment)
  const recordStockMovement = (params: {
    productId: string;
    type: StockMovementType;
    quantity: number;
    branchId?: string;
    supplierId?: string;
    unitCost?: number;
    reference: string;
    notes: string;
    date: string;
  }) => {
    const canPerform =
      permissions.canAdjustStock ||
      (permissions.canOperatePurchases && params.type === 'ENTRADA');
    if (!canPerform) return;
    setState((prev) => {
      const prevProducts = Array.isArray(prev.products) ? prev.products : [];
      const prevMovements = Array.isArray(prev.stockMovements) ? prev.stockMovements : [];
      const prevBranches = Array.isArray(prev.branches) ? prev.branches : [];
      const prevSuppliers = Array.isArray(prev.suppliers) ? prev.suppliers : [];
      const prod = prevProducts.find((p) => p.id === params.productId);
      if (!prod) return prev;

      const delta =
        params.type === 'ENTRADA' || params.type === 'DEVOLUCAO'
          ? Math.abs(params.quantity)
          : params.type === 'SAIDA' || params.type === 'VENDA'
          ? -Math.abs(params.quantity)
          : params.quantity - toSafeNumber(prod.stockQuantity, 0);

      const previousStock = toSafeNumber(prod.stockQuantity, 0);
      const newStock =
        params.type === 'AJUSTE'
          ? Math.max(0, params.quantity)
          : Math.max(0, Number((previousStock + delta).toFixed(2)));

      const enforcedBranchId =
        currentUser && !isAdminRole(currentUser.role) && currentUser.branchId
          ? currentUser.branchId
          : params.branchId;
      const branch = prevBranches.find((b) => b.id === enforcedBranchId) ?? activeBranch;
      const supplier = prevSuppliers.find((s) => s.id === params.supplierId);

      const movement: StockMovement = {
        id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        companyId: activeCompany.id,
        productId: prod.id,
        productCode: prod.code || 'ART',
        productName: prod.name || 'Artigo',
        branchId: branch?.id,
        branchName: branch?.name,
        supplierId: supplier?.id,
        supplierName: supplier?.name,
        type: params.type,
        quantityDelta: newStock - previousStock,
        previousStock,
        newStock,
        unitCost: params.unitCost ?? prod.costPrice,
        reference: params.reference || 'MOV-MANUAL',
        notes: params.notes,
        operatorName: currentUser?.name,
        date: params.date,
        createdAt: new Date().toISOString(),
      };

      return {
        ...prev,
        products: prevProducts.map((p) =>
          p.id === prod.id
            ? {
                ...p,
                trackStock: true,
                stockQuantity: newStock,
                costPrice:
                  params.type === 'ENTRADA' && params.unitCost !== undefined && params.unitCost > 0
                    ? params.unitCost
                    : p.costPrice,
              }
            : p
        ),
        stockMovements: [movement, ...prevMovements],
      };
    });
  };

  // Purchases (Compras a Fornecedores sincronizadas com Stock e Tesouraria)
  const createPurchase = (payload: CreatePurchasePayload): Purchase | null => {
    if (!permissions.canOperatePurchases) return null;
    const validInputs = (Array.isArray(payload.items) ? payload.items : []).filter(
      (item) => item.productId && toSafeNumber(item.quantity, 0) > 0
    );
    if (validInputs.length === 0) return null;

    const targetCompanyId = activeCompany.id;
    const safeBranches = Array.isArray(state.branches) ? state.branches : [];
    const safeSuppliers = Array.isArray(state.suppliers) ? state.suppliers : [];
    const safeProducts = Array.isArray(state.products) ? state.products : [];
    const safeNextNumbers = activeCompany.nextNumbers ?? DEFAULT_COMPANY_PROFILE.nextNumbers;

    const effectiveBranchId =
      currentUser && !isAdminRole(currentUser.role) && currentUser.branchId
        ? currentUser.branchId
        : payload.branchId;
    const branch = safeBranches.find((b) => b.id === effectiveBranchId) ?? activeBranch;
    const supplier = payload.supplierId
      ? safeSuppliers.find((s) => s.id === payload.supplierId)
      : undefined;

    const purchaseNumber = Math.max(1, toSafeNumber(safeNextNumbers.CP, 1));
    const series =
      branch?.seriesSuffix ||
      activeCompany.invoiceSeries ||
      String(new Date().getFullYear());
    const fullNumber = `CP ${series}/${purchaseNumber}`;
    const issueDate = payload.issueDate || getTodayISO();
    const nowIso = new Date().toISOString();
    const purchaseId = `pur-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    const supplierName =
      supplier?.name || payload.supplierName?.trim() || 'Compra Directa / Fornecedor Avulso';
    const supplierNif = supplier?.nif || payload.supplierNif?.trim() || undefined;
    const supplierDocNumber = payload.supplierDocNumber?.trim() || undefined;

    // Aggregate quantities per product for accurate stock snapshot preview on returned object
    const purchaseLines: PurchaseLine[] = [];
    const runningStock = new Map<string, number>();
    for (const p of safeProducts) {
      runningStock.set(p.id, toSafeNumber(p.stockQuantity, 0));
    }

    for (let idx = 0; idx < validInputs.length; idx++) {
      const input = validInputs[idx];
      const prod = safeProducts.find((p) => p.id === input.productId && p.companyId === targetCompanyId);
      if (!prod) continue;
      const qty = Number(Math.max(0, toSafeNumber(input.quantity, 0)).toFixed(2));
      const unitCost = Number(Math.max(0, toSafeNumber(input.unitCost, 0)).toFixed(2));
      const prevStock = runningStock.get(prod.id) ?? 0;
      const nextStock = Number((prevStock + qty).toFixed(2));
      runningStock.set(prod.id, nextStock);

      purchaseLines.push({
        id: `purl-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        productId: prod.id,
        productCode: prod.code || 'ART',
        productName: prod.name || 'Artigo',
        unit: prod.unit || 'UN',
        quantity: qty,
        unitCost,
        totalCost: Number((qty * unitCost).toFixed(2)),
        previousStock: prevStock,
        newStock: nextStock,
      });
    }

    if (purchaseLines.length === 0) return null;

    const totalAmount = Number(
      purchaseLines.reduce((sum, l) => sum + l.totalCost, 0).toFixed(2)
    );

    const companyAccs = (
      Array.isArray(state.financialAccounts) ? state.financialAccounts : []
    ).filter((a) => a.companyId === targetCompanyId && a.active);
    const preferredType: FinancialAccountType =
      payload.paymentMethod === 'NUMERARIO'
        ? 'CAIXA'
        : payload.paymentMethod === 'TPA' || payload.paymentMethod === 'MULTICAIXA'
        ? 'TPA_MULTICAIXA'
        : 'BANCO';
    const matchedAccount =
      companyAccs.find(
        (a) => a.type === preferredType && (!branch || !a.branchId || a.branchId === branch.id)
      ) ??
      companyAccs.find((a) => !branch || !a.branchId || a.branchId === branch.id) ??
      companyAccs[0];

    const finTxId =
      matchedAccount && totalAmount > 0
        ? `fin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
        : undefined;

    const newPurchase: Purchase = {
      id: purchaseId,
      companyId: targetCompanyId,
      branchId: branch?.id,
      branchName: branch?.name,
      operatorId: currentUser?.id,
      operatorName: currentUser?.name,
      supplierId: supplier?.id,
      supplierName,
      supplierNif,
      supplierDocNumber,
      series,
      number: purchaseNumber,
      fullNumber,
      issueDate,
      paymentMethod: payload.paymentMethod || 'TRANSFERENCIA',
      paymentStatus: payload.paymentStatus === 'PENDENTE' ? 'PENDENTE' : 'PAGO',
      financialTransactionId: finTxId,
      items: purchaseLines,
      totalAmount,
      status: 'RECEBIDA',
      notes: payload.notes?.trim() || '',
      createdAt: nowIso,
    };

    setState((prev) => {
      const prevProducts = Array.isArray(prev.products) ? prev.products : [];
      const prevMovements = Array.isArray(prev.stockMovements) ? prev.stockMovements : [];
      const prevPurchases = Array.isArray(prev.purchases) ? prev.purchases : [];
      const prevCompanies = Array.isArray(prev.companies) ? prev.companies : [];
      const prevFinTx = Array.isArray(prev.financialTransactions)
        ? prev.financialTransactions
        : [];

      const createdMovements: StockMovement[] = [];
      let nextProducts = [...prevProducts];

      for (const item of purchaseLines) {
        let updatedProd: Product | undefined;
        let prevQty = 0;
        let nextQty = 0;
        nextProducts = nextProducts.map((p) => {
          if (p.id !== item.productId) return p;
          prevQty = toSafeNumber(p.stockQuantity, 0);
          nextQty = Number((prevQty + item.quantity).toFixed(2));
          updatedProd = {
            ...p,
            trackStock: true,
            stockQuantity: nextQty,
            costPrice: item.unitCost > 0 ? item.unitCost : p.costPrice,
          };
          return updatedProd;
        });

        if (updatedProd) {
          createdMovements.unshift({
            id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            companyId: targetCompanyId,
            productId: updatedProd.id,
            productCode: updatedProd.code || 'ART',
            productName: updatedProd.name || 'Artigo',
            branchId: branch?.id,
            branchName: branch?.name,
            supplierId: supplier?.id,
            supplierName,
            type: 'ENTRADA',
            quantityDelta: item.quantity,
            previousStock: prevQty,
            newStock: nextQty,
            unitCost: item.unitCost,
            reference: supplierDocNumber || fullNumber,
            notes:
              payload.notes?.trim() ||
              `Compra ${fullNumber}${currentUser?.name ? ` · Operador: ${currentUser.name}` : ''}`,
            operatorName: currentUser?.name,
            purchaseId,
            purchaseFullNumber: fullNumber,
            purchaseStatus: 'RECEBIDA',
            supplierDocNumber,
            paymentMethod: newPurchase.paymentMethod,
            paymentStatus: newPurchase.paymentStatus,
            date: issueDate,
            createdAt: nowIso,
          });
        }
      }

      let nextFinTransactions = prevFinTx;
      if (finTxId && matchedAccount && totalAmount > 0) {
        const finEntry: FinancialTransaction = {
          id: finTxId,
          companyId: targetCompanyId,
          branchId: branch?.id,
          branchName: branch?.name,
          accountId: matchedAccount.id,
          accountName: matchedAccount.name,
          type: 'DESPESA',
          category: 'FORNECEDORES',
          description: `Compra ${fullNumber}${supplierDocNumber ? ` (Doc. ${supplierDocNumber})` : ''}`,
          entityName: supplierName,
          supplierId: supplier?.id,
          purchaseId,
          amount: totalAmount,
          date: issueDate,
          dueDate: newPurchase.paymentStatus === 'PENDENTE' ? issueDate : undefined,
          status: newPurchase.paymentStatus,
          paymentMethod: newPurchase.paymentMethod,
          reference: supplierDocNumber || fullNumber,
          notes: newPurchase.notes || undefined,
          createdAt: nowIso,
        };
        nextFinTransactions = [finEntry, ...prevFinTx];
      }

      return {
        ...prev,
        products: nextProducts,
        stockMovements: [...createdMovements, ...prevMovements],
        purchases: [newPurchase, ...prevPurchases],
        financialTransactions: nextFinTransactions,
        companies: prevCompanies.map((c) =>
          c.id === targetCompanyId
            ? {
                ...c,
                nextNumbers: {
                  ...(c.nextNumbers ?? DEFAULT_COMPANY_PROFILE.nextNumbers),
                  CP: purchaseNumber + 1,
                },
              }
            : c
        ),
      };
    });

    return newPurchase;
  };

  const cancelPurchase = (purchaseId: string, reason: string) => {
    if (!permissions.canOperatePurchases) return;
    setState((prev) => {
      const prevPurchases = Array.isArray(prev.purchases) ? prev.purchases : [];
      const target = prevPurchases.find(
        (p) => p.id === purchaseId && p.status !== 'ANULADA'
      );
      if (!target) return prev;

      const cleanReason = reason.trim() || 'Anulada pelo operador';
      const nowIso = new Date().toISOString();
      const today = getTodayISO();
      let nextProducts = Array.isArray(prev.products) ? [...prev.products] : [];
      const reversalMovements: StockMovement[] = [];

      for (const item of target.items) {
        let matchedProd: Product | undefined;
        let prevQty = 0;
        let nextQty = 0;
        nextProducts = nextProducts.map((p) => {
          if (p.id !== item.productId) return p;
          prevQty = toSafeNumber(p.stockQuantity, 0);
          nextQty = Math.max(0, Number((prevQty - item.quantity).toFixed(2)));
          matchedProd = { ...p, stockQuantity: nextQty };
          return matchedProd;
        });

        if (matchedProd) {
          reversalMovements.unshift({
            id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            companyId: target.companyId,
            productId: matchedProd.id,
            productCode: matchedProd.code || 'ART',
            productName: matchedProd.name || 'Artigo',
            branchId: target.branchId,
            branchName: target.branchName,
            supplierId: target.supplierId,
            supplierName: target.supplierName,
            type: 'SAIDA',
            quantityDelta: nextQty - prevQty,
            previousStock: prevQty,
            newStock: nextQty,
            unitCost: item.unitCost,
            reference: `ANUL-${target.fullNumber}`,
            notes: `Estorno de stock por anulação da compra ${target.fullNumber}: ${cleanReason}`,
            operatorName: currentUser?.name,
            purchaseId: target.id,
            purchaseFullNumber: target.fullNumber,
            purchaseStatus: 'ANULADA',
            purchaseCancelReason: cleanReason,
            date: today,
            createdAt: nowIso,
          });
        }
      }

      const updatedMovements = (
        Array.isArray(prev.stockMovements) ? prev.stockMovements : []
      ).map((m) =>
        m.purchaseId === target.id
          ? { ...m, purchaseStatus: 'ANULADA' as PurchaseStatus, purchaseCancelReason: cleanReason }
          : m
      );

      const updatedFinTx = (
        Array.isArray(prev.financialTransactions) ? prev.financialTransactions : []
      ).filter(
        (t) =>
          t.purchaseId !== target.id &&
          (!target.financialTransactionId || t.id !== target.financialTransactionId)
      );

      return {
        ...prev,
        products: nextProducts,
        stockMovements: [...reversalMovements, ...updatedMovements],
        purchases: prevPurchases.map((p) =>
          p.id === target.id
            ? { ...p, status: 'ANULADA' as PurchaseStatus, cancelReason: cleanReason }
            : p
        ),
        financialTransactions: updatedFinTx,
      };
    });
  };

  // Invoice Actions
  const createInvoice = (payload: CreateInvoicePayload): Invoice => {
    const targetCompanyId = activeCompany.id;
    const safeClients = Array.isArray(state.clients) ? state.clients : [];
    const safeBranches = Array.isArray(state.branches) ? state.branches : [];
    const safeUsers = Array.isArray(state.users) ? state.users : [];
    const safeNextNumbers = activeCompany.nextNumbers ?? DEFAULT_COMPANY_PROFILE.nextNumbers;

    const client =
      safeClients.find((c) => c.id === payload.clientId) ?? {
        id: 'unknown',
        companyId: targetCompanyId,
        name: 'Consumidor Final',
        nif: '999999999',
        type: 'PARTICULAR' as const,
        email: '',
        phone: '',
        address: activeCompany.province || 'Luanda',
        province: activeCompany.province || 'Luanda',
        city: activeCompany.municipality || activeCompany.province || 'Luanda',
        createdAt: new Date().toISOString(),
      };

    const effectiveBranchId =
      currentUser && !isAdminRole(currentUser.role) && currentUser.branchId
        ? currentUser.branchId
        : payload.branchId;
    const branch =
      safeBranches.find((b) => b.id === effectiveBranchId) ?? activeBranch;

    const effectiveSellerId =
      currentUser?.role === 'VENDEDOR' ? currentUser.id : payload.sellerId;
    const seller = safeUsers.find((u) => u.id === effectiveSellerId);

    const docNumber = Math.max(1, toSafeNumber(safeNextNumbers[payload.docType], 1));
    const series =
      branch?.seriesSuffix ||
      activeCompany.invoiceSeries ||
      String(new Date().getFullYear());
    const fullNumber = `${payload.docType} ${series}/${docNumber}`;

    const safeLines = Array.isArray(payload.lines) ? payload.lines : [];
    const subtotalGross = safeLines.reduce((sum, l) => sum + toSafeNumber(l.grossTotal, 0), 0);
    const totalDiscount = safeLines.reduce((sum, l) => sum + toSafeNumber(l.discountAmount, 0), 0);
    const taxableBase = safeLines.reduce((sum, l) => sum + toSafeNumber(l.taxableBase, 0), 0);
    const totalTax = safeLines.reduce((sum, l) => sum + toSafeNumber(l.taxAmount, 0), 0);
    const withholdingTaxRate = toSafeNumber(payload.withholdingTaxRate, 0);
    const withholdingTaxAmount = Number(
      ((taxableBase * withholdingTaxRate) / 100).toFixed(2)
    );
    const totalPayable = Math.max(
      0,
      Number((taxableBase + totalTax - withholdingTaxAmount).toFixed(2))
    );

    const isPaidImmediately = payload.docType === 'FR' && !payload.asDraft;
    const status: InvoiceStatus = payload.asDraft
      ? 'RASCUNHO'
      : isPaidImmediately
      ? 'PAGA'
      : 'EMITIDA';

    const hashCode = computeHashCode(
      `${activeCompany.nif || '999999999'}|${fullNumber}|${payload.issueDate}|${totalPayable.toFixed(2)}`
    );

    const newInvoice: Invoice = {
      id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      companyId: targetCompanyId,
      branchId: branch?.id,
      branchName: branch?.name,
      sellerId: seller?.id,
      sellerName: seller?.name || currentUser?.name,
      docType: payload.docType,
      series,
      number: docNumber,
      fullNumber,
      issueDate: payload.issueDate || getTodayISO(),
      dueDate: payload.dueDate || payload.issueDate || getTodayISO(),
      clientId: client.id,
      clientSnapshot: {
        name: client.name || 'Consumidor Final',
        nif: client.nif || '999999999',
        address: client.address || '',
        province: client.province || 'Luanda',
        city: client.city || client.province || 'Luanda',
        phone: client.phone || '',
        email: client.email || '',
      },
      lines: safeLines,
      currency: 'AOA',
      subtotalGross,
      totalDiscount,
      taxableBase,
      totalTax,
      withholdingTaxRate,
      withholdingTaxAmount,
      totalPayable,
      paidAmount: isPaidImmediately ? totalPayable : 0,
      status,
      paymentMethod: payload.paymentMethod || 'TRANSFERENCIA',
      referenceDocNumber: payload.referenceDocNumber,
      reason: payload.reason,
      transportInfo: payload.transportInfo,
      notes: payload.notes || '',
      hashCode,
      createdAt: new Date().toISOString(),
    };

    if (!permissions.canOperateSales) {
      return newInvoice;
    }

    setState((prev) => {
      const prevProducts = Array.isArray(prev.products) ? prev.products : [];
      const prevMovements = Array.isArray(prev.stockMovements) ? prev.stockMovements : [];
      const prevInvoices = Array.isArray(prev.invoices) ? prev.invoices : [];
      const prevCompanies = Array.isArray(prev.companies) ? prev.companies : [];
      let updatedProducts = prevProducts;
      const newMovements: StockMovement[] = [];

      const affectsStock =
        !payload.asDraft &&
        (payload.docType === 'FT' || payload.docType === 'FR' || payload.docType === 'NC');

      if (affectsStock) {
        const direction = payload.docType === 'NC' ? 1 : -1;
        updatedProducts = prevProducts.map((prod) => {
          if (!prod.trackStock) return prod;
          const matchingQty = safeLines
            .filter((l) => l.productId === prod.id)
            .reduce((sum, l) => sum + toSafeNumber(l.quantity, 0), 0);
          if (matchingQty <= 0) return prod;

          const prevStock = toSafeNumber(prod.stockQuantity, 0);
          const nextStock = Math.max(0, Number((prevStock + direction * matchingQty).toFixed(2)));

          newMovements.push({
            id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            companyId: targetCompanyId,
            productId: prod.id,
            productCode: prod.code || 'ART',
            productName: prod.name || 'Artigo',
            branchId: branch?.id,
            branchName: branch?.name,
            type: payload.docType === 'NC' ? 'DEVOLUCAO' : 'VENDA',
            quantityDelta: nextStock - prevStock,
            previousStock: prevStock,
            newStock: nextStock,
            reference: fullNumber,
            notes:
              payload.docType === 'NC'
                ? `Reposição de stock por Nota de Crédito ${fullNumber}.`
                : `Saída automática por emissão de ${fullNumber}.`,
            date: newInvoice.issueDate,
            createdAt: new Date().toISOString(),
          });

          return { ...prod, stockQuantity: nextStock };
        });
      }

      // Auto-sync immediate FR payment into Financial Transactions
      let nextFinTransactions = Array.isArray(prev.financialTransactions)
        ? prev.financialTransactions
        : [];
      if (isPaidImmediately && totalPayable > 0) {
        const companyAccs = (
          Array.isArray(prev.financialAccounts) ? prev.financialAccounts : []
        ).filter((a) => a.companyId === targetCompanyId && a.active);
        const preferredType: FinancialAccountType =
          payload.paymentMethod === 'NUMERARIO'
            ? 'CAIXA'
            : payload.paymentMethod === 'TPA' || payload.paymentMethod === 'MULTICAIXA'
            ? 'TPA_MULTICAIXA'
            : 'BANCO';
        const matchedAccount =
          companyAccs.find(
            (a) => a.type === preferredType && (!branch || !a.branchId || a.branchId === branch.id)
          ) ??
          companyAccs.find((a) => !branch || !a.branchId || a.branchId === branch.id) ??
          companyAccs[0];

        if (matchedAccount) {
          const finEntry: FinancialTransaction = {
            id: `fin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            companyId: targetCompanyId,
            branchId: branch?.id,
            branchName: branch?.name,
            accountId: matchedAccount.id,
            accountName: matchedAccount.name,
            type: 'RECEITA',
            category: 'VENDAS_RECEBIMENTOS',
            description: `Venda Imediata ${fullNumber}`,
            entityName: client.name || 'Consumidor Final',
            invoiceId: newInvoice.id,
            amount: totalPayable,
            date: newInvoice.issueDate,
            status: 'PAGO',
            paymentMethod: payload.paymentMethod,
            reference: fullNumber,
            createdAt: new Date().toISOString(),
          };
          nextFinTransactions = [finEntry, ...nextFinTransactions];
        }
      }

      return {
        ...prev,
        products: updatedProducts,
        stockMovements: [...newMovements, ...prevMovements],
        invoices: [newInvoice, ...prevInvoices],
        financialTransactions: nextFinTransactions,
        companies: prevCompanies.map((c) =>
          c.id === targetCompanyId
            ? {
                ...c,
                nextNumbers: {
                  ...(c.nextNumbers ?? DEFAULT_COMPANY_PROFILE.nextNumbers),
                  [payload.docType]: docNumber + 1,
                },
              }
            : c
        ),
      };
    });

    return newInvoice;
  };

  const convertProformaToFiscal = (
    proformaId: string,
    targetType: 'FT' | 'FR'
  ): Invoice | null => {
    if (!permissions.canOperateSales) return null;
    const safeInvoices = Array.isArray(state.invoices) ? state.invoices : [];
    const source = safeInvoices.find(
      (i) => i.id === proformaId && i.docType === 'FP' && i.status !== 'ANULADA'
    );
    if (!source) return null;

    const today = getTodayISO();
    const dueDate =
      targetType === 'FR'
        ? today
        : String(source.dueDate || '') >= today
        ? source.dueDate
        : today;

    const created = createInvoice({
      docType: targetType,
      issueDate: today,
      dueDate,
      clientId: source.clientId,
      branchId: source.branchId,
      sellerId: source.sellerId,
      lines: (Array.isArray(source.lines) ? source.lines : []).map((l) => ({
        ...l,
        id: `dl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      })),
      withholdingTaxRate: source.withholdingTaxRate,
      paymentMethod: source.paymentMethod,
      referenceDocNumber: source.fullNumber,
      notes: source.notes
        ? `${source.notes} (Convertida de ${source.fullNumber})`
        : `Emitida com base na Pró-Forma ${source.fullNumber}.`,
      asDraft: false,
    });

    setState((prev) => ({
      ...prev,
      invoices: (Array.isArray(prev.invoices) ? prev.invoices : []).map((inv) =>
        inv.id === source.id ? { ...inv, status: 'PAGA' as InvoiceStatus } : inv
      ),
    }));

    return created;
  };

  const finalizeDraftInvoice = (invoiceId: string) => {
    if (!permissions.canOperateSales) return;
    setState((prev) => {
      const prevInvoices = Array.isArray(prev.invoices) ? prev.invoices : [];
      const target = prevInvoices.find(
        (inv) => inv.id === invoiceId && inv.status === 'RASCUNHO'
      );
      if (!target) return prev;

      const isFR = target.docType === 'FR';
      const affectsStock =
        target.docType === 'FT' || target.docType === 'FR' || target.docType === 'NC';
      const prevProducts = Array.isArray(prev.products) ? prev.products : [];
      const prevMovements = Array.isArray(prev.stockMovements) ? prev.stockMovements : [];
      const safeLines = Array.isArray(target.lines) ? target.lines : [];
      const newMovements: StockMovement[] = [];
      let updatedProducts = prevProducts;

      if (affectsStock) {
        const direction = target.docType === 'NC' ? 1 : -1;
        updatedProducts = prevProducts.map((prod) => {
          if (!prod.trackStock) return prod;
          const matchingQty = safeLines
            .filter((l) => l.productId === prod.id)
            .reduce((sum, l) => sum + toSafeNumber(l.quantity, 0), 0);
          if (matchingQty <= 0) return prod;

          const prevStock = toSafeNumber(prod.stockQuantity, 0);
          const nextStock = Math.max(0, Number((prevStock + direction * matchingQty).toFixed(2)));
          newMovements.push({
            id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            companyId: target.companyId,
            productId: prod.id,
            productCode: prod.code || 'ART',
            productName: prod.name || 'Artigo',
            branchId: target.branchId,
            branchName: target.branchName,
            type: target.docType === 'NC' ? 'DEVOLUCAO' : 'VENDA',
            quantityDelta: nextStock - prevStock,
            previousStock: prevStock,
            newStock: nextStock,
            reference: target.fullNumber,
            notes:
              target.docType === 'NC'
                ? `Reposição de stock por emissão de ${target.fullNumber}.`
                : `Saída automática por emissão de ${target.fullNumber}.`,
            operatorName: currentUser?.name,
            date: target.issueDate || getTodayISO(),
            createdAt: new Date().toISOString(),
          });
          return { ...prod, stockQuantity: nextStock };
        });
      }

      let nextFinTransactions = Array.isArray(prev.financialTransactions)
        ? prev.financialTransactions
        : [];
      const totalPayable = toSafeNumber(target.totalPayable, 0);
      if (isFR && totalPayable > 0) {
        const companyAccs = (
          Array.isArray(prev.financialAccounts) ? prev.financialAccounts : []
        ).filter((a) => a.companyId === target.companyId && a.active);
        const preferredType: FinancialAccountType =
          target.paymentMethod === 'NUMERARIO'
            ? 'CAIXA'
            : target.paymentMethod === 'TPA' || target.paymentMethod === 'MULTICAIXA'
            ? 'TPA_MULTICAIXA'
            : 'BANCO';
        const matchedAccount =
          companyAccs.find(
            (a) =>
              a.type === preferredType &&
              (!target.branchId || !a.branchId || a.branchId === target.branchId)
          ) ??
          companyAccs.find(
            (a) => !target.branchId || !a.branchId || a.branchId === target.branchId
          ) ??
          companyAccs[0];

        if (matchedAccount) {
          const finEntry: FinancialTransaction = {
            id: `fin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            companyId: target.companyId,
            branchId: target.branchId,
            branchName: target.branchName,
            accountId: matchedAccount.id,
            accountName: matchedAccount.name,
            type: 'RECEITA',
            category: 'VENDAS_RECEBIMENTOS',
            description: `Venda Imediata ${target.fullNumber}`,
            entityName: target.clientSnapshot?.name || 'Consumidor Final',
            invoiceId: target.id,
            amount: totalPayable,
            date: target.issueDate || getTodayISO(),
            status: 'PAGO',
            paymentMethod: target.paymentMethod,
            reference: target.fullNumber,
            createdAt: new Date().toISOString(),
          };
          nextFinTransactions = [finEntry, ...nextFinTransactions];
        }
      }

      return {
        ...prev,
        products: updatedProducts,
        stockMovements: [...newMovements, ...prevMovements],
        financialTransactions: nextFinTransactions,
        invoices: prevInvoices.map((inv) =>
          inv.id === target.id
            ? {
                ...inv,
                status: isFR ? ('PAGA' as InvoiceStatus) : ('EMITIDA' as InvoiceStatus),
                paidAmount: isFR ? totalPayable : toSafeNumber(inv.paidAmount, 0),
              }
            : inv
        ),
      };
    });
  };

  const cancelInvoice = (invoiceId: string, reason: string) => {
    if (!permissions.canOperateSales) return;
    setState((prev) => {
      const prevInvoices = Array.isArray(prev.invoices) ? prev.invoices : [];
      const target = prevInvoices.find(
        (inv) => inv.id === invoiceId && inv.status !== 'ANULADA'
      );
      if (!target) return prev;

      const cleanReason = reason || 'Anulado a pedido do emitente';
      const shouldReverseStock =
        target.status !== 'RASCUNHO' &&
        (target.docType === 'FT' || target.docType === 'FR' || target.docType === 'NC');

      let updatedProducts = Array.isArray(prev.products) ? prev.products : [];
      const prevMovements = Array.isArray(prev.stockMovements) ? prev.stockMovements : [];
      const safeLines = Array.isArray(target.lines) ? target.lines : [];
      const reversalMovements: StockMovement[] = [];

      if (shouldReverseStock) {
        const reversalDirection = target.docType === 'NC' ? -1 : 1;
        updatedProducts = updatedProducts.map((prod) => {
          if (!prod.trackStock) return prod;
          const matchingQty = safeLines
            .filter((l) => l.productId === prod.id)
            .reduce((sum, l) => sum + toSafeNumber(l.quantity, 0), 0);
          if (matchingQty <= 0) return prod;

          const prevStock = toSafeNumber(prod.stockQuantity, 0);
          const nextStock = Math.max(
            0,
            Number((prevStock + reversalDirection * matchingQty).toFixed(2))
          );

          reversalMovements.push({
            id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            companyId: target.companyId,
            productId: prod.id,
            productCode: prod.code || 'ART',
            productName: prod.name || 'Artigo',
            branchId: target.branchId,
            branchName: target.branchName,
            type: target.docType === 'NC' ? 'SAIDA' : 'DEVOLUCAO',
            quantityDelta: nextStock - prevStock,
            previousStock: prevStock,
            newStock: nextStock,
            reference: `ANUL-${target.fullNumber}`,
            notes: `Reposição automática por anulação de ${target.fullNumber}: ${cleanReason}`,
            operatorName: currentUser?.name,
            date: getTodayISO(),
            createdAt: new Date().toISOString(),
          });

          return { ...prod, stockQuantity: nextStock };
        });
      }

      return {
        ...prev,
        products: updatedProducts,
        stockMovements: [...reversalMovements, ...prevMovements],
        invoices: prevInvoices.map((inv) =>
          inv.id === target.id
            ? {
                ...inv,
                status: 'ANULADA' as InvoiceStatus,
                reason: cleanReason,
              }
            : inv
        ),
      };
    });
  };

  // Receipt Actions
  const issueReceipt = (params: {
    invoiceId: string;
    amount: number;
    issueDate: string;
    paymentMethod: PaymentMethod;
    reference: string;
    notes: string;
  }): Receipt | null => {
    if (!permissions.canOperateSales) return null;
    const safeInvoices = Array.isArray(state.invoices) ? state.invoices : [];
    const targetInv = safeInvoices.find((i) => i.id === params.invoiceId);
    if (!targetInv) return null;

    const targetCompanyId = activeCompany.id;
    const safeNextNumbers = activeCompany.nextNumbers ?? DEFAULT_COMPANY_PROFILE.nextNumbers;
    const rcNum = Math.max(1, toSafeNumber(safeNextNumbers.RC, 1));
    const series = activeCompany.invoiceSeries || String(new Date().getFullYear());
    const fullNumber = `RC ${series}/${rcNum}`;
    const clientName = targetInv.clientSnapshot?.name || 'Consumidor Final';
    const clientNif = targetInv.clientSnapshot?.nif || '999999999';

    const newReceipt: Receipt = {
      id: `rc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      companyId: targetCompanyId,
      branchId: targetInv.branchId,
      series,
      number: rcNum,
      fullNumber,
      invoiceId: targetInv.id,
      invoiceFullNumber: targetInv.fullNumber,
      clientId: targetInv.clientId,
      clientName,
      clientNif,
      issueDate: params.issueDate || getTodayISO(),
      amount: toSafeNumber(params.amount, 0),
      paymentMethod: params.paymentMethod || 'TRANSFERENCIA',
      reference: params.reference || '',
      notes: params.notes || '',
      createdAt: new Date().toISOString(),
    };

    const totalPayable = toSafeNumber(targetInv.totalPayable, 0);
    const prevPaid = toSafeNumber(targetInv.paidAmount, 0);
    const newPaid = Math.min(
      totalPayable,
      Number((prevPaid + toSafeNumber(params.amount, 0)).toFixed(2))
    );
    const newStatus: InvoiceStatus =
      newPaid >= totalPayable - 0.01 ? 'PAGA' : 'PARCIAL';

    setState((prev) => {
      const companyAccs = (
        Array.isArray(prev.financialAccounts) ? prev.financialAccounts : []
      ).filter((a) => a.companyId === targetCompanyId && a.active);
      const preferredType: FinancialAccountType =
        params.paymentMethod === 'NUMERARIO'
          ? 'CAIXA'
          : params.paymentMethod === 'TPA' || params.paymentMethod === 'MULTICAIXA'
          ? 'TPA_MULTICAIXA'
          : 'BANCO';
      const matchedAccount =
        companyAccs.find(
          (a) =>
            a.type === preferredType &&
            (!targetInv.branchId || !a.branchId || a.branchId === targetInv.branchId)
        ) ??
        companyAccs.find(
          (a) => !targetInv.branchId || !a.branchId || a.branchId === targetInv.branchId
        ) ??
        companyAccs[0];

      let nextFinTransactions = Array.isArray(prev.financialTransactions)
        ? prev.financialTransactions
        : [];
      if (matchedAccount && params.amount > 0) {
        const finEntry: FinancialTransaction = {
          id: `fin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          companyId: targetCompanyId,
          branchId: targetInv.branchId,
          branchName: targetInv.branchName,
          accountId: matchedAccount.id,
          accountName: matchedAccount.name,
          type: 'RECEITA',
          category: 'VENDAS_RECEBIMENTOS',
          description: `Recebimento ${fullNumber} (Ref. ${targetInv.fullNumber})`,
          entityName: clientName,
          invoiceId: targetInv.id,
          amount: params.amount,
          date: newReceipt.issueDate,
          status: 'PAGO',
          paymentMethod: params.paymentMethod,
          reference: params.reference || fullNumber,
          notes: params.notes || undefined,
          createdAt: new Date().toISOString(),
        };
        nextFinTransactions = [finEntry, ...nextFinTransactions];
      }

      return {
        ...prev,
        receipts: [newReceipt, ...(Array.isArray(prev.receipts) ? prev.receipts : [])],
        financialTransactions: nextFinTransactions,
        invoices: (Array.isArray(prev.invoices) ? prev.invoices : []).map((inv) =>
          inv.id === targetInv.id
            ? {
                ...inv,
                paidAmount: newPaid,
                status: newStatus,
              }
            : inv
        ),
        companies: (Array.isArray(prev.companies) ? prev.companies : []).map((c) =>
          c.id === targetCompanyId
            ? {
                ...c,
                nextNumbers: {
                  ...(c.nextNumbers ?? DEFAULT_COMPANY_PROFILE.nextNumbers),
                  RC: rcNum + 1,
                },
              }
            : c
        ),
      };
    });

    return newReceipt;
  };

  // Financial Management Actions (Accounts, Transactions, Settlements)
  const saveFinancialAccount = (
    data: Omit<FinancialAccount, 'id' | 'companyId' | 'createdAt'> & { id?: string }
  ): FinancialAccount | null => {
    if (!permissions.canAccessFinance) return null;
    const enforcedBranchId =
      currentUser?.role === 'GERENTE_FILIAL' ? currentUser.branchId : data.branchId;

    if (data.id) {
      let updated!: FinancialAccount;
      setState((prev) => ({
        ...prev,
        financialAccounts: (prev.financialAccounts || []).map((a) => {
          if (a.id === data.id) {
            updated = { ...a, ...data, branchId: enforcedBranchId };
            return updated;
          }
          return a;
        }),
      }));
      return updated!;
    }

    const newAcc: FinancialAccount = {
      ...data,
      branchId: enforcedBranchId,
      id: `acc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      companyId: activeCompany.id,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      financialAccounts: [...(prev.financialAccounts || []), newAcc],
    }));
    return newAcc;
  };

  const deleteFinancialAccount = (accountId: string) => {
    if (!permissions.canAccessFinance) return;
    setState((prev) => ({
      ...prev,
      financialAccounts: (prev.financialAccounts || []).filter((a) => a.id !== accountId),
    }));
  };

  const saveFinancialTransaction = (
    data: Omit<
      FinancialTransaction,
      'id' | 'companyId' | 'branchName' | 'accountName' | 'createdAt'
    > & { id?: string }
  ): FinancialTransaction | null => {
    if (!permissions.canAccessFinance) return null;

    const enforcedBranchId =
      currentUser?.role === 'GERENTE_FILIAL' ? currentUser.branchId : data.branchId;
    const branch = state.branches.find((b) => b.id === enforcedBranchId);
    const account = (state.financialAccounts || []).find((a) => a.id === data.accountId);

    if (data.id) {
      let updated!: FinancialTransaction;
      setState((prev) => ({
        ...prev,
        financialTransactions: (prev.financialTransactions || []).map((t) => {
          if (t.id === data.id) {
            updated = {
              ...t,
              ...data,
              branchId: enforcedBranchId,
              branchName: branch?.name,
              accountName: account?.name || t.accountName,
            };
            return updated;
          }
          return t;
        }),
      }));
      return updated!;
    }

    const newTx: FinancialTransaction = {
      ...data,
      id: `fin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      companyId: activeCompany.id,
      branchId: enforcedBranchId,
      branchName: branch?.name,
      accountName: account?.name || 'Conta Financeira',
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      financialTransactions: [newTx, ...(prev.financialTransactions || [])],
    }));
    return newTx;
  };

  const settleFinancialTransaction = (params: {
    transactionId: string;
    accountId: string;
    paymentMethod: PaymentMethod;
    reference: string;
    date: string;
  }) => {
    if (!permissions.canAccessFinance) return;
    const account = (state.financialAccounts || []).find((a) => a.id === params.accountId);
    setState((prev) => ({
      ...prev,
      financialTransactions: (prev.financialTransactions || []).map((t) =>
        t.id === params.transactionId
          ? {
              ...t,
              status: 'PAGO' as FinancialTransactionStatus,
              accountId: params.accountId || t.accountId,
              accountName: account?.name || t.accountName,
              paymentMethod: params.paymentMethod,
              reference: params.reference || t.reference,
              date: params.date || t.date,
            }
          : t
      ),
    }));
  };

  const deleteFinancialTransaction = (transactionId: string) => {
    if (!permissions.canAccessFinance) return;
    setState((prev) => ({
      ...prev,
      financialTransactions: (prev.financialTransactions || []).filter(
        (t) => t.id !== transactionId
      ),
    }));
  };

  // Human Resources, Attendance & Payroll Actions
  const saveEmployee = (
    data: Omit<Employee, 'id' | 'companyId' | 'createdAt'> & { id?: string }
  ): Employee | null => {
    if (!permissions.canAccessHR) return null;
    const enforcedBranchId =
      currentUser?.role === 'GERENTE_FILIAL' ? currentUser.branchId : data.branchId;

    if (data.id) {
      let updated!: Employee;
      setState((prev) => ({
        ...prev,
        employees: (prev.employees || []).map((e) => {
          if (e.id === data.id) {
            updated = { ...e, ...data, branchId: enforcedBranchId };
            return updated;
          }
          return e;
        }),
      }));
      return updated!;
    }

    const newEmp: Employee = {
      ...data,
      branchId: enforcedBranchId,
      id: `emp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      companyId: activeCompany.id,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      employees: [newEmp, ...(prev.employees || [])],
    }));
    return newEmp;
  };

  const deleteEmployee = (employeeId: string) => {
    if (!permissions.canAccessHR) return;
    setState((prev) => ({
      ...prev,
      employees: (prev.employees || []).filter((e) => e.id !== employeeId),
    }));
  };

  const recordAttendance = (
    data: Omit<AttendanceRecord, 'id' | 'companyId' | 'employeeName' | 'branchId' | 'createdAt'>
  ): AttendanceRecord | null => {
    if (!permissions.canAccessHR) return null;
    const emp = (state.employees || []).find((e) => e.id === data.employeeId);
    if (!emp) return null;

    const newRec: AttendanceRecord = {
      ...data,
      id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      companyId: activeCompany.id,
      branchId: emp.branchId,
      employeeName: emp.name,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      attendanceRecords: [newRec, ...(prev.attendanceRecords || [])],
    }));
    return newRec;
  };

  const deleteAttendance = (recordId: string) => {
    if (!permissions.canAccessHR) return;
    setState((prev) => ({
      ...prev,
      attendanceRecords: (prev.attendanceRecords || []).filter((r) => r.id !== recordId),
    }));
  };

  const savePayrollRun = (params: {
    id?: string;
    period: string;
    issueDate: string;
    branchId?: string;
    entries: PayrollEntry[];
    notes?: string;
  }): PayrollRun | null => {
    if (!permissions.canAccessHR) return null;
    const enforcedBranchId =
      currentUser?.role === 'GERENTE_FILIAL' ? currentUser.branchId : params.branchId;

    const totalGross = Number(
      params.entries.reduce((s, e) => s + e.grossSalary, 0).toFixed(2)
    );
    const totalAbsenceDeductions = Number(
      params.entries.reduce((s, e) => s + e.absenceDeduction, 0).toFixed(2)
    );
    const totalInssEmployee = Number(
      params.entries.reduce((s, e) => s + e.inssEmployee3, 0).toFixed(2)
    );
    const totalInssEmployer = Number(
      params.entries.reduce((s, e) => s + e.inssEmployer8, 0).toFixed(2)
    );
    const totalIrt = Number(
      params.entries.reduce((s, e) => s + e.irtAmount, 0).toFixed(2)
    );
    const totalNet = Number(
      params.entries.reduce((s, e) => s + e.netSalary, 0).toFixed(2)
    );

    if (params.id) {
      let updated!: PayrollRun;
      setState((prev) => ({
        ...prev,
        payrollRuns: (prev.payrollRuns || []).map((run) => {
          if (run.id === params.id) {
            updated = {
              ...run,
              period: params.period,
              periodLabel: formatPayrollPeriodLabel(params.period),
              issueDate: params.issueDate,
              branchId: enforcedBranchId,
              entries: params.entries,
              totalGross,
              totalAbsenceDeductions,
              totalInssEmployee,
              totalInssEmployer,
              totalIrt,
              totalNet,
              notes: params.notes,
            };
            return updated;
          }
          return run;
        }),
      }));
      return updated!;
    }

    const newRun: PayrollRun = {
      id: `pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      companyId: activeCompany.id,
      branchId: enforcedBranchId,
      period: params.period,
      periodLabel: formatPayrollPeriodLabel(params.period),
      issueDate: params.issueDate,
      status: 'PROCESSADA',
      entries: params.entries,
      totalGross,
      totalAbsenceDeductions,
      totalInssEmployee,
      totalInssEmployer,
      totalIrt,
      totalNet,
      notes: params.notes,
      createdAt: new Date().toISOString(),
    };

    setState((prev) => ({
      ...prev,
      payrollRuns: [newRun, ...(prev.payrollRuns || [])],
    }));
    return newRun;
  };

  const payPayrollRun = (params: {
    payrollRunId: string;
    accountId: string;
    paymentMethod: PaymentMethod;
    paymentDate: string;
    launchTaxesAsPayables: boolean;
  }) => {
    if (!permissions.canAccessHR) return;
    const run = (state.payrollRuns || []).find((r) => r.id === params.payrollRunId);
    if (!run || run.status === 'PAGA') return;

    const account = (state.financialAccounts || []).find((a) => a.id === params.accountId);
    const branch = state.branches.find((b) => b.id === run.branchId);
    const totalInss11 = Number((run.totalInssEmployee + run.totalInssEmployer).toFixed(2));

    const newTransactions: FinancialTransaction[] = [];

    if (run.totalNet > 0 && account) {
      newTransactions.push({
        id: `fin-sal-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        companyId: activeCompany.id,
        branchId: run.branchId,
        branchName: branch?.name,
        accountId: account.id,
        accountName: account.name,
        type: 'DESPESA',
        category: 'SALARIOS',
        description: `Pagamento de Salários — ${run.periodLabel} (${run.entries.length} func.)`,
        entityName: `${run.entries.length} Colaboradores`,
        amount: run.totalNet,
        date: params.paymentDate,
        status: 'PAGO',
        paymentMethod: params.paymentMethod,
        reference: `FOLHA-${run.period}`,
        notes: `Salários líquidos processados na folha ${run.periodLabel}.`,
        createdAt: new Date().toISOString(),
      });
    }

    if (params.launchTaxesAsPayables && account) {
      if (totalInss11 > 0) {
        newTransactions.push({
          id: `fin-inss-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          companyId: activeCompany.id,
          branchId: run.branchId,
          branchName: branch?.name,
          accountId: account.id,
          accountName: account.name,
          type: 'DESPESA',
          category: 'SALARIOS',
          description: `Guia INSS 11% (3% + 8%) — ${run.periodLabel}`,
          entityName: 'INSS Angola',
          amount: totalInss11,
          date: params.paymentDate,
          dueDate: params.paymentDate,
          status: 'PENDENTE',
          paymentMethod: 'TRANSFERENCIA',
          reference: `INSS-${run.period}`,
          notes: `Trabalhadores (3%): ${run.totalInssEmployee.toFixed(2)} Kz | Entidade (8%): ${run.totalInssEmployer.toFixed(2)} Kz`,
          createdAt: new Date().toISOString(),
        });
      }

      if (run.totalIrt > 0) {
        newTransactions.push({
          id: `fin-irt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          companyId: activeCompany.id,
          branchId: run.branchId,
          branchName: branch?.name,
          accountId: account.id,
          accountName: account.name,
          type: 'DESPESA',
          category: 'IMPOSTOS_AGT',
          description: `Retenção IRT Salários — ${run.periodLabel}`,
          entityName: 'AGT — Administração Geral Tributária',
          amount: run.totalIrt,
          date: params.paymentDate,
          dueDate: params.paymentDate,
          status: 'PENDENTE',
          paymentMethod: 'TRANSFERENCIA',
          reference: `IRT-${run.period}`,
          notes: `IRT apurado sobre a folha salarial de ${run.periodLabel}.`,
          createdAt: new Date().toISOString(),
        });
      }
    }

    setState((prev) => ({
      ...prev,
      payrollRuns: (prev.payrollRuns || []).map((r) =>
        r.id === run.id
          ? {
              ...r,
              status: 'PAGA',
              paidAccountId: params.accountId,
              entries: r.entries.map((e) => ({ ...e, paid: true })),
            }
          : r
      ),
      financialTransactions: [...newTransactions, ...(prev.financialTransactions || [])],
    }));
  };

  const deletePayrollRun = (payrollRunId: string) => {
    if (!permissions.canAccessHR) return;
    setState((prev) => ({
      ...prev,
      payrollRuns: (prev.payrollRuns || []).filter((r) => r.id !== payrollRunId),
    }));
  };

  // Backup / Reset Utilities
  const exportFullBackupJson = () => JSON.stringify(state, null, 2);

  const importFullBackupJson = (jsonText: string): boolean => {
    if (!permissions.isAdmin) return false;
    try {
      const parsed = JSON.parse(jsonText) as BillingStoreState;
      if (
        !parsed ||
        !Array.isArray(parsed.companies) ||
        parsed.companies.length === 0 ||
        !Array.isArray(parsed.invoices)
      ) {
        return false;
      }
      setState(hydratePartialState(parsed));
      return true;
    } catch {
      return false;
    }
  };

  const resetToDemoData = () => {
    if (!permissions.isAdmin) return;
    const fresh = createInitialSeedState();
    setState({
      ...fresh,
      users: state.users, // preserve registered user accounts on reset
    });
  };

  const clearCompanyDocuments = () => {
    if (!permissions.isAdmin) return;
    setState((prev) => ({
      ...prev,
      invoices: prev.invoices.filter((i) => i.companyId !== prev.activeCompanyId),
      receipts: prev.receipts.filter((r) => r.companyId !== prev.activeCompanyId),
      stockMovements: prev.stockMovements.filter((m) => m.companyId !== prev.activeCompanyId),
      purchases: (prev.purchases || []).filter((p) => p.companyId !== prev.activeCompanyId),
      financialTransactions: (prev.financialTransactions || []).filter(
        (t) => t.companyId !== prev.activeCompanyId
      ),
      payrollRuns: (prev.payrollRuns || []).filter(
        (p) => p.companyId !== prev.activeCompanyId
      ),
      companies: prev.companies.map((c) =>
        c.id === prev.activeCompanyId
          ? {
              ...c,
              nextNumbers: { FT: 1, FR: 1, FP: 1, NC: 1, ND: 1, RC: 1, GR: 1, CP: 1 },
            }
          : c
      ),
    }));
  };

  return {
    state,
    currentUser,
    authLoading,
    passwordRecoveryMode,
    cloudSyncStatus,
    cloudSyncError,
    hasLegacyLocalData,
    hasAdminAccount,
    permissions,
    activeCompany,
    activeBranch,
    companies: availableCompanies,
    allCompanyAdmins,
    branches: companyBranches,
    users: companyUsers,
    sellers: companySellers,
    suppliers: companySuppliers,
    clients: companyClients,
    products: companyProducts,
    allCompanyProducts: permissions.canOperateSales
      ? state.products.filter((p) => p.companyId === activeCompany.id)
      : [],
    stockMovements: companyStockMovements,
    purchases: companyPurchases,
    invoices: companyInvoices,
    receipts: companyReceipts,
    financialAccounts: companyFinancialAccounts,
    financialTransactions: companyFinancialTransactions,
    employees: companyEmployees,
    attendanceRecords: companyAttendanceRecords,
    payrollRuns: companyPayrollRuns,
    registerWithSupabase,
    loginWithEmailPassword,
    requestPasswordResetEmail,
    completePasswordRecovery,
    logout,
    syncNowWithCloud,
    importLegacyLocalDataToCloud,
    saveUser,
    deleteUser,
    saveCompanyAdmin,
    deleteCompanyAdmin,
    switchCompany,
    switchBranch,
    updateActiveCompany,
    createNewCompany,
    updateCompanyById,
    deleteCompany,
    saveBranch,
    deleteBranch,
    saveSupplier,
    deleteSupplier,
    saveClient,
    deleteClient,
    saveProduct,
    deleteProduct,
    recordStockMovement,
    createPurchase,
    cancelPurchase,
    createInvoice,
    convertProformaToFiscal,
    finalizeDraftInvoice,
    cancelInvoice,
    issueReceipt,
    saveFinancialAccount,
    deleteFinancialAccount,
    saveFinancialTransaction,
    settleFinancialTransaction,
    deleteFinancialTransaction,
    saveEmployee,
    deleteEmployee,
    recordAttendance,
    deleteAttendance,
    savePayrollRun,
    payPayrollRun,
    deletePayrollRun,
    exportFullBackupJson,
    importFullBackupJson,
    resetToDemoData,
    clearCompanyDocuments,
  };
}
