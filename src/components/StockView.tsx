import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Plus,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  Branch,
  Product,
  StockMovement,
  StockMovementType,
  Supplier,
} from '../types/billing';
import { formatDateAO, formatKz, formatNumber, getTodayISO } from '../utils/formatters';

interface StockViewProps {
  products: Product[];
  suppliers: Supplier[];
  branches: Branch[];
  movements: StockMovement[];
  activeBranchId?: string;
  canAdjustStock: boolean;
  canRegisterEntry?: boolean;
  onNavigatePurchases?: () => void;
  onRecordMovement: (params: {
    productId: string;
    type: StockMovementType;
    quantity: number;
    branchId?: string;
    supplierId?: string;
    unitCost?: number;
    reference: string;
    notes: string;
    date: string;
  }) => void;
}

export function StockView({
  products,
  suppliers,
  branches,
  movements,
  activeBranchId,
  canAdjustStock,
  canRegisterEntry = false,
  onNavigatePurchases,
  onRecordMovement,
}: StockViewProps) {
  const canRecordEntry = canAdjustStock || canRegisterEntry;
  const [tab, setTab] = useState<'inventory' | 'low' | 'movements'>('inventory');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [modalProductQuery, setModalProductQuery] = useState('');

  const trackedProducts = useMemo(
    () => products.filter((p) => p.type === 'P' || p.trackStock),
    [products]
  );

  const lowStockProducts = useMemo(
    () => trackedProducts.filter((p) => p.stockQuantity <= p.minStock),
    [trackedProducts]
  );

  const stockValuation = useMemo(() => {
    let costTotal = 0;
    let retailTotal = 0;
    let totalUnits = 0;
    for (const p of trackedProducts) {
      costTotal += p.stockQuantity * (p.costPrice || 0);
      retailTotal += p.stockQuantity * p.unitPrice;
      totalUnits += p.stockQuantity;
    }
    return { costTotal, retailTotal, totalUnits };
  }, [trackedProducts]);

  const [form, setForm] = useState({
    productId: trackedProducts[0]?.id || '',
    type: 'ENTRADA' as StockMovementType,
    quantity: '10',
    branchId: activeBranchId || branches[0]?.id || '',
    supplierId: '',
    unitCost: '',
    reference: '',
    notes: '',
    date: getTodayISO(),
  });

  const openModal = (presetProductId?: string, presetType: StockMovementType = 'ENTRADA') => {
    if (!canRecordEntry) return;
    const effectiveType: StockMovementType = canAdjustStock ? presetType : 'ENTRADA';
    const target =
      trackedProducts.find((p) => p.id === presetProductId) ?? trackedProducts[0];
    setForm({
      productId: target?.id || '',
      type: effectiveType,
      quantity: effectiveType === 'AJUSTE' ? String(target?.stockQuantity ?? 0) : '10',
      branchId: activeBranchId || branches[0]?.id || '',
      supplierId: target?.supplierId || '',
      unitCost: target?.costPrice ? String(target.costPrice) : '',
      reference: '',
      notes: '',
      date: getTodayISO(),
    });
    setModalProductQuery('');
    setModalOpen(true);
  };

  const filteredProducts = useMemo(() => {
    const source = tab === 'low' ? lowStockProducts : trackedProducts;
    const q = search.trim().toLowerCase();
    if (!q) return source;
    return source.filter(
      (p) => p.name.toLowerCase().includes(q) || p.code.toLowerCase().includes(q)
    );
  }, [tab, lowStockProducts, trackedProducts, search]);

  const filteredMovements = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return movements;
    return movements.filter(
      (m) =>
        m.productName.toLowerCase().includes(q) ||
        m.productCode.toLowerCase().includes(q) ||
        m.reference.toLowerCase().includes(q) ||
        (m.supplierName || '').toLowerCase().includes(q)
    );
  }, [movements, search]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canRecordEntry || !form.productId) return;
    const effectiveType: StockMovementType = canAdjustStock ? form.type : 'ENTRADA';
    const qty = Math.max(0, Number(form.quantity.replace(',', '.')) || 0);
    const cost = form.unitCost ? Math.max(0, Number(form.unitCost.replace(',', '.')) || 0) : undefined;
    onRecordMovement({
      productId: form.productId,
      type: effectiveType,
      quantity: qty,
      branchId: form.branchId || undefined,
      supplierId: effectiveType === 'ENTRADA' ? form.supplierId || undefined : undefined,
      unitCost: cost,
      reference: form.reference.trim(),
      notes: form.notes.trim(),
      date: form.date,
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* 3-Column Stock KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#EADEE2] rounded-xl p-5 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">Artigos em Inventário</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#1F1216] tabular-nums">
            {trackedProducts.length}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            {formatNumber(stockValuation.totalUnits, 0)} unidades em armazém
          </div>
        </div>

        <div className="bg-white border border-[#EADEE2] rounded-xl p-5 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">
            {canAdjustStock ? 'Valorização de Stock (Custo / Venda)' : 'Valor em Venda (Stock Disponível)'}
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#4A0B1D] tabular-nums">
            {canAdjustStock
              ? formatKz(stockValuation.costTotal)
              : formatKz(stockValuation.retailTotal)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            {canAdjustStock
              ? `Potencial venda: ${formatKz(stockValuation.retailTotal)}`
              : 'Consulta de existências para vendas'}
          </div>
        </div>

        <div className="bg-white border border-[#EADEE2] rounded-xl p-5 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">Alertas de Stock Mínimo</div>
          <div
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              lowStockProducts.length > 0 ? 'text-amber-700' : 'text-[#1F1216]'
            }`}
          >
            {lowStockProducts.length}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            {lowStockProducts.length === 0
              ? 'Todos os artigos acima do mínimo'
              : 'Artigos a necessitar reposição'}
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-white border border-[#EADEE2] rounded-xl overflow-x-auto app-scroll shadow-2xs max-w-full">
            <button
              type="button"
              onClick={() => setTab('inventory')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'inventory'
                  ? 'bg-[#6B122B] text-white shadow-xs'
                  : 'text-slate-600 hover:text-[#6B122B] hover:bg-[#FDF2F5]'
              }`}
            >
              Existências ({trackedProducts.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('low')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'low'
                  ? 'bg-[#6B122B] text-white shadow-xs'
                  : 'text-slate-600 hover:text-[#6B122B] hover:bg-[#FDF2F5]'
              }`}
            >
              Stock Baixo ({lowStockProducts.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('movements')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'movements'
                  ? 'bg-[#6B122B] text-white shadow-xs'
                  : 'text-slate-600 hover:text-[#6B122B] hover:bg-[#FDF2F5]'
              }`}
            >
              Movimentos ({movements.length})
            </button>
          </div>

          <div className="relative w-full sm:w-auto">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar artigo ou referência..."
              className="w-full sm:w-64 pl-9 pr-3 py-2 bg-white border border-[#EADEE2] rounded-lg text-sm text-[#1F1216] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
            />
          </div>
        </div>

        {(onNavigatePurchases || canRecordEntry) && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onNavigatePurchases && (
              <button
                type="button"
                onClick={onNavigatePurchases}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 bg-[#FDF2F5] hover:bg-[#F9E4EA] border border-[#E8C5D0] text-[#6B122B] text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Registar Compra</span>
              </button>
            )}
            {canRecordEntry && (
              <button
                type="button"
                disabled={trackedProducts.length === 0}
                onClick={() => openModal(undefined, 'ENTRADA')}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#6B122B] hover:bg-[#881637] disabled:opacity-50 text-white text-sm font-semibold rounded-lg shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{canAdjustStock ? 'Movimentar Stock' : 'Entrada de Stock'}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Inventory Table / Mobile Cards */}
      {tab !== 'movements' ? (
        <div className="bg-white border border-[#EADEE2] rounded-xl overflow-hidden shadow-2xs">
          {filteredProducts.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="text-sm font-medium text-[#1F1216]">
                {tab === 'low'
                  ? 'Nenhum artigo abaixo do stock mínimo.'
                  : 'Sem produtos com controlo de stock.'}
              </p>
            </div>
          ) : (
            <>
              {/* Mobile Card View */}
              <div className="divide-y divide-[#F2E7EB] md:hidden">
                {filteredProducts.map((p) => {
                  const isLow = p.stockQuantity <= p.minStock;
                  return (
                    <div key={p.id} className="p-4 space-y-3 hover:bg-[#FDF2F5]/35 transition-colors">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-mono text-xs font-semibold text-[#6B122B]">{p.code}</div>
                          <div className="font-semibold text-sm text-[#1F1216] truncate">{p.name}</div>
                        </div>
                        <div className="text-right shrink-0">
                          <div
                            className={`font-mono text-base font-bold tabular-nums ${
                              isLow ? 'text-red-700' : 'text-[#1F1216]'
                            }`}
                          >
                            {formatNumber(p.stockQuantity, 0)} {p.unit}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            PVP: {formatKz(p.unitPrice)}
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-medium ${
                            isLow ? 'text-amber-700' : 'text-emerald-700'
                          }`}
                        >
                          {isLow ? (
                            <>
                              <AlertTriangle className="w-3.5 h-3.5" />
                              <span>Repor Stock</span>
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Stock Regular</span>
                            </>
                          )}
                        </span>
                        {canRecordEntry && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openModal(p.id, 'ENTRADA')}
                              className="px-3 py-1.5 text-xs font-semibold text-[#6B122B] bg-[#FDF2F5] border border-[#E8C5D0] hover:bg-[#F9E4EA] rounded-lg cursor-pointer transition-colors"
                            >
                              + Entrada
                            </button>
                            {canAdjustStock && (
                              <button
                                type="button"
                                onClick={() => openModal(p.id, 'AJUSTE')}
                                className="px-3 py-1.5 text-xs font-medium text-[#4A0B1D] bg-white border border-[#EADEE2] hover:bg-[#FAF7F8] rounded-lg cursor-pointer transition-colors"
                              >
                                Ajustar
                              </button>
                            )}
                          </div>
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
                      <th className="py-3 px-4 whitespace-nowrap">Código</th>
                      <th className="py-3 px-4 whitespace-nowrap">Produto</th>
                      {canAdjustStock && (
                        <th className="py-3 px-4 text-right whitespace-nowrap">Custo Médio</th>
                      )}
                      <th className="py-3 px-4 text-right whitespace-nowrap">PVP s/ IVA</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Stock Actual</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Stock Mín.</th>
                      <th className="py-3 px-4 whitespace-nowrap">Estado</th>
                      {canRecordEntry && (
                        <th className="py-3 px-4 text-right whitespace-nowrap">Acções</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2E7EB] text-sm">
                    {filteredProducts.map((p) => {
                      const isOut = p.stockQuantity <= 0;
                      const isLow = p.stockQuantity <= p.minStock;
                      return (
                        <tr key={p.id} className="hover:bg-[#FDF2F5]/45 transition-colors">
                          <td className="py-3 px-4 font-mono text-xs font-semibold text-[#6B122B] whitespace-nowrap">
                            {p.code}
                          </td>
                          <td className="py-3 px-4 min-w-[200px]">
                            <div className="font-medium text-[#1F1216]">{p.name}</div>
                            {p.supplierId && canAdjustStock && (
                              <div className="text-xs text-slate-500">
                                Forn.: {suppliers.find((s) => s.id === p.supplierId)?.name || '—'}
                              </div>
                            )}
                          </td>
                          {canAdjustStock && (
                            <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                              {formatKz(p.costPrice || 0)}
                            </td>
                          )}
                          <td className="py-3 px-4 text-right font-mono text-xs text-slate-800 tabular-nums whitespace-nowrap">
                            {formatKz(p.unitPrice)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-sm font-bold text-[#1F1216] tabular-nums whitespace-nowrap">
                            {formatNumber(p.stockQuantity, 0)} {p.unit}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                            {p.minStock} {p.unit}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            {isOut ? (
                              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                <span>Esgotado</span>
                              </span>
                            ) : isLow ? (
                              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                <span>Stock Baixo</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Disponível</span>
                              </span>
                            )}
                          </td>
                          {canRecordEntry && (
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openModal(p.id, 'ENTRADA')}
                                  className="px-2.5 py-1.5 text-xs font-semibold text-[#6B122B] hover:bg-[#FDF2F5] rounded-md cursor-pointer transition-colors"
                                >
                                  Entrada
                                </button>
                                {canAdjustStock && (
                                  <button
                                    type="button"
                                    onClick={() => openModal(p.id, 'AJUSTE')}
                                    className="p-1.5 text-slate-600 hover:text-[#6B122B] hover:bg-[#FDF2F5] rounded-md cursor-pointer transition-colors"
                                    title="Ajustar inventário"
                                  >
                                    <SlidersHorizontal className="w-4 h-4" />
                                  </button>
                                )}
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="bg-white border border-[#EADEE2] rounded-xl overflow-hidden shadow-2xs">
          {filteredMovements.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-slate-500">
              Sem movimentos de stock registados ainda.
            </div>
          ) : (
            <div className="overflow-x-auto app-scroll">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#EADEE2] bg-[#FAF7F8] text-xs font-semibold text-[#4A0B1D]/80">
                    <th className="py-3 px-4 whitespace-nowrap">Data</th>
                    <th className="py-3 px-4 whitespace-nowrap">Tipo</th>
                    <th className="py-3 px-4 whitespace-nowrap">Artigo</th>
                    <th className="py-3 px-4 whitespace-nowrap">Origem / Destino</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Variação</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Saldo Final</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2E7EB] text-sm">
                  {filteredMovements.map((m) => {
                    const isPositive = m.quantityDelta >= 0;
                    return (
                      <tr key={m.id} className="hover:bg-[#FDF2F5]/45 transition-colors">
                        <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          {formatDateAO(m.date)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 text-xs font-semibold ${
                              isPositive ? 'text-emerald-700' : 'text-[#4A0B1D]'
                            }`}
                          >
                            {isPositive ? (
                              <ArrowDownLeft className="w-3.5 h-3.5" />
                            ) : (
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            )}
                            <span>{m.type}</span>
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-[#1F1216]">{m.productName}</div>
                          <div className="font-mono text-xs text-slate-500">
                            {m.productCode} · Ref. {m.reference}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          <div>{m.supplierName || m.branchName || 'Armazém Central'}</div>
                          {m.notes && (
                            <div className="text-slate-400 truncate max-w-[240px]">{m.notes}</div>
                          )}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                            isPositive ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {isPositive ? `+${m.quantityDelta}` : m.quantityDelta}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-sm font-semibold text-[#1F1216] tabular-nums whitespace-nowrap">
                          {m.newStock}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Stock Movement Modal */}
      {modalOpen && canRecordEntry && (
        <div className="fixed inset-0 z-50 bg-[#1F1216]/55 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white border border-[#EADEE2] rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl my-auto">
            <div className="px-5 sm:px-6 py-4 bg-[#4A0B1D] text-white flex items-center justify-between gap-3">
              <h3 className="font-display font-semibold text-base sm:text-lg text-white">
                {canAdjustStock ? 'Registar Movimento de Stock' : 'Registar Entrada de Stock'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-rose-100/80 hover:text-white hover:bg-white/10 rounded-md cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 max-h-[82vh] overflow-y-auto app-scroll">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2 space-y-2">
                  <label className="block text-xs font-medium text-slate-700">
                    Produto *
                  </label>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={modalProductQuery}
                      onChange={(e) => {
                        const val = e.target.value;
                        setModalProductQuery(val);
                        const q = val.trim().toLowerCase();
                        if (q) {
                          const firstMatch = trackedProducts.find(
                            (p) =>
                              p.name.toLowerCase().includes(q) ||
                              p.code.toLowerCase().includes(q)
                          );
                          if (firstMatch) {
                            setForm((prev) => ({ ...prev, productId: firstMatch.id }));
                          }
                        }
                      }}
                      placeholder="Pesquisar produto por nome ou código..."
                      className="w-full pl-8 pr-3 py-1.5 bg-[#FAF7F8] border border-[#EADEE2] rounded-lg text-xs text-[#1F1216] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                    />
                  </div>
                  <select
                    value={form.productId}
                    onChange={(e) => setForm({ ...form, productId: e.target.value })}
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  >
                    {trackedProducts
                      .filter((p) => {
                        const q = modalProductQuery.trim().toLowerCase();
                        if (!q) return true;
                        return (
                          p.name.toLowerCase().includes(q) ||
                          p.code.toLowerCase().includes(q)
                        );
                      })
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.code} — {p.name} (Actual: {p.stockQuantity} {p.unit})
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tipo de Movimento
                  </label>
                  <select
                    value={form.type}
                    onChange={(e) =>
                      setForm({ ...form, type: e.target.value as StockMovementType })
                    }
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  >
                    <option value="ENTRADA">Entrada / Compra a Fornecedor</option>
                    {canAdjustStock && (
                      <>
                        <option value="SAIDA">Saída / Quebra / Consumo Interno</option>
                        <option value="AJUSTE">Ajuste Directo de Inventário</option>
                      </>
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {form.type === 'AJUSTE' ? 'Nova Quantidade Total *' : 'Quantidade *'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={form.quantity}
                    onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                {form.type === 'ENTRADA' && (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Fornecedor
                      </label>
                      <select
                        value={form.supplierId}
                        onChange={(e) => setForm({ ...form, supplierId: e.target.value })}
                        className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                      >
                        <option value="">Sem fornecedor associado</option>
                        {suppliers.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Custo Unitário (Kz)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={form.unitCost}
                        onChange={(e) => setForm({ ...form, unitCost: e.target.value })}
                        placeholder="Opcional"
                        className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Filial / Armazém
                  </label>
                  <select
                    value={form.branchId}
                    onChange={(e) => setForm({ ...form, branchId: e.target.value })}
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Data
                  </label>
                  <input
                    type="date"
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    N.º Guia / Fatura do Fornecedor
                  </label>
                  <input
                    type="text"
                    value={form.reference}
                    onChange={(e) => setForm({ ...form, reference: e.target.value })}
                    placeholder="Ex.: FT-FORN 2026/402"
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Observações
                  </label>
                  <input
                    type="text"
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    placeholder="Notas sobre o lote ou contagem"
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-[#F2E7EB]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-[#4A0B1D] bg-white border border-[#EADEE2] hover:bg-[#FDF2F5] rounded-lg cursor-pointer transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#6B122B] hover:bg-[#881637] rounded-lg shadow-xs cursor-pointer transition-colors"
                >
                  Registar Movimento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
