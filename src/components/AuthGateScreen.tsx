import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { useState } from 'react';
import { ANGOLA_PROVINCES } from '../data/angolaConstants';
import type { CompanyProfile } from '../types/billing';
import { DesktopInstallButton, OfflineIndicator } from './DesktopControls';

interface AuthGateScreenProps {
  hasAdminAccount: boolean;
  defaultCompany: CompanyProfile;
  onSetupAdmin: (params: {
    adminName: string;
    email: string;
    password: string;
    companyName?: string;
    companyNif?: string;
    province?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onLogin: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
}

export function AuthGateScreen({
  hasAdminAccount,
  defaultCompany,
  onSetupAdmin,
  onLogin,
}: AuthGateScreenProps) {
  // Login state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // First-run admin setup state
  const [adminName, setAdminName] = useState('');
  const [companyName, setCompanyName] = useState(defaultCompany.name);
  const [companyNif, setCompanyNif] = useState(defaultCompany.nif);
  const [province, setProvince] = useState(defaultCompany.province || 'Luanda');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await onLogin(email, password);
      if (!res.ok) {
        setError(res.error || 'Não foi possível iniciar sessão.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!adminName.trim()) {
      setError('Indique o seu nome completo.');
      return;
    }
    if (password.length < 6) {
      setError('A senha deve ter pelo menos 6 caracteres.');
      return;
    }
    if (password !== confirmPassword) {
      setError('As senhas digitadas não coincidem.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await onSetupAdmin({
        adminName,
        email,
        password,
        companyName,
        companyNif,
        province,
      });
      if (!res.ok) {
        setError(res.error || 'Erro ao configurar a conta de administrador.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center p-4 sm:p-6 lg:p-10">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        {/* Left Editorial Brand & Capabilities Column (Desktop) */}
        <div className="lg:col-span-6 space-y-6 text-center lg:text-left">
          <div className="inline-flex items-center gap-3 justify-center lg:justify-start">
            <svg
              width="38"
              height="38"
              viewBox="0 0 28 28"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect width="28" height="28" rx="6" fill="#0F172A" />
              <path
                d="M7 8.5H15.5C17.433 8.5 19 10.067 19 12C19 13.3 18.29 14.435 17.24 15.04C18.58 15.54 19.5 16.82 19.5 18.3C19.5 20.233 17.933 21.8 16 21.8H7V8.5Z"
                stroke="#FFFFFF"
                strokeWidth="1.75"
              />
              <path
                d="M10.5 14.7H15.2"
                stroke="#60A5FA"
                strokeWidth="1.75"
                strokeLinecap="round"
              />
              <circle cx="21" cy="7.5" r="2" fill="#D97706" />
            </svg>
            <span className="font-display text-2xl font-bold text-slate-900 tracking-tight">
              BA FACTURA
            </span>
          </div>

          <div className="space-y-3">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight text-balance">
              Facturação certificável, stock e tesouraria num único sistema angolano.
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed max-w-lg mx-auto lg:mx-0">
              Desenhado para empresas, sucursais e equipas comerciais em Angola, com controlo de acessos por perfil e funcionamento contínuo em computador, tablet ou telemóvel.
            </p>
          </div>

          <div className="hidden lg:grid grid-cols-2 gap-4 pt-2 border-t border-slate-200">
            <div>
              <div className="text-xs font-semibold text-slate-900">
                Conformidade AGT & SAF-T (AO)
              </div>
              <div className="text-xs text-slate-500 mt-1 leading-relaxed">
                Faturas, Recibos, Guias de Remessa, IVA 14% / 7% / 5% / 2% e Retenção 6,5%.
              </div>
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-900">
                Multiempresa e Multi-Filial
              </div>
              <div className="text-xs text-slate-500 mt-1 leading-relaxed">
                Catálogos por filial, vendedores isolados, caixas, bancos e fecho diário.
              </div>
            </div>
          </div>

          <div className="hidden lg:flex items-center gap-4 pt-1">
            <DesktopInstallButton compact />
            <span className="text-xs text-slate-500">
              Moeda base AOA (Kwanzas) · Modo Offline incluído
            </span>
          </div>
        </div>

        {/* Right Authentication Card */}
        <div className="lg:col-span-6 w-full max-w-md mx-auto space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
          {!hasAdminAccount ? (
            <>
              <div>
                <h2 className="font-display font-semibold text-lg text-slate-900">
                  Configuração Inicial do Administrador
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Defina o email e a senha do administrador principal. Depois poderá cadastrar empresas, filiais, responsáveis, vendedores e funcionários.
                </p>
              </div>

              {error && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-lg">
                  {error}
                </div>
              )}

              <form onSubmit={handleSetupSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nome do Administrador *
                  </label>
                  <input
                    type="text"
                    required
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    placeholder="Ex.: Bernardo Ariano"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Email de Acesso *
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@suaempresa.co.ao"
                      className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-700"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Senha (mín. 6 caract.) *
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Confirmar Senha *
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-700"
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 space-y-3">
                  <div className="text-xs font-semibold text-slate-700">
                    Empresa Principal (editável depois)
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Denominação Social
                    </label>
                    <input
                      type="text"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        NIF
                      </label>
                      <input
                        type="text"
                        value={companyNif}
                        onChange={(e) => setCompanyNif(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Província
                      </label>
                      <select
                        value={province}
                        onChange={(e) => setProvince(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                      >
                        {ANGOLA_PROVINCES.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
                >
                  {submitting
                    ? 'A configurar acesso...'
                    : 'Criar Conta de Administrador e Entrar'}
                </button>
              </form>
            </>
          ) : (
            <>
              <div>
                <h2 className="font-display font-semibold text-lg text-slate-900">
                  Acesso ao Sistema
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Entre com o seu email e senha de Administrador, Responsável de Filial, Vendedor ou Funcionário.
                </p>
              </div>

              {error && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-lg">
                  {error}
                </div>
              )}

              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Email
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="utilizador@empresa.co.ao"
                      className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-700"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Senha
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-9 pr-10 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-700"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                      aria-label="Mostrar ou ocultar senha"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
                >
                  {submitting ? 'A validar credenciais...' : 'Entrar no BA FACTURA'}
                </button>
              </form>
            </>
          )}
        </div>

        <div className="flex lg:hidden flex-col items-center gap-2.5">
          <DesktopInstallButton compact />
          <p className="text-center text-xs text-slate-500">
            Controlo de acessos por perfil e filial · Moeda base AOA (Kz)
          </p>
        </div>
        </div>
      </div>
      <OfflineIndicator />
    </div>
  );
}
