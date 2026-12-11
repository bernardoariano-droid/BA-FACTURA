import {
  Building2,
  Edit2,
  KeyRound,
  Plus,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { ANGOLA_PROVINCES, USER_ROLES_INFO } from '../data/angolaConstants';
import type { SaveUserPayload } from '../hooks/useBillingStore';
import type { Branch, Invoice, SystemUser, UserRole } from '../types/billing';
import { formatKz } from '../utils/formatters';

interface BranchesSellersViewProps {
  currentUser: SystemUser;
  branches: Branch[];
  users: SystemUser[];
  invoices: Invoice[];
  activeBranchId?: string;
  onSwitchBranch: (branchId: string) => void;
  onSaveBranch: (
    data: Omit<Branch, 'id' | 'companyId' | 'createdAt'> & { id?: string }
  ) => void;
  onDeleteBranch: (branchId: string) => void;
  onSaveUser: (payload: SaveUserPayload) => Promise<{ ok: boolean; error?: string }>;
  onDeleteUser: (userId: string) => void;
}

export function BranchesSellersView({
  currentUser,
  branches,
  users,
  invoices,
  activeBranchId,
  onSwitchBranch,
  onSaveBranch,
  onDeleteBranch,
  onSaveUser,
  onDeleteUser,
}: BranchesSellersViewProps) {
  const isAdmin = currentUser.role === 'ADMIN';
  const [activeTab, setActiveTab] = useState<'branches' | 'team'>(
    isAdmin ? 'branches' : 'team'
  );

  // Branch Modal State
  const [branchModal, setBranchModal] = useState(false);
  const [branchForm, setBranchForm] = useState({
    id: undefined as string | undefined,
    code: '',
    name: '',
    isHeadquarters: false,
    province: 'Luanda',
    municipality: 'Luanda',
    address: '',
    phone: '',
    email: '',
    seriesSuffix: '2026',
    active: true,
  });

  // User / Team Modal State
  const [userModal, setUserModal] = useState(false);
  const [userError, setUserError] = useState('');
  const [savingUser, setSavingUser] = useState(false);
  const [userForm, setUserForm] = useState<{
    id?: string;
    code: string;
    name: string;
    email: string;
    password: string;
    role: UserRole;
    branchId: string;
    phone: string;
    commissionPercent: string;
    active: boolean;
  }>({
    code: '',
    name: '',
    email: '',
    password: '',
    role: 'VENDEDOR',
    branchId: currentUser.branchId || branches[0]?.id || '',
    phone: '',
    commissionPercent: '3',
    active: true,
  });

  const visibleBranches = useMemo(() => {
    if (isAdmin) return branches;
    return branches.filter((b) => b.id === currentUser.branchId);
  }, [branches, isAdmin, currentUser.branchId]);

  const visibleUsers = useMemo(() => {
    if (isAdmin) return users;
    return users.filter((u) => u.branchId === currentUser.branchId);
  }, [users, isAdmin, currentUser.branchId]);

  const branchStats = useMemo(() => {
    const map = new Map<string, { billed: number; count: number }>();
    for (const inv of invoices) {
      if (
        inv.docType === 'FP' ||
        inv.docType === 'GR' ||
        inv.status === 'ANULADA' ||
        inv.status === 'RASCUNHO'
      )
        continue;
      if (!inv.branchId) continue;
      const cur = map.get(inv.branchId) ?? { billed: 0, count: 0 };
      const sign = inv.docType === 'NC' ? -1 : 1;
      cur.billed += sign * inv.totalPayable;
      cur.count += 1;
      map.set(inv.branchId, cur);
    }
    return map;
  }, [invoices]);

  const sellerStats = useMemo(() => {
    const map = new Map<string, { billed: number; count: number }>();
    for (const inv of invoices) {
      if (
        inv.docType === 'FP' ||
        inv.docType === 'GR' ||
        inv.status === 'ANULADA' ||
        inv.status === 'RASCUNHO'
      )
        continue;
      if (!inv.sellerId) continue;
      const cur = map.get(inv.sellerId) ?? { billed: 0, count: 0 };
      const sign = inv.docType === 'NC' ? -1 : 1;
      cur.billed += sign * inv.taxableBase;
      cur.count += 1;
      map.set(inv.sellerId, cur);
    }
    return map;
  }, [invoices]);

  const openNewBranch = () => {
    const idx = branches.length + 1;
    const year = String(new Date().getFullYear());
    setBranchForm({
      id: undefined,
      code: `FIL-0${idx}`,
      name: '',
      isHeadquarters: branches.length === 0,
      province: 'Luanda',
      municipality: 'Luanda',
      address: '',
      phone: '',
      email: '',
      seriesSuffix: `${year}-F${idx}`,
      active: true,
    });
    setBranchModal(true);
  };

  const openEditBranch = (b: Branch) => {
    setBranchForm({
      id: b.id,
      code: b.code,
      name: b.name,
      isHeadquarters: b.isHeadquarters,
      province: b.province,
      municipality: b.municipality,
      address: b.address,
      phone: b.phone,
      email: b.email,
      seriesSuffix: b.seriesSuffix,
      active: b.active,
    });
    setBranchModal(true);
  };

  const handleSaveBranch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!branchForm.name.trim()) return;
    onSaveBranch({
      ...branchForm,
      code: branchForm.code.trim() || `FIL-${branches.length + 1}`,
      name: branchForm.name.trim(),
      seriesSuffix: branchForm.seriesSuffix.trim() || String(new Date().getFullYear()),
    });
    setBranchModal(false);
  };

  const openNewUser = () => {
    const idx = users.length + 1;
    setUserForm({
      id: undefined,
      code: `EQP-${String(idx).padStart(2, '0')}`,
      name: '',
      email: '',
      password: '',
      role: 'VENDEDOR',
      branchId: currentUser.branchId || activeBranchId || branches[0]?.id || '',
      phone: '',
      commissionPercent: '3',
      active: true,
    });
    setUserError('');
    setUserModal(true);
  };

  const openEditUser = (u: SystemUser) => {
    setUserForm({
      id: u.id,
      code: u.code,
      name: u.name,
      email: u.email,
      password: '',
      role: u.role,
      branchId: u.branchId || branches[0]?.id || '',
      phone: u.phone,
      commissionPercent: String(u.commissionPercent || 0),
      active: u.active,
    });
    setUserError('');
    setUserModal(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserError('');
    setSavingUser(true);
    try {
      const res = await onSaveUser({
        id: userForm.id,
        code: userForm.code,
        name: userForm.name,
        email: userForm.email,
        password: userForm.password,
        role: userForm.role,
        branchId:
          userForm.role === 'ADMIN'
            ? undefined
            : userForm.branchId || undefined,
        phone: userForm.phone,
        commissionPercent:
          userForm.role === 'VENDEDOR'
            ? Math.max(0, Math.min(100, Number(userForm.commissionPercent.replace(',', '.')) || 0))
            : 0,
        active: userForm.active,
      });
      if (!res.ok) {
        setUserError(res.error || 'Erro ao guardar utilizador.');
      } else {
        setUserModal(false);
      }
    } finally {
      setSavingUser(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Segmented Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-white border border-[#EADEE2] rounded-xl overflow-x-auto app-scroll shadow-2xs self-start max-w-full">
          <button
            type="button"
            onClick={() => setActiveTab('branches')}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'branches'
                ? 'bg-[#6B122B] text-white shadow-xs'
                : 'text-slate-600 hover:text-[#6B122B] hover:bg-[#FDF2F5]'
            }`}
          >
            Filiais ({visibleBranches.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('team')}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'team'
                ? 'bg-[#6B122B] text-white shadow-xs'
                : 'text-slate-600 hover:text-[#6B122B] hover:bg-[#FDF2F5]'
            }`}
          >
            Responsáveis, Vendedores e Acessos ({visibleUsers.length})
          </button>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {activeTab === 'branches' && isAdmin && (
            <button
              type="button"
              onClick={openNewBranch}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#6B122B] hover:bg-[#881637] text-white text-sm font-semibold rounded-lg shadow-xs transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Cadastrar Filial</span>
            </button>
          )}
          {activeTab === 'team' && (
            <button
              type="button"
              onClick={openNewUser}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#6B122B] hover:bg-[#881637] text-white text-sm font-semibold rounded-lg shadow-xs transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Cadastrar Utilizador</span>
            </button>
          )}
        </div>
      </div>

      {/* Branches View */}
      {activeTab === 'branches' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {visibleBranches.map((branch) => {
            const stat = branchStats.get(branch.id) ?? { billed: 0, count: 0 };
            const isSelected = branch.id === activeBranchId;
            const branchManagers = users.filter(
              (u) => u.branchId === branch.id && u.role === 'GERENTE_FILIAL'
            );
            const branchTeamCount = users.filter((u) => u.branchId === branch.id).length;

            return (
              <div
                key={branch.id}
                className={`bg-white border rounded-xl p-5 flex flex-col justify-between gap-4 shadow-2xs transition-colors ${
                  isSelected ? 'border-[#6B122B] ring-1 ring-[#6B122B]' : 'border-[#EADEE2]'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-mono text-xs text-[#6B122B] font-semibold">
                        {branch.code} · Série {branch.seriesSuffix}
                        {branch.isHeadquarters ? ' · Sede' : ''}
                      </div>
                      <h3 className="font-display font-semibold text-base text-[#1F1216] mt-0.5 truncate">
                        {branch.name}
                      </h3>
                    </div>

                    {isAdmin && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditBranch(branch)}
                          className="p-1.5 text-slate-500 hover:text-[#6B122B] hover:bg-[#FDF2F5] rounded-md cursor-pointer transition-colors"
                          title="Editar filial"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        {!branch.isHeadquarters && (
                          <button
                            type="button"
                            onClick={() => onDeleteBranch(branch.id)}
                            className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md cursor-pointer transition-colors"
                            title="Remover filial"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="text-xs text-slate-600 space-y-1">
                    <div>
                      {branch.province}
                      {branch.municipality ? ` · ${branch.municipality}` : ''}
                    </div>
                    <div className="text-slate-500">{branch.address || 'Sem morada definida'}</div>
                    <div className="text-slate-600 pt-1">
                      Responsável:{' '}
                      <span className="font-medium text-[#1F1216]">
                        {branchManagers.length > 0
                          ? branchManagers.map((m) => m.name).join(', ')
                          : 'Por atribuir'}
                      </span>{' '}
                      · {branchTeamCount} utilizador(es)
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#F2E7EB] flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[11px] text-slate-500">Facturação da Filial</div>
                    <div className="font-mono text-sm font-semibold text-[#4A0B1D] tabular-nums">
                      {formatKz(stat.billed)}
                    </div>
                  </div>

                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => onSwitchBranch(branch.id)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                        isSelected
                          ? 'bg-[#6B122B] text-white shadow-xs'
                          : 'bg-[#FDF2F5] text-[#6B122B] border border-[#E8C5D0] hover:bg-[#F9E4EA]'
                      }`}
                    >
                      {isSelected ? 'Filial Activa' : 'Usar Filial'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {visibleBranches.length === 0 && (
            <div className="col-span-full bg-white border border-[#EADEE2] rounded-xl p-10 text-center shadow-2xs">
              <Building2 className="w-8 h-8 text-[#6B122B]/50 mx-auto mb-2" />
              <p className="text-sm font-medium text-[#1F1216]">
                Nenhuma filial cadastrada ainda.
              </p>
            </div>
          )}
        </div>
      ) : (
        /* Team & Access Accounts View */
        <div className="bg-white border border-[#EADEE2] rounded-xl overflow-hidden shadow-2xs">
          {visibleUsers.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <UserCheck className="w-8 h-8 text-[#6B122B]/50 mx-auto mb-2" />
              <p className="text-sm font-medium text-[#1F1216]">
                Sem utilizadores cadastrados nesta filial.
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Cadastre responsáveis de filial, vendedores e funcionários com email e senha de acesso.
              </p>
              <button
                type="button"
                onClick={openNewUser}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-[#6B122B] hover:bg-[#881637] text-white text-sm font-semibold rounded-lg shadow-xs cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Cadastrar Utilizador</span>
              </button>
            </div>
          ) : (
            <>
              {/* Mobile Cards */}
              <div className="divide-y divide-[#F2E7EB] md:hidden">
                {visibleUsers.map((u) => {
                  const stat = sellerStats.get(u.id) ?? { billed: 0, count: 0 };
                  const commission = (stat.billed * (u.commissionPercent || 0)) / 100;
                  const branchName =
                    branches.find((b) => b.id === u.branchId)?.name || 'Todas as filiais';

                  return (
                    <div key={u.id} className="p-4 space-y-2.5 hover:bg-[#FDF2F5]/35 transition-colors">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-mono text-xs text-[#6B122B] font-semibold">
                            {u.code} · <span className="font-sans font-normal text-slate-500">{USER_ROLES_INFO[u.role].label}</span>
                          </div>
                          <div className="font-semibold text-sm text-[#1F1216] truncate">{u.name}</div>
                          <div className="text-xs text-slate-600 truncate">{u.email}</div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditUser(u)}
                            className="p-2 text-[#6B122B] hover:bg-[#FDF2F5] rounded-lg cursor-pointer transition-colors"
                            title="Editar utilizador"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          {u.id !== currentUser.id && (
                            <button
                              type="button"
                              onClick={() => onDeleteUser(u.id)}
                              className="p-2 text-red-700 hover:bg-red-50 rounded-lg cursor-pointer transition-colors"
                              title="Remover utilizador"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-xs text-slate-600">
                        <span>{branchName}</span>
                        {u.role === 'VENDEDOR' && (
                          <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                            Comissão: {formatKz(commission)}
                          </span>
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
                      <th className="py-3 px-4 whitespace-nowrap">Utilizador / Email</th>
                      <th className="py-3 px-4 whitespace-nowrap">Perfil de Acesso</th>
                      <th className="py-3 px-4 whitespace-nowrap">Filial</th>
                      <th className="py-3 px-4 whitespace-nowrap">Estado</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Vendas (Vendedor)</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Comissão</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Acções</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2E7EB] text-sm">
                    {visibleUsers.map((u) => {
                      const stat = sellerStats.get(u.id) ?? { billed: 0, count: 0 };
                      const commission = (stat.billed * (u.commissionPercent || 0)) / 100;
                      const branchName =
                        u.role === 'ADMIN'
                          ? 'Todas as filiais'
                          : branches.find((b) => b.id === u.branchId)?.name || 'Sem filial';

                      return (
                        <tr key={u.id} className="hover:bg-[#FDF2F5]/45 transition-colors">
                          <td className="py-3 px-4 min-w-[200px]">
                            <div className="font-medium text-[#1F1216]">
                              {u.name}{' '}
                              <span className="font-mono text-xs text-[#6B122B]">({u.code})</span>
                            </div>
                            <div className="text-xs text-slate-600">{u.email}</div>
                          </td>
                          <td className="py-3 px-4 text-xs text-[#4A0B1D] font-medium whitespace-nowrap">
                            {USER_ROLES_INFO[u.role].label}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600">{branchName}</td>
                          <td className="py-3 px-4 text-xs whitespace-nowrap">
                            <span
                              className={`font-semibold ${
                                u.active ? 'text-emerald-700' : 'text-slate-400'
                              }`}
                            >
                              {u.active ? 'Activo' : 'Desactivado'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-xs text-[#1F1216] tabular-nums whitespace-nowrap">
                            {u.role === 'VENDEDOR' || u.role === 'GERENTE_FILIAL'
                              ? formatKz(stat.billed)
                              : '—'}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-xs font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                            {u.role === 'VENDEDOR'
                              ? `${formatKz(commission)} (${u.commissionPercent}%)`
                              : '—'}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditUser(u)}
                                className="p-1.5 text-slate-600 hover:text-[#6B122B] hover:bg-[#FDF2F5] rounded-md cursor-pointer transition-colors"
                                title="Editar utilizador / alterar senha"
                              >
                                <KeyRound className="w-4 h-4" />
                              </button>
                              {u.id !== currentUser.id && (
                                <button
                                  type="button"
                                  onClick={() => onDeleteUser(u.id)}
                                  className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md cursor-pointer transition-colors"
                                  title="Remover utilizador"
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
      )}

      {/* Branch Modal */}
      {branchModal && (
        <div className="fixed inset-0 z-50 bg-[#1F1216]/55 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white border border-[#EADEE2] rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl my-auto">
            <div className="px-5 sm:px-6 py-4 bg-[#4A0B1D] text-white flex items-center justify-between gap-3">
              <h3 className="font-display font-semibold text-base sm:text-lg text-white">
                {branchForm.id ? 'Editar Filial' : 'Cadastrar Filial'}
              </h3>
              <button
                type="button"
                onClick={() => setBranchModal(false)}
                className="p-1.5 text-rose-100/80 hover:text-white hover:bg-white/10 rounded-md cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveBranch} className="p-5 sm:p-6 space-y-4 max-h-[82vh] overflow-y-auto app-scroll">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Código da Filial *
                  </label>
                  <input
                    type="text"
                    required
                    value={branchForm.code}
                    onChange={(e) => setBranchForm({ ...branchForm, code: e.target.value })}
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Série de Facturação *
                  </label>
                  <input
                    type="text"
                    required
                    value={branchForm.seriesSuffix}
                    onChange={(e) =>
                      setBranchForm({ ...branchForm, seriesSuffix: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nome da Filial / Loja *
                  </label>
                  <input
                    type="text"
                    required
                    value={branchForm.name}
                    onChange={(e) => setBranchForm({ ...branchForm, name: e.target.value })}
                    placeholder="Ex.: Filial Talatona — Loja 12"
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Província
                  </label>
                  <select
                    value={branchForm.province}
                    onChange={(e) =>
                      setBranchForm({ ...branchForm, province: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  >
                    {ANGOLA_PROVINCES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Município
                  </label>
                  <input
                    type="text"
                    value={branchForm.municipality}
                    onChange={(e) =>
                      setBranchForm({ ...branchForm, municipality: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Morada da Filial
                  </label>
                  <input
                    type="text"
                    value={branchForm.address}
                    onChange={(e) =>
                      setBranchForm({ ...branchForm, address: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>
                <label className="sm:col-span-2 flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={branchForm.isHeadquarters}
                    onChange={(e) =>
                      setBranchForm({ ...branchForm, isHeadquarters: e.target.checked })
                    }
                    className="rounded border-[#DFCFD4] accent-[#6B122B] text-[#6B122B] focus:ring-[#6B122B]"
                  />
                  <span>Definir como Sede Principal da Empresa</span>
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-[#F2E7EB]">
                <button
                  type="button"
                  onClick={() => setBranchModal(false)}
                  className="px-4 py-2 text-sm font-medium text-[#4A0B1D] bg-white border border-[#EADEE2] hover:bg-[#FDF2F5] rounded-lg cursor-pointer transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#6B122B] hover:bg-[#881637] rounded-lg shadow-xs cursor-pointer transition-colors"
                >
                  {branchForm.id ? 'Guardar Filial' : 'Cadastrar Filial'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* User / Team Modal (With Email, Password & Role) */}
      {userModal && (
        <div className="fixed inset-0 z-50 bg-[#1F1216]/55 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white border border-[#EADEE2] rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl my-auto">
            <div className="px-5 sm:px-6 py-4 bg-[#4A0B1D] text-white flex items-center justify-between gap-3">
              <h3 className="font-display font-semibold text-base sm:text-lg text-white">
                {userForm.id ? 'Editar Utilizador e Acesso' : 'Cadastrar Responsável / Vendedor / Funcionário'}
              </h3>
              <button
                type="button"
                onClick={() => setUserModal(false)}
                className="p-1.5 text-rose-100/80 hover:text-white hover:bg-white/10 rounded-md cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="p-5 sm:p-6 space-y-4 max-h-[82vh] overflow-y-auto app-scroll">
              {userError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-lg">
                  {userError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nome Completo *
                  </label>
                  <input
                    type="text"
                    required
                    value={userForm.name}
                    onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
                    placeholder="Ex.: Helena Tchissola"
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Perfil / Função *
                  </label>
                  <select
                    value={userForm.role}
                    onChange={(e) =>
                      setUserForm({ ...userForm, role: e.target.value as UserRole })
                    }
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  >
                    {isAdmin && <option value="ADMIN">Administrador Geral</option>}
                    <option value="GERENTE_FILIAL">Responsável de Filial</option>
                    <option value="VENDEDOR">Vendedor (Vendas e Stock)</option>
                    <option value="FUNCIONARIO">Funcionário</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Filial Associada
                  </label>
                  <select
                    disabled={!isAdmin || userForm.role === 'ADMIN'}
                    value={userForm.branchId}
                    onChange={(e) => setUserForm({ ...userForm, branchId: e.target.value })}
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] disabled:bg-[#FAF7F8] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  >
                    {userForm.role === 'ADMIN' ? (
                      <option value="">Acesso a todas as filiais</option>
                    ) : (
                      branches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div className="sm:col-span-2 text-xs text-[#4A0B1D] bg-[#FDF2F5] border border-[#E8C5D0] rounded-lg px-3 py-2">
                  {USER_ROLES_INFO[userForm.role].summary}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Email de Acesso *
                  </label>
                  <input
                    type="email"
                    required
                    value={userForm.email}
                    onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                    placeholder="vendedor@empresa.co.ao"
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {userForm.id ? 'Nova Senha (deixar vazio p/ manter)' : 'Senha de Acesso (mín. 6) *'}
                  </label>
                  <input
                    type="password"
                    required={!userForm.id}
                    minLength={userForm.password ? 6 : undefined}
                    value={userForm.password}
                    onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                    placeholder="••••••"
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Código Interno
                  </label>
                  <input
                    type="text"
                    value={userForm.code}
                    onChange={(e) => setUserForm({ ...userForm, code: e.target.value })}
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Telefone
                  </label>
                  <input
                    type="text"
                    value={userForm.phone}
                    onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })}
                    placeholder="+244 923 000 000"
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                {userForm.role === 'VENDEDOR' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Comissão sobre Vendas (%)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.5"
                      value={userForm.commissionPercent}
                      onChange={(e) =>
                        setUserForm({ ...userForm, commissionPercent: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                    />
                  </div>
                )}

                <label className="sm:col-span-2 flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={userForm.active}
                    onChange={(e) => setUserForm({ ...userForm, active: e.target.checked })}
                    className="rounded border-[#DFCFD4] accent-[#6B122B] text-[#6B122B] focus:ring-[#6B122B]"
                  />
                  <span>Conta activa (permitir início de sessão no sistema)</span>
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-[#F2E7EB]">
                <button
                  type="button"
                  onClick={() => setUserModal(false)}
                  className="px-4 py-2 text-sm font-medium text-[#4A0B1D] bg-white border border-[#EADEE2] hover:bg-[#FDF2F5] rounded-lg cursor-pointer transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingUser}
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#6B122B] hover:bg-[#881637] disabled:opacity-60 rounded-lg shadow-xs cursor-pointer transition-colors"
                >
                  {savingUser ? 'A guardar...' : userForm.id ? 'Guardar Alterações' : 'Criar Conta'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
