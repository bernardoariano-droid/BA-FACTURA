import { Edit2, Plus, Search, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  ANGOLA_BANKS,
  ANGOLA_PROVINCES,
  SUPPLIER_CATEGORIES,
} from '../data/angolaConstants';
import type { Supplier } from '../types/billing';
import { validateAngolanNif } from '../utils/formatters';

interface SuppliersViewProps {
  suppliers: Supplier[];
  onSaveSupplier: (
    data: Omit<Supplier, 'id' | 'companyId' | 'createdAt'> & { id?: string }
  ) => void;
  onDeleteSupplier: (supplierId: string) => void;
}

const EMPTY_SUPPLIER = {
  id: undefined as string | undefined,
  name: '',
  nif: '',
  category: SUPPLIER_CATEGORIES[0] as string,
  contactPerson: '',
  phone: '',
  email: '',
  province: 'Luanda',
  address: '',
  bankName: ANGOLA_BANKS[0] as string,
  iban: '',
  notes: '',
};

export function SuppliersView({
  suppliers,
  onSaveSupplier,
  onDeleteSupplier,
}: SuppliersViewProps) {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_SUPPLIER);
  const [error, setError] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return suppliers;
    return suppliers.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.nif.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.province.toLowerCase().includes(q)
    );
  }, [suppliers, search]);

  const openCreate = () => {
    setForm(EMPTY_SUPPLIER);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (s: Supplier) => {
    setForm({
      id: s.id,
      name: s.name,
      nif: s.nif,
      category: s.category,
      contactPerson: s.contactPerson,
      phone: s.phone,
      email: s.email,
      province: s.province,
      address: s.address,
      bankName: s.bankName,
      iban: s.iban,
      notes: s.notes || '',
    });
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setError('A denominação do fornecedor é obrigatória.');
      return;
    }
    const nifRes = validateAngolanNif(form.nif);
    if (!nifRes.valid) {
      setError(nifRes.message ?? 'NIF inválido.');
      return;
    }
    onSaveSupplier({
      id: form.id,
      name: form.name.trim(),
      nif: form.nif.trim(),
      category: form.category,
      contactPerson: form.contactPerson.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      province: form.province,
      address: form.address.trim() || form.province,
      bankName: form.bankName,
      iban: form.iban.trim(),
      notes: form.notes.trim(),
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative w-full sm:w-auto">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar fornecedor por nome, NIF ou categoria..."
            className="w-full sm:w-80 pl-9 pr-3 py-2 bg-white border border-[#EADEE2] rounded-lg text-sm text-[#1F1216] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
          />
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#6B122B] hover:bg-[#881637] text-white text-sm font-semibold rounded-lg shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Cadastrar Fornecedor</span>
        </button>
      </div>

      <div className="bg-white border border-[#EADEE2] rounded-xl overflow-hidden shadow-2xs">
        {filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-[#1F1216]">
              Nenhum fornecedor cadastrado.
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Registe fornecedores angolanos e internacionais para associar compras e entradas de stock.
            </p>
            <button
              type="button"
              onClick={openCreate}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-[#6B122B] hover:bg-[#881637] text-white text-sm font-semibold rounded-lg shadow-xs cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Novo Fornecedor</span>
            </button>
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="divide-y divide-[#F2E7EB] md:hidden">
              {filtered.map((sup) => (
                <div key={sup.id} className="p-4 space-y-2 hover:bg-[#FDF2F5]/35 transition-colors">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-[#1F1216] truncate">{sup.name}</div>
                      <div className="text-xs text-slate-500 font-mono">
                        NIF {sup.nif} · {sup.category}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEdit(sup)}
                        className="p-2 text-[#6B122B] hover:bg-[#FDF2F5] rounded-lg cursor-pointer transition-colors"
                        title="Editar fornecedor"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSupplier(sup.id)}
                        className="p-2 text-red-700 hover:bg-red-50 rounded-lg cursor-pointer transition-colors"
                        title="Remover fornecedor"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="text-xs text-slate-600">
                    {sup.contactPerson ? `${sup.contactPerson} · ` : ''}
                    {sup.phone || sup.email || sup.province}
                  </div>
                  {sup.iban && (
                    <div className="text-[11px] font-mono text-slate-500 truncate">
                      IBAN: {sup.iban}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto app-scroll">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#EADEE2] bg-[#FAF7F8] text-xs font-semibold text-[#4A0B1D]/80">
                    <th className="py-3 px-4 whitespace-nowrap">Fornecedor</th>
                    <th className="py-3 px-4 whitespace-nowrap">NIF</th>
                    <th className="py-3 px-4 whitespace-nowrap">Categoria</th>
                    <th className="py-3 px-4 whitespace-nowrap">Contacto</th>
                    <th className="py-3 px-4 whitespace-nowrap">Dados Bancários</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Acções</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2E7EB] text-sm">
                  {filtered.map((sup) => (
                    <tr key={sup.id} className="hover:bg-[#FDF2F5]/45 transition-colors">
                      <td className="py-3 px-4 min-w-[200px]">
                        <div className="font-medium text-[#1F1216]">{sup.name}</div>
                        <div className="text-xs text-slate-500 truncate max-w-[240px]">
                          {sup.province} · {sup.address}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-800 tabular-nums whitespace-nowrap">
                        {sup.nif}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {sup.category}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        <div className="font-medium text-[#1F1216]">
                          {sup.contactPerson || '—'}
                        </div>
                        <div>{sup.phone || sup.email || '—'}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        <div className="truncate max-w-[180px]">{sup.bankName}</div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {sup.iban || '—'}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(sup)}
                            className="p-1.5 text-slate-600 hover:text-[#6B122B] hover:bg-[#FDF2F5] rounded-md cursor-pointer transition-colors"
                            title="Editar fornecedor"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteSupplier(sup.id)}
                            className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md cursor-pointer transition-colors"
                            title="Remover fornecedor"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Add/Edit Supplier Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-[#1F1216]/55 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white border border-[#EADEE2] rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl my-auto">
            <div className="px-5 sm:px-6 py-4 bg-[#4A0B1D] text-white flex items-center justify-between gap-3">
              <h3 className="font-display font-semibold text-base sm:text-lg text-white">
                {form.id ? 'Editar Fornecedor' : 'Cadastrar Fornecedor'}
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
              {error && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-lg">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nome / Denominação Social *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Ex.: AngoTech Distribuição Informática, Lda"
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    NIF *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.nif}
                    onChange={(e) => setForm({ ...form, nif: e.target.value })}
                    placeholder="5419082311"
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Categoria
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  >
                    {SUPPLIER_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Pessoa de Contacto
                  </label>
                  <input
                    type="text"
                    value={form.contactPerson}
                    onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Telefone
                  </label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+244 923 000 000"
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Província
                  </label>
                  <select
                    value={form.province}
                    onChange={(e) => setForm({ ...form, province: e.target.value })}
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  >
                    {ANGOLA_PROVINCES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Endereço
                  </label>
                  <input
                    type="text"
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Banco
                  </label>
                  <select
                    value={form.bankName}
                    onChange={(e) => setForm({ ...form, bankName: e.target.value })}
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  >
                    {ANGOLA_BANKS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    IBAN
                  </label>
                  <input
                    type="text"
                    value={form.iban}
                    onChange={(e) => setForm({ ...form, iban: e.target.value })}
                    placeholder="AO06 0040 ..."
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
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
                  {form.id ? 'Guardar Fornecedor' : 'Cadastrar Fornecedor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
