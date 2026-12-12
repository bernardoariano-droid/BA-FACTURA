import {
  Ban,
  Boxes,
  CheckCircle2,
  Eye,
  FileDown,
  Minus,
  Package,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { PAYMENT_METHODS } from '../data/angolaConstants';
import type { CreatePurchasePayload } from '../hooks/useBillingStore';
import type {
  Branch,
  CompanyProfile,
  PaymentMethod,
  Product,
  Purchase,
  PurchaseStatus,
  Supplier,
  SystemUser,
} from '../types/billing';
import {
  formatDateAO,
  formatKz,
  formatNumber,
  getPaymentMethodLabel,
  getTodayISO,
} from '../utils/formatters';
import { exportPurchasePdf } from '../utils/pdfExport';

interface PurchasesViewProps {
  currentUser: SystemUser;
  company: CompanyProfile;
  branches: Branch[];
  activeBranch?: Branch;
  suppliers: Supplier[];
  products: Product[];
  purchases: Purchase[];
  onCreatePurchase: (payload: CreatePurchasePayload) => Purchase | null;
  onCancelPurchase: (purchaseId: string, reason: string) => void;
  onNavigateStock: () => void;
}

interface DraftPurchaseItem {
  id: string;
  productId: string;
  quantity: number;
  unitCost: number;
}

export function PurchasesView({
  currentUser,
  company,
  branches,
  activeBranch,
  suppliers,
  products,
  purchases,
  onCreatePurchase,
  onCancelPurchase,
  onNavigateStock,
}: PurchasesViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | PurchaseStatus>('ALL');
  const [branchFilter, setBranchFilter] = useState<string>('ALL');

  const [createOpen, setCreateOpen] = useState(false);
  const [detailTarget, setDetailTarget] = useState<Purchase | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Purchase | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  const isAdmin = currentUser.role === 'ADMIN';
  const isBranchLocked = !isAdmin && Boolean(currentUser.branchId);

  const stockableProducts = useMemo(
    () => products.filter((p) => p.active !== false && (p.type === 'P' || p.trackStock)),
    [products]
  );

  // Modal state for registering a new purchase
  const [supplierId, setSupplierId] = useState<string>(suppliers[0]?.id || 'AVULSO');
  const [customSupplierName, setCustomSupplierName] = useState('');
  const [customSupplierNif, setCustomSupplierNif] = useState('');
  const [supplierDocNumber, setSupplierDocNumber] = useState('');
  const [branchId, setBranchId] = useState<string>(
    isBranchLocked && currentUser.branchId
      ? currentUser.branchId
      : activeBranch?.id || branches[0]?.id || ''
  );
  const [issueDate, setIssueDate] = useState(getTodayISO());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('TRANSFERENCIA');
  const [paymentStatus, setPaymentStatus] = useState<'PAGO' | 'PENDENTE'>('PAGO');
  const [notes, setNotes] = useState('');
  const [productQuery, setProductQuery] = useState('');
  const [items, setItems] = useState<DraftPurchaseItem[]>([]);
  const [formError, setFormError] = useState('');

  const branchScopedCatalog = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    return stockableProducts.filter((p) => {
      if (branchId && p.branchId && p.branchId !== branchId) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q)
      );
    });
  }, [stockableProducts, branchId, productQuery]);

  const openNewPurchaseModal = () => {
    const defaultBranchId =
      isBranchLocked && currentUser.branchId
        ? currentUser.branchId
        : activeBranch?.id || branches[0]?.id || '';
    const firstProd =
      stockableProducts.find((p) => !p.branchId || p.branchId === defaultBranchId) ??
      stockableProducts[0];

    setSupplierId(suppliers[0]?.id || 'AVULSO');
    setCustomSupplierName('');
    setCustomSupplierNif('');
    setSupplierDocNumber('');
    setBranchId(defaultBranchId);
    setIssueDate(getTodayISO());
    setPaymentMethod('TRANSFERENCIA');
    setPaymentStatus('PAGO');
    setNotes('');
    setProductQuery('');
    setFormError('');
    setItems(
      firstProd
        ? [
            {
              id: `dpi-${Date.now()}`,
              productId: firstProd.id,
              quantity: 5,
              unitCost: firstProd.costPrice || 0,
            },
          ]
        : []
    );
    setCreateOpen(true);
  };

  const addOrIncrementProduct = (prod: Product) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.productId === prod.id);
      if (existing) {
        return prev.map((i) =>
          i.productId === prod.id
            ? { ...i, quantity: Number((i.quantity + 1).toFixed(2)) }
            : i
        );
      }
      return [
        ...prev,
        {
          id: `dpi-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          productId: prod.id,
          quantity: 1,
          unitCost: prod.costPrice || 0,
        },
      ];
    });
    setFormError('');
  };

  const updateItem = (id: string, patch: Partial<DraftPurchaseItem>) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const draftSummary = useMemo(() => {
    let totalUnits = 0;
    let totalAmount = 0;
    for (const item of items) {
      const q = Math.max(0, Number(item.quantity) || 0);
      const c = Math.max(0, Number(item.unitCost) || 0);
      totalUnits += q;
      totalAmount += q * c;
    }
    return {
      totalUnits: Number(totalUnits.toFixed(2)),
      totalAmount: Number(totalAmount.toFixed(2)),
    };
  }, [items]);

  const handleSubmitPurchase = (e: React.FormEvent) => {
    e.preventDefault();
    const validItems = items.filter((i) => i.productId && i.quantity > 0);
    if (validItems.length === 0) {
      setFormError('Adicione pelo menos um artigo com quantidade superior a zero.');
      return;
    }
    if (supplierId === 'AVULSO' && !customSupplierName.trim()) {
      setFormError('Indique o nome do fornecedor ou seleccione um fornecedor registado.');
      return;
    }

    const created = onCreatePurchase({
      issueDate,
      branchId: branchId || undefined,
      supplierId: supplierId !== 'AVULSO' ? supplierId : undefined,
      supplierName: supplierId === 'AVULSO' ? customSupplierName.trim() : undefined,
      supplierNif: supplierId === 'AVULSO' ? customSupplierNif.trim() : undefined,
      supplierDocNumber: supplierDocNumber.trim() || undefined,
      paymentMethod,
      paymentStatus,
      notes: notes.trim(),
      items: validItems.map((i) => ({
        productId: i.productId,
        quantity: Number(i.quantity) || 0,
        unitCost: Math.max(0, Number(i.unitCost) || 0),
      })),
    });

    if (created) {
      setCreateOpen(false);
      setDetailTarget(created);
    } else {
      setFormError('Não foi possível registar a compra. Verifique os artigos seleccionados.');
    }
  };

  const stats = useMemo(() => {
    const active = purchases.filter((p) => p.status !== 'ANULADA');
    const totalPurchased = active.reduce((s, p) => s + p.totalAmount, 0);
    const totalPaid = active
      .filter((p) => p.paymentStatus === 'PAGO')
      .reduce((s, p) => s + p.totalAmount, 0);
    const totalPending = active
      .filter((p) => p.paymentStatus === 'PENDENTE')
      .reduce((s, p) => s + p.totalAmount, 0);
    const totalUnits = active.reduce(
      (s, p) => s + p.items.reduce((is, item) => is + item.quantity, 0),
      0
    );
    const cancelledCount = purchases.filter((p) => p.status === 'ANULADA').length;
    return {
      totalPurchased,
      totalPaid,
      totalPending,
      totalUnits,
      activeCount: active.length,
      cancelledCount,
    };
  }, [purchases]);

  const filteredPurchases = useMemo(() => {
    const q = search.trim().toLowerCase();
    return purchases.filter((p) => {
      if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
      if (branchFilter !== 'ALL' && p.branchId !== branchFilter) return false;
      if (!q) return true;
      return (
        p.fullNumber.toLowerCase().includes(q) ||
        p.supplierName.toLowerCase().includes(q) ||
        (p.supplierDocNumber || '').toLowerCase().includes(q) ||
        (p.operatorName || '').toLowerCase().includes(q) ||
        p.items.some(
          (item) =>
            item.productName.toLowerCase().includes(q) ||
            item.productCode.toLowerCase().includes(q)
        )
      );
    });
  }, [purchases, search, statusFilter, branchFilter]);

  const selectedBranch = branches.find((b) => b.id === branchId) ?? activeBranch;
  const nextSeries = selectedBranch?.seriesSuffix || company.invoiceSeries || '2026';
  const nextPurchaseNumber = `CP ${nextSeries}/${company.nextNumbers?.CP ?? 1}`;

  return (
    <div className="space-y-6">
      {/* 4-Card KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-[#6B122B] to-[#4A0B1D] text-white rounded-xl p-5 shadow-sm border border-[#560E23]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-rose-100/90">Total em Compras</span>
            <ShoppingBag className="w-4 h-4 text-rose-200" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums truncate">
            {formatKz(stats.totalPurchased)}
          </div>
          <div className="mt-1.5 text-xs text-rose-200/85 font-mono tabular-nums">
            {stats.activeCount} {stats.activeCount === 1 ? 'compra recebida' : 'compras recebidas'}
          </div>
        </div>

        <div className="bg-white border border-[#EADEE2] rounded-xl p-5 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">Pagamentos Liquidados / Pendentes</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#1F1216] tabular-nums truncate">
            {formatKz(stats.totalPaid)}
          </div>
          <div className="mt-1.5 text-xs text-amber-700 font-mono tabular-nums">
            Pendente: {formatKz(stats.totalPending)}
          </div>
        </div>

        <div className="bg-white border border-[#EADEE2] rounded-xl p-5 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">Unidades Repostas no Stock</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#4A0B1D] tabular-nums">
            {formatNumber(stats.totalUnits, 0)}
          </div>
          <div className="mt-1.5 text-xs text-emerald-700">
            Sincronização automática com o armazém
          </div>
        </div>

        <div className="bg-white border border-[#EADEE2] rounded-xl p-5 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">Fornecedores & Anulações</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#1F1216] tabular-nums">
            {suppliers.length}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            {stats.cancelledCount}{' '}
            {stats.cancelledCount === 1 ? 'compra anulada' : 'compras anuladas'}
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-white border border-[#EADEE2] rounded-xl shadow-2xs">
            {(
              [
                { id: 'ALL', label: `Todas (${purchases.length})` },
                { id: 'RECEBIDA', label: `Recebidas (${stats.activeCount})` },
                { id: 'ANULADA', label: `Anuladas (${stats.cancelledCount})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === opt.id
                    ? 'bg-[#6B122B] text-white shadow-xs'
                    : 'text-slate-600 hover:text-[#6B122B] hover:bg-[#FDF2F5]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-auto">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar compra, fornecedor, artigo..."
              className="w-full sm:w-64 pl-9 pr-3 py-2 bg-white border border-[#EADEE2] rounded-lg text-sm text-[#1F1216] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
            />
          </div>

          {isAdmin && branches.length > 1 && (
            <select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              aria-label="Filtrar compras por filial"
              className="px-3 py-2 bg-white border border-[#EADEE2] rounded-lg text-xs font-medium text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
            >
              <option value="ALL">Todas as Filiais</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onNavigateStock}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 bg-white hover:bg-[#FDF2F5] border border-[#EADEE2] text-[#4A0B1D] text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Boxes className="w-4 h-4 text-[#6B122B]" />
            <span>Ver Stock</span>
          </button>

          <button
            type="button"
            disabled={stockableProducts.length === 0}
            onClick={openNewPurchaseModal}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#6B122B] hover:bg-[#881637] disabled:opacity-50 text-white text-sm font-semibold rounded-lg shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nova Compra</span>
          </button>
        </div>
      </div>

      {/* Purchases List */}
      <div className="bg-white border border-[#EADEE2] rounded-xl overflow-hidden shadow-2xs">
        {filteredPurchases.length === 0 ? (
          <div className="px-6 py-14 text-center space-y-3">
            <Truck className="w-9 h-9 text-[#6B122B]/40 mx-auto" />
            <div className="text-sm font-semibold text-[#1F1216]">
              Nenhuma compra encontrada
            </div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Registe compras de mercadoria a fornecedores para actualizar automaticamente as quantidades em armazém e os custos dos artigos.
            </p>
            {stockableProducts.length > 0 && (
              <button
                type="button"
                onClick={openNewPurchaseModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#6B122B] hover:bg-[#881637] text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Registar Primeira Compra</span>
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="divide-y divide-[#F2E7EB] md:hidden">
              {filteredPurchases.map((p) => {
                const units = p.items.reduce((s, i) => s + i.quantity, 0);
                return (
                  <div key={p.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-mono text-xs font-bold text-[#6B122B]">
                          {p.fullNumber}
                        </div>
                        <div className="font-semibold text-sm text-[#1F1216] truncate">
                          {p.supplierName}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {formatDateAO(p.issueDate)}
                          {p.supplierDocNumber ? ` · Ref. ${p.supplierDocNumber}` : ''}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono text-sm font-bold text-[#1F1216] tabular-nums">
                          {formatKz(p.totalAmount)}
                        </div>
                        <div
                          className={`text-[11px] font-semibold ${
                            p.status === 'ANULADA'
                              ? 'text-red-700'
                              : p.paymentStatus === 'PENDENTE'
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                          }`}
                        >
                          {p.status === 'ANULADA'
                            ? 'Anulada'
                            : p.paymentStatus === 'PENDENTE'
                            ? 'Por Pagar'
                            : 'Recebida & Paga'}
                        </div>
                      </div>
                    </div>

                    <div className="text-xs text-slate-600">
                      {p.items.length} {p.items.length === 1 ? 'artigo' : 'artigos'} ({formatNumber(units, 0)} un.)
                      {p.operatorName ? ` · Operador: ${p.operatorName}` : ''}
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setDetailTarget(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#4A0B1D] bg-[#FAF7F8] border border-[#EADEE2] rounded-lg cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Detalhe</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => exportPurchasePdf(company, p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#6B122B] bg-[#FDF2F5] border border-[#E8C5D0] rounded-lg cursor-pointer"
                      >
                        <FileDown className="w-3.5 h-3.5" />
                        <span>PDF</span>
                      </button>
                      {p.status !== 'ANULADA' && (
                        <button
                          type="button"
                          onClick={() => {
                            setCancelTarget(p);
                            setCancelReason('');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg cursor-pointer"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          <span>Anular</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto app-scroll">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#EADEE2] bg-[#FAF7F8] text-xs font-semibold text-[#4A0B1D]/80">
                    <th className="py-3 px-4 whitespace-nowrap">N.º Compra</th>
                    <th className="py-3 px-4 whitespace-nowrap">Data</th>
                    <th className="py-3 px-4 whitespace-nowrap">Fornecedor / Ref.</th>
                    <th className="py-3 px-4 whitespace-nowrap">Artigos & Stock</th>
                    <th className="py-3 px-4 whitespace-nowrap">Operador / Filial</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Total (Kz)</th>
                    <th className="py-3 px-4 whitespace-nowrap">Estado</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Acções</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2E7EB] text-sm">
                  {filteredPurchases.map((p) => {
                    const units = p.items.reduce((s, i) => s + i.quantity, 0);
                    return (
                      <tr key={p.id} className="hover:bg-[#FDF2F5]/45 transition-colors">
                        <td className="py-3 px-4 font-mono text-xs font-bold text-[#6B122B] whitespace-nowrap">
                          {p.fullNumber}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          {formatDateAO(p.issueDate)}
                        </td>
                        <td className="py-3 px-4 min-w-[200px]">
                          <div className="font-medium text-[#1F1216]">{p.supplierName}</div>
                          <div className="text-xs text-slate-500 font-mono">
                            {p.supplierDocNumber ? `Doc.: ${p.supplierDocNumber}` : 'Compra directa'}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700">
                          <div className="font-medium truncate max-w-[220px]">
                            {p.items[0]?.productName}
                            {p.items.length > 1 ? ` (+${p.items.length - 1})` : ''}
                          </div>
                          <div className="text-slate-500 font-mono tabular-nums">
                            +{formatNumber(units, 0)} un. repostas
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          <div className="font-medium text-[#1F1216]">
                            {p.operatorName || 'Operador'}
                          </div>
                          <div className="text-slate-500 truncate max-w-[170px]">
                            {p.branchName || 'Sede Principal'}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-sm font-bold text-[#1F1216] tabular-nums whitespace-nowrap">
                          {formatKz(p.totalAmount)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {p.status === 'ANULADA' ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700">
                              <Ban className="w-3.5 h-3.5" />
                              <span>Anulada</span>
                            </span>
                          ) : p.paymentStatus === 'PENDENTE' ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Recebida · Por Pagar</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Recebida & Paga</span>
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setDetailTarget(p)}
                              className="p-1.5 text-slate-600 hover:text-[#6B122B] hover:bg-[#FDF2F5] rounded-md cursor-pointer"
                              title="Ver detalhe da compra"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => exportPurchasePdf(company, p)}
                              className="p-1.5 text-[#6B122B] hover:bg-[#FDF2F5] rounded-md cursor-pointer"
                              title="Exportar Nota de Compra em PDF"
                            >
                              <FileDown className="w-4 h-4" />
                            </button>
                            {p.status !== 'ANULADA' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setCancelTarget(p);
                                  setCancelReason('');
                                }}
                                className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md cursor-pointer"
                                title="Anular compra e estornar stock"
                              >
                                <Ban className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Create Purchase Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-[#1F1216]/60 backdrop-blur-[1px] flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white border border-[#EADEE2] rounded-2xl max-w-4xl w-full max-h-[94vh] flex flex-col overflow-hidden my-auto shadow-2xl">
            <div className="px-5 sm:px-6 py-4 bg-[#4A0B1D] text-white flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <h3 className="font-display font-bold text-base sm:text-lg truncate">
                  Registar Nova Compra & Entrada em Stock
                </h3>
                <p className="text-xs text-rose-100/80 font-mono truncate">
                  {nextPurchaseNumber} · Operador: {currentUser.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-2 text-rose-100/80 hover:text-white hover:bg-white/10 rounded-lg cursor-pointer shrink-0"
                aria-label="Fechar janela de compra"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSubmitPurchase}
              className="flex-1 overflow-y-auto app-scroll p-4 sm:p-6 space-y-5"
            >
              {formError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs sm:text-sm rounded-lg">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="sm:col-span-2 lg:col-span-1">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Fornecedor *
                  </label>
                  <select
                    value={supplierId}
                    onChange={(e) => setSupplierId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  >
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} (NIF {s.nif})
                      </option>
                    ))}
                    <option value="AVULSO">Fornecedor Avulso / Compra Directa</option>
                  </select>
                </div>

                {supplierId === 'AVULSO' && (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Nome do Fornecedor *
                      </label>
                      <input
                        type="text"
                        value={customSupplierName}
                        onChange={(e) => setCustomSupplierName(e.target.value)}
                        placeholder="Ex.: Distribuidora Central, Lda"
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        NIF Fornecedor (opcional)
                      </label>
                      <input
                        type="text"
                        value={customSupplierNif}
                        onChange={(e) => setCustomSupplierNif(e.target.value)}
                        placeholder="Ex.: 5400000000"
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    N.º Fatura / Guia do Fornecedor
                  </label>
                  <input
                    type="text"
                    value={supplierDocNumber}
                    onChange={(e) => setSupplierDocNumber(e.target.value)}
                    placeholder="Ex.: FT-FORN 2026/402"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Filial / Armazém de Entrada
                  </label>
                  <select
                    value={branchId}
                    disabled={isBranchLocked}
                    onChange={(e) => setBranchId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  >
                    {branches.length === 0 && <option value="">Armazém Central</option>}
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Data da Compra
                  </label>
                  <input
                    type="date"
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Meio de Pagamento
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  >
                    {PAYMENT_METHODS.map((pm) => (
                      <option key={pm.value} value={pm.value}>
                        {pm.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Estado do Pagamento
                  </label>
                  <select
                    value={paymentStatus}
                    onChange={(e) =>
                      setPaymentStatus(e.target.value as 'PAGO' | 'PENDENTE')
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  >
                    <option value="PAGO">Pago (Liquidação Imediata)</option>
                    <option value="PENDENTE">Por Pagar (Conta a Pagar)</option>
                  </select>
                </div>
              </div>

              {/* Product Search & Quick Add */}
              <div className="bg-[#FAF7F8] border border-[#EADEE2] rounded-xl p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#4A0B1D] flex items-center gap-1.5">
                    <Package className="w-3.5 h-3.5 text-[#6B122B]" />
                    Adicionar Artigos à Compra
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Ao confirmar, o stock e o custo unitário são actualizados imediatamente
                  </span>
                </div>

                <div className="relative">
                  <Search className="w-4 h-4 text-[#6B122B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={productQuery}
                    onChange={(e) => setProductQuery(e.target.value)}
                    placeholder="Pesquisar artigo por nome ou código para adicionar..."
                    className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-[#1F1216] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                <div className="max-h-40 overflow-y-auto app-scroll bg-white border border-[#EADEE2] rounded-lg divide-y divide-[#F2E7EB]">
                  {branchScopedCatalog.length === 0 ? (
                    <div className="px-4 py-4 text-center text-xs text-slate-500">
                      Nenhum artigo de stock encontrado.
                    </div>
                  ) : (
                    branchScopedCatalog.map((prod) => {
                      const inCart = items.find((i) => i.productId === prod.id);
                      return (
                        <div
                          key={prod.id}
                          className="px-3 py-2 flex items-center justify-between gap-3 text-xs hover:bg-[#FDF2F5]/50"
                        >
                          <div className="min-w-0">
                            <span className="font-mono font-semibold text-[#6B122B] mr-1.5">
                              {prod.code}
                            </span>
                            <span className="font-medium text-[#1F1216]">{prod.name}</span>
                            <span className="ml-2 font-mono text-[11px] text-slate-500">
                              Stock actual: {prod.stockQuantity} {prod.unit}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => addOrIncrementProduct(prod)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#6B122B] hover:bg-[#881637] text-white font-semibold rounded-md whitespace-nowrap cursor-pointer shrink-0"
                          >
                            <Plus className="w-3 h-3" />
                            <span>{inCart ? `+1 (${inCart.quantity})` : 'Adicionar'}</span>
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Selected Purchase Items */}
              <div className="border border-[#EADEE2] rounded-xl overflow-x-auto app-scroll">
                <table className="w-full text-left border-collapse min-w-[660px]">
                  <thead>
                    <tr className="border-b border-[#EADEE2] bg-[#FAF7F8] text-[11px] font-semibold text-[#4A0B1D]/80">
                      <th className="py-2.5 px-3">Artigo</th>
                      <th className="py-2.5 px-2 text-center w-28">Quantidade</th>
                      <th className="py-2.5 px-2 text-right w-32">Custo Unit. (Kz)</th>
                      <th className="py-2.5 px-2 text-right w-36">Previsão Stock</th>
                      <th className="py-2.5 px-3 text-right w-32">Subtotal (Kz)</th>
                      <th className="py-2.5 px-2 w-10"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2E7EB] text-xs">
                    {items.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-500">
                          Adicione artigos acima para registar a entrada de compra.
                        </td>
                      </tr>
                    ) : (
                      items.map((item) => {
                        const prod = stockableProducts.find((p) => p.id === item.productId);
                        const prevStock = prod?.stockQuantity ?? 0;
                        const nextStock = Number((prevStock + (Number(item.quantity) || 0)).toFixed(2));
                        const lineTotal = (Number(item.quantity) || 0) * (Number(item.unitCost) || 0);
                        return (
                          <tr key={item.id}>
                            <td className="p-2.5">
                              <div className="font-semibold text-[#1F1216]">
                                {prod?.name || 'Artigo'}
                              </div>
                              <div className="font-mono text-[11px] text-slate-500">
                                {prod?.code} · {prod?.unit || 'UN'}
                              </div>
                            </td>
                            <td className="p-2.5">
                              <div className="flex items-center justify-center gap-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateItem(item.id, {
                                      quantity: Math.max(1, Number((item.quantity - 1).toFixed(2))),
                                    })
                                  }
                                  className="p-1 text-[#6B122B] hover:bg-[#FDF2F5] rounded cursor-pointer"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <input
                                  type="number"
                                  min="0.01"
                                  step="0.01"
                                  value={item.quantity}
                                  onChange={(e) =>
                                    updateItem(item.id, {
                                      quantity: Math.max(0, Number(e.target.value) || 0),
                                    })
                                  }
                                  className="w-16 px-2 py-1 border border-slate-300 rounded text-right font-mono tabular-nums"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateItem(item.id, {
                                      quantity: Number((item.quantity + 1).toFixed(2)),
                                    })
                                  }
                                  className="p-1 text-[#6B122B] hover:bg-[#FDF2F5] rounded cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                            <td className="p-2.5">
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={item.unitCost}
                                onChange={(e) =>
                                  updateItem(item.id, {
                                    unitCost: Math.max(0, Number(e.target.value) || 0),
                                  })
                                }
                                className="w-full px-2 py-1 border border-slate-300 rounded text-right font-mono tabular-nums"
                              />
                            </td>
                            <td className="p-2.5 text-right font-mono tabular-nums text-emerald-700 font-semibold whitespace-nowrap">
                              {formatNumber(prevStock, 0)} → {formatNumber(nextStock, 0)} {prod?.unit || 'UN'}
                            </td>
                            <td className="p-2.5 text-right font-mono font-bold text-[#1F1216] tabular-nums whitespace-nowrap">
                              {formatKz(lineTotal)}
                            </td>
                            <td className="p-2.5 text-right">
                              <button
                                type="button"
                                onClick={() => removeItem(item.id)}
                                className="p-1 text-slate-400 hover:text-red-700 cursor-pointer"
                                title="Remover artigo"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
                <div className="sm:col-span-7">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Observações / Notas de Recepção
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Ex.: Lote conferido na recepção de armazém"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>
                <div className="sm:col-span-5 bg-[#FDF2F5] border border-[#E8C5D0] rounded-xl p-3.5 flex items-center justify-between">
                  <div>
                    <div className="text-[11px] font-medium text-[#4A0B1D]">
                      Total ({formatNumber(draftSummary.totalUnits, 0)} un.)
                    </div>
                    <div className="font-mono text-lg font-bold text-[#6B122B] tabular-nums">
                      {formatKz(draftSummary.totalAmount)}
                    </div>
                  </div>
                  <ShoppingBag className="w-5 h-5 text-[#6B122B]" />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-[#F2E7EB]">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-[#4A0B1D] bg-white border border-[#EADEE2] hover:bg-[#FDF2F5] rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#6B122B] hover:bg-[#881637] rounded-lg shadow-xs cursor-pointer"
                >
                  Confirmar Compra e Actualizar Stock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {detailTarget && (
        <div className="fixed inset-0 z-50 bg-[#1F1216]/60 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white border border-[#EADEE2] rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl my-auto">
            <div className="px-5 py-4 bg-[#4A0B1D] text-white flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display font-bold text-base">
                  Compra {detailTarget.fullNumber}
                </h3>
                <p className="text-xs text-rose-100/80">
                  {detailTarget.supplierName} · {formatDateAO(detailTarget.issueDate)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailTarget(null)}
                className="p-1.5 text-rose-100/80 hover:text-white hover:bg-white/10 rounded-md cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto app-scroll text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#FAF7F8] border border-[#EADEE2] rounded-xl p-3.5">
                <div>
                  <span className="text-slate-500">Operador</span>
                  <div className="font-semibold text-[#1F1216] mt-0.5">
                    {detailTarget.operatorName || 'Operador'}
                  </div>
                </div>
                <div>
                  <span className="text-slate-500">Filial / Armazém</span>
                  <div className="font-semibold text-[#1F1216] mt-0.5">
                    {detailTarget.branchName || 'Sede'}
                  </div>
                </div>
                <div>
                  <span className="text-slate-500">Doc. Fornecedor</span>
                  <div className="font-mono font-semibold text-[#1F1216] mt-0.5">
                    {detailTarget.supplierDocNumber || '—'}
                  </div>
                </div>
                <div>
                  <span className="text-slate-500">Pagamento</span>
                  <div className="font-semibold text-[#1F1216] mt-0.5">
                    {getPaymentMethodLabel(detailTarget.paymentMethod)} (
                    {detailTarget.paymentStatus === 'PAGO' ? 'Pago' : 'Pendente'})
                  </div>
                </div>
              </div>

              {detailTarget.status === 'ANULADA' && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-800">
                  <strong>Compra Anulada:</strong>{' '}
                  {detailTarget.cancelReason || 'Stock estornado.'}
                </div>
              )}

              <div className="border border-[#EADEE2] rounded-xl overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#FAF7F8] border-b border-[#EADEE2] text-[#4A0B1D]/80 font-semibold">
                      <th className="py-2 px-3">Artigo</th>
                      <th className="py-2 px-3 text-right">Qtd.</th>
                      <th className="py-2 px-3 text-right">Custo Unit.</th>
                      <th className="py-2 px-3 text-right">Stock</th>
                      <th className="py-2 px-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2E7EB]">
                    {detailTarget.items.map((item) => (
                      <tr key={item.id}>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-[#1F1216]">{item.productName}</div>
                          <div className="font-mono text-[11px] text-slate-500">
                            {item.productCode}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {formatNumber(item.quantity, 0)} {item.unit}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {formatKz(item.unitCost)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700">
                          {formatNumber(item.previousStock, 0)} → {formatNumber(item.newStock, 0)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-[#1F1216] tabular-nums">
                          {formatKz(item.totalCost)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#F2E7EB]">
                <div className="font-mono text-sm font-bold text-[#4A0B1D]">
                  Total Compra: {formatKz(detailTarget.totalAmount)}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => exportPurchasePdf(company, detailTarget)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#6B122B] hover:bg-[#881637] text-white font-semibold rounded-lg cursor-pointer"
                  >
                    <FileDown className="w-4 h-4" />
                    <span>Exportar PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDetailTarget(null)}
                    className="px-3.5 py-2 bg-white border border-[#EADEE2] hover:bg-[#FAF7F8] text-[#4A0B1D] font-medium rounded-lg cursor-pointer"
                  >
                    Fechar
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Purchase Modal */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 bg-[#1F1216]/60 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white border border-[#EADEE2] rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl">
            <h3 className="font-display font-bold text-base text-[#4A0B1D]">
              Anular Compra {cancelTarget.fullNumber}
            </h3>
            <p className="text-xs text-slate-600">
              Ao anular esta compra, as quantidades recebidas serão estornadas automaticamente do stock em armazém.
            </p>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Motivo da Anulação *
              </label>
              <input
                type="text"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Ex.: Devolução ao fornecedor ou erro de lançamento"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="px-3.5 py-2 text-xs font-medium text-[#4A0B1D] bg-white border border-[#EADEE2] rounded-lg cursor-pointer"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={() => {
                  onCancelPurchase(cancelTarget.id, cancelReason);
                  setCancelTarget(null);
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg cursor-pointer"
              >
                Confirmar Anulação e Estornar Stock
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
