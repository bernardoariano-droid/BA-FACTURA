import {
  ArrowLeft,
  Building2,
  Eye,
  EyeOff,
  FileText,
  Headphones,
  KeyRound,
  Lock,
  LogIn,
  Mail,
  Phone,
  ShieldCheck,
  ShoppingCart,
  TrendingUp,
  User,
} from 'lucide-react';
import { useState } from 'react';
import { ANGOLA_PROVINCES } from '../data/angolaConstants';
import type { CompanyProfile } from '../types/billing';
import { DesktopInstallButton, OfflineIndicator } from './DesktopControls';
import { BaFacturaLogo } from './Sidebar';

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
    identifier: string,
    password: string,
    rememberSession?: boolean
  ) => Promise<{ ok: boolean; error?: string }>;
  onResetAdminPassword: (params: {
    email: string;
    companyNif: string;
    newPassword: string;
  }) => Promise<{ ok: boolean; error?: string }>;
}

const CAPABILITIES = [
  {
    icon: ShoppingCart,
    text: 'Vendas e Compras',
  },
  {
    icon: TrendingUp,
    text: 'Controlo Financeiro',
  },
  {
    icon: Building2,
    text: 'Multiempresa',
  },
  {
    icon: FileText,
    text: 'Relatórios Detalhados',
  },
  {
    icon: ShieldCheck,
    text: 'Seguro e Fiável',
  },
];

function AngolaFlagBadge({ className = 'w-6 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 24"
      className={className}
      aria-label="Bandeira de Angola"
      role="img"
    >
      <rect width="36" height="12" fill="#CC092F" />
      <rect y="12" width="36" height="12" fill="#111827" />
      <path
        d="M18 6.5a5.5 5.5 0 1 1-4.8 8.1"
        fill="none"
        stroke="#FACC15"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeDasharray="1.8 1.2"
      />
      <path
        d="M15 15.5l5.5-5.5m-1.3-.3l1.7 1.7"
        stroke="#FACC15"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <polygon points="18,8.7 18.5,10 19.8,10 18.8,10.8 19.2,12 18,11.2 16.8,12 17.2,10.8 16.2,10 17.5,10" fill="#FACC15" />
    </svg>
  );
}

function AngolaMapOutline({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M10 4l4 1 3-1 4 2 5 1 1 5-2 3 1 5-4 2-2 5-6 1-5-3-1-5-2-3 2-4-1-5 3-4z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function LuandaScenicBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      {/* Daylight sky gradient matching the Luanda hero composition */}
      <div className="absolute inset-0 bg-gradient-to-br from-[#F0F7FF] via-[#DCEEFF] to-[#93C5FD]" />
      <div className="absolute inset-0 bg-gradient-to-r from-white/75 via-white/30 to-transparent" />

      {/* Subtle architectural Luanda Memorial & skyline silhouette on the middle-left/center */}
      <svg
        viewBox="0 0 1440 820"
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-0 w-full h-full opacity-90"
      >
        <defs>
          <linearGradient id="skyGlow" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.85" />
            <stop offset="55%" stopColor="#DBEAFE" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.18" />
          </linearGradient>
          <linearGradient id="memorialStone" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F5E6C8" />
            <stop offset="100%" stopColor="#D6B88D" />
          </linearGradient>
          <linearGradient id="emeraldWaveDark" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#065F46" />
            <stop offset="50%" stopColor="#047857" />
            <stop offset="100%" stopColor="#064E3B" />
          </linearGradient>
          <linearGradient id="emeraldWaveBright" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#16A34A" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#059669" stopOpacity="0.95" />
          </linearGradient>
        </defs>

        <rect width="1440" height="820" fill="url(#skyGlow)" />

        {/* Soft daylight clouds */}
        <ellipse cx="420" cy="140" rx="220" ry="44" fill="#FFFFFF" fillOpacity="0.65" />
        <ellipse cx="640" cy="190" rx="180" ry="34" fill="#FFFFFF" fillOpacity="0.5" />
        <ellipse cx="960" cy="120" rx="240" ry="48" fill="#FFFFFF" fillOpacity="0.4" />

        {/* Distant Luanda Bay skyline towers */}
        <g fill="#93B4D8" fillOpacity="0.45">
          <rect x="495" y="250" width="46" height="320" rx="3" />
          <rect x="550" y="310" width="38" height="260" rx="2" />
          <rect x="598" y="220" width="54" height="350" rx="3" />
          <rect x="740" y="280" width="48" height="290" rx="2" />
          <rect x="795" y="340" width="42" height="230" rx="2" />
        </g>

        {/* Agostinho Neto Memorial Monument silhouette (Luanda landmark) */}
        <g transform="translate(615, 75)" opacity="0.72">
          {/* Central rocket/spire */}
          <polygon points="75,0 105,270 45,270" fill="url(#memorialStone)" />
          <polygon points="75,18 92,270 58,270" fill="#B89260" fillOpacity="0.45" />
          {/* Colonnade drum */}
          <rect x="20" y="270" width="110" height="24" rx="2" fill="#E8D2AE" />
          <rect x="6" y="294" width="138" height="175" rx="3" fill="url(#memorialStone)" />
          {/* Columns */}
          <g fill="#8C6D46" fillOpacity="0.32">
            <rect x="16" y="304" width="11" height="155" />
            <rect x="35" y="304" width="11" height="155" />
            <rect x="54" y="304" width="11" height="155" />
            <rect x="73" y="304" width="11" height="155" />
            <rect x="92" y="304" width="11" height="155" />
            <rect x="111" y="304" width="11" height="155" />
            <rect x="128" y="304" width="10" height="155" />
          </g>
          {/* Base plinth */}
          <rect x="-24" y="465" width="198" height="45" rx="2" fill="#D5B88E" />
        </g>

        {/* Stylized tropical palm silhouettes framing plaza */}
        <g fill="#15803D" fillOpacity="0.28">
          <path d="M515 620 L520 430 L527 430 L524 620 Z" />
          <path d="M523 432 C490 412, 468 424, 455 440 C480 432, 502 435, 523 432 Z" />
          <path d="M523 432 C495 398, 472 396, 452 406 C478 408, 500 418, 523 432 Z" />
          <path d="M523 432 C552 405, 578 408, 596 426 C570 422, 546 424, 523 432 Z" />
          <path d="M523 432 C555 430, 576 446, 588 465 C564 452, 544 442, 523 432 Z" />
        </g>

        {/* Right side emerald-green architectural swooshes behind card */}
        <path
          d="M1190 0 L1440 0 L1440 820 L1030 820 C1150 610, 1260 320, 1190 0 Z"
          fill="#065F46"
          fillOpacity="0.92"
        />
        <path
          d="M1285 0 L1440 0 L1440 760 C1340 540, 1340 240, 1285 0 Z"
          fill="#16A34A"
          fillOpacity="0.72"
        />

        {/* Sweeping emerald wave across bottom */}
        <path
          d="M0 660 C280 715, 580 570, 920 635 C1150 680, 1320 615, 1440 580 L1440 820 L0 820 Z"
          fill="url(#emeraldWaveBright)"
        />
        <path
          d="M0 705 C320 645, 640 735, 980 680 C1210 645, 1345 690, 1440 665 L1440 820 L0 820 Z"
          fill="url(#emeraldWaveDark)"
        />
      </svg>

      {/* Stylized Angolan flag banner swoosh at bottom-left matching reference */}
      <svg
        viewBox="0 0 380 240"
        className="hidden lg:block absolute bottom-8 left-0 w-72 xl:w-80 drop-shadow-xl"
      >
        <path d="M0 24 C105 56, 200 72, 315 62 L302 148 C195 156, 98 142, 0 112 Z" fill="#CC092F" />
        <path d="M0 112 C98 142, 195 156, 302 148 L290 232 C185 238, 95 224, 0 198 Z" fill="#111827" />
        <g transform="translate(132, 102) rotate(7)">
          <path
            d="M36 4a34 34 0 1 1-30 50"
            fill="none"
            stroke="#FACC15"
            strokeWidth="7.5"
            strokeLinecap="round"
            strokeDasharray="8 6"
          />
          <path
            d="M14 58l36-36m-9-2l12 12"
            stroke="#FACC15"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <polygon
            points="35,17 38,26 47,26 40,32 43,41 35,35 27,41 30,32 23,26 32,26"
            fill="#FACC15"
          />
        </g>
      </svg>
    </div>
  );
}

export function AuthGateScreen({
  hasAdminAccount,
  defaultCompany,
  onSetupAdmin,
  onLogin,
  onResetAdminPassword,
}: AuthGateScreenProps) {
  // Login state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberSession, setRememberSession] = useState(true);

  // Password recovery state
  const [forgotMode, setForgotMode] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoveryNif, setRecoveryNif] = useState('');
  const [recoveryPassword, setRecoveryPassword] = useState('');
  const [recoverySuccess, setRecoverySuccess] = useState('');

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
      const res = await onLogin(identifier, password, rememberSession);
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
      setError('A palavra-passe deve ter pelo menos 6 caracteres.');
      return;
    }
    if (password !== confirmPassword) {
      setError('As palavras-passe digitadas não coincidem.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await onSetupAdmin({
        adminName,
        email: identifier,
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

  const handleRecoverySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setRecoverySuccess('');
    setSubmitting(true);
    try {
      const res = await onResetAdminPassword({
        email: recoveryEmail,
        companyNif: recoveryNif,
        newPassword: recoveryPassword,
      });
      if (!res.ok) {
        setError(res.error || 'Não foi possível redefinir a palavra-passe.');
      } else {
        setRecoverySuccess(
          'Palavra-passe do Administrador redefinida com sucesso! Já pode iniciar sessão.'
        );
        setIdentifier(recoveryEmail);
        setPassword('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between relative overflow-hidden bg-[#DCEEFF]">
      <LuandaScenicBackdrop />

      {/* Main Two-Column Showcase + Floating Login Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-10 py-6 lg:py-8">
        <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* LEFT HERO SHOWCASE */}
          <div className="lg:col-span-6 space-y-5 text-center lg:text-left">
            {/* Brand Lockup */}
            <div className="inline-flex items-center gap-3.5 justify-center lg:justify-start">
              <BaFacturaLogo size={52} />
              <div className="text-left">
                <div className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight leading-none">
                  <span className="text-[#16A34A]">BA</span>{' '}
                  <span className="text-[#0A1E36]">FACTURA</span>
                </div>
                <div className="mt-1 inline-block">
                  <span className="text-sm sm:text-base font-semibold italic text-[#0A1E36]">
                    Facturar é Crescer o Seu Negócio!
                  </span>
                  <svg viewBox="0 0 240 12" className="w-48 sm:w-56 h-2.5 -mt-0.5 text-[#16A34A]" aria-hidden="true">
                    <path
                      d="M4 9 C70 2, 165 2, 236 8"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3.2"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
              </div>
            </div>

            {/* Hero Headline & Subtitle */}
            <div className="space-y-2.5 max-w-xl mx-auto lg:mx-0">
              <h1 className="font-display text-2xl sm:text-3xl lg:text-[34px] font-bold text-[#0A1E36] leading-[1.18] text-balance">
                Solução Completa de Facturação e Gestão Empresarial{' '}
                <span className="text-[#047857]">em Angola</span>
              </h1>
              <p className="text-sm sm:text-[15px] font-medium text-[#1E3A5F] leading-relaxed">
                Organize, Controle e Faça Crescer o seu Negócio com Simplicidade e Segurança.
              </p>
            </div>

            {/* 5 White Pill-Icon Feature Rows (matching the reference left panel) */}
            <div className="hidden lg:flex flex-col gap-2.5 max-w-[295px]">
              {CAPABILITIES.map((cap) => {
                const Icon = cap.icon;
                return (
                  <div
                    key={cap.text}
                    className="flex items-center gap-3 bg-white/95 backdrop-blur-xs border border-white/80 rounded-full pr-5 pl-1.5 py-1.5 shadow-sm"
                  >
                    <span className="w-8 h-8 rounded-full bg-[#15803D] text-white flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="text-sm font-semibold text-[#0A1E36] whitespace-nowrap">
                      {cap.text}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Bottom-Left Script Slogan over Wave */}
            <div className="hidden lg:block pt-8 pl-40 xl:pl-48">
              <div className="inline-block text-center">
                <p className="font-display text-xl xl:text-2xl font-bold italic text-white drop-shadow-sm leading-tight">
                  Juntos pelo
                  <br />
                  Desenvolvimento de Angola!
                </p>
                <svg viewBox="0 0 220 14" className="w-48 h-3 mx-auto -mt-0.5 text-[#FACC15]" aria-hidden="true">
                  <path
                    d="M6 10 C75 2, 148 2, 214 9"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
            </div>
          </div>

          {/* RIGHT FLOATING WHITE LOGIN / SETUP CARD */}
          <div className="lg:col-span-6 w-full max-w-[445px] mx-auto space-y-4">
            <div className="bg-white text-slate-900 border border-white/90 rounded-2xl p-6 sm:p-8 shadow-2xl space-y-5">
              {/* Centered Logo Inside White Card */}
              <div className="flex flex-col items-center text-center">
                <div className="inline-flex items-center gap-2.5">
                  <BaFacturaLogo size={40} />
                  <div className="text-left">
                    <div className="font-display text-2xl font-extrabold tracking-tight leading-none">
                      <span className="text-[#16A34A]">BA</span>{' '}
                      <span className="text-[#0A1E36]">FACTURA</span>
                    </div>
                    <div className="text-[11px] font-semibold italic text-[#0A1E36] mt-0.5">
                      Facturar é Crescer o Seu Negócio!
                    </div>
                  </div>
                </div>

                {/* Flanking Green Lines Section Title */}
                <div className="w-full flex items-center gap-3 mt-5">
                  <div className="flex-1 h-px bg-emerald-600/45" />
                  <h2 className="font-display text-base sm:text-lg font-bold text-[#0A1E36] whitespace-nowrap shrink-0">
                    {!hasAdminAccount
                      ? 'Configuração Inicial'
                      : forgotMode
                      ? 'Recuperar Acesso'
                      : 'Acesse a sua Conta'}
                  </h2>
                  <div className="flex-1 h-px bg-emerald-600/45" />
                </div>
              </div>

              {/* Error / Success Alerts */}
              {error && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-lg">
                  {error}
                </div>
              )}
              {recoverySuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-lg">
                  {recoverySuccess}
                </div>
              )}

              {!hasAdminAccount ? (
                /* FIRST RUN ADMIN SETUP */
                <form onSubmit={handleSetupSubmit} className="space-y-3.5">
                  <p className="text-xs text-slate-500 text-center -mt-2">
                    Configure a conta principal de Administrador para começar a emitir faturas e gerir filiais.
                  </p>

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
                      className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Email de Acesso *
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="email"
                        required
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder="admin@suaempresa.co.ao"
                        className="w-full pl-10 pr-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Palavra-passe *
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Mín. 6 caract."
                        className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Confirmar *
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Repetir senha"
                        className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 space-y-2.5">
                    <div className="text-[11px] font-semibold text-slate-600">
                      Dados Iniciais da Empresa
                    </div>
                    <input
                      type="text"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Denominação Social"
                      className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                    <div className="grid grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={companyNif}
                        onChange={(e) => setCompanyNif(e.target.value)}
                        placeholder="NIF"
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                      <select
                        value={province}
                        onChange={(e) => setProvince(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      >
                        {ANGOLA_PROVINCES.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 px-4 bg-[#15803D] hover:bg-[#166534] disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>
                      {submitting
                        ? 'A configurar acesso...'
                        : 'Criar Administrador e Entrar'}
                    </span>
                  </button>
                </form>
              ) : forgotMode ? (
                /* ADMIN PASSWORD RECOVERY FLOW */
                <form onSubmit={handleRecoverySubmit} className="space-y-3.5">
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Para redefinir a palavra-passe do <strong>Administrador</strong>, confirme o email e o NIF da empresa. Vendedores e gerentes devem solicitar a reposição ao Administrador da empresa.
                  </p>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Email do Administrador *
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="email"
                        required
                        value={recoveryEmail}
                        onChange={(e) => setRecoveryEmail(e.target.value)}
                        placeholder="admin@empresa.co.ao"
                        className="w-full pl-10 pr-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      NIF da Empresa *
                    </label>
                    <input
                      type="text"
                      required
                      value={recoveryNif}
                      onChange={(e) => setRecoveryNif(e.target.value)}
                      placeholder="Ex.: 5417209481"
                      className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Nova Palavra-passe (mín. 6 caract.) *
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={recoveryPassword}
                        onChange={(e) => setRecoveryPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full pl-10 pr-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 px-4 bg-[#15803D] hover:bg-[#166534] disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
                  >
                    {submitting ? 'A verificar...' : 'Redefinir Palavra-passe'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setForgotMode(false);
                      setError('');
                      setRecoverySuccess('');
                    }}
                    className="w-full py-2 text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Voltar para Iniciar Sessão</span>
                  </button>
                </form>
              ) : (
                /* STANDARD LOGIN FORM MATCHING THE REFERENCE IMAGE */
                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div>
                    <div className="relative">
                      <User className="w-4 h-4 text-[#0A1E36] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        required
                        autoComplete="username"
                        aria-label="Utilizador ou Email"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder="Utilizador ou Email"
                        className="w-full pl-10 pr-3.5 py-3 bg-[#F8FAFC] border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 transition-colors"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#0A1E36] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        aria-label="Palavra-passe"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Palavra-passe"
                        className="w-full pl-10 pr-10 py-3 bg-[#F8FAFC] border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
                        aria-label="Mostrar ou ocultar palavra-passe"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs">
                    <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={rememberSession}
                        onChange={(e) => setRememberSession(e.target.checked)}
                        className="w-4 h-4 rounded border-slate-300 text-[#15803D] focus:ring-emerald-600 cursor-pointer"
                      />
                      <span>Manter sessão activa</span>
                    </label>

                    <button
                      type="button"
                      onClick={() => {
                        setForgotMode(true);
                        setError('');
                        setRecoverySuccess('');
                        if (identifier.includes('@')) {
                          setRecoveryEmail(identifier);
                        }
                      }}
                      className="font-medium text-[#15803D] hover:text-[#166534] hover:underline whitespace-nowrap cursor-pointer"
                    >
                      Esqueceu a palavra-passe?
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 px-4 bg-[#15803D] hover:bg-[#166534] disabled:opacity-60 text-white text-sm font-semibold rounded-xl shadow-sm transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>{submitting ? 'A validar acesso...' : 'Entrar'}</span>
                  </button>
                </form>
              )}

              {/* Desktop App Install Action */}
              <div className="pt-1">
                <div className="flex items-center gap-3 mb-3">
                  <div className="flex-1 h-px bg-slate-200" />
                  <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap">
                    Acesso Desktop e Offline
                  </span>
                  <div className="flex-1 h-px bg-slate-200" />
                </div>
                <DesktopInstallButton />
              </div>

              {/* Technical Support Strip inside bottom of Card (matching reference) */}
              <div className="bg-[#ECFDF5] border border-[#BBF7D0] rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-7 h-7 rounded-full bg-white text-[#15803D] flex items-center justify-center shrink-0">
                    <Headphones className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="font-bold text-[#0A1E36] leading-tight">
                      Suporte Técnico
                    </div>
                    <div className="text-[11px] text-slate-600 truncate">
                      Estamos sempre ao seu dispor!
                    </div>
                  </div>
                </div>

                <a
                  href="tel:+244923000000"
                  className="inline-flex items-center gap-1.5 text-right hover:opacity-80 transition-opacity shrink-0"
                >
                  <Phone className="w-3.5 h-3.5 text-[#15803D]" />
                  <div>
                    <div className="font-mono font-bold text-[#0A1E36] tabular-nums leading-tight">
                      +244 923 000 000
                    </div>
                    <div className="text-[10px] text-slate-500 text-right">(Angola)</div>
                  </div>
                </a>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Bottom Dark Navy Trust Footer matching the reference bar */}
      <footer className="relative z-10 bg-[#071A30] text-slate-200 border-t border-white/10 px-4 sm:px-8 py-3">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <AngolaMapOutline className="w-5 h-5 text-slate-300 shrink-0" />
            <span className="font-display font-bold text-white tracking-tight">
              BA FACTURA
            </span>
            <span className="text-slate-500" aria-hidden="true">
              |
            </span>
            <span className="text-slate-300">Feito em Angola, para Angola.</span>
          </div>

          <div className="flex items-center gap-4 ml-auto">
            <span className="inline-flex items-center gap-1.5 text-slate-200">
              <ShieldCheck className="w-4 h-4 text-slate-300" />
              <span>Segurança em Primeiro Lugar</span>
            </span>
            <span className="text-slate-500 hidden sm:inline" aria-hidden="true">
              |
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-white">
              <AngolaFlagBadge className="w-5 h-3.5 rounded-[2px] overflow-hidden shrink-0" />
              <span>Angola</span>
            </span>
          </div>
        </div>
      </footer>

      <OfflineIndicator />
    </div>
  );
}
