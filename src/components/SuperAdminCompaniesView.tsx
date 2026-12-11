import {
  Building2,
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  Database,
  Download,
  Edit3,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  MapPin,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import supabaseSchemaSql from '../../supabase/schema.sql?raw';
import {
  ANGOLA_BANKS,
  ANGOLA_PROVINCES,
  isSuperAdminEmail,
  SUPER_ADMIN_EMAIL,
  TAX_REGIMES,
} from '../data/angolaConstants';
import type {
  CloudSyncState,
  CreateCompanyResult,
  SaveCompanyAdminPayload,
} from '../hooks/useBillingStore';
import type { CompanyProfile, SystemUser, TaxRegime } from '../types/billing';
import { triggerFileDownload, validateAngolanNif } from '../utils/formatters';

interface SuperAdminCompaniesViewProps {
  superAdminEmail: string;
  companies: CompanyProfile[];
  companyAdmins: SystemUser[];
  cloudSyncStatus: CloudSyncState;
  cloudSyncError: string | null;
  onSyncNow: (pushLocal?: boolean) => Promise<{ ok: boolean; error?: string }>;
  onCreateCompany: (
    profile: Omit<CompanyProfile, 'id' | 'nextNumbers'>,
    options?: {
      activateImmediately?: boolean;
      companyAdmin?: {
        name: string;
        email: string;
        phone?: string;
        password: string;
      };
    }
  ) => Promise<CreateCompanyResult>;
  onUpdateCompany: (companyId: string, updates: Partial<CompanyProfile>) => void;
  onDeleteCompany: (companyId: string) => { ok: boolean; error?: string };
  onSaveCompanyAdmin: (
    payload: SaveCompanyAdminPayload
  ) => Promise<{ ok: boolean; needsEmailConfirmation?: boolean; error?: string }>;
  onDeleteCompanyAdmin: (userId: string) => { ok: boolean; error?: string };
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
  adminPassword: string;
  adminPasswordConfirm: string;
}

interface AdminFormState {
  id?: string;
  companyId: string;
  code: string;
  name: string;
  email: string;
  phone: string;
  password: string;
  passwordConfirm: string;
  active: boolean;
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
    adminPassword: '',
    adminPasswordConfirm: '',
  };
}

function createEmptyAdminForm(defaultCompanyId: string): AdminFormState {
  return {
    companyId: defaultCompanyId,
    code: '',
    name: '',
    email: '',
    phone: '',
    password: '',
    passwordConfirm: '',
    active: true,
  };
}

export function SuperAdminCompaniesView({
  superAdminEmail,
  companies,
  companyAdmins,
  cloudSyncStatus,
  cloudSyncError,
  onSyncNow,
  onCreateCompany,
  onUpdateCompany,
  onDeleteCompany,
  onSaveCompanyAdmin,
  onDeleteCompanyAdmin,
}: SuperAdminCompaniesViewProps) {
  const [activeTab, setActiveTab] = useState<'companies' | 'admins'>('companies');
  const [search, setSearch] = useState('');
  const [regimeFilter, setRegimeFilter] = useState<'ALL' | TaxRegime>('ALL');
  const [adminCompanyFilter, setAdminCompanyFilter] = useState<string>('ALL');
  const [adminSearch, setAdminSearch] = useState('');

  // Company modal state
  const [companyModalOpen, setCompanyModalOpen] = useState(false);
  const [companyForm, setCompanyForm] = useState<CompanyFormState>(createEmptyCompanyForm);
  const [companyFormError, setCompanyFormError] = useState('');
  const [savingCompany, setSavingCompany] = useState(false);
  const [showCompanyAdminPass, setShowCompanyAdminPass] = useState(false);

  // Company Admin modal state
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [adminForm, setAdminForm] = useState<AdminFormState>(() =>
    createEmptyAdminForm(companies[0]?.id || '')
  );
  const [adminFormError, setAdminFormError] = useState('');
  const [savingAdmin, setSavingAdmin] = useState(false);
  const [showAdminModalPass, setShowAdminModalPass] = useState(false);

  // Delete confirmation modals
  const [deleteCompanyTarget, setDeleteCompanyTarget] = useState<CompanyProfile | null>(null);
  const [deleteAdminTarget, setDeleteAdminTarget] = useState<SystemUser | null>(null);

  // Cloud / SQL modal state
  const [cloudModalOpen, setCloudModalOpen] = useState(false);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudNotice, setCloudNotice] = useState('');
  const [sqlCopied, setSqlCopied] = useState(false);
  const [showSqlPreview, setShowSqlPreview] = useState(false);

  const [feedback, setFeedback] = useState('');
  const [pageError, setPageError] = useState('');

  const companyById = useMemo(() => {
    const map = new Map<string, CompanyProfile>();
    for (const c of companies) {
      map.set(c.id, c);
    }
    return map;
  }, [companies]);

  const adminsByCompany = useMemo(() => {
    const map = new Map<string, SystemUser[]>();
    for (const adm of companyAdmins) {
      const list = map.get(adm.companyId) || [];
      list.push(adm);
      map.set(adm.companyId, list);
    }
    return map;
  }, [companyAdmins]);

  const companiesWithAdminCount = useMemo(
    () =>
      companies.filter((c) => {
        const list = adminsByCompany.get(c.id) || [];
        return list.some((a) => a.active);
      }).length,
    [companies, adminsByCompany]
  );

  const activeAdminsCount = useMemo(
    () => companyAdmins.filter((a) => a.active).length,
    [companyAdmins]
  );

  const generalRegimeCount = useMemo(
    () => companies.filter((c) => c.taxRegime === 'GERAL').length,
    [companies]
  );

  const filteredCompanies = useMemo(() => {
    const q = search.trim().toLowerCase();
    return companies.filter((c) => {
      if (regimeFilter !== 'ALL' && c.taxRegime !== regimeFilter) return false;
      if (!q) return true;
      const admins = adminsByCompany.get(c.id) || [];
      const adminMatch = admins.some(
        (a) =>
          a.name.toLowerCase().includes(q) || a.email.toLowerCase().includes(q)
      );
      return (
        c.name.toLowerCase().includes(q) ||
        c.nif.toLowerCase().includes(q) ||
        c.province.toLowerCase().includes(q) ||
        c.municipality.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        adminMatch
      );
    });
  }, [companies, search, regimeFilter, adminsByCompany]);

  const filteredAdmins = useMemo(() => {
    const q = adminSearch.trim().toLowerCase();
    return companyAdmins.filter((adm) => {
      if (adminCompanyFilter !== 'ALL' && adm.companyId !== adminCompanyFilter) {
        return false;
      }
      if (!q) return true;
      const comp = companyById.get(adm.companyId);
      return (
        adm.name.toLowerCase().includes(q) ||
        adm.email.toLowerCase().includes(q) ||
        adm.code.toLowerCase().includes(q) ||
        adm.phone.toLowerCase().includes(q) ||
        (comp?.name.toLowerCase().includes(q) ?? false) ||
        (comp?.nif.toLowerCase().includes(q) ?? false)
      );
    });
  }, [companyAdmins, adminCompanyFilter, adminSearch, companyById]);

  const openCreateCompanyModal = () => {
    setCompanyForm(createEmptyCompanyForm());
    setCompanyFormError('');
    setShowCompanyAdminPass(false);
    setCompanyModalOpen(true);
  };

  const openEditCompanyModal = (comp: CompanyProfile) => {
    setCompanyForm({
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
      adminPassword: '',
      adminPasswordConfirm: '',
    });
    setCompanyFormError('');
    setShowCompanyAdminPass(false);
    setCompanyModalOpen(true);
  };

  const openCreateAdminModal = (preselectedCompanyId?: string) => {
    const targetCompId = preselectedCompanyId || companies[0]?.id || '';
    setAdminForm(createEmptyAdminForm(targetCompId));
    setAdminFormError('');
    setShowAdminModalPass(false);
    setAdminModalOpen(true);
  };

  const openEditAdminModal = (admin: SystemUser) => {
    setAdminForm({
      id: admin.id,
      companyId: admin.companyId,
      code: admin.code,
      name: admin.name,
      email: admin.email,
      phone: admin.phone,
      password: '',
      passwordConfirm: '',
      active: admin.active,
    });
    setAdminFormError('');
    setShowAdminModalPass(false);
    setAdminModalOpen(true);
  };

  const handleSubmitCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    setCompanyFormError('');

    const cleanName = companyForm.name.trim();
    const cleanNif = companyForm.nif.trim();
    if (!cleanName) {
      setCompanyFormError('A denominação social da empresa é obrigatória.');
      return;
    }

    const nifCheck = validateAngolanNif(cleanNif);
    if (!nifCheck.valid) {
      setCompanyFormError(nifCheck.message ?? 'NIF angolano inválido.');
      return;
    }

    const duplicateNif = companies.find(
      (c) => c.nif.trim() === cleanNif && c.id !== companyForm.id
    );
    if (duplicateNif) {
      setCompanyFormError(
        `Já existe uma empresa cadastrada com o NIF ${cleanNif} (${duplicateNif.name}).`
      );
      return;
    }

    if (!companyForm.id) {
      const cleanAdminName = companyForm.adminName.trim();
      const cleanAdminEmail = companyForm.adminEmail.trim().toLowerCase();
      const cleanAdminPassword = companyForm.adminPassword;

      if (!cleanAdminName) {
        setCompanyFormError('O nome completo do Administrador da empresa é obrigatório.');
        return;
      }
      if (!cleanAdminEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanAdminEmail)) {
        setCompanyFormError('Indique um endereço de email válido para o Administrador da empresa.');
        return;
      }
      if (isSuperAdminEmail(cleanAdminEmail)) {
        setCompanyFormError(
          'O email do Super Administrador não pode ser usado como Administrador de uma empresa.'
        );
        return;
      }
      const duplicateAdmin = companyAdmins.find(
        (a) => a.email.toLowerCase() === cleanAdminEmail
      );
      if (duplicateAdmin) {
        setCompanyFormError(
          `O email ${cleanAdminEmail} já está atribuído a outro Administrador.`
        );
        return;
      }
      if (!cleanAdminPassword || cleanAdminPassword.length < 6) {
        setCompanyFormError(
          'A senha de acesso do Administrador é obrigatória e deve ter pelo menos 6 caracteres.'
        );
        return;
      }
      if (cleanAdminPassword !== companyForm.adminPasswordConfirm) {
        setCompanyFormError('A confirmação da senha do Administrador não coincide.');
        return;
      }
    }

    if (companyForm.id) {
      onUpdateCompany(companyForm.id, {
        name: cleanName,
        nif: cleanNif,
        taxRegime: companyForm.taxRegime,
        province: companyForm.province,
        municipality: companyForm.municipality.trim() || companyForm.province,
        address: companyForm.address.trim() || companyForm.province,
        phone: companyForm.phone.trim(),
        email: companyForm.email.trim(),
        conservatoria: companyForm.conservatoria.trim(),
        matricula: companyForm.matricula.trim(),
        capitalSocial: companyForm.capitalSocial.trim(),
        bankName: companyForm.bankName,
        iban: companyForm.iban.trim(),
        invoiceSeries: companyForm.invoiceSeries.trim() || String(new Date().getFullYear()),
        defaultPaymentDays: Math.max(0, Number(companyForm.defaultPaymentDays) || 0),
        defaultNotes: companyForm.defaultNotes.trim(),
      });
      setFeedback(`Dados da empresa "${cleanName}" actualizados com sucesso.`);
      setCompanyModalOpen(false);
      return;
    }

    setSavingCompany(true);
    try {
      const cleanAdminName = companyForm.adminName.trim();
      const cleanAdminEmail = companyForm.adminEmail.trim().toLowerCase();

      const res = await onCreateCompany(
        {
          name: cleanName,
          nif: cleanNif,
          taxRegime: companyForm.taxRegime,
          conservatoria:
            companyForm.conservatoria.trim() ||
            `Conservatória do Registo Comercial de ${companyForm.province}`,
          matricula: companyForm.matricula.trim(),
          capitalSocial: companyForm.capitalSocial.trim(),
          province: companyForm.province,
          municipality: companyForm.municipality.trim() || companyForm.province,
          address: companyForm.address.trim() || companyForm.province,
          phone: companyForm.phone.trim(),
          email: companyForm.email.trim() || cleanAdminEmail,
          website: '',
          bankName: companyForm.bankName,
          iban: companyForm.iban.trim(),
          bankAccount: '',
          invoiceSeries: companyForm.invoiceSeries.trim() || String(new Date().getFullYear()),
          defaultPaymentDays: Math.max(0, Number(companyForm.defaultPaymentDays) || 15),
          defaultNotes:
            companyForm.defaultNotes.trim() ||
            'Pagamento por transferência bancária para o IBAN indicado.',
        },
        {
          activateImmediately: false,
          companyAdmin: {
            name: cleanAdminName,
            email: cleanAdminEmail,
            phone: companyForm.adminPhone.trim(),
            password: companyForm.adminPassword,
          },
        }
      );

      if (!res.ok) {
        setCompanyFormError(res.error || 'Não foi possível cadastrar a empresa e o administrador.');
        return;
      }

      setFeedback(
        res.needsEmailConfirmation
          ? `Empresa "${cleanName}" e conta do Administrador (${cleanAdminEmail}) criadas com sucesso. O administrador deve confirmar o link enviado para o seu email para entrar.`
          : `Empresa "${cleanName}" e Administrador "${cleanAdminName}" (${cleanAdminEmail}) cadastrados com sucesso! O administrador já pode iniciar sessão com o email e senha definidos.`
      );
      setCompanyForm(createEmptyCompanyForm());
      setCompanyModalOpen(false);
    } finally {
      setSavingCompany(false);
    }
  };

  const handleSubmitAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminFormError('');

    if (!adminForm.id) {
      if (!adminForm.password || adminForm.password.length < 6) {
        setAdminFormError(
          'A senha de acesso do Administrador é obrigatória (mínimo 6 caracteres).'
        );
        return;
      }
      if (adminForm.password !== adminForm.passwordConfirm) {
        setAdminFormError('A confirmação da senha não coincide.');
        return;
      }
    }

    setSavingAdmin(true);
    try {
      const res = await onSaveCompanyAdmin({
        id: adminForm.id,
        companyId: adminForm.companyId,
        code: adminForm.code,
        name: adminForm.name,
        email: adminForm.email,
        phone: adminForm.phone,
        password: adminForm.id ? undefined : adminForm.password,
        active: adminForm.active,
      });

      if (!res.ok) {
        setAdminFormError(res.error || 'Não foi possível guardar o administrador.');
        return;
      }

      const compName = companyById.get(adminForm.companyId)?.name || 'a empresa';
      setFeedback(
        adminForm.id
          ? `Administrador "${adminForm.name.trim()}" actualizado com sucesso.`
          : res.needsEmailConfirmation
          ? `Administrador "${adminForm.name.trim()}" (${adminForm.email.trim().toLowerCase()}) cadastrado para ${compName}. Deve confirmar o email recebido para activar o acesso.`
          : `Administrador "${adminForm.name.trim()}" (${adminForm.email.trim().toLowerCase()}) cadastrado para ${compName}! Já pode iniciar sessão com o email e senha definidos.`
      );
      setAdminForm(createEmptyAdminForm(companies[0]?.id || ''));
      setAdminModalOpen(false);
    } finally {
      setSavingAdmin(false);
    }
  };

  const handleConfirmDeleteCompany = () => {
    if (!deleteCompanyTarget) return;
    setPageError('');
    const res = onDeleteCompany(deleteCompanyTarget.id);
    if (!res.ok) {
      setPageError(res.error || 'Não foi possível eliminar a empresa.');
    } else {
      setFeedback(`Empresa "${deleteCompanyTarget.name}" removida da plataforma.`);
    }
    setDeleteCompanyTarget(null);
  };

  const handleConfirmDeleteAdmin = () => {
    if (!deleteAdminTarget) return;
    setPageError('');
    const res = onDeleteCompanyAdmin(deleteAdminTarget.id);
    if (!res.ok) {
      setPageError(res.error || 'Não foi possível remover o administrador.');
    } else {
      setFeedback(`Administrador "${deleteAdminTarget.name}" removido com sucesso.`);
    }
    setDeleteAdminTarget(null);
  };

  return (
    <div className="space-y-6">
      {/* Super Admin Hero Header */}
      <div className="bg-gradient-to-br from-[#4A0B1D] to-[#6B122B] text-white rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5 border border-[#5C1026] shadow-sm">
        <div className="space-y-1.5 min-w-0">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#F3B6C6] flex-wrap">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span className="break-all sm:break-normal">
              Painel Exclusivo do Super Administrador · {superAdminEmail || SUPER_ADMIN_EMAIL}
            </span>
          </div>
          <h2 className="font-display font-bold text-lg sm:text-2xl text-white tracking-tight">
            Cadastro de Empresas e Administradores
          </h2>
          <p className="text-xs sm:text-sm text-rose-100/85 max-w-2xl leading-relaxed">
            O Super Administrador gere exclusivamente o cadastro das empresas angolanas e os seus respectivos Administradores. Produtos, funcionários, RH, stock e faturação são geridos de forma independente pelo Administrador de cada empresa.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setCloudNotice('');
              setCloudModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 bg-white/10 hover:bg-white/18 border border-white/20 text-white text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Sincronização Supabase e Script SQL (RLS)"
          >
            <Database className="w-4 h-4 text-[#F3B6C6]" />
            <span>Nuvem &amp; SQL</span>
          </button>

          <button
            type="button"
            onClick={() => openCreateAdminModal()}
            disabled={companies.length === 0}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-white/15 hover:bg-white/25 disabled:opacity-50 border border-white/25 text-white text-xs sm:text-sm font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Novo Administrador</span>
          </button>

          <button
            type="button"
            onClick={openCreateCompanyModal}
            className="inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 bg-white hover:bg-[#FDF2F5] text-[#6B122B] text-xs sm:text-sm font-bold rounded-xl shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Cadastrar Empresa</span>
          </button>
        </div>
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

      {pageError && (
        <div className="p-3.5 bg-red-50 border border-red-200 text-red-800 text-xs rounded-xl flex items-center justify-between gap-3">
          <span>{pageError}</span>
          <button
            type="button"
            onClick={() => setPageError('')}
            className="text-red-700 hover:text-red-950 p-1 cursor-pointer"
            aria-label="Fechar erro"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Super Admin Governance KPI Strip (Only Companies & Company Admins) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-[#EADEE2] rounded-xl p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-[#FDF2F5] border border-[#F1D2DC] text-[#6B122B] flex items-center justify-center shrink-0">
            <Building2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500">Empresas Cadastradas</div>
            <div className="font-mono text-2xl font-bold text-[#1F1216] tabular-nums mt-0.5">
              {companies.length}
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#EADEE2] rounded-xl p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-[#FDF2F5] border border-[#F1D2DC] text-[#6B122B] flex items-center justify-center shrink-0">
            <UserCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500">
              Administradores Cadastrados
            </div>
            <div className="font-mono text-2xl font-bold text-[#1F1216] tabular-nums mt-0.5">
              {companyAdmins.length}
            </div>
            <div className="text-[11px] text-slate-500">
              {activeAdminsCount} {activeAdminsCount === 1 ? 'activo' : 'activos'}
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#EADEE2] rounded-xl p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-[#FDF2F5] border border-[#F1D2DC] text-[#6B122B] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500">
              Empresas com Administrador
            </div>
            <div className="font-mono text-2xl font-bold text-[#1F1216] tabular-nums mt-0.5">
              {companiesWithAdminCount}/{companies.length}
            </div>
            <div className="text-[11px] text-slate-500">
              {companies.length - companiesWithAdminCount === 0
                ? 'Todas atribuídas'
                : `${companies.length - companiesWithAdminCount} por atribuir`}
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#EADEE2] rounded-xl p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-[#FDF2F5] border border-[#F1D2DC] text-[#6B122B] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500">Regime Geral (14%)</div>
            <div className="font-mono text-2xl font-bold text-[#1F1216] tabular-nums mt-0.5">
              {generalRegimeCount}
            </div>
            <div className="text-[11px] text-slate-500">
              {companies.length - generalRegimeCount} Simplificado / Exclusão
            </div>
          </div>
        </div>
      </div>

      {/* Section Tabs: Empresas | Administradores */}
      <div className="border-b border-[#EADEE2] flex items-center gap-2 overflow-x-auto app-scroll">
        <button
          type="button"
          onClick={() => setActiveTab('companies')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'companies'
              ? 'border-[#6B122B] text-[#6B122B]'
              : 'border-transparent text-slate-500 hover:text-[#1F1216]'
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>Empresas ({companies.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('admins')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'admins'
              ? 'border-[#6B122B] text-[#6B122B]'
              : 'border-transparent text-slate-500 hover:text-[#1F1216]'
          }`}
        >
          <UserCheck className="w-4 h-4" />
          <span>Administradores das Empresas ({companyAdmins.length})</span>
        </button>
      </div>

      {activeTab === 'companies' ? (
        <>
          {/* Filters & Search for Companies */}
          <div className="bg-white border border-[#EADEE2] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#6B122B]/60 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Pesquisar empresa por nome, NIF, província ou administrador..."
                className="w-full pl-9 pr-3 py-2 border border-[#DFCFD5] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#6B122B] focus:border-[#6B122B]"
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
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                    regimeFilter === tab.value
                      ? 'bg-[#6B122B] text-white border-[#6B122B]'
                      : 'bg-white text-slate-700 border-[#EADEE2] hover:bg-[#FDF2F5] hover:text-[#6B122B]'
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
              <div className="lg:col-span-2 bg-white border border-[#EADEE2] rounded-xl p-10 text-center space-y-2">
                <Building2 className="w-8 h-8 text-[#6B122B]/30 mx-auto" />
                <div className="text-sm font-semibold text-[#1F1216]">
                  Nenhuma empresa encontrada
                </div>
                <p className="text-xs text-slate-500">
                  Ajuste os filtros de pesquisa ou clique em "Cadastrar Empresa".
                </p>
              </div>
            ) : (
              filteredCompanies.map((comp) => {
                const admins = adminsByCompany.get(comp.id) || [];
                return (
                  <div
                    key={comp.id}
                    className="bg-white rounded-xl border border-[#EADEE2] p-5 flex flex-col justify-between gap-4 transition-shadow hover:shadow-md shadow-xs"
                  >
                    <div className="space-y-3.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="font-display font-bold text-base text-[#1F1216] truncate">
                            {comp.name}
                          </h3>
                          <div className="flex items-center gap-2 text-xs text-slate-500 mt-1 flex-wrap">
                            <span className="font-mono font-semibold text-[#6B122B]">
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
                            onClick={() => openEditCompanyModal(comp)}
                            className="p-2 text-slate-500 hover:text-[#6B122B] hover:bg-[#FDF2F5] rounded-lg cursor-pointer transition-colors"
                            title="Editar dados da empresa"
                            aria-label={`Editar ${comp.name}`}
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={companies.length <= 1}
                            onClick={() => setDeleteCompanyTarget(comp)}
                            className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg cursor-pointer transition-colors"
                            title={
                              companies.length <= 1
                                ? 'Deve manter pelo menos 1 empresa cadastrada'
                                : 'Eliminar empresa'
                            }
                            aria-label={`Eliminar ${comp.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Assigned Company Administrators Block */}
                      <div className="pt-3 border-t border-[#F2E7EB] space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                            Administradores da Empresa ({admins.length})
                          </span>
                          <button
                            type="button"
                            onClick={() => openCreateAdminModal(comp.id)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6B122B] hover:text-[#881637] cursor-pointer"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>Adicionar Admin</span>
                          </button>
                        </div>

                        {admins.length === 0 ? (
                          <div className="bg-amber-50/70 border border-amber-200/80 rounded-lg px-3 py-2.5 text-xs text-amber-900 flex items-center justify-between gap-2">
                            <span>Nenhum administrador atribuído a esta empresa.</span>
                            <button
                              type="button"
                              onClick={() => openCreateAdminModal(comp.id)}
                              className="px-2.5 py-1 bg-[#6B122B] hover:bg-[#881637] text-white text-[11px] font-semibold rounded-md whitespace-nowrap cursor-pointer"
                            >
                              Cadastrar
                            </button>
                          </div>
                        ) : (
                          <div className="space-y-1.5">
                            {admins.map((adm) => (
                              <div
                                key={adm.id}
                                className="bg-[#FAF7F8] border border-[#EADEE2] rounded-lg px-3 py-2 flex items-center justify-between gap-2 text-xs"
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="font-semibold text-[#1F1216] truncate">
                                      {adm.name}
                                    </span>
                                    <span
                                      className={`px-1.5 py-0.5 text-[10px] font-semibold rounded ${
                                        adm.active
                                          ? 'bg-emerald-100 text-emerald-800'
                                          : 'bg-slate-200 text-slate-600'
                                      }`}
                                    >
                                      {adm.active ? 'Activo' : 'Inactivo'}
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-slate-500 truncate mt-0.5">
                                    {adm.email}
                                    {adm.phone ? ` · ${adm.phone}` : ''}
                                  </div>
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => openEditAdminModal(adm)}
                                    className="p-1.5 text-slate-500 hover:text-[#6B122B] hover:bg-[#FDF2F5] rounded-md cursor-pointer"
                                    title="Editar administrador"
                                    aria-label={`Editar administrador ${adm.name}`}
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeleteAdminTarget(adm)}
                                    className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md cursor-pointer"
                                    title="Remover administrador"
                                    aria-label={`Remover administrador ${adm.name}`}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#F2E7EB] flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-500 truncate">
                        Série <span className="font-mono font-semibold">{comp.invoiceSeries}</span>
                        {comp.bankName ? ` · ${comp.bankName.split('—')[0].trim()}` : ''}
                      </span>

                      <button
                        type="button"
                        onClick={() => {
                          setAdminCompanyFilter(comp.id);
                          setActiveTab('admins');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#6B122B] hover:bg-[#881637] text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>Gerir Administradores</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </>
      ) : (
        /* COMPANY ADMINISTRATORS DIRECTORY TAB */
        <div className="space-y-4">
          <div className="bg-white border border-[#EADEE2] rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-[#6B122B]/60 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={adminSearch}
                  onChange={(e) => setAdminSearch(e.target.value)}
                  placeholder="Pesquisar administrador por nome, email, código ou empresa..."
                  className="w-full pl-9 pr-3 py-2 border border-[#DFCFD5] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#6B122B] focus:border-[#6B122B]"
                />
              </div>

              <select
                value={adminCompanyFilter}
                onChange={(e) => setAdminCompanyFilter(e.target.value)}
                aria-label="Filtrar por empresa"
                className="px-3 py-2 border border-[#DFCFD5] rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#6B122B] focus:border-[#6B122B]"
              >
                <option value="ALL">Todas as Empresas ({companies.length})</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() =>
                openCreateAdminModal(
                  adminCompanyFilter !== 'ALL' ? adminCompanyFilter : companies[0]?.id
                )
              }
              disabled={companies.length === 0}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#6B122B] hover:bg-[#881637] disabled:opacity-50 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>Cadastrar Administrador</span>
            </button>
          </div>

          <div className="bg-white border border-[#EADEE2] rounded-xl overflow-hidden">
            {filteredAdmins.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <UserCheck className="w-8 h-8 text-slate-300 mx-auto" />
                <div className="text-sm font-semibold text-slate-800">
                  Nenhum administrador cadastrado
                </div>
                <p className="text-xs text-slate-500">
                  Cadastre o Administrador responsável de cada empresa para que possa gerir produtos, funcionários, stock e faturação.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto app-scroll">
                <table className="w-full text-left border-collapse min-w-[680px]">
                  <thead>
                    <tr className="border-b border-[#EADEE2] bg-[#FAF7F8] text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                      <th className="py-3 px-4">Administrador</th>
                      <th className="py-3 px-4">Empresa Atribuída</th>
                      <th className="py-3 px-4">Contactos</th>
                      <th className="py-3 px-4">Estado</th>
                      <th className="py-3 px-4 text-right">Acções</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2E7EB] text-sm">
                    {filteredAdmins.map((adm) => {
                      const comp = companyById.get(adm.companyId);
                      return (
                        <tr key={adm.id} className="hover:bg-[#FDF2F5]/50 transition-colors">
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-[#1F1216]">{adm.name}</div>
                            <div className="text-xs text-slate-500 font-mono">
                              {adm.code} · Administrador da Empresa
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-medium text-[#1F1216]">
                              {comp?.name || 'Empresa removida'}
                            </div>
                            {comp && (
                              <div className="text-xs text-slate-500 font-mono">
                                NIF {comp.nif} · {comp.province}
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-slate-600 space-y-0.5">
                            <div className="flex items-center gap-1.5">
                              <Mail className="w-3.5 h-3.5 text-[#6B122B]/60 shrink-0" />
                              <span>{adm.email}</span>
                            </div>
                            {adm.phone && (
                              <div className="flex items-center gap-1.5">
                                <Phone className="w-3.5 h-3.5 text-[#6B122B]/60 shrink-0" />
                                <span>{adm.phone}</span>
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 text-xs font-semibold rounded-md ${
                                adm.active
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-[#FAF7F8] text-slate-600 border border-[#EADEE2]'
                              }`}
                            >
                              {adm.active ? 'Activo' : 'Inactivo'}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditAdminModal(adm)}
                                className="p-2 text-slate-500 hover:text-[#6B122B] hover:bg-[#FDF2F5] rounded-lg cursor-pointer transition-colors"
                                title="Editar administrador"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteAdminTarget(adm)}
                                className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                                title="Remover administrador"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create / Edit Company Modal */}
      {companyModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#1F1216]/55 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
          onClick={() => setCompanyModalOpen(false)}
        >
          <div
            className="bg-white border border-[#EADEE2] rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 sm:px-6 py-4 bg-[#4A0B1D] text-white flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-display font-bold text-base sm:text-lg truncate">
                  {companyForm.id
                    ? 'Editar Empresa Cadastrada'
                    : 'Cadastrar Nova Empresa Angolana'}
                </h3>
                <p className="text-xs text-rose-100/80 mt-0.5 truncate">
                  Registo exclusivo do Super Administrador ({superAdminEmail || SUPER_ADMIN_EMAIL})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCompanyModalOpen(false)}
                className="p-2 text-rose-100/80 hover:text-white hover:bg-white/10 rounded-lg cursor-pointer shrink-0"
                aria-label="Fechar janela"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSubmitCompany}
              className="p-4 sm:p-6 space-y-5 max-h-[82vh] overflow-y-auto app-scroll"
            >
              {companyFormError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-lg">
                  {companyFormError}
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
                    value={companyForm.name}
                    onChange={(e) => setCompanyForm({ ...companyForm, name: e.target.value })}
                    placeholder="Ex.: Kwanza Comercial & Serviços, Lda"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    NIF da Empresa *
                  </label>
                  <input
                    type="text"
                    required
                    value={companyForm.nif}
                    onChange={(e) => setCompanyForm({ ...companyForm, nif: e.target.value })}
                    placeholder="Ex.: 5417209481"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Regime de IVA (AGT)
                  </label>
                  <select
                    value={companyForm.taxRegime}
                    onChange={(e) =>
                      setCompanyForm({
                        ...companyForm,
                        taxRegime: e.target.value as TaxRegime,
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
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
                    value={companyForm.province}
                    onChange={(e) =>
                      setCompanyForm({
                        ...companyForm,
                        province: e.target.value,
                        municipality: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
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
                    value={companyForm.municipality}
                    onChange={(e) =>
                      setCompanyForm({ ...companyForm, municipality: e.target.value })
                    }
                    placeholder="Ex.: Talatona"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Morada / Sede Social
                  </label>
                  <input
                    type="text"
                    value={companyForm.address}
                    onChange={(e) => setCompanyForm({ ...companyForm, address: e.target.value })}
                    placeholder="Rua, Bairro, Edifício"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Telefone Comercial
                  </label>
                  <input
                    type="text"
                    value={companyForm.phone}
                    onChange={(e) => setCompanyForm({ ...companyForm, phone: e.target.value })}
                    placeholder="+244 923 000 000"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Email de Facturação
                  </label>
                  <input
                    type="email"
                    value={companyForm.email}
                    onChange={(e) => setCompanyForm({ ...companyForm, email: e.target.value })}
                    placeholder="facturacao@empresa.co.ao"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Banco Principal
                  </label>
                  <select
                    value={companyForm.bankName}
                    onChange={(e) => setCompanyForm({ ...companyForm, bankName: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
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
                    value={companyForm.iban}
                    onChange={(e) => setCompanyForm({ ...companyForm, iban: e.target.value })}
                    placeholder="AO06 0040 0000 ..."
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Série de Facturação
                  </label>
                  <input
                    type="text"
                    value={companyForm.invoiceSeries}
                    onChange={(e) =>
                      setCompanyForm({ ...companyForm, invoiceSeries: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Capital Social (Opcional)
                  </label>
                  <input
                    type="text"
                    value={companyForm.capitalSocial}
                    onChange={(e) =>
                      setCompanyForm({ ...companyForm, capitalSocial: e.target.value })
                    }
                    placeholder="Ex.: 5.000.000,00 Kz"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>
              </div>

              {!companyForm.id && (
                <div className="pt-4 border-t border-[#EADEE2] space-y-3 bg-[#FDF2F5] -mx-4 sm:-mx-6 px-4 sm:px-6 py-4">
                  <div>
                    <div className="text-xs font-semibold text-[#1F1216] flex items-center gap-1.5">
                      <UserCheck className="w-4 h-4 text-[#6B122B] shrink-0" />
                      <span>Administrador da Empresa (Credenciais de Acesso Obrigatórias)</span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      Defina o email e a senha do Administrador associado a esta empresa. Esta conta terá acesso imediato para gerir produtos, funcionários, stock e faturação da empresa.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Nome Completo do Administrador *
                      </label>
                      <input
                        type="text"
                        required
                        value={companyForm.adminName}
                        onChange={(e) =>
                          setCompanyForm({ ...companyForm, adminName: e.target.value })
                        }
                        placeholder="Ex.: António Manuel Pedro"
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Email de Acesso do Administrador *
                      </label>
                      <input
                        type="email"
                        required
                        value={companyForm.adminEmail}
                        onChange={(e) =>
                          setCompanyForm({ ...companyForm, adminEmail: e.target.value })
                        }
                        placeholder="admin@empresa.co.ao"
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Senha de Acesso *
                      </label>
                      <div className="relative">
                        <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type={showCompanyAdminPass ? 'text' : 'password'}
                          required
                          minLength={6}
                          autoComplete="new-password"
                          value={companyForm.adminPassword}
                          onChange={(e) =>
                            setCompanyForm({ ...companyForm, adminPassword: e.target.value })
                          }
                          placeholder="Mínimo 6 caracteres"
                          className="w-full pl-8 pr-9 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowCompanyAdminPass((v) => !v)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#6B122B] cursor-pointer"
                          aria-label={showCompanyAdminPass ? 'Ocultar senha' : 'Mostrar senha'}
                        >
                          {showCompanyAdminPass ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Confirmar Senha *
                      </label>
                      <div className="relative">
                        <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type={showCompanyAdminPass ? 'text' : 'password'}
                          required
                          minLength={6}
                          autoComplete="new-password"
                          value={companyForm.adminPasswordConfirm}
                          onChange={(e) =>
                            setCompanyForm({
                              ...companyForm,
                              adminPasswordConfirm: e.target.value,
                            })
                          }
                          placeholder="Repita a senha"
                          className="w-full pl-8 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                        />
                      </div>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Telefone do Administrador (Opcional)
                      </label>
                      <input
                        type="text"
                        value={companyForm.adminPhone}
                        onChange={(e) =>
                          setCompanyForm({ ...companyForm, adminPhone: e.target.value })
                        }
                        placeholder="+244 923 000 000"
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-[#F2E7EB]">
                <button
                  type="button"
                  onClick={() => setCompanyModalOpen(false)}
                  className="px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-[#FAF7F8] rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingCompany}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-[#6B122B] hover:bg-[#881637] disabled:opacity-60 rounded-lg cursor-pointer shadow-xs"
                >
                  {savingCompany
                    ? 'A criar empresa e conta...'
                    : companyForm.id
                    ? 'Guardar Alterações'
                    : 'Cadastrar Empresa e Administrador'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create / Edit Company Administrator Modal */}
      {adminModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#1F1216]/55 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
          onClick={() => setAdminModalOpen(false)}
        >
          <div
            className="bg-white border border-[#EADEE2] rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 sm:px-6 py-4 bg-[#4A0B1D] text-white flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-display font-bold text-base sm:text-lg truncate">
                  {adminForm.id
                    ? 'Editar Administrador da Empresa'
                    : 'Cadastrar Administrador da Empresa'}
                </h3>
                <p className="text-xs text-rose-100/80 mt-0.5 truncate">
                  Perfil exclusivo: Administrador da Empresa (ADMIN)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAdminModalOpen(false)}
                className="p-2 text-rose-100/80 hover:text-white hover:bg-white/10 rounded-lg cursor-pointer shrink-0"
                aria-label="Fechar janela"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitAdmin} className="p-4 sm:p-6 space-y-4 max-h-[82vh] overflow-y-auto app-scroll">
              {adminFormError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-lg">
                  {adminFormError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Empresa Atribuída *
                </label>
                <select
                  required
                  value={adminForm.companyId}
                  onChange={(e) =>
                    setAdminForm({ ...adminForm, companyId: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                >
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} (NIF {c.nif})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nome Completo do Administrador *
                  </label>
                  <input
                    type="text"
                    required
                    value={adminForm.name}
                    onChange={(e) => setAdminForm({ ...adminForm, name: e.target.value })}
                    placeholder="Ex.: António Manuel Pedro"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Código
                  </label>
                  <input
                    type="text"
                    value={adminForm.code}
                    onChange={(e) => setAdminForm({ ...adminForm, code: e.target.value })}
                    placeholder="ADM-01"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Email de Acesso do Administrador *
                </label>
                <input
                  type="email"
                  required
                  disabled={Boolean(adminForm.id)}
                  value={adminForm.email}
                  onChange={(e) => setAdminForm({ ...adminForm, email: e.target.value })}
                  placeholder="admin@empresa.co.ao"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#6B122B] disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Telefone
                </label>
                <input
                  type="text"
                  value={adminForm.phone}
                  onChange={(e) => setAdminForm({ ...adminForm, phone: e.target.value })}
                  placeholder="+244 923 000 000"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                />
              </div>

              {!adminForm.id ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Senha de Acesso *
                    </label>
                    <div className="relative">
                      <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type={showAdminModalPass ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={adminForm.password}
                        onChange={(e) =>
                          setAdminForm({ ...adminForm, password: e.target.value })
                        }
                        placeholder="Mín. 6 caracteres"
                        className="w-full pl-8 pr-9 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowAdminModalPass((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#6B122B] cursor-pointer"
                        aria-label={showAdminModalPass ? 'Ocultar senha' : 'Mostrar senha'}
                      >
                        {showAdminModalPass ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Confirmar Senha *
                    </label>
                    <div className="relative">
                      <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type={showAdminModalPass ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={adminForm.passwordConfirm}
                        onChange={(e) =>
                          setAdminForm({ ...adminForm, passwordConfirm: e.target.value })
                        }
                        placeholder="Repita a senha"
                        className="w-full pl-8 pr-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-3 bg-[#FAF7F8] border border-[#EADEE2] rounded-lg text-[11px] text-slate-600">
                  Para redefinir a senha deste administrador, utilize a opção <strong>Recuperar Palavra-passe</strong> no ecrã de login.
                </div>
              )}

              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={adminForm.active}
                  onChange={(e) => setAdminForm({ ...adminForm, active: e.target.checked })}
                  className="w-4 h-4 rounded border-slate-300 accent-[#6B122B] text-[#6B122B] focus:ring-[#6B122B]"
                />
                <span>Administrador activo</span>
              </label>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-[#F2E7EB]">
                <button
                  type="button"
                  onClick={() => setAdminModalOpen(false)}
                  className="px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-[#FAF7F8] rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingAdmin}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-[#6B122B] hover:bg-[#881637] disabled:opacity-60 rounded-lg cursor-pointer shadow-xs"
                >
                  {savingAdmin
                    ? 'A guardar...'
                    : adminForm.id
                    ? 'Guardar Alterações'
                    : 'Cadastrar Administrador'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Supabase Cloud Sync & SQL RLS Modal */}
      {cloudModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#1F1216]/55 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
          onClick={() => setCloudModalOpen(false)}
        >
          <div
            className="bg-white border border-[#EADEE2] rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 sm:px-6 py-4 bg-[#4A0B1D] text-white flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-display font-bold text-base truncate">
                  Sincronização Supabase &amp; Script SQL (RLS)
                </h3>
                <p className="text-xs text-rose-100/80 mt-0.5 truncate">
                  Protecção de dados e isolamento de permissões na base de dados
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCloudModalOpen(false)}
                className="p-2 text-rose-100/80 hover:text-white hover:bg-white/10 rounded-lg cursor-pointer shrink-0"
                aria-label="Fechar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 space-y-4 max-h-[78vh] overflow-y-auto app-scroll">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#1F1216]">Estado da Ligação:</span>
                <span
                  className={`px-2.5 py-1 rounded-md font-semibold ${
                    cloudSyncStatus === 'synced'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : cloudSyncStatus === 'error'
                      ? 'bg-red-50 text-red-700 border border-red-200'
                      : 'bg-[#FAF7F8] text-slate-700 border border-[#EADEE2]'
                  }`}
                >
                  {cloudSyncStatus === 'synced'
                    ? 'Sincronizado em Tempo Real'
                    : cloudSyncStatus === 'syncing'
                    ? 'A sincronizar...'
                    : cloudSyncStatus === 'schema_missing'
                    ? 'Script SQL pendente'
                    : cloudSyncStatus === 'offline'
                    ? 'Modo Offline'
                    : 'Ligação Activa'}
                </span>
              </div>

              {cloudSyncError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-lg">
                  {cloudSyncError}
                </div>
              )}

              {cloudNotice && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-lg">
                  {cloudNotice}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={cloudBusy}
                  onClick={async () => {
                    setCloudBusy(true);
                    setCloudNotice('');
                    try {
                      const res = await onSyncNow(false);
                      if (res.ok) setCloudNotice('Dados sincronizados a partir do Supabase.');
                    } finally {
                      setCloudBusy(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#6B122B] hover:bg-[#881637] disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${cloudBusy ? 'animate-spin' : ''}`} />
                  <span>Sincronizar Agora</span>
                </button>

                <button
                  type="button"
                  disabled={cloudBusy}
                  onClick={async () => {
                    setCloudBusy(true);
                    setCloudNotice('');
                    try {
                      const res = await onSyncNow(true);
                      if (res.ok) setCloudNotice('Empresas e administradores enviados para o Supabase.');
                    } finally {
                      setCloudBusy(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#4A0B1D] bg-white border border-[#EADEE2] hover:bg-[#FDF2F5] disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  <Cloud className="w-3.5 h-3.5" />
                  <span>Guardar na Nuvem</span>
                </button>
              </div>

              <div className="pt-3 border-t border-[#EADEE2] space-y-2.5">
                <div className="text-xs font-semibold text-[#1F1216]">
                  Script SQL Actualizado (Row Level Security — Super Admin Isolado)
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Execute este script no SQL Editor do Supabase para aplicar também na base de dados o bloqueio de acesso do Super Administrador às tabelas de produtos, funcionários/RH e operações internas.
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(supabaseSchemaSql);
                        setSqlCopied(true);
                        setTimeout(() => setSqlCopied(false), 3000);
                      } catch {
                        setShowSqlPreview(true);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#4A0B1D] hover:bg-[#6B122B] rounded-lg cursor-pointer"
                  >
                    {sqlCopied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-300" />
                        <span>SQL Copiado!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copiar Script SQL (RLS)</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      triggerFileDownload(
                        'ba_factura_supabase_rls_schema.sql',
                        supabaseSchemaSql,
                        'text/sql'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#4A0B1D] bg-white border border-[#EADEE2] hover:bg-[#FDF2F5] rounded-lg cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Descarregar .sql</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowSqlPreview((prev) => !prev)}
                    className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-[#6B122B] hover:bg-[#FDF2F5] rounded-lg cursor-pointer"
                  >
                    {showSqlPreview ? 'Ocultar SQL' : 'Ver SQL'}
                  </button>
                </div>

                {showSqlPreview && (
                  <pre className="max-h-64 overflow-auto rounded-lg bg-[#2A0510] text-rose-50 p-4 text-[11px] font-mono leading-relaxed">
                    {supabaseSchemaSql}
                  </pre>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Company Confirmation Modal */}
      {deleteCompanyTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#1F1216]/55 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setDeleteCompanyTarget(null)}
        >
          <div
            className="bg-white border border-[#EADEE2] rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display font-bold text-base text-[#1F1216]">
              Eliminar Empresa?
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Tem a certeza que pretende remover <strong>{deleteCompanyTarget.name}</strong> (NIF{' '}
              <span className="font-mono">{deleteCompanyTarget.nif}</span>) e os administradores associados?
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteCompanyTarget(null)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-[#FAF7F8] rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteCompany}
                className="px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer"
              >
                Confirmar Eliminação
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Admin Confirmation Modal */}
      {deleteAdminTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#1F1216]/55 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setDeleteAdminTarget(null)}
        >
          <div
            className="bg-white border border-[#EADEE2] rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display font-bold text-base text-[#1F1216]">
              Remover Administrador?
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Tem a certeza que pretende remover <strong>{deleteAdminTarget.name}</strong> (
              {deleteAdminTarget.email}) da lista de administradores?
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteAdminTarget(null)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-[#FAF7F8] rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteAdmin}
                className="px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer"
              >
                Confirmar Remoção
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
