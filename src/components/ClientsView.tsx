import { Edit2, Plus, Search, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ANGOLA_PROVINCES } from '../data/angolaConstants';
import type { Client, Invoice } from '../types/billing';
import { formatKz, validateAngolanNif } from '../utils/formatters';

interface ClientsViewProps {
  clients: Client[];
  invoices: Invoice[];
  canDeleteClient?: boolean;
  onSaveClient: (data: Omit<Client, 'id' | 'companyId' | 'createdAt'> & { id?: string }) => void;
  onDeleteClient: (clientId: string) => void;
}

const EMPTY_CLIENT_FORM = {
  id: undefined as string | undefined,
  name: '',
  nif: '',
  type: 'EMPRESA' as 'EMPRESA' | 'PARTICULAR',
  email: '',
  phone: '',
  address: '',
  province: 'Luanda',
  city: 'Luanda',
  notes: '',
};

export function ClientsView({
  clients,
  invoices,
  canDeleteClient = true,
  onSaveClient,
  onDeleteClient,
}: ClientsViewProps) {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_CLIENT_FORM);
  const [error, setError] = useState('');

  const clientTotals = useMemo(() => {
    const map = new Map<string, { billed: number; count: number }>();
    for (const inv of invoices) {
      if (
        inv.docType === 'FP' ||
        inv.docType === 'GR' ||
        inv.status === 'ANULADA' ||
        inv.status === 'RASCUNHO'
      )
        continue;
      const cur = map.get(inv.clientId) ?? { billed: 0, count: 0 };
      cur.billed += inv.docType === 'NC' ? -inv.totalPayable : inv.totalPayable;
      cur.count += 1;
      map.set(inv.clientId, cur);
    }
    return map;
  }, [invoices]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.nif.toLowerCase().includes(q) ||
        c.province.toLowerCase().includes(q)
    );
  }, [clients, search]);

  const openCreate = () => {
    setForm(EMPTY_CLIENT_FORM);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (c: Client) => {
    setForm({
      id: c.id,
      name: c.name,
      nif: c.nif,
      type: c.type,
      email: c.email,
      phone: c.phone,
      address: c.address,
      province: c.province,
      city: c.city,
      notes: c.notes ?? '',
    });
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setError('O nome ou denominação social do cliente é obrigatório.');
      return;
    }
    const nifCheck = validateAngolanNif(form.nif);
    if (!nifCheck.valid) {
      setError(nifCheck.message ?? 'NIF inválido.');
      return;
    }
    onSaveClient({
      id: form.id,
      name: form.name.trim(),
      nif: form.nif.trim(),
      type: form.type,
      email: form.email.trim(),
      phone: form.phone.trim(),
      address: form.address.trim() || form.province,
      province: form.province,
      city: form.city.trim() || form.province,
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
            placeholder="Pesquisar cliente por nome, NIF ou província..."
            className="w-full sm:w-80 pl-9 pr-3 py-2 bg-white border border-[#EADEE2] rounded-lg text-sm text-[#1F1216] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
          />
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#6B122B] hover:bg-[#881637] text-white text-sm font-semibold rounded-lg shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Adicionar Cliente</span>
        </button>
      </div>

      <div className="bg-white border border-[#EADEE2] rounded-xl overflow-hidden shadow-2xs">
        {filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-[#1F1216]">
              Nenhum cliente encontrado.
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Registe os seus clientes empresariais ou utilize o NIF 999999999 para Consumidor Final.
            </p>
            <button
              type="button"
              onClick={openCreate}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-[#6B122B] hover:bg-[#881637] text-white text-sm font-semibold rounded-lg shadow-xs cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Registar Cliente</span>
            </button>
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="divide-y divide-[#F2E7EB] md:hidden">
              {filtered.map((client) => {
                const summary = clientTotals.get(client.id) ?? { billed: 0, count: 0 };
                return (
                  <div key={client.id} className="p-4 space-y-2 hover:bg-[#FDF2F5]/35 transition-colors">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-[#1F1216] truncate">{client.name}</div>
                        <div className="text-xs text-slate-500 font-mono">
                          NIF {client.nif} · {client.province}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEdit(client)}
                          className="p-2 text-[#6B122B] hover:bg-[#FDF2F5] rounded-lg cursor-pointer transition-colors"
                          title="Editar cliente"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        {canDeleteClient && client.nif !== '999999999' && (
                          <button
                            type="button"
                            onClick={() => onDeleteClient(client.id)}
                            className="p-2 text-red-700 hover:bg-red-50 rounded-lg cursor-pointer transition-colors"
                            title="Remover cliente"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs pt-1">
                      <span className="text-slate-500 truncate">{client.phone || client.email || '—'}</span>
                      <span className="font-mono font-semibold text-[#4A0B1D] tabular-nums shrink-0">
                        {formatKz(summary.billed)} ({summary.count})
                      </span>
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
                    <th className="py-3 px-4 whitespace-nowrap">Cliente</th>
                    <th className="py-3 px-4 whitespace-nowrap">NIF</th>
                    <th className="py-3 px-4 whitespace-nowrap">Localização</th>
                    <th className="py-3 px-4 whitespace-nowrap">Contacto</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Volume Facturado</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Acções</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2E7EB] text-sm">
                  {filtered.map((client) => {
                    const summary = clientTotals.get(client.id) ?? { billed: 0, count: 0 };
                    return (
                      <tr key={client.id} className="hover:bg-[#FDF2F5]/45 transition-colors">
                        <td className="py-3 px-4 min-w-[200px]">
                          <div className="font-medium text-[#1F1216]">{client.name}</div>
                          <div className="text-xs text-slate-500">
                            {client.type === 'EMPRESA' ? 'Pessoa Colectiva' : 'Particular / Consumidor'}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-800 tabular-nums whitespace-nowrap">
                          {client.nif}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          <div className="font-medium text-[#1F1216]">{client.province}</div>
                          <div className="truncate max-w-[220px]">{client.address}</div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          <div>{client.phone || '—'}</div>
                          <div className="text-slate-500">{client.email || '—'}</div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-sm font-semibold text-[#1F1216] tabular-nums whitespace-nowrap">
                          <div>{formatKz(summary.billed)}</div>
                          <div className="text-[11px] font-normal text-slate-500">
                            {summary.count} doc.
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(client)}
                              className="p-1.5 text-slate-600 hover:text-[#6B122B] hover:bg-[#FDF2F5] rounded-md cursor-pointer transition-colors"
                              title="Editar cliente"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            {canDeleteClient && client.nif !== '999999999' && (
                              <button
                                type="button"
                                onClick={() => onDeleteClient(client.id)}
                                className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md cursor-pointer transition-colors"
                                title="Remover cliente"
                              >
                                <Trash2 className="w-4 h-4" />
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

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-[#1F1216]/55 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white border border-[#EADEE2] rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl my-auto">
            <div className="px-5 sm:px-6 py-4 bg-[#4A0B1D] text-white flex items-center justify-between gap-3">
              <h3 className="font-display font-semibold text-base sm:text-lg text-white">
                {form.id ? 'Editar Cliente' : 'Novo Cliente'}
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
                    placeholder="Ex.: Nova Distribuidora Angola, Lda"
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    NIF (Contribuinte) *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.nif}
                    onChange={(e) => setForm({ ...form, nif: e.target.value })}
                    placeholder="Ex.: 5410002847 ou 999999999"
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tipo de Entidade
                  </label>
                  <select
                    value={form.type}
                    onChange={(e) =>
                      setForm({ ...form, type: e.target.value as 'EMPRESA' | 'PARTICULAR' })
                    }
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  >
                    <option value="EMPRESA">Empresa (Pessoa Colectiva)</option>
                    <option value="PARTICULAR">Particular / Consumidor Final</option>
                  </select>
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
                    placeholder="contabilidade@empresa.co.ao"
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
                    {ANGOLA_PROVINCES.map((prov) => (
                      <option key={prov} value={prov}>
                        {prov}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Cidade / Município
                  </label>
                  <input
                    type="text"
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    placeholder="Luanda"
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Endereço Completo
                  </label>
                  <input
                    type="text"
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    placeholder="Rua, Bairro, n.º do edifício"
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>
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
                  {form.id ? 'Guardar Alterações' : 'Registar Cliente'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
