import {
  Calculator,
  Check,
  Minus,
  Package,
  Plus,
  Search,
  Trash2,
  Truck,
  UserPlus,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  AGT_EXEMPTION_REASONS,
  ANGOLA_PROVINCES,
  DOC_TYPE_INFO,
  IVA_RATES,
  PAYMENT_METHODS,
  UNITS_OF_MEASURE,
} from '../data/angolaConstants';
import type { CreateInvoicePayload } from '../hooks/useBillingStore';
import type {
  Branch,
  Client,
  CompanyProfile,
  Invoice,
  InvoiceDocType,
  InvoiceLine,
  PaymentMethod,
  Product,
  ProductType,
  SystemUser,
  UnitOfMeasure,
} from '../types/billing';
import {
  addDaysISO,
  formatKz,
  getTodayISO,
  validateAngolanNif,
} from '../utils/formatters';

interface InvoiceEditorModalProps {
  currentUser: SystemUser;
  company: CompanyProfile;
  branches: Branch[];
  activeBranch?: Branch;
  sellers: SystemUser[];
  clients: Client[];
  products: Product[];
  initialDocType?: InvoiceDocType;
  creditNoteSource?: Invoice | null;
  onClose: () => void;
  onQuickCreateClient: (
    data: Omit<Client, 'id' | 'companyId' | 'createdAt'>
  ) => Client;
  onSubmit: (payload: CreateInvoicePayload) => Invoice;
}

interface DraftLine {
  id: string;
  productId?: string;
  code: string;
  description: string;
  type: ProductType;
  unit: UnitOfMeasure;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
  taxRate: number;
  exemptionCode: string;
}

function getDefaultTaxRate(company: CompanyProfile): number {
  if (company.taxRegime === 'GERAL') return 14;
  if (company.taxRegime === 'SIMPLIFICADO') return 7;
  return 0;
}

function computeLine(d: DraftLine): InvoiceLine {
  const qty = Math.max(0, d.quantity);
  const price = Math.max(0, d.unitPrice);
  const discPct = Math.min(100, Math.max(0, d.discountPercent));
  const grossTotal = Number((qty * price).toFixed(2));
  const discountAmount = Number(((grossTotal * discPct) / 100).toFixed(2));
  const taxableBase = Number((grossTotal - discountAmount).toFixed(2));
  const taxAmount = Number(((taxableBase * d.taxRate) / 100).toFixed(2));
  const total = Number((taxableBase + taxAmount).toFixed(2));

  return {
    id: d.id,
    productId: d.productId,
    code: d.code || 'ART-001',
    description: d.description,
    type: d.type,
    unit: d.unit,
    quantity: qty,
    unitPrice: price,
    discountPercent: discPct,
    taxRate: d.taxRate,
    exemptionCode: d.taxRate === 0 ? d.exemptionCode || 'M00' : undefined,
    grossTotal,
    discountAmount,
    taxableBase,
    taxAmount,
    total,
  };
}

export function InvoiceEditorModal({
  currentUser,
  company,
  branches,
  activeBranch,
  sellers,
  clients,
  products,
  initialDocType = 'FT',
  creditNoteSource = null,
  onClose,
  onQuickCreateClient,
  onSubmit,
}: InvoiceEditorModalProps) {
  const defaultRate = getDefaultTaxRate(company);
  const today = getTodayISO();
  const isBranchLocked =
    currentUser.role !== 'ADMIN' && Boolean(currentUser.branchId);
  const isSellerLocked = currentUser.role === 'VENDEDOR';

  const [docType, setDocType] = useState<InvoiceDocType>(
    creditNoteSource ? 'NC' : initialDocType
  );
  const [branchId, setBranchId] = useState<string>(
    isBranchLocked && currentUser.branchId
      ? currentUser.branchId
      : creditNoteSource?.branchId ?? activeBranch?.id ?? branches[0]?.id ?? ''
  );
  const [sellerId, setSellerId] = useState<string>(
    isSellerLocked
      ? currentUser.id
      : creditNoteSource?.sellerId ??
          sellers.find((s) => s.branchId === (activeBranch?.id ?? branches[0]?.id))?.id ??
          sellers[0]?.id ??
          ''
  );
  const [clientId, setClientId] = useState<string>(
    creditNoteSource?.clientId ?? clients[0]?.id ?? ''
  );
  const [issueDate, setIssueDate] = useState(today);
  const [dueDate, setDueDate] = useState(
    creditNoteSource || initialDocType === 'FR'
      ? today
      : addDaysISO(today, company.defaultPaymentDays || 15)
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    creditNoteSource?.paymentMethod ?? 'TRANSFERENCIA'
  );
  const [withholdingEnabled, setWithholdingEnabled] = useState<boolean>(
    (creditNoteSource?.withholdingTaxRate ?? 0) > 0
  );
  const [referenceDocNumber, setReferenceDocNumber] = useState(
    creditNoteSource?.fullNumber ?? ''
  );
  const [reason, setReason] = useState(
    creditNoteSource
      ? `Rectificação / Anulação referente a ${creditNoteSource.fullNumber}`
      : ''
  );
  const [notes, setNotes] = useState(company.defaultNotes || '');

  // Transport fields for Guia de Remessa (GR)
  const [transportOrigin, setTransportOrigin] = useState(
    activeBranch?.address || company.address || company.province
  );
  const [transportDestination, setTransportDestination] = useState('');
  const [vehiclePlate, setVehiclePlate] = useState('');
  const [driverName, setDriverName] = useState('');

  // Inline BNA USD / EUR -> AOA converter
  const [showFxHelper, setShowFxHelper] = useState(false);
  const [fxCurrency, setFxCurrency] = useState<'USD' | 'EUR'>('USD');
  const [fxAmount, setFxAmount] = useState('100');
  const [fxCustomRate, setFxCustomRate] = useState(
    String(company.exchangeRates?.usdToAoa ?? 915)
  );
  const [fxTargetLineIdx, setFxTargetLineIdx] = useState(0);

  const branchScopedProducts = useMemo(
    () => products.filter((p) => !p.branchId || p.branchId === branchId),
    [products, branchId]
  );

  const [productQuery, setProductQuery] = useState('');
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [catalogTypeFilter, setCatalogTypeFilter] = useState<'ALL' | ProductType>('ALL');
  const [selectedCatalogIds, setSelectedCatalogIds] = useState<string[]>([]);

  const filteredCatalogProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    return branchScopedProducts.filter((p) => {
      if (catalogTypeFilter !== 'ALL' && p.type !== catalogTypeFilter) return false;
      if (!q) return true;
      return (
        (p.name || '').toLowerCase().includes(q) ||
        (p.code || '').toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q) ||
        (p.unit || '').toLowerCase().includes(q)
      );
    });
  }, [branchScopedProducts, catalogTypeFilter, productQuery]);

  const [lines, setLines] = useState<DraftLine[]>(() => {
    if (creditNoteSource && Array.isArray(creditNoteSource.lines) && creditNoteSource.lines.length > 0) {
      return creditNoteSource.lines.map((l) => ({
        id: `dl-${Math.random().toString(36).slice(2, 8)}`,
        productId: l.productId,
        code: l.code || 'ART-001',
        description: l.description || '',
        type: l.type || 'P',
        unit: l.unit || 'UN',
        quantity: Number(l.quantity) || 1,
        unitPrice: Number(l.unitPrice) || 0,
        discountPercent: Number(l.discountPercent) || 0,
        taxRate: Number(l.taxRate) || 0,
        exemptionCode: l.exemptionCode || 'M00',
      }));
    }

    return [
      {
        id: `dl-${Date.now()}`,
        code: 'ART-001',
        description: '',
        type: 'P',
        unit: 'UN',
        quantity: 1,
        unitPrice: 0,
        discountPercent: 0,
        taxRate: defaultRate,
        exemptionCode: defaultRate === 0 ? 'M00' : 'M02',
      },
    ];
  });

  const [error, setError] = useState('');

  const [showQuickClient, setShowQuickClient] = useState(false);
  const [qcName, setQcName] = useState('');
  const [qcNif, setQcNif] = useState('');
  const [qcProvince, setQcProvince] = useState(company.province || 'Luanda');
  const [qcAddress, setQcAddress] = useState('');
  const [qcPhone, setQcPhone] = useState('');
  const [qcError, setQcError] = useState('');

  const computedLines = useMemo(() => lines.map(computeLine), [lines]);

  const requestedQtyByProduct = useMemo(() => {
    const map = new Map<string, number>();
    for (const l of computedLines) {
      if (!l.productId) continue;
      map.set(l.productId, Number(((map.get(l.productId) || 0) + l.quantity).toFixed(2)));
    }
    return map;
  }, [computedLines]);

  const stockIssues = useMemo(() => {
    const deductsStock = docType === 'FT' || docType === 'FR';
    if (!deductsStock) return [];
    const issues: { productId: string; name: string; available: number; requested: number; unit: string }[] = [];
    for (const [productId, requested] of requestedQtyByProduct.entries()) {
      const prod = products.find((p) => p.id === productId);
      if (!prod || !prod.trackStock) continue;
      if (requested > prod.stockQuantity + 0.0001) {
        issues.push({
          productId,
          name: prod.name,
          available: prod.stockQuantity,
          requested,
          unit: prod.unit,
        });
      }
    }
    return issues;
  }, [docType, requestedQtyByProduct, products]);

  const totals = useMemo(() => {
    const subtotalGross = computedLines.reduce((s, l) => s + l.grossTotal, 0);
    const totalDiscount = computedLines.reduce((s, l) => s + l.discountAmount, 0);
    const taxableBase = computedLines.reduce((s, l) => s + l.taxableBase, 0);
    const totalTax = computedLines.reduce((s, l) => s + l.taxAmount, 0);
    const withholdingTaxRate = withholdingEnabled ? 6.5 : 0;
    const withholdingTaxAmount = Number(
      ((taxableBase * withholdingTaxRate) / 100).toFixed(2)
    );
    const totalPayable = Number(
      (taxableBase + totalTax - withholdingTaxAmount).toFixed(2)
    );
    return {
      subtotalGross,
      totalDiscount,
      taxableBase,
      totalTax,
      withholdingTaxRate,
      withholdingTaxAmount,
      totalPayable,
    };
  }, [computedLines, withholdingEnabled]);

  const selectedBranch = branches.find((b) => b.id === branchId) ?? activeBranch;
  const activeSeries = selectedBranch?.seriesSuffix || company.invoiceSeries || '2026';
  const nextDocNumber = `${docType} ${activeSeries}/${company.nextNumbers?.[docType] ?? 1}`;

  const handleDocTypeChange = (nextType: InvoiceDocType) => {
    setDocType(nextType);
    if (nextType === 'FR' || nextType === 'GR') {
      setDueDate(issueDate);
    } else if (nextType === 'FT') {
      setDueDate(addDaysISO(issueDate, company.defaultPaymentDays || 15));
    }
    if (nextType === 'GR' && !transportDestination) {
      const selClient = clients.find((c) => c.id === clientId);
      if (selClient) {
        setTransportDestination(
          [selClient.address, selClient.city, selClient.province]
            .filter(Boolean)
            .join(', ')
        );
      }
    }
  };

  const addEmptyLine = () => {
    setLines((prev) => [
      ...prev,
      {
        id: `dl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        code: `ART-${String(prev.length + 1).padStart(3, '0')}`,
        description: '',
        type: 'S',
        unit: 'UN',
        quantity: 1,
        unitPrice: 0,
        discountPercent: 0,
        taxRate: defaultRate,
        exemptionCode: defaultRate === 0 ? 'M00' : 'M02',
      },
    ]);
  };

  const removeLine = (id: string) => {
    if (lines.length <= 1) return;
    setLines((prev) => prev.filter((l) => l.id !== id));
  };

  const updateLine = (id: string, patch: Partial<DraftLine>) => {
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  const handleSelectCatalogProduct = (lineId: string, productId: string) => {
    if (!productId) return;
    const prod = products.find((p) => p.id === productId);
    if (!prod) return;
    updateLine(lineId, {
      productId: prod.id,
      code: prod.code,
      description: prod.name,
      type: prod.type,
      unit: prod.unit,
      unitPrice: prod.unitPrice,
      taxRate: prod.taxRate,
      exemptionCode: prod.exemptionCode ?? 'M00',
    });
  };

  const addOrIncrementProduct = (prod: Product, qtyToAdd = 1) => {
    setLines((prev) => {
      const existingIdx = prev.findIndex((l) => l.productId === prod.id);
      if (existingIdx >= 0) {
        return prev.map((l, i) =>
          i === existingIdx ? { ...l, quantity: Number((l.quantity + qtyToAdd).toFixed(2)) } : l
        );
      }
      const newLine: DraftLine = {
        id: `dl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        productId: prod.id,
        code: prod.code,
        description: prod.name,
        type: prod.type,
        unit: prod.unit,
        quantity: qtyToAdd,
        unitPrice: prod.unitPrice,
        discountPercent: 0,
        taxRate: prod.taxRate,
        exemptionCode: prod.exemptionCode ?? 'M00',
      };
      if (prev.length === 1 && !prev[0].productId && !prev[0].description.trim()) {
        return [newLine];
      }
      return [...prev, newLine];
    });
    setError('');
  };

  const adjustProductQtyInLines = (productId: string, delta: number) => {
    setLines((prev) => {
      const target = prev.find((l) => l.productId === productId);
      if (!target) return prev;
      const nextQty = Number((target.quantity + delta).toFixed(2));
      if (nextQty <= 0) {
        const remaining = prev.filter((l) => l.id !== target.id);
        if (remaining.length === 0) {
          return [
            {
              id: `dl-${Date.now()}`,
              code: 'ART-001',
              description: '',
              type: 'P',
              unit: 'UN',
              quantity: 1,
              unitPrice: 0,
              discountPercent: 0,
              taxRate: defaultRate,
              exemptionCode: defaultRate === 0 ? 'M00' : 'M02',
            },
          ];
        }
        return remaining;
      }
      return prev.map((l) => (l.id === target.id ? { ...l, quantity: nextQty } : l));
    });
  };

  const toggleCatalogSelection = (productId: string) => {
    setSelectedCatalogIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  };

  const handleAddSelectedProducts = () => {
    if (selectedCatalogIds.length === 0) return;
    const toAdd = branchScopedProducts.filter((p) => selectedCatalogIds.includes(p.id));
    for (const prod of toAdd) {
      addOrIncrementProduct(prod, 1);
    }
    setSelectedCatalogIds([]);
    setProductQuery('');
  };

  const handleQuickClientSave = () => {
    if (!qcName.trim()) {
      setQcError('Indique o nome do cliente.');
      return;
    }
    const nifRes = validateAngolanNif(qcNif);
    if (!nifRes.valid) {
      setQcError(nifRes.message ?? 'NIF inválido.');
      return;
    }
    try {
      const created = onQuickCreateClient({
        name: qcName.trim(),
        nif: qcNif.trim(),
        type: qcNif.trim() === '999999999' ? 'PARTICULAR' : 'EMPRESA',
        email: '',
        phone: qcPhone.trim(),
        address: qcAddress.trim() || qcProvince,
        province: qcProvince,
        city: qcProvince,
      });
      setClientId(created.id);
      setShowQuickClient(false);
      setQcName('');
      setQcNif('');
      setQcAddress('');
      setQcPhone('');
      setQcError('');
    } catch (err) {
      setQcError(err instanceof Error ? err.message : 'Não foi possível criar o cliente.');
    }
  };

  const handleSave = (asDraft: boolean) => {
    if (!clientId) {
      setError('Seleccione ou registe um cliente antes de emitir o documento.');
      return;
    }
    const validLines = computedLines.filter(
      (l) => l.description.trim().length > 0 && l.quantity > 0
    );
    if (validLines.length === 0) {
      setError('Adicione pelo menos uma linha com descrição e quantidade válida.');
      return;
    }
    const docLabel = DOC_TYPE_INFO[docType]?.name ?? docType;
    if ((docType === 'NC' || docType === 'ND') && !referenceDocNumber.trim()) {
      setError(`Indique o número do documento de origem para a ${docLabel}.`);
      return;
    }
    if (docType === 'GR' && (!transportOrigin.trim() || !transportDestination.trim())) {
      setError('Indique o local de carga e o local de descarga para a Guia de Remessa.');
      return;
    }
    if (!asDraft && (docType === 'FT' || docType === 'FR') && stockIssues.length > 0) {
      const firstIssue = stockIssues[0];
      setError(
        `Stock insuficiente para "${firstIssue.name}": disponível ${firstIssue.available} ${firstIssue.unit}, solicitado ${firstIssue.requested} ${firstIssue.unit}. Registe uma entrada em Compras ou guarde como Rascunho/Pró-Forma.`
      );
      return;
    }

    try {
      setError('');
      onSubmit({
        docType,
        issueDate,
        dueDate,
        clientId,
        branchId: branchId || undefined,
        sellerId: sellerId || undefined,
        lines: validLines,
        withholdingTaxRate: totals.withholdingTaxRate,
        paymentMethod,
        referenceDocNumber: referenceDocNumber.trim() || undefined,
        reason: reason.trim() || undefined,
        transportInfo:
          docType === 'GR'
            ? {
                origin: transportOrigin.trim(),
                destination: transportDestination.trim(),
                vehiclePlate: vehiclePlate.trim().toUpperCase(),
                driverName: driverName.trim(),
              }
            : undefined,
        notes: notes.trim(),
        asDraft,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Ocorreu um erro ao emitir o documento. Verifique os dados e tente novamente.'
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#1F1216]/60 backdrop-blur-[1px] flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="bg-white border border-[#EADEE2] rounded-2xl max-w-5xl w-full max-h-[94vh] flex flex-col overflow-hidden my-auto shadow-2xl">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 bg-[#4A0B1D] text-white flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display font-bold text-base sm:text-lg truncate">
              {creditNoteSource
                ? `Emitir Nota de Crédito (${creditNoteSource.fullNumber})`
                : 'Emitir Documento Comercial'}
            </h2>
            <p className="text-xs text-rose-100/80 font-mono mt-0.5 truncate">
              Numeração: <strong className="text-white">{nextDocNumber}</strong> · {company.name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-rose-100/80 hover:text-white hover:bg-white/10 rounded-lg cursor-pointer shrink-0"
            aria-label="Fechar editor"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto app-scroll p-4 sm:p-6 space-y-6">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-sm rounded-lg">
              {error}
            </div>
          )}

          {/* Document Type + Dates + Branch + Seller + Client */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-4">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tipo de Documento
              </label>
              <select
                value={docType}
                disabled={Boolean(creditNoteSource)}
                onChange={(e) => handleDocTypeChange(e.target.value as InvoiceDocType)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white font-medium focus:outline-none focus:ring-2 focus:ring-[#6B122B] disabled:bg-slate-100"
              >
                <option value="FT">FT — Fatura (Pagamento posterior)</option>
                <option value="FR">FR — Fatura-Recibo (Pagamento imediato)</option>
                <option value="FP">FP — Fatura Pró-Forma (Orçamento)</option>
                <option value="GR">GR — Guia de Remessa (Transporte de Bens)</option>
                <option value="NC">NC — Nota de Crédito</option>
                <option value="ND">ND — Nota de Débito</option>
              </select>
            </div>

            <div className="lg:col-span-4">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Data de Emissão
              </label>
              <input
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
              />
            </div>

            <div className="lg:col-span-4">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Data de Vencimento
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
              />
            </div>

            {/* Client Selection */}
            <div className="sm:col-span-2 lg:col-span-5">
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-medium text-slate-700">
                  Cliente (Adquirente) *
                </label>
                <button
                  type="button"
                  onClick={() => setShowQuickClient(!showQuickClient)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#6B122B] hover:text-[#881637] cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>{showQuickClient ? 'Fechar' : 'Novo cliente'}</span>
                </button>
              </div>
              <select
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
              >
                <option value="">Seleccione um cliente...</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} (NIF: {c.nif})
                  </option>
                ))}
              </select>
            </div>

            {/* Filial */}
            <div className="lg:col-span-4">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Filial Emissora
              </label>
              <select
                value={branchId}
                disabled={isBranchLocked}
                onChange={(e) => setBranchId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#6B122B] disabled:bg-slate-100 disabled:text-slate-700"
              >
                {branches.length === 0 && <option value="">Sede Principal</option>}
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Vendedor */}
            <div className="lg:col-span-3">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Vendedor
              </label>
              <select
                value={sellerId}
                disabled={isSellerLocked}
                onChange={(e) => setSellerId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#6B122B] disabled:bg-slate-100 disabled:text-slate-700"
              >
                {!isSellerLocked && <option value="">Sem vendedor</option>}
                {sellers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.code})
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 lg:col-span-12">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Meio de Pagamento Previsto
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full sm:w-80 px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm.value} value={pm.value}>
                    {pm.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Inline Quick Client Form */}
          {showQuickClient && (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
              <div className="text-xs font-semibold text-slate-900">
                Registo Rápido de Cliente
              </div>
              {qcError && (
                <div className="text-xs text-red-700 font-medium">{qcError}</div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={qcName}
                  onChange={(e) => setQcName(e.target.value)}
                  placeholder="Nome / Empresa *"
                  className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm"
                />
                <input
                  type="text"
                  value={qcNif}
                  onChange={(e) => setQcNif(e.target.value)}
                  placeholder="NIF (ou 999999999) *"
                  className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-mono"
                />
                <select
                  value={qcProvince}
                  onChange={(e) => setQcProvince(e.target.value)}
                  className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm"
                >
                  {ANGOLA_PROVINCES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={qcAddress}
                  onChange={(e) => setQcAddress(e.target.value)}
                  placeholder="Endereço (opcional)"
                  className="sm:col-span-2 px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm"
                />
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={qcPhone}
                    onChange={(e) => setQcPhone(e.target.value)}
                    placeholder="Telefone"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm"
                  />
                  <button
                    type="button"
                    onClick={handleQuickClientSave}
                    className="px-3 py-2 bg-[#6B122B] hover:bg-[#881637] text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Criar
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Reference Document for Credit / Debit Notes */}
          {(docType === 'NC' || docType === 'ND') && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-amber-50/60 border border-amber-200 rounded-xl">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Documento de Origem (Referência AGT) *
                </label>
                <input
                  type="text"
                  value={referenceDocNumber}
                  onChange={(e) => setReferenceDocNumber(e.target.value)}
                  placeholder="Ex.: FT 2026/1"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Motivo da Rectificação / Emissão
                </label>
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Ex.: Devolução parcial de mercadoria"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm"
                />
              </div>
            </div>
          )}

          {/* Transport Details for Guia de Remessa (GR) */}
          {docType === 'GR' && (
            <div className="p-4 bg-[#FAF7F8] border border-[#EADEE2] rounded-xl space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#1F1216]">
                <Truck className="w-4 h-4 text-[#6B122B]" />
                <span>Dados de Transporte — Regime Jurídico dos Bens em Circulação</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Local de Carga (Origem) *
                  </label>
                  <input
                    type="text"
                    value={transportOrigin}
                    onChange={(e) => setTransportOrigin(e.target.value)}
                    placeholder="Armazém / Morada de saída"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Local de Descarga (Destino) *
                  </label>
                  <input
                    type="text"
                    value={transportDestination}
                    onChange={(e) => setTransportDestination(e.target.value)}
                    placeholder="Morada de entrega ao cliente"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Matrícula da Viatura
                  </label>
                  <input
                    type="text"
                    value={vehiclePlate}
                    onChange={(e) => setVehiclePlate(e.target.value)}
                    placeholder="Ex.: LD-45-89-GH"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nome do Motorista / Transportador
                  </label>
                  <input
                    type="text"
                    value={driverName}
                    onChange={(e) => setDriverName(e.target.value)}
                    placeholder="Nome completo do condutor"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Document Lines */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display font-semibold text-sm text-slate-900">
                Artigos / Serviços Facturados
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowFxHelper(!showFxHelper)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer"
                >
                  <Calculator className="w-3.5 h-3.5" />
                  <span>Conversor USD/EUR → Kz</span>
                </button>
                <button
                  type="button"
                  onClick={addEmptyLine}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#6B122B] hover:bg-[#FDF2F5] border border-[#E8C5D0] rounded-lg transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Linha Manual</span>
                </button>
              </div>
            </div>

            {/* Fast Search & Multi-Product Picker */}
            {branchScopedProducts.length > 0 && (
              <div className="bg-[#FAF7F8] border border-[#EADEE2] rounded-xl p-3 space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-[#6B122B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={productQuery}
                      onFocus={() => setCatalogOpen(true)}
                      onChange={(e) => {
                        setProductQuery(e.target.value);
                        setCatalogOpen(true);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && filteredCatalogProducts.length > 0) {
                          e.preventDefault();
                          addOrIncrementProduct(filteredCatalogProducts[0], 1);
                          setProductQuery('');
                        } else if (e.key === 'Escape') {
                          setCatalogOpen(false);
                        }
                      }}
                      placeholder="Pesquisar produto ou serviço por nome, código (ex.: ART-001) ou descrição..."
                      className="w-full pl-9 pr-8 py-2 bg-white border border-slate-300 rounded-lg text-sm text-[#1F1216] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                    />
                    {productQuery && (
                      <button
                        type="button"
                        onClick={() => setProductQuery('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-[#6B122B] cursor-pointer"
                        aria-label="Limpar pesquisa de produtos"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1 p-1 bg-white border border-[#EADEE2] rounded-lg shrink-0">
                    {(
                      [
                        { id: 'ALL', label: 'Todos' },
                        { id: 'P', label: 'Produtos' },
                        { id: 'S', label: 'Serviços' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setCatalogTypeFilter(opt.id);
                          setCatalogOpen(true);
                        }}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                          catalogTypeFilter === opt.id
                            ? 'bg-[#6B122B] text-white'
                            : 'text-slate-600 hover:text-[#6B122B]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setCatalogOpen((prev) => !prev)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-white hover:bg-[#FDF2F5] border border-[#EADEE2] text-xs font-semibold text-[#4A0B1D] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Package className="w-3.5 h-3.5 text-[#6B122B]" />
                    <span>
                      {catalogOpen
                        ? 'Ocultar Lista'
                        : `Escolher Vários (${branchScopedProducts.length})`}
                    </span>
                  </button>
                </div>

                {(catalogOpen || productQuery.trim().length > 0) && (
                  <div className="bg-white border border-[#EADEE2] rounded-lg overflow-hidden">
                    {filteredCatalogProducts.length === 0 ? (
                      <div className="px-4 py-5 text-center text-xs text-slate-500">
                        Nenhum produto ou serviço encontrado para &ldquo;{productQuery}&rdquo;.
                      </div>
                    ) : (
                      <div className="max-h-60 overflow-y-auto app-scroll divide-y divide-[#F2E7EB]">
                        {filteredCatalogProducts.map((prod) => {
                          const existingLine = lines.find((l) => l.productId === prod.id);
                          const isChecked = selectedCatalogIds.includes(prod.id);
                          const outOfStock =
                            prod.type === 'P' && prod.trackStock && prod.stockQuantity <= 0;

                          return (
                            <div
                              key={prod.id}
                              className={`px-3 py-2 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 text-xs transition-colors ${
                                isChecked
                                  ? 'bg-[#FDF2F5]'
                                  : existingLine
                                  ? 'bg-[#FAF7F8]'
                                  : 'hover:bg-[#FDF2F5]/40'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => toggleCatalogSelection(prod.id)}
                                  aria-label={`Selecionar ${prod.name}`}
                                  className="w-4 h-4 rounded border-slate-300 accent-[#6B122B] text-[#6B122B] focus:ring-[#6B122B] cursor-pointer shrink-0"
                                />
                                <button
                                  type="button"
                                  onClick={() => addOrIncrementProduct(prod, 1)}
                                  className="min-w-0 flex-1 text-left cursor-pointer"
                                >
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-mono text-[11px] font-semibold text-slate-500">
                                      {prod.code}
                                    </span>
                                    <span className="font-semibold text-[#1F1216] truncate">
                                      {prod.name}
                                    </span>
                                    {prod.type === 'P' && prod.trackStock ? (
                                      <span
                                        className={`font-mono text-[11px] ${
                                          outOfStock
                                            ? 'text-red-700 font-semibold'
                                            : prod.stockQuantity <= prod.minStock
                                            ? 'text-amber-700 font-medium'
                                            : 'text-emerald-700'
                                        }`}
                                      >
                                        · Stock: {prod.stockQuantity} {prod.unit}
                                      </span>
                                    ) : (
                                      <span className="text-[11px] text-slate-400">
                                        · Serviço ({prod.unit})
                                      </span>
                                    )}
                                  </div>
                                  {prod.description && (
                                    <div className="text-[11px] text-slate-500 truncate">
                                      {prod.description}
                                    </div>
                                  )}
                                </button>
                              </div>

                              <div className="flex items-center gap-3 ml-auto shrink-0">
                                <div className="text-right">
                                  <div className="font-mono font-bold text-[#1F1216] tabular-nums">
                                    {formatKz(prod.unitPrice)}
                                  </div>
                                  <div className="text-[10px] text-slate-500 font-mono">
                                    IVA {prod.taxRate}%
                                  </div>
                                </div>

                                {existingLine ? (
                                  <div className="inline-flex items-center gap-1 bg-[#FDF2F5] border border-[#E8C5D0] rounded-lg px-1 py-0.5">
                                    <button
                                      type="button"
                                      onClick={() => adjustProductQtyInLines(prod.id, -1)}
                                      className="p-1 text-[#6B122B] hover:bg-[#F9E3EA] rounded cursor-pointer"
                                      title="Diminuir quantidade"
                                    >
                                      <Minus className="w-3.5 h-3.5" />
                                    </button>
                                    <span className="font-mono font-bold text-[#4A0B1D] px-1.5 tabular-nums">
                                      {existingLine.quantity}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => adjustProductQtyInLines(prod.id, 1)}
                                      className="p-1 text-[#6B122B] hover:bg-[#F9E3EA] rounded cursor-pointer"
                                      title="Aumentar quantidade"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => addOrIncrementProduct(prod, 1)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#6B122B] hover:bg-[#881637] text-white font-medium rounded-lg whitespace-nowrap cursor-pointer"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                    <span>Adicionar</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Multi-Add Footer Bar */}
                    <div className="px-3 py-2 bg-[#FAF7F8] border-t border-[#EADEE2] flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-slate-500">
                        {filteredCatalogProducts.length} artigo(s) · Clique em &ldquo;+ Adicionar&rdquo; ou marque vários abaixo
                      </span>
                      <div className="flex items-center gap-2 ml-auto">
                        {selectedCatalogIds.length > 0 && (
                          <>
                            <button
                              type="button"
                              onClick={() => setSelectedCatalogIds([])}
                              className="px-2.5 py-1 text-slate-600 hover:text-[#6B122B] cursor-pointer"
                            >
                              Limpar
                            </button>
                            <button
                              type="button"
                              onClick={handleAddSelectedProducts}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#4A0B1D] hover:bg-[#6B122B] text-white font-semibold rounded-lg cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5 text-rose-200" />
                              <span>
                                Adicionar {selectedCatalogIds.length} selecionado(s)
                              </span>
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => setCatalogOpen(false)}
                          className="px-2.5 py-1 text-slate-600 hover:text-slate-900 font-medium cursor-pointer"
                        >
                          Fechar
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {showFxHelper && (
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex flex-wrap items-end gap-3 text-xs">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Moeda Estrangeira
                  </label>
                  <select
                    value={fxCurrency}
                    onChange={(e) => {
                      const next = e.target.value as 'USD' | 'EUR';
                      setFxCurrency(next);
                      setFxCustomRate(
                        String(
                          next === 'USD'
                            ? company.exchangeRates?.usdToAoa ?? 915
                            : company.exchangeRates?.eurToAoa ?? 985
                        )
                      );
                    }}
                    className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono"
                  >
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Valor em {fxCurrency}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={fxAmount}
                    onChange={(e) => setFxAmount(e.target.value)}
                    className="w-28 px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono text-right"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Taxa Câmbio (Kz)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    value={fxCustomRate}
                    onChange={(e) => setFxCustomRate(e.target.value)}
                    className="w-28 px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono text-right"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Aplicar à Linha
                  </label>
                  <select
                    value={Math.min(fxTargetLineIdx, lines.length - 1)}
                    onChange={(e) => setFxTargetLineIdx(Number(e.target.value))}
                    className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                  >
                    {lines.map((l, idx) => (
                      <option key={l.id} value={idx}>
                        Linha {idx + 1} {l.description ? `(${l.description.slice(0, 18)})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="font-mono font-semibold text-slate-900 py-1.5">
                  ={' '}
                  {formatKz(
                    Number(
                      (
                        (Number(fxAmount) || 0) * (Number(fxCustomRate) || 0)
                      ).toFixed(2)
                    )
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const converted = Number(
                      (
                        (Number(fxAmount) || 0) * (Number(fxCustomRate) || 0)
                      ).toFixed(2)
                    );
                    const target = lines[Math.min(fxTargetLineIdx, lines.length - 1)];
                    if (target) {
                      updateLine(target.id, { unitPrice: converted });
                    }
                  }}
                  className="px-3 py-1.5 bg-[#6B122B] hover:bg-[#881637] text-white font-medium rounded-lg cursor-pointer"
                >
                  Aplicar Preço (Kz)
                </button>
              </div>
            )}

            <div className="border border-[#EADEE2] rounded-xl overflow-x-auto app-scroll">
              <table className="w-full text-left border-collapse min-w-[760px]">
                <thead>
                  <tr className="border-b border-[#EADEE2] bg-[#FAF7F8] text-[11px] font-medium text-slate-500">
                    <th className="py-2.5 px-3 w-[28%]">Artigo / Descrição</th>
                    <th className="py-2.5 px-2 w-[9%]">Unid.</th>
                    <th className="py-2.5 px-2 w-[10%] text-right">Qtd.</th>
                    <th className="py-2.5 px-2 w-[15%] text-right">Preço Unit. (Kz)</th>
                    <th className="py-2.5 px-2 w-[8%] text-right">Desc.%</th>
                    <th className="py-2.5 px-2 w-[16%]">IVA / Isenção</th>
                    <th className="py-2.5 px-3 w-[12%] text-right">Total Linha</th>
                    <th className="py-2.5 px-2 w-8"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {lines.map((line, index) => {
                    const calc = computedLines[index];
                    const linkedProduct = line.productId
                      ? products.find((p) => p.id === line.productId)
                      : undefined;
                    const totalRequested = line.productId
                      ? requestedQtyByProduct.get(line.productId) || calc.quantity
                      : calc.quantity;
                    const deductsStock = docType === 'FT' || docType === 'FR';
                    const restockMode = docType === 'NC';
                    const projectedStock =
                      linkedProduct && linkedProduct.trackStock
                        ? Number(
                            (
                              linkedProduct.stockQuantity +
                              (restockMode ? totalRequested : deductsStock ? -totalRequested : 0)
                            ).toFixed(2)
                          )
                        : null;
                    const lineInsufficient =
                      deductsStock &&
                      linkedProduct?.trackStock &&
                      totalRequested > linkedProduct.stockQuantity + 0.0001;
                    return (
                      <tr key={line.id} className="align-top">
                        <td className="p-2.5 space-y-1.5">
                          {branchScopedProducts.length > 0 && (
                            <select
                              value={line.productId || ''}
                              onChange={(e) => handleSelectCatalogProduct(line.id, e.target.value)}
                              className="w-full px-2 py-1 text-xs bg-slate-50 border border-slate-200 rounded text-slate-700"
                            >
                              <option value="">Escolher do catálogo...</option>
                              {branchScopedProducts.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.code} — {p.name} ({formatKz(p.unitPrice)})
                                  {p.trackStock ? ` [Stock: ${p.stockQuantity}]` : ''}
                                </option>
                              ))}
                            </select>
                          )}
                          <input
                            type="text"
                            value={line.description}
                            onChange={(e) =>
                              updateLine(line.id, { description: e.target.value })
                            }
                            placeholder="Descrição do bem ou serviço..."
                            className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md text-xs text-[#1F1216] focus:outline-none focus:ring-1 focus:ring-[#6B122B]"
                          />
                          {linkedProduct?.trackStock && (
                            <div
                              className={`text-[11px] font-mono tabular-nums ${
                                lineInsufficient
                                  ? 'text-red-700 font-semibold'
                                  : projectedStock !== null && projectedStock <= linkedProduct.minStock
                                  ? 'text-amber-700'
                                  : 'text-emerald-700'
                              }`}
                            >
                              {lineInsufficient
                                ? `Stock insuficiente: disponível ${linkedProduct.stockQuantity} ${linkedProduct.unit} (pedido: ${totalRequested})`
                                : deductsStock || restockMode
                                ? `Stock: ${linkedProduct.stockQuantity} → Após doc.: ${projectedStock} ${linkedProduct.unit}`
                                : `Stock actual: ${linkedProduct.stockQuantity} ${linkedProduct.unit}`}
                            </div>
                          )}
                        </td>

                        <td className="p-2.5">
                          <select
                            value={line.unit}
                            onChange={(e) =>
                              updateLine(line.id, { unit: e.target.value as UnitOfMeasure })
                            }
                            className="w-full px-1.5 py-1.5 border border-slate-300 rounded-md text-xs bg-white font-mono"
                          >
                            {UNITS_OF_MEASURE.map((u) => (
                              <option key={u.value} value={u.value}>
                                {u.value}
                              </option>
                            ))}
                          </select>
                        </td>

                        <td className="p-2.5">
                          <input
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={line.quantity}
                            onChange={(e) =>
                              updateLine(line.id, {
                                quantity: Number(e.target.value) || 0,
                              })
                            }
                            className="w-full px-2 py-1.5 border border-slate-300 rounded-md text-xs text-right font-mono tabular-nums"
                          />
                        </td>

                        <td className="p-2.5">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={line.unitPrice}
                            onChange={(e) =>
                              updateLine(line.id, {
                                unitPrice: Number(e.target.value) || 0,
                              })
                            }
                            className="w-full px-2 py-1.5 border border-slate-300 rounded-md text-xs text-right font-mono tabular-nums"
                          />
                        </td>

                        <td className="p-2.5">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="0.5"
                            value={line.discountPercent}
                            onChange={(e) =>
                              updateLine(line.id, {
                                discountPercent: Number(e.target.value) || 0,
                              })
                            }
                            className="w-full px-2 py-1.5 border border-slate-300 rounded-md text-xs text-right font-mono tabular-nums"
                          />
                        </td>

                        <td className="p-2.5 space-y-1.5">
                          <select
                            value={line.taxRate}
                            onChange={(e) =>
                              updateLine(line.id, { taxRate: Number(e.target.value) })
                            }
                            className="w-full px-2 py-1.5 border border-slate-300 rounded-md text-xs bg-white font-mono"
                          >
                            {IVA_RATES.map((r) => (
                              <option key={r.value} value={r.value}>
                                {r.value}% {r.value === 0 ? '(Isento)' : ''}
                              </option>
                            ))}
                          </select>

                          {line.taxRate === 0 && (
                            <select
                              value={line.exemptionCode}
                              onChange={(e) =>
                                updateLine(line.id, { exemptionCode: e.target.value })
                              }
                              title="Motivo de Isenção AGT"
                              className="w-full px-1.5 py-1 border border-amber-300 bg-amber-50 rounded text-[11px] text-slate-800"
                            >
                              {AGT_EXEMPTION_REASONS.map((m) => (
                                <option key={m.code} value={m.code}>
                                  {m.code} — {m.label.slice(6, 36)}
                                </option>
                              ))}
                            </select>
                          )}
                        </td>

                        <td className="p-2.5 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums pt-4 whitespace-nowrap">
                          {formatKz(calc.total)}
                        </td>

                        <td className="p-2.5 pt-3 text-right">
                          <button
                            type="button"
                            disabled={lines.length <= 1}
                            onClick={() => removeLine(line.id)}
                            className="p-1 text-slate-400 hover:text-red-700 disabled:opacity-30 cursor-pointer"
                            title="Remover linha"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Fiscal Options & Totals Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
            <div className="lg:col-span-7 space-y-4">
              <label className="flex items-start gap-3 p-3.5 border border-[#EADEE2] rounded-xl cursor-pointer hover:bg-[#FDF2F5]/40">
                <input
                  type="checkbox"
                  checked={withholdingEnabled}
                  onChange={(e) => setWithholdingEnabled(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 accent-[#6B122B] text-[#6B122B] focus:ring-[#6B122B]"
                />
                <div>
                  <div className="text-sm font-medium text-[#1F1216]">
                    Aplicar Retenção na Fonte (6,5% — Imposto Industrial)
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    Aplicável a prestações de serviços sujeitas a retenção na fonte em Angola nos termos do Código do Imposto Industrial.
                  </div>
                </div>
              </label>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Observações / Condições de Pagamento
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                />
              </div>
            </div>

            <div className="lg:col-span-5 bg-[#FAF7F8] border border-[#EADEE2] rounded-xl p-4 space-y-2.5 text-sm">
              <div className="flex items-center justify-between text-slate-600">
                <span>Subtotal Ilíquido</span>
                <span className="font-mono tabular-nums">{formatKz(totals.subtotalGross)}</span>
              </div>
              {totals.totalDiscount > 0 && (
                <div className="flex items-center justify-between text-slate-600">
                  <span>Descontos Comerciais</span>
                  <span className="font-mono tabular-nums text-red-700">
                    - {formatKz(totals.totalDiscount)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between text-slate-700">
                <span>Incidência / Base Tributável</span>
                <span className="font-mono tabular-nums font-medium">
                  {formatKz(totals.taxableBase)}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-700">
                <span>Total de IVA</span>
                <span className="font-mono tabular-nums font-medium">
                  {formatKz(totals.totalTax)}
                </span>
              </div>
              {totals.withholdingTaxAmount > 0 && (
                <div className="flex items-center justify-between text-amber-800">
                  <span>Retenção na Fonte (6,5%)</span>
                  <span className="font-mono tabular-nums">
                    - {formatKz(totals.withholdingTaxAmount)}
                  </span>
                </div>
              )}
              <div className="pt-2.5 border-t border-[#EADEE2] flex items-center justify-between text-base font-bold text-[#4A0B1D]">
                <span>Total a Pagar</span>
                <span className="font-mono tabular-nums text-lg text-[#6B122B]">
                  {formatKz(totals.totalPayable)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-4 sm:px-6 py-4 border-t border-[#EADEE2] bg-[#FAF7F8] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-[#F2E7EB] rounded-lg cursor-pointer"
          >
            Cancelar
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleSave(true)}
              className="px-4 py-2 text-sm font-medium text-[#4A0B1D] bg-white border border-[#EADEE2] hover:bg-[#FDF2F5] rounded-lg cursor-pointer"
            >
              Guardar Rascunho
            </button>
            <button
              type="button"
              onClick={() => handleSave(false)}
              className="px-4 sm:px-5 py-2 text-sm font-semibold text-white bg-[#6B122B] hover:bg-[#881637] rounded-lg cursor-pointer shadow-xs"
            >
              Emitir {DOC_TYPE_INFO[docType]?.name ?? docType}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
