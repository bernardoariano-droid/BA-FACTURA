import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Edit3,
  GitBranch,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  TrendingUp,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  ANGOLA_BANKS,
  ANGOLA_PROVINCES,
  SUPER_ADMIN_EMAIL,
  TAX_REGIMES,
} from '../data/angolaConstants';
import type {
  Branch,
  CompanyProfile,
  Invoice,
  SystemUser,
  TaxRegime,
} from '../types/billing';
import { formatKz, validateAngolanNif } from '../utils/formatters';

interface SuperAdminCompaniesViewProps {
  superAdminEmail: string;
  companies: CompanyProfile[];
  activeCompanyId: string;
  allBranches: Branch[];
  allUsers: SystemUser[];
  allInvoices: Invoice[];
  onCreateCompany: (
    profile: Omit<CompanyProfile, 'id' | 'nextNumbers'>,
    options?: {
      activateImmediately?: boolean;
      companyAdmin?: {
        name: string;
        email: string;
        phone?: string;
      };
    }
  ) => CompanyProfile | null;
  onUpdateCompany: (companyId: string, updates: Partial<CompanyProfile>) => void;
  onDeleteCompany: (companyId: string) => { ok: boolean; error?: string };
  onSelectCompany: (companyId: string) => void;
}

interface CompanyFormState {
  id?: string;
  name: string;
  nif: string;
  taxRegime: TaxRegime;
  province: string;
  municipality: string;
  address: string;
  phone: string;
  email: string;
  conservatoria: string;
  matricula: string;
  capitalSocial: string;
  bankName: string;
  iban: string;
  invoiceSeries: string;
  defaultPaymentDays: number;
  defaultNotes: string;
  adminName: string;
  adminEmail: string;
  adminPhone: string;
  activateImmediately: boolean;
}

function createEmptyCompanyForm(): CompanyFormState {
  return {
    name: '',
    nif: '',
    taxRegime: 'GERAL',
    province: 'Luanda',
    municipality: 'Luanda',
    address: '',
    phone: '',
    email: '',
    conservatoria: 'Conservatória do Registo Comercial de Luanda',
    matricula: '',
    capitalSocial: '',
    bankName: ANGOLA_BANKS[0],
    iban: '',
    invoiceSeries: String(new Date().getFullYear()),
    defaultPaymentDays: 15,
    defaultNotes: 'Pagamento por transferência bancária para o IBAN indicado.',
    adminName: '',
    adminEmail: '',
    adminPhone: '',
    activateImmediately: true,
  };
}

export function SuperAdminCompaniesView({
  superAdminEmail,
  companies,
  activeCompanyId,
  allBranches,
  allUsers,
  allInvoices,
  onCreateCompany,
  onUpdateCompany,
  onDeleteCompany,
  onSelectCompany,
}: SuperAdminCompaniesViewProps) {
  const [search, setSearch] = useState('');
  const [regimeFilter, setRegimeFilter] = useState<'ALL' | TaxRegime>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<CompanyFormState>(createEmptyCompanyForm);
  const [formError, setFormError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<CompanyProfile | null>(null);

  const companyMetrics = useMemo(() => {
    const map = new Map<
      string,
      {
        branchesCount: number;
        usersCount: number;
        invoicesCount: number;
        revenueKz: number;
        companyAdmin?: SystemUser;
      }
    >();

    for (const c of companies) {
      const branchesCount = allBranches.filter((b) => b.companyId === c.id).length;
      const compUsers = allUsers.filter((u) => u.companyId === c.id);
      const compInvoices = allInvoices.filter(
        (inv) =>
          inv.companyId === c.id &&
          inv.status !== 'ANULADA' &&
          inv.status !== 'RASCUNHO' &&
          inv.docType !== 'FP' &&
          inv.docType !== 'GR'
      );
      const revenueKz = compInvoices.reduce((acc, inv) => {
        if (inv.docType === 'NC') return acc - inv.totalPayable;
        return acc + inv.totalPayable;
      }, 0);
      const companyAdmin = compUsers.find((u) => u.role === 'ADMIN');

      map.set(c.id, {
        branchesCount,
        usersCount: compUsers.length,
        invoicesCount: compInvoices.length,
        revenueKz,
        companyAdmin,
      });
    }
    return map;
  }, [companies, allBranches, allUsers, allInvoices]);

  const totalGlobalRevenue = useMemo(() => {
    let sum = 0;
    companyMetrics.forEach((m) => {
      sum += m.revenueKz;
    });
    return sum;
  }, [companyMetrics]);

  const filteredCompanies = useMemo(() => {
    const q = search.trim().toLowerCase();
    return companies.filter((c) => {
      if (regimeFilter !== 'ALL' && c.taxRegime !== regimeFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.nif.toLowerCase().includes(q) ||
        c.province.toLowerCase().includes(q) ||
        c.municipality.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q)
      );
    });
  }, [companies, search, regimeFilter]);

  const openCreateModal = () => {
    setForm(createEmptyCompanyForm());
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (comp: CompanyProfile) => {
    setForm({
      id: comp.id,
      name: comp.name,
      nif: comp.nif,
      taxRegime: comp.taxRegime,
      province: comp.province || 'Luanda',
      municipality: comp.municipality || comp.province || 'Luanda',
      address: comp.address || '',
      phone: comp.phone || '',
      email: comp.email || '',
      conservatoria: comp.conservatoria || '',
      matricula: comp.matricula || '',
      capitalSocial: comp.capitalSocial || '',
      bankName: comp.bankName || ANGOLA_BANKS[0],
      iban: comp.iban || '',
      invoiceSeries: comp.invoiceSeries || String(new Date().getFullYear()),
      defaultPaymentDays: comp.defaultPaymentDays ?? 15,
      defaultNotes: comp.defaultNotes || '',
      adminName: '',
      adminEmail: '',
      adminPhone: '',
      activateImmediately: false,
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanName = form.name.trim();
    const cleanNif = form.nif.trim();
    if (!cleanName) {
      setFormError('A denominação social da empresa é obrigatória.');
      return;
    }

    const nifCheck = validateAngolanNif(cleanNif);
    if (!nifCheck.valid) {
      setFormError(nifCheck.message ?? 'NIF angolano inválido.');
      return;
    }

    const duplicateNif = companies.find(
      (c) => c.nif.trim() === cleanNif && c.id !== form.id
    );
    if (duplicateNif) {
      setFormError(
        `Já existe uma empresa cadastrada com o NIF ${cleanNif} (${duplicateNif.name}).`
      );
      return;
    }

    if (form.adminEmail.trim()) {
      const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.adminEmail.trim());
      if (!emailOk) {
        setFormError('Indique um endereço de email válido para o Administrador da empresa.');
        return;
      }
      if (!form.adminName.trim()) {
        setFormError('Indique o nome do Administrador da empresa.');
        return;
      }
    }

    if (form.id) {
      onUpdateCompany(form.id, {
        name: cleanName,
        nif: cleanNif,
        taxRegime: form.taxRegime,
        province: form.province,
        municipality: form.municipality.trim() || form.province,
        address: form.address.trim() || form.province,
        phone: form.phone.trim(),
        email: form.email.trim(),
        conservatoria: form.conservatoria.trim(),
        matricula: form.matricula.trim(),
        capitalSocial: form.capitalSocial.trim(),
        bankName: form.bankName,
        iban: form.iban.trim(),
        invoiceSeries: form.invoiceSeries.trim() || String(new Date().getFullYear()),
        defaultPaymentDays: Math.max(0, Number(form.defaultPaymentDays) || 0),
        defaultNotes: form.defaultNotes.trim(),
      });
      setFeedback(`Dados da empresa "${cleanName}" actualizados com sucesso.`);
      setModalOpen(false);
      return;
    }

    const created = onCreateCompany(
      {
        name: cleanName,
        nif: cleanNif,
        taxRegime: form.taxRegime,
        conservatoria:
          form.conservatoria.trim() ||
          `Conservatória do Registo Comercial de ${form.province}`,
        matricula: form.matricula.trim(),
        capitalSocial: form.capitalSocial.trim(),
        province: form.province,
        municipality: form.municipality.trim() || form.province,
        address: form.address.trim() || form.province,
        phone: form.phone.trim(),
        email: form.email.trim(),
        website: '',
        bankName: form.bankName,
        iban: form.iban.trim(),
        bankAccount: '',
        invoiceSeries: form.invoiceSeries.trim() || String(new Date().getFullYear()),
        defaultPaymentDays: Math.max(0, Number(form.defaultPaymentDays) || 15),
        defaultNotes:
          form.defaultNotes.trim() ||
          'Pagamento por transferência bancária para o IBAN indicado.',
      },
      {
        activateImmediately: form.activateImmediately,
        companyAdmin:
          form.adminName.trim() && form.adminEmail.trim()
            ? {
                name: form.adminName.trim(),
                email: form.adminEmail.trim().toLowerCase(),
                phone: form.adminPhone.trim(),
              }
            : undefined,
      }
    );

    if (created) {
      setFeedback(
        `Empresa "${created.name}" (NIF ${created.nif}) cadastrada com sucesso e sincronizada na nuvem.`
      );
      setModalOpen(false);
    }
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    const res = onDeleteCompany(deleteTarget.id);
    if (!res.ok) {
      setFormError(res.error || 'Não foi possível eliminar a empresa.');
    } else {
      setFeedback(`Empresa "${deleteTarget.name}" removida do sistema.`);
    }
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-6">
      {/* Super Admin Hero Header */}
      <div className="bg-[#0A1E36] text-white rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 border border-[#162D4A]">
        <div className="space-y-1.5 min-w-0">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-400">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Painel do Super Administrador · {superAdminEmail || SUPER_ADMIN_EMAIL}</span>
          </div>
          <h2 className="font-display font-bold text-xl sm:text-2xl text-white tracking-tight">
            Cadastro e Gestão Centralizada de Empresas
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
            Apenas a conta do Super Administrador pode cadastrar novas empresas, configurar regimes fiscais AGT, atribuir administradores e supervisionar todas as empresas da plataforma BA FACTURA.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-semibold rounded-xl shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Cadastrar Nova Empresa</span>
        </button>
      </div>

      {/* Feedback & Errors */}
      {feedback && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs rounded-xl flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            {feedback}
          </span>
          <button
            type="button"
            onClick={() => setFeedback('')}
            className="text-emerald-700 hover:text-emerald-950 p-1 cursor-pointer"
            aria-label="Fechar aviso"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {formError && !modalOpen && (
        <div className="p-3.5 bg-red-50 border border-red-200 text-red-800 text-xs rounded-xl">
          {formError}
        </div>
      )}

      {/* Global Platform KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <Building2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500">Empresas Cadastradas</div>
            <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-0.5">
              {companies.length}
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
            <GitBranch className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500">Filiais Activas</div>
            <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-0.5">
              {allBranches.length}
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500">Utilizadores nas Empresas</div>
            <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-0.5">
              {allUsers.length}
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500">Facturação Global</div>
            <div className="font-mono text-lg font-bold text-slate-900 tabular-nums mt-0.5 truncate">
              {formatKz(totalGlobalRevenue)}
            </div>
          </div>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar empresa por nome, NIF, província ou email..."
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {(
            [
              { value: 'ALL', label: 'Todos os Regimes' },
              { value: 'GERAL', label: 'Geral (14%)' },
              { value: 'SIMPLIFICADO', label: 'Simplificado (7%)' },
              { value: 'EXCLUSAO', label: 'Exclusão' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setRegimeFilter(tab.value)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                regimeFilter === tab.value
                  ? 'bg-[#0A1E36] text-white border-[#0A1E36]'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Registered Companies Directory */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {filteredCompanies.length === 0 ? (
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
            <Building2 className="w-8 h-8 text-slate-300 mx-auto" />
            <div className="text-sm font-semibold text-slate-800">
              Nenhuma empresa encontrada
            </div>
            <p className="text-xs text-slate-500">
              Ajuste os filtros de pesquisa ou clique em "Cadastrar Nova Empresa".
            </p>
          </div>
        ) : (
          filteredCompanies.map((comp) => {
            const metrics = companyMetrics.get(comp.id);
            const isActive = comp.id === activeCompanyId;
            return (
              <div
                key={comp.id}
                className={`bg-white rounded-xl border p-5 flex flex-col justify-between gap-4 transition-shadow hover:shadow-md ${
                  isActive
                    ? 'border-emerald-500 ring-1 ring-emerald-500/30'
                    : 'border-slate-200'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-display font-bold text-base text-slate-900 truncate">
                          {comp.name}
                        </h3>
                        {isActive && (
                          <span className="px-2 py-0.5 text-[10px] font-semibold bg-emerald-100 text-emerald-800 rounded-md">
                            Empresa Seleccionada
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-500 mt-1 flex-wrap">
                        <span className="font-mono font-semibold text-slate-700">
                          NIF {comp.nif}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3" />
                          {comp.province}
                          {comp.municipality && comp.municipality !== comp.province
                            ? `, ${comp.municipality}`
                            : ''}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          Regime{' '}
                          {comp.taxRegime === 'GERAL'
                            ? 'Geral (14%)'
                            : comp.taxRegime === 'SIMPLIFICADO'
                            ? 'Simplificado (7%)'
                            : 'Exclusão (Isento)'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(comp)}
                        className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer"
                        title="Editar dados fiscais da empresa"
                        aria-label={`Editar ${comp.name}`}
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={companies.length <= 1}
                        onClick={() => setDeleteTarget(comp)}
                        className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg cursor-pointer"
                        title={
                          companies.length <= 1
                            ? 'Deve manter pelo menos 1 empresa activa'
                            : 'Eliminar empresa'
                        }
                        aria-label={`Eliminar ${comp.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Metrics Row */}
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-xs">
                    <div className="bg-slate-50 rounded-lg px-3 py-2">
                      <div className="text-[11px] text-slate-500">Filiais</div>
                      <div className="font-mono font-bold text-slate-900 tabular-nums">
                        {metrics?.branchesCount ?? 0}
                      </div>
                    </div>
                    <div className="bg-slate-50 rounded-lg px-3 py-2">
                      <div className="text-[11px] text-slate-500">Equipa</div>
                      <div className="font-mono font-bold text-slate-900 tabular-nums">
                        {metrics?.usersCount ?? 0}
                      </div>
                    </div>
                    <div className="bg-slate-50 rounded-lg px-3 py-2">
                      <div className="text-[11px] text-slate-500">Facturação</div>
                      <div className="font-mono font-bold text-emerald-700 tabular-nums truncate">
                        {formatKz(metrics?.revenueKz ?? 0)}
                      </div>
                    </div>
                  </div>

                  {/* Admin & Contact Info */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <UserCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">
                        {metrics?.companyAdmin
                          ? `Admin: ${metrics.companyAdmin.name} (${metrics.companyAdmin.email})`
                          : comp.email
                          ? `Email: ${comp.email}`
                          : 'Gerida pelo Super Administrador'}
                      </span>
                    </span>
                    <span className="font-mono text-[11px] text-slate-500 shrink-0">
                      Série {comp.invoiceSeries}
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500 truncate">
                    {comp.bankName ? comp.bankName.split('—')[0].trim() : 'Sem banco definido'}
                    {comp.iban ? ` · ${comp.iban}` : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectCompany(comp.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-[#0A1E36] hover:bg-[#102A49] text-white'
                    }`}
                  >
                    <span>{isActive ? 'Abrir Painel' : 'Aceder Empresa'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Create / Edit Company Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-[#0A1E36] text-white flex items-center justify-between">
              <div>
                <h3 className="font-display font-bold text-lg">
                  {form.id ? 'Editar Empresa Cadastrada' : 'Cadastrar Nova Empresa Angolana'}
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  Registo exclusivo do Super Administrador ({superAdminEmail || SUPER_ADMIN_EMAIL})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-300 hover:text-white rounded-lg cursor-pointer"
                aria-label="Fechar janela"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="p-6 space-y-5 max-h-[80vh] overflow-y-auto app-scroll"
            >
              {formError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-lg">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Denominação Social (Nome da Empresa) *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Ex.: Kwanza Comercial & Serviços, Lda"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    NIF da Empresa *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.nif}
                    onChange={(e) => setForm({ ...form, nif: e.target.value })}
                    placeholder="Ex.: 5417209481"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Regime de IVA (AGT)
                  </label>
                  <select
                    value={form.taxRegime}
                    onChange={(e) =>
                      setForm({ ...form, taxRegime: e.target.value as TaxRegime })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    {TAX_REGIMES.map((tr) => (
                      <option key={tr.value} value={tr.value}>
                        {tr.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Província
                  </label>
                  <select
                    value={form.province}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        province: e.target.value,
                        municipality: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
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
                    value={form.municipality}
                    onChange={(e) => setForm({ ...form, municipality: e.target.value })}
                    placeholder="Ex.: Talatona"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Morada / Sede Social
                  </label>
                  <input
                    type="text"
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    placeholder="Rua, Bairro, Edifício"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Telefone Comercial
                  </label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+244 923 000 000"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Email de Facturação
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="facturacao@empresa.co.ao"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Banco Principal
                  </label>
                  <select
                    value={form.bankName}
                    onChange={(e) => setForm({ ...form, bankName: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    {ANGOLA_BANKS.map((bank) => (
                      <option key={bank} value={bank}>
                        {bank}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    IBAN Angolano
                  </label>
                  <input
                    type="text"
                    value={form.iban}
                    onChange={(e) => setForm({ ...form, iban: e.target.value })}
                    placeholder="AO06 0040 0000 ..."
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Série de Facturação
                  </label>
                  <input
                    type="text"
                    value={form.invoiceSeries}
                    onChange={(e) => setForm({ ...form, invoiceSeries: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Capital Social (Opcional)
                  </label>
                  <input
                    type="text"
                    value={form.capitalSocial}
                    onChange={(e) => setForm({ ...form, capitalSocial: e.target.value })}
                    placeholder="Ex.: 5.000.000,00 Kz"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
              </div>

              {!form.id && (
                <div className="pt-4 border-t border-slate-200 space-y-3">
                  <div>
                    <div className="text-xs font-semibold text-slate-900">
                      Administrador Responsável da Empresa (Opcional)
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Regista automaticamente o perfil de Administrador na equipa interna desta nova empresa.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      value={form.adminName}
                      onChange={(e) => setForm({ ...form, adminName: e.target.value })}
                      placeholder="Nome do Administrador"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                    <input
                      type="email"
                      value={form.adminEmail}
                      onChange={(e) => setForm({ ...form, adminEmail: e.target.value })}
                      placeholder="admin@empresa.co.ao"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                    <input
                      type="text"
                      value={form.adminPhone}
                      onChange={(e) => setForm({ ...form, adminPhone: e.target.value })}
                      placeholder="Telefone"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={form.activateImmediately}
                      onChange={(e) =>
                        setForm({ ...form, activateImmediately: e.target.checked })
                      }
                      className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                    />
                    <span>Seleccionar esta empresa como activa imediatamente após o cadastro</span>
                  </label>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-lg cursor-pointer"
                >
                  {form.id ? 'Guardar Alterações' : 'Cadastrar Empresa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display font-bold text-base text-slate-900">
              Eliminar Empresa?
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Tem a certeza que pretende remover <strong>{deleteTarget.name}</strong> (NIF{' '}
              <span className="font-mono">{deleteTarget.nif}</span>)? Todas as filiais, clientes, produtos e documentos associados a esta empresa serão eliminados.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer"
              >
                Confirmar Eliminação
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
