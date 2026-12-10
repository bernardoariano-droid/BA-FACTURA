import { Building2, Check, Download, Plus, RotateCcw, Upload, X } from 'lucide-react';
import { useRef, useState } from 'react';
import {
  ANGOLA_BANKS,
  ANGOLA_PROVINCES,
  TAX_REGIMES,
} from '../data/angolaConstants';
import type { CompanyProfile, TaxRegime } from '../types/billing';
import { triggerFileDownload, validateAngolanNif } from '../utils/formatters';

interface CompanySettingsViewProps {
  company: CompanyProfile;
  companies: CompanyProfile[];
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
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Building2 className="w-5 h-5 text-slate-700 shrink-0" />
          <div className="min-w-0">
            <div className="text-sm font-semibold text-slate-900 truncate">
              Empresas Configuradas ({companies.length})
            </div>
            <div className="text-xs text-slate-500">
              Pode gerir uma ou várias empresas angolanas no mesmo ambiente BA FACTURA.
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setNewCompanyModal(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0A1E36] hover:bg-[#102A49] text-white text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Adicionar Nova Empresa</span>
        </button>
      </div>

      {/* Main Company Profile Form */}
      <form
        onSubmit={handleSave}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="font-display font-bold text-lg text-slate-900">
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
          <div className="w-20 h-20 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden shrink-0">
            {form.logoDataUrl ? (
              <img
                src={form.logoDataUrl}
                alt="Logotipo da empresa"
                className="w-full h-full object-contain p-1.5"
              />
            ) : (
              <Building2 className="w-7 h-7 text-slate-400" />
            )}
          </div>
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-slate-700">Logotipo da Empresa (Faturas A4)</div>
            <div className="flex items-center gap-2">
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
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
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
                  className="px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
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
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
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
              onChange={(e) => setForm({ ...form, province: e.target.value })}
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
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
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
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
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
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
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
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600"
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
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>
        </div>

        {/* Banking & Series */}
        <div className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4">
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
              IBAN Angolano (AO06...)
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
              Série de Facturação Activa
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
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600"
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
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600"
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
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600"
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
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600"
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
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium rounded-lg cursor-pointer"
          >
            Guardar Dados da Empresa
          </button>
        </div>
      </form>

      {/* Data Backup & Workspace Management */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h3 className="font-display font-semibold text-base text-slate-900">
          Cópia de Segurança e Limpeza de Dados
        </h3>
        <p className="text-xs text-slate-600">
          Os dados são guardados localmente neste navegador. Exporte uma cópia JSON periódica para salvaguardar clientes, artigos e histórico de faturas.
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
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
          >
            <Download className="w-4 h-4" />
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
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>Importar Cópia (.json)</span>
          </button>

          <button
            type="button"
            onClick={onClearDocuments}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded-lg cursor-pointer"
          >
            <span>Limpar Faturas desta Empresa (Iniciar Série no 1)</span>
          </button>

          <button
            type="button"
            onClick={onResetDemo}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Repor Dados de Exemplo</span>
          </button>
        </div>

        {companies.length > 1 && (
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <span>Alternar rapidamente:</span>
            {companies.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onSwitchCompany(c.id)}
                className={`px-2.5 py-1 rounded-md border cursor-pointer ${
                  c.id === company.id
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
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
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display font-semibold text-lg text-slate-900">
                Configurar Nova Empresa Angolana
              </h3>
              <button
                type="button"
                onClick={() => setNewCompanyModal(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateNewCompany} className="p-6 space-y-4">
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
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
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
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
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
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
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
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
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
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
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
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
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
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setNewCompanyModal(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer"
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
