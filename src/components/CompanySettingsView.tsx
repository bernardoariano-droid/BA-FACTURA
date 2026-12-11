import {
  AlertTriangle,
  Building2,
  Check,
  Cloud,
  Copy,
  Database,
  Download,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import supabaseSchemaSql from '../../supabase/schema.sql?raw';
import {
  ANGOLA_BANKS,
  ANGOLA_PROVINCES,
  SUPER_ADMIN_EMAIL,
  TAX_REGIMES,
} from '../data/angolaConstants';
import type { CloudSyncState } from '../hooks/useBillingStore';
import type { CompanyProfile, TaxRegime } from '../types/billing';
import { triggerFileDownload, validateAngolanNif } from '../utils/formatters';

interface CompanySettingsViewProps {
  company: CompanyProfile;
  companies: CompanyProfile[];
  canManageCompanies?: boolean;
  onOpenSuperAdminCompanies?: () => void;
  cloudSyncStatus?: CloudSyncState;
  cloudSyncError?: string | null;
  hasLegacyLocalData?: boolean;
  onSyncNow?: (pushLocal?: boolean) => Promise<{ ok: boolean; error?: string }>;
  onImportLegacyLocal?: () => Promise<{ ok: boolean; error?: string }>;
  onUpdateCompany: (updates: Partial<CompanyProfile>) => void;
  onCreateCompany: (profile: Omit<CompanyProfile, 'id' | 'nextNumbers'>) => void;
  onSwitchCompany: (companyId: string) => void;
  onExportBackup: () => string;
  onImportBackup: (json: string) => boolean;
  onClearDocuments: () => void;
  onResetDemo: () => void;
}

export function CompanySettingsView({
  company,
  companies,
  canManageCompanies = false,
  onOpenSuperAdminCompanies,
  cloudSyncStatus = 'idle',
  cloudSyncError,
  hasLegacyLocalData = false,
  onSyncNow,
  onImportLegacyLocal,
  onUpdateCompany,
  onCreateCompany,
  onSwitchCompany,
  onExportBackup,
  onImportBackup,
  onClearDocuments,
  onResetDemo,
}: CompanySettingsViewProps) {
  const [form, setForm] = useState<CompanyProfile>(company);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState('');
  const [cloudFeedback, setCloudFeedback] = useState('');
  const [cloudBusy, setCloudBusy] = useState(false);
  const [sqlCopied, setSqlCopied] = useState(false);
  const [showSqlPreview, setShowSqlPreview] = useState(false);
  const [newCompanyModal, setNewCompanyModal] = useState(false);
  const [newCompForm, setNewCompForm] = useState({
    name: '',
    nif: '',
    taxRegime: 'GERAL' as TaxRegime,
    province: 'Luanda',
    municipality: 'Luanda',
    address: '',
    phone: '',
    email: '',
    bankName: ANGOLA_BANKS[0],
    iban: '',
    invoiceSeries: String(new Date().getFullYear()),
  });

  const backupInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  // Sync when active company changes
  if (form.id !== company.id) {
    setForm(company);
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setError('A denominação social da empresa é obrigatória.');
      return;
    }
    const nifRes = validateAngolanNif(form.nif);
    if (!nifRes.valid) {
      setError(nifRes.message ?? 'NIF inválido.');
      return;
    }
    setError('');
    onUpdateCompany({
      ...form,
      name: form.name.trim(),
      nif: form.nif.trim(),
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 512 * 1024) {
      setError('O logotipo deve ter no máximo 512 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      setForm((prev) => ({ ...prev, logoDataUrl: dataUrl }));
      onUpdateCompany({ logoDataUrl: dataUrl });
    };
    reader.readAsDataURL(file);
  };

  const handleCreateNewCompany = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCompForm.name.trim()) return;
    const nifRes = validateAngolanNif(newCompForm.nif);
    if (!nifRes.valid) {
      setError(nifRes.message ?? 'NIF inválido.');
      return;
    }
    onCreateCompany({
      name: newCompForm.name.trim(),
      nif: newCompForm.nif.trim(),
      taxRegime: newCompForm.taxRegime,
      conservatoria: `Conservatória do Registo Comercial de ${newCompForm.province}`,
      matricula: '',
      capitalSocial: '',
      province: newCompForm.province,
      municipality: newCompForm.municipality,
      address: newCompForm.address.trim() || newCompForm.province,
      phone: newCompForm.phone.trim(),
      email: newCompForm.email.trim(),
      website: '',
      bankName: newCompForm.bankName,
      iban: newCompForm.iban.trim(),
      bankAccount: '',
      invoiceSeries: newCompForm.invoiceSeries.trim() || '2026',
      defaultPaymentDays: 15,
      defaultNotes: 'Pagamento por transferência bancária para o IBAN indicado.',
    });
    setNewCompanyModal(false);
    setNewCompForm({
      name: '',
      nif: '',
      taxRegime: 'GERAL',
      province: 'Luanda',
      municipality: 'Luanda',
      address: '',
      phone: '',
      email: '',
      bankName: ANGOLA_BANKS[0],
      iban: '',
      invoiceSeries: String(new Date().getFullYear()),
    });
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const ok = onImportBackup(text);
      if (!ok) {
        setError('Ficheiro de cópia de segurança inválido.');
      } else {
        setError('');
        setSavedNotice(true);
        setTimeout(() => setSavedNotice(false), 3000);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Multi-Company Bar */}
      <div className="bg-white border border-[#EADEE2] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-[#FDF2F5] border border-[#E8C5D0] text-[#6B122B] flex items-center justify-center shrink-0">
            <Building2 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-[#1F1216] truncate">
              Empresas Configuradas ({companies.length})
            </div>
            <div className="text-xs text-slate-500">
              {canManageCompanies
                ? 'Como Super Administrador, pode cadastrar, editar e gerir todas as empresas angolanas.'
                : `O cadastro de novas empresas é exclusivo do Super Administrador (${SUPER_ADMIN_EMAIL}).`}
            </div>
          </div>
        </div>
        {canManageCompanies && (
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {onOpenSuperAdminCompanies && (
              <button
                type="button"
                onClick={onOpenSuperAdminCompanies}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#FDF2F5] hover:bg-[#F9E4EA] text-[#6B122B] border border-[#E8C5D0] text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Painel de Empresas</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setNewCompanyModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#6B122B] hover:bg-[#881637] text-white text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Adicionar Nova Empresa</span>
            </button>
          </div>
        )}
      </div>

      {/* Main Company Profile Form */}
      <form
        onSubmit={handleSave}
        className="bg-white border border-[#EADEE2] rounded-xl p-5 sm:p-6 space-y-6 shadow-xs"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#EADEE2] pb-4">
          <div>
            <h2 className="font-display font-bold text-lg text-[#1F1216]">
              Identidade Fiscal e Facturação da Empresa
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Estes dados aparecem no cabeçalho das faturas A4, talões 80mm e ficheiros SAF-T (AO).
            </p>
          </div>
          {savedNotice && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <Check className="w-4 h-4" />
              Alterações guardadas
            </span>
          )}
        </div>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-lg">
            {error}
          </div>
        )}

        {/* Logo Upload */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-2">
          <div className="w-20 h-20 rounded-xl border border-[#EADEE2] bg-[#FAF7F8] flex items-center justify-center overflow-hidden shrink-0">
            {form.logoDataUrl ? (
              <img
                src={form.logoDataUrl}
                alt="Logotipo da empresa"
                className="w-full h-full object-contain p-1.5"
              />
            ) : (
              <Building2 className="w-7 h-7 text-[#6B122B]/50" />
            )}
          </div>
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-slate-700">Logotipo da Empresa (Faturas A4)</div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/svg+xml"
                onChange={handleLogoUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                className="px-3 py-1.5 text-xs font-medium text-[#6B122B] bg-[#FDF2F5] border border-[#E8C5D0] hover:bg-[#F9E4EA] rounded-lg cursor-pointer transition-colors"
              >
                Carregar Logotipo
              </button>
              {form.logoDataUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setForm((prev) => ({ ...prev, logoDataUrl: undefined }));
                    onUpdateCompany({ logoDataUrl: undefined });
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg cursor-pointer transition-colors"
                >
                  Remover
                </button>
              )}
            </div>
            <p className="text-[11px] text-slate-500">PNG, JPG ou SVG até 512 KB.</p>
          </div>
        </div>

        {/* Core Identity Grid */}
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
              className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              NIF (Número de Identificação Fiscal) *
            </label>
            <input
              type="text"
              required
              value={form.nif}
              onChange={(e) => setForm({ ...form, nif: e.target.value })}
              className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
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
              className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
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

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Município
            </label>
            <input
              type="text"
              value={form.municipality}
              onChange={(e) => setForm({ ...form, municipality: e.target.value })}
              className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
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
              className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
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
              className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Conservatória do Registo Comercial
            </label>
            <input
              type="text"
              value={form.conservatoria}
              onChange={(e) => setForm({ ...form, conservatoria: e.target.value })}
              className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Matrícula
              </label>
              <input
                type="text"
                value={form.matricula}
                onChange={(e) => setForm({ ...form, matricula: e.target.value })}
                className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Capital Social
              </label>
              <input
                type="text"
                value={form.capitalSocial}
                onChange={(e) => setForm({ ...form, capitalSocial: e.target.value })}
                className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
              />
            </div>
          </div>
        </div>

        {/* Banking & Series */}
        <div className="pt-4 border-t border-[#EADEE2] grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Banco Principal
            </label>
            <select
              value={form.bankName}
              onChange={(e) => setForm({ ...form, bankName: e.target.value })}
              className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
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
              IBAN Angolano (AO06...)
            </label>
            <input
              type="text"
              value={form.iban}
              onChange={(e) => setForm({ ...form, iban: e.target.value })}
              placeholder="AO06 0040 0000 ..."
              className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Série de Facturação Activa
            </label>
            <input
              type="text"
              value={form.invoiceSeries}
              onChange={(e) => setForm({ ...form, invoiceSeries: e.target.value })}
              className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Prazo Padrão de Vencimento (Dias)
            </label>
            <input
              type="number"
              min="0"
              max="180"
              value={form.defaultPaymentDays}
              onChange={(e) =>
                setForm({ ...form, defaultPaymentDays: Number(e.target.value) || 0 })
              }
              className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              N.º de Validação / Certificação AGT
            </label>
            <input
              type="text"
              value={form.agtCertificateNumber || ''}
              onChange={(e) =>
                setForm({ ...form, agtCertificateNumber: e.target.value })
              }
              placeholder="Ex.: 000/AGT/2026"
              className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Câmbio USD → Kz (BNA)
              </label>
              <input
                type="number"
                min="1"
                step="0.01"
                value={form.exchangeRates?.usdToAoa ?? 915}
                onChange={(e) =>
                  setForm({
                    ...form,
                    exchangeRates: {
                      usdToAoa: Number(e.target.value) || 915,
                      eurToAoa: form.exchangeRates?.eurToAoa ?? 985,
                    },
                  })
                }
                className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Câmbio EUR → Kz (BNA)
              </label>
              <input
                type="number"
                min="1"
                step="0.01"
                value={form.exchangeRates?.eurToAoa ?? 985}
                onChange={(e) =>
                  setForm({
                    ...form,
                    exchangeRates: {
                      usdToAoa: form.exchangeRates?.usdToAoa ?? 915,
                      eurToAoa: Number(e.target.value) || 985,
                    },
                  })
                }
                className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
              />
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Nota Padrão nas Faturas
            </label>
            <input
              type="text"
              value={form.defaultNotes}
              onChange={(e) => setForm({ ...form, defaultNotes: e.target.value })}
              className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            className="px-5 py-2.5 bg-[#6B122B] hover:bg-[#881637] text-white text-sm font-medium rounded-lg cursor-pointer shadow-xs transition-colors"
          >
            Guardar Dados da Empresa
          </button>
        </div>
      </form>

      {/* Supabase Cloud Database & Real-Time Synchronization */}
      <div className="bg-white border border-[#EADEE2] rounded-xl p-5 sm:p-6 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#EADEE2] pb-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#4A0B1D] text-white flex items-center justify-center shrink-0">
              <Database className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display font-semibold text-base text-[#1F1216]">
                Base de Dados na Nuvem (Supabase & Tempo Real)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Sincronização automática entre dispositivos com autenticação segura e protecção Row Level Security (RLS).
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold shrink-0 self-start sm:self-auto ${
              cloudSyncStatus === 'synced'
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : cloudSyncStatus === 'schema_missing'
                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                : cloudSyncStatus === 'error'
                ? 'bg-red-50 text-red-700 border border-red-200'
                : 'bg-[#FAF7F8] text-slate-700 border border-[#EADEE2]'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>
              {cloudSyncStatus === 'synced'
                ? 'Sincronizado em Tempo Real'
                : cloudSyncStatus === 'syncing'
                ? 'A sincronizar...'
                : cloudSyncStatus === 'schema_missing'
                ? 'Tabelas SQL por aplicar'
                : cloudSyncStatus === 'offline'
                ? 'Modo Offline'
                : cloudSyncStatus === 'error'
                ? 'Atenção na Sincronização'
                : 'Ligação Activa'}
            </span>
          </span>
        </div>

        {cloudSyncStatus === 'schema_missing' && (
          <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 space-y-2 leading-relaxed">
            <div className="flex items-center gap-2 font-semibold text-amber-950">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
              <span>Passo Único Necessário no Painel Supabase</span>
            </div>
            <p>
              A autenticação Supabase já está ligada, mas as tabelas do BA FACTURA ainda não foram criadas no projecto. Copie o script SQL abaixo, cole no <strong>SQL Editor</strong> do seu painel Supabase, execute uma única vez e clique em <strong>Enviar Dados Actuais para a Nuvem</strong>.
            </p>
          </div>
        )}

        {cloudSyncError && cloudSyncStatus !== 'schema_missing' && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-lg">
            {cloudSyncError}
          </div>
        )}

        {cloudFeedback && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-lg flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>{cloudFeedback}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          {onSyncNow && (
            <>
              <button
                type="button"
                disabled={cloudBusy}
                onClick={async () => {
                  setCloudBusy(true);
                  setCloudFeedback('');
                  setError('');
                  try {
                    const res = await onSyncNow(false);
                    if (res.ok) {
                      setCloudFeedback('Dados actualizados a partir do Supabase com sucesso.');
                    } else if (res.error) {
                      setError(res.error);
                    }
                  } finally {
                    setCloudBusy(false);
                  }
                }}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-[#6B122B] hover:bg-[#881637] disabled:opacity-60 rounded-lg cursor-pointer transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${cloudBusy ? 'animate-spin' : ''}`} />
                <span>Sincronizar Agora</span>
              </button>

              <button
                type="button"
                disabled={cloudBusy}
                onClick={async () => {
                  setCloudBusy(true);
                  setCloudFeedback('');
                  setError('');
                  try {
                    const res = await onSyncNow(true);
                    if (res.ok) {
                      setCloudFeedback(
                        'Todos os dados actuais foram guardados na nuvem Supabase sem perdas.'
                      );
                    } else if (res.error) {
                      setError(res.error);
                    }
                  } finally {
                    setCloudBusy(false);
                  }
                }}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-[#DFCFD4] hover:bg-[#FAF7F8] disabled:opacity-60 rounded-lg cursor-pointer transition-colors"
              >
                <Cloud className="w-3.5 h-3.5 text-[#6B122B]" />
                <span>Enviar Dados Actuais para a Nuvem</span>
              </button>
            </>
          )}

          {hasLegacyLocalData && onImportLegacyLocal && (
            <button
              type="button"
              disabled={cloudBusy}
              onClick={async () => {
                setCloudBusy(true);
                setCloudFeedback('');
                setError('');
                try {
                  const res = await onImportLegacyLocal();
                  if (res.ok) {
                    setCloudFeedback(
                      'Dados locais anteriores preservados e integrados na sua conta Supabase!'
                    );
                  } else if (res.error) {
                    setError(res.error);
                  }
                } finally {
                  setCloudBusy(false);
                }
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#6B122B] bg-[#FDF2F5] border border-[#E8C5D0] hover:bg-[#F9E4EA] disabled:opacity-60 rounded-lg cursor-pointer transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Migrar Dados Locais Anteriores</span>
            </button>
          )}
        </div>

        {/* One-Click SQL Schema Copy & Download for Supabase SQL Editor */}
        <div className="pt-3 border-t border-[#F2E7EB] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-[#1F1216]">
                Script SQL de Tabelas, Row Level Security (RLS) e Realtime
              </div>
              <div className="text-[11px] text-slate-500">
                Cria todas as 15 tabelas isoladas por utilizador (<code className="font-mono text-[#6B122B]">auth.uid() = owner_id</code>) e activa replicação em tempo real.
              </div>
            </div>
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
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#4A0B1D] hover:bg-[#6B122B] rounded-lg cursor-pointer transition-colors"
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
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-[#DFCFD4] hover:bg-[#FAF7F8] rounded-lg cursor-pointer transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Descarregar .sql</span>
              </button>

              <button
                type="button"
                onClick={() => setShowSqlPreview((prev) => !prev)}
                className="px-2.5 py-1.5 text-xs font-medium text-[#6B122B] hover:bg-[#FDF2F5] rounded-lg cursor-pointer transition-colors"
              >
                {showSqlPreview ? 'Ocultar SQL' : 'Ver SQL'}
              </button>
            </div>
          </div>

          {showSqlPreview && (
            <pre className="max-h-72 overflow-auto rounded-lg bg-[#2B0813] text-rose-50 border border-[#4A0B1D] p-4 text-[11px] font-mono leading-relaxed app-scroll">
              {supabaseSchemaSql}
            </pre>
          )}
        </div>
      </div>

      {/* Data Backup & Workspace Management */}
      <div className="bg-white border border-[#EADEE2] rounded-xl p-5 sm:p-6 space-y-4 shadow-xs">
        <h3 className="font-display font-semibold text-base text-[#1F1216]">
          Cópia de Segurança e Limpeza de Dados
        </h3>
        <p className="text-xs text-slate-600">
          Além da sincronização automática no Supabase, pode exportar uma cópia JSON completa para arquivo local ou importar dados existentes.
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={() =>
              triggerFileDownload(
                `BA_FACTURA_Backup_${new Date().toISOString().slice(0, 10)}.json`,
                onExportBackup(),
                'application/json'
              )
            }
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-[#DFCFD4] hover:bg-[#FAF7F8] rounded-lg cursor-pointer transition-colors"
          >
            <Download className="w-4 h-4 text-[#6B122B]" />
            <span>Exportar Cópia (.json)</span>
          </button>

          <input
            ref={backupInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportBackup}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => backupInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-[#DFCFD4] hover:bg-[#FAF7F8] rounded-lg cursor-pointer transition-colors"
          >
            <Upload className="w-4 h-4 text-[#6B122B]" />
            <span>Importar Cópia (.json)</span>
          </button>

          <button
            type="button"
            onClick={onClearDocuments}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded-lg cursor-pointer transition-colors"
          >
            <span>Limpar Faturas desta Empresa (Iniciar Série no 1)</span>
          </button>

          <button
            type="button"
            onClick={onResetDemo}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-[#FAF7F8] rounded-lg cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Repor Dados de Exemplo</span>
          </button>
        </div>

        {companies.length > 1 && (
          <div className="pt-3 border-t border-[#F2E7EB] flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <span>Alternar rapidamente:</span>
            {companies.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onSwitchCompany(c.id)}
                className={`px-2.5 py-1 rounded-md border cursor-pointer transition-colors ${
                  c.id === company.id
                    ? 'bg-[#6B122B] text-white border-[#6B122B]'
                    : 'bg-white text-slate-700 border-[#EADEE2] hover:bg-[#FDF2F5] hover:text-[#6B122B]'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Add New Company Modal */}
      {newCompanyModal && (
        <div className="fixed inset-0 z-50 bg-[#1F1216]/55 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white border border-[#EADEE2] rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl my-auto">
            <div className="px-5 sm:px-6 py-4 bg-[#4A0B1D] text-white flex items-center justify-between gap-3">
              <h3 className="font-display font-semibold text-base sm:text-lg">
                Configurar Nova Empresa Angolana
              </h3>
              <button
                type="button"
                onClick={() => setNewCompanyModal(false)}
                className="p-1.5 text-rose-100/80 hover:text-white hover:bg-white/10 rounded-md cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateNewCompany} className="p-5 sm:p-6 space-y-4 max-h-[82vh] overflow-y-auto app-scroll">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Denominação Social *
                  </label>
                  <input
                    type="text"
                    required
                    value={newCompForm.name}
                    onChange={(e) => setNewCompForm({ ...newCompForm, name: e.target.value })}
                    placeholder="Ex.: Benguela Agro-Comercial, Lda"
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    NIF da Empresa *
                  </label>
                  <input
                    type="text"
                    required
                    value={newCompForm.nif}
                    onChange={(e) => setNewCompForm({ ...newCompForm, nif: e.target.value })}
                    placeholder="Ex.: 5401122334"
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Regime de IVA
                  </label>
                  <select
                    value={newCompForm.taxRegime}
                    onChange={(e) =>
                      setNewCompForm({ ...newCompForm, taxRegime: e.target.value as TaxRegime })
                    }
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm bg-white text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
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
                    value={newCompForm.province}
                    onChange={(e) => setNewCompForm({ ...newCompForm, province: e.target.value })}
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
                    Série Inicial
                  </label>
                  <input
                    type="text"
                    value={newCompForm.invoiceSeries}
                    onChange={(e) =>
                      setNewCompForm({ ...newCompForm, invoiceSeries: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Endereço
                  </label>
                  <input
                    type="text"
                    value={newCompForm.address}
                    onChange={(e) => setNewCompForm({ ...newCompForm, address: e.target.value })}
                    placeholder="Rua, Bairro, Edifício"
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    IBAN (opcional)
                  </label>
                  <input
                    type="text"
                    value={newCompForm.iban}
                    onChange={(e) => setNewCompForm({ ...newCompForm, iban: e.target.value })}
                    placeholder="AO06 0040 ..."
                    className="w-full px-3 py-2 border border-[#DFCFD4] rounded-lg text-sm font-mono text-[#1F1216] focus:outline-none focus:ring-2 focus:ring-[#6B122B]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-[#EADEE2]">
                <button
                  type="button"
                  onClick={() => setNewCompanyModal(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-[#FAF7F8] rounded-lg cursor-pointer transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-[#6B122B] hover:bg-[#881637] rounded-lg cursor-pointer transition-colors"
                >
                  Criar e Activar Empresa
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
