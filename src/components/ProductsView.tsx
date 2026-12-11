import { Edit2, Plus, Search, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  AGT_EXEMPTION_REASONS,
  IVA_RATES,
  UNITS_OF_MEASURE,
} from '../data/angolaConstants';
import type {
  Branch,
  Product,
  ProductType,
  Supplier,
  SystemUser,
  UnitOfMeasure,
} from '../types/billing';
import { formatKz, formatNumber } from '../utils/formatters';

interface ProductsViewProps {
  currentUser: SystemUser;
  products: Product[];
  branches: Branch[];
  suppliers: Supplier[];
  defaultTaxRate: number;
  canManageProducts: boolean;
  onSaveProduct: (data: Omit<Product, 'id' | 'companyId'> & { id?: string }) => void;
  onDeleteProduct: (productId: string) => void;
}

export function ProductsView({
  currentUser,
  products,
  branches,
  suppliers,
  defaultTaxRate,
  canManageProducts,
  onSaveProduct,
  onDeleteProduct,
}: ProductsViewProps) {
  const isAdmin = currentUser.role === 'ADMIN';
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | ProductType>('ALL');
  const [branchFilter, setBranchFilter] = useState<string>('ALL');
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState<{
    id?: string;
    branchId: string;
    code: string;
    name: string;
    description: string;
    type: ProductType;
    unit: UnitOfMeasure;
    unitPrice: string;
    costPrice: string;
    taxRate: number;
    exemptionCode: string;
    trackStock: boolean;
    stockQuantity: string;
    minStock: string;
    supplierId: string;
  }>({
    branchId: currentUser.branchId || '',
    code: '',
    name: '',
    description: '',
    type: 'P',
    unit: 'UN',
    unitPrice: '',
    costPrice: '',
    taxRate: defaultTaxRate,
    exemptionCode: 'M00',
    trackStock: true,
    stockQuantity: '0',
    minStock: '5',
    supplierId: '',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (typeFilter !== 'ALL' && p.type !== typeFilter) return false;
      if (branchFilter === 'GLOBAL' && p.branchId) return false;
      if (branchFilter !== 'ALL' && branchFilter !== 'GLOBAL' && p.branchId !== branchFilter)
        return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      );
    });
  }, [products, search, typeFilter, branchFilter]);

  const openCreate = () => {
    if (!canManageProducts) return;
    const nextCode = `ART-${String(products.length + 1).padStart(3, '0')}`;
    setForm({
      branchId:
        currentUser.role === 'GERENTE_FILIAL'
          ? currentUser.branchId || ''
          : branchFilter !== 'ALL' && branchFilter !== 'GLOBAL'
          ? branchFilter
          : '',
      code: nextCode,
      name: '',
      description: '',
      type: 'P',
      unit: 'UN',
      unitPrice: '',
      costPrice: '',
      taxRate: defaultTaxRate,
      exemptionCode: defaultTaxRate === 0 ? 'M00' : 'M02',
      trackStock: true,
      stockQuantity: '0',
      minStock: '5',
      supplierId: '',
    });
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    if (!canManageProducts) return;
    if (currentUser.role === 'GERENTE_FILIAL' && p.branchId !== currentUser.branchId) {
      return;
    }
    setForm({
      id: p.id,
      branchId: p.branchId || '',
      code: p.code,
      name: p.name,
      description: p.description,
      type: p.type,
      unit: p.unit,
      unitPrice: String(p.unitPrice),
      costPrice: String(p.costPrice || 0),
      taxRate: p.taxRate,
      exemptionCode: p.exemptionCode ?? 'M00',
      trackStock: p.trackStock,
      stockQuantity: String(p.stockQuantity || 0),
      minStock: String(p.minStock || 0),
      supplierId: p.supplierId || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageProducts) return;
    const numericPrice = Math.max(0, Number(form.unitPrice.replace(',', '.')) || 0);
    const numericCost = Math.max(0, Number(form.costPrice.replace(',', '.')) || 0);
    const stockQty = Math.max(0, Number(form.stockQuantity.replace(',', '.')) || 0);
    const minQty = Math.max(0, Number(form.minStock.replace(',', '.')) || 0);

    onSaveProduct({
      id: form.id,
      branchId:
        currentUser.role === 'GERENTE_FILIAL'
          ? currentUser.branchId
          : form.branchId || undefined,
      code: form.code.trim() || `ART-${Date.now().toString().slice(-4)}`,
      name: form.name.trim(),
      description: form.description.trim(),
      type: form.type,
      unit: form.unit,
      unitPrice: numericPrice,
      costPrice: numericCost,
      taxRate: form.taxRate,
      exemptionCode: form.taxRate === 0 ? form.exemptionCode : undefined,
      trackStock: form.type === 'P' ? form.trackStock : false,
      stockQuantity: form.type === 'P' && form.trackStock ? stockQty : 0,
      minStock: form.type === 'P' && form.trackStock ? minQty : 0,
      supplierId: form.supplierId || undefined,
      active: true,
    });
    setModalOpen(false);
  };

  const getBranchLabel = (bId?: string) => {
    if (!bId) return 'Global (Todas)';
    return branches.find((b) => b.id === bId)?.name || 'Filial';
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-white border border-[#EADEE2] rounded-xl overflow-x-auto app-scroll shadow-2xs">
            {(
              [
                { id: 'ALL', label: 'Todos' },
                { id: 'P', label: 'Produtos' },
                { id: 'S', label: 'Serviços' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTypeFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  typeFilter === tab.id
                    ? 'bg-[#6B122B] text-white shadow-xs'
                    : 'text-slate-600 hover:text-[#6B122B] hover:bg-[#FDF2F5]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {isAdmin && (
            <select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              aria-label="Filtrar por filial"
              className="px-3 py-2 bg-white border border-[#EADEE2] rounded-lg text-xs font-medium text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B] cursor-pointer"
            >
              <option value="ALL">Todas as Filiais + Globais</option>
              <option value="GLOBAL">Apenas Catálogo Global</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  Só {b.name}
                </option>
              ))}
            </select>
          )}

          <div className="relative w-full sm:w-auto">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar código ou designação..."
              className="w-full sm:w-64 pl-9 pr-3 py-2 bg-white border border-[#EADEE2] rounded-lg text-sm text-[#1F1216] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
            />
          </div>
        </div>

        {canManageProducts && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#6B122B] hover:bg-[#881637] text-white text-sm font-semibold rounded-lg shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Novo Artigo</span>
          </button>
        )}
      </div>

      <div className="bg-white border border-[#EADEE2] rounded-xl overflow-hidden shadow-2xs">
        {filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-[#1F1216]">
              Nenhum produto ou serviço encontrado.
            </p>
            {canManageProducts && (
              <button
                type="button"
                onClick={openCreate}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-[#6B122B] hover:bg-[#881637] text-white text-sm font-semibold rounded-lg shadow-xs cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Criar Artigo</span>
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Mobile Card View */}
            <div className="divide-y divide-[#F2E7EB] md:hidden">
              {filtered.map((item) => {
                const gross = item.unitPrice * (1 + item.taxRate / 100);
                const canEditThis =
                  canManageProducts &&
                  (isAdmin || item.branchId === currentUser.branchId);
                return (
                  <div key={item.id} className="p-4 space-y-2 hover:bg-[#FDF2F5]/35 transition-colors">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-mono text-xs text-[#6B122B] font-semibold">
                          {item.code} · <span className="font-sans font-normal text-slate-500">{getBranchLabel(item.branchId)}</span>
                        </div>
                        <div className="font-semibold text-sm text-[#1F1216] truncate">{item.name}</div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono text-sm font-bold text-[#4A0B1D] tabular-nums">
                          {formatKz(gross)}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          IVA {item.taxRate}%
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
                      <span>
                        {item.trackStock
                          ? `Stock: ${formatNumber(item.stockQuantity, 0)} ${item.unit}`
                          : 'Serviço'}
                      </span>
                      {canEditThis && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            className="p-2 text-[#6B122B] hover:bg-[#FDF2F5] rounded-lg cursor-pointer transition-colors"
                            title="Editar artigo"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteProduct(item.id)}
                            className="p-2 text-red-700 hover:bg-red-50 rounded-lg cursor-pointer transition-colors"
                            title="Remover artigo"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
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
                    <th className="py-3 px-4 whitespace-nowrap">Designação</th>
                    <th className="py-3 px-4 whitespace-nowrap">Âmbito / Filial</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Stock</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Preço s/ IVA</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">IVA</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">PVP c/ IVA</th>
                    {canManageProducts && (
                      <th className="py-3 px-4 text-right whitespace-nowrap">Acções</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2E7EB] text-sm">
                  {filtered.map((item) => {
                    const gross = item.unitPrice * (1 + item.taxRate / 100);
                    const canEditThis =
                      canManageProducts &&
                      (isAdmin || item.branchId === currentUser.branchId);

                    return (
                      <tr key={item.id} className="hover:bg-[#FDF2F5]/45 transition-colors">
                        <td className="py-3 px-4 font-mono text-xs font-semibold text-[#6B122B] whitespace-nowrap">
                          {item.code}
                        </td>
                        <td className="py-3 px-4 min-w-[200px]">
                          <div className="font-medium text-[#1F1216]">{item.name}</div>
                          <div className="text-xs text-slate-500">
                            {item.type === 'P' ? 'Produto' : 'Serviço'} · {item.unit}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                          {getBranchLabel(item.branchId)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                          {item.trackStock ? (
                            <span
                              className={
                                item.stockQuantity <= item.minStock
                                  ? 'text-amber-700 font-semibold'
                                  : 'text-slate-700'
                              }
                            >
                              {formatNumber(item.stockQuantity, 0)} {item.unit}
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-sm text-[#1F1216] tabular-nums whitespace-nowrap">
                          {formatKz(item.unitPrice)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                          {item.taxRate === 0
                            ? `Isento (${item.exemptionCode || 'M00'})`
                            : `${item.taxRate}%`}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-sm font-semibold text-[#4A0B1D] tabular-nums whitespace-nowrap">
                          {formatKz(gross)}
                        </td>
                        {canManageProducts && (
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {canEditThis ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openEdit(item)}
                                  className="p-1.5 text-slate-600 hover:text-[#6B122B] hover:bg-[#FDF2F5] rounded-md cursor-pointer transition-colors"
                                  title="Editar artigo"
                                >
                                  <Edit2 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteProduct(item.id)}
                                  className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md cursor-pointer transition-colors"
                                  title="Remover artigo"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-400">Global</span>
                            )}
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

      {/* Add/Edit Modal */}
      {modalOpen && canManageProducts && (
        <div className="fixed inset-0 z-50 bg-[#1F1216]/55 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white border border-[#EADEE2] rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl my-auto">
            <div className="px-5 sm:px-6 py-4 bg-[#4A0B1D] text-white flex items-center justify-between gap-3">
              <h3 className="font-display font-semibold text-base sm:text-lg text-white">
                {form.id ? 'Editar Artigo' : 'Novo Produto / Serviço'}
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
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Código / Referência *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Natureza (SAF-T)
                  </label>
                  <select
                    value={form.type}
                    onChange={(e) => {
                      const nextType = e.target.value as ProductType;
                      setForm({
                        ...form,
                        type: nextType,
                        trackStock: nextType === 'P',
                      });
                    }}
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  >
                    <option value="P">Produto / Mercadoria</option>
                    <option value="S">Serviço Prestado</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Disponibilidade por Filial
                  </label>
                  <select
                    disabled={!isAdmin}
                    value={form.branchId}
                    onChange={(e) => setForm({ ...form, branchId: e.target.value })}
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] disabled:bg-[#FAF7F8] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  >
                    {isAdmin && (
                      <option value="">Catálogo Global (Todas as Filiais)</option>
                    )}
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        Exclusivo: {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Designação *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Ex.: Consultoria de Gestão Financeira"
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Descrição Detalhada
                  </label>
                  <input
                    type="text"
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Preço Venda (s/ IVA em Kz) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={form.unitPrice}
                    onChange={(e) => setForm({ ...form, unitPrice: e.target.value })}
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Preço de Custo (Kz)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.costPrice}
                    onChange={(e) => setForm({ ...form, costPrice: e.target.value })}
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Unidade
                  </label>
                  <select
                    value={form.unit}
                    onChange={(e) => setForm({ ...form, unit: e.target.value as UnitOfMeasure })}
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  >
                    {UNITS_OF_MEASURE.map((u) => (
                      <option key={u.value} value={u.value}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Taxa de IVA Aplicável
                  </label>
                  <select
                    value={form.taxRate}
                    onChange={(e) => setForm({ ...form, taxRate: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  >
                    {IVA_RATES.map((rate) => (
                      <option key={rate.value} value={rate.value}>
                        {rate.label}
                      </option>
                    ))}
                  </select>
                </div>

                {form.taxRate === 0 && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Motivo de Isenção AGT (Obrigatório)
                    </label>
                    <select
                      value={form.exemptionCode}
                      onChange={(e) => setForm({ ...form, exemptionCode: e.target.value })}
                      className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                    >
                      {AGT_EXEMPTION_REASONS.map((reason) => (
                        <option key={reason.code} value={reason.code}>
                          {reason.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {form.type === 'P' && (
                  <div className="sm:col-span-2 p-3.5 bg-[#FAF7F8] border border-[#EADEE2] rounded-xl space-y-3">
                    <label className="flex items-center gap-2.5 text-xs font-semibold text-[#1F1216] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.trackStock}
                        onChange={(e) => setForm({ ...form, trackStock: e.target.checked })}
                        className="rounded border-[#DFCFD4] accent-[#6B122B] text-[#6B122B] focus:ring-[#6B122B]"
                      />
                      <span>Controlar Stock Automaticamente nas Vendas</span>
                    </label>

                    {form.trackStock && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            Stock Inicial
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            value={form.stockQuantity}
                            onChange={(e) =>
                              setForm({ ...form, stockQuantity: e.target.value })
                            }
                            className="w-full px-2.5 py-1.5 bg-white border border-[#DFCFD4] rounded-md text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            Alerta Mínimo
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            value={form.minStock}
                            onChange={(e) => setForm({ ...form, minStock: e.target.value })}
                            className="w-full px-2.5 py-1.5 bg-white border border-[#DFCFD4] rounded-md text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            Fornecedor Principal
                          </label>
                          <select
                            value={form.supplierId}
                            onChange={(e) =>
                              setForm({ ...form, supplierId: e.target.value })
                            }
                            className="w-full px-2.5 py-1.5 bg-white border border-[#DFCFD4] rounded-md text-xs focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                          >
                            <option value="">Nenhum</option>
                            {suppliers.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-[#F2E7EB]">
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
                  {form.id ? 'Guardar Artigo' : 'Adicionar ao Catálogo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
