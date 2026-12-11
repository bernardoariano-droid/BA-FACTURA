import {
  ArrowLeft,
  Building2,
  CheckCircle2,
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
  UserPlus,
} from 'lucide-react';
import { useState } from 'react';
import {
  ANGOLA_PROVINCES,
  isSuperAdminEmail,
  SUPER_ADMIN_EMAIL,
} from '../data/angolaConstants';
import { isSupabaseConfigured } from '../lib/supabaseClient';
import type { CompanyProfile } from '../types/billing';
import { DesktopInstallButton, OfflineIndicator } from './DesktopControls';
import { BaFacturaLogo } from './Sidebar';

interface AuthGateScreenProps {
  defaultCompany: CompanyProfile;
  passwordRecoveryMode: boolean;
  onLogin: (
    identifier: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onRegister: (params: {
    adminName: string;
    email: string;
    password: string;
    companyName?: string;
    companyNif?: string;
    province?: string;
  }) => Promise<{
    ok: boolean;
    needsEmailConfirmation?: boolean;
    error?: string;
  }>;
  onRequestPasswordReset: (
    email: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onCompletePasswordRecovery: (
    newPassword: string
  ) => Promise<{ ok: boolean; error?: string }>;
}

type AuthScreenMode = 'login' | 'register' | 'forgot';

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
      <polygon
        points="18,8.7 18.5,10 19.8,10 18.8,10.8 19.2,12 18,11.2 16.8,12 17.2,10.8 16.2,10 17.5,10"
        fill="#FACC15"
      />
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
      {/* Luminous pearl-white & soft rose-porcelain backdrop */}
      <div className="absolute inset-0 bg-gradient-to-br from-[#FFFFFF] via-[#FAF4F6] to-[#F3E1E7]" />
      <div className="absolute inset-0 bg-gradient-to-r from-white/85 via-white/40 to-transparent" />

      {/* Subtle architectural Luanda Memorial & skyline silhouette with deep wine waves */}
      <svg
        viewBox="0 0 1440 820"
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-0 w-full h-full opacity-95"
      >
        <defs>
          <linearGradient id="skyGlowWine" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.92" />
            <stop offset="55%" stopColor="#FAF1F4" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#E6C2CD" stopOpacity="0.28" />
          </linearGradient>
          <linearGradient id="memorialStoneWine" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#EFE2E6" />
            <stop offset="100%" stopColor="#D7BCC5" />
          </linearGradient>
          <linearGradient id="wineWaveDark" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#380715" />
            <stop offset="50%" stopColor="#4A0B1D" />
            <stop offset="100%" stopColor="#320512" />
          </linearGradient>
          <linearGradient id="wineWaveBright" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#6B122B" stopOpacity="0.94" />
            <stop offset="100%" stopColor="#881637" stopOpacity="0.96" />
          </linearGradient>
        </defs>

        <rect width="1440" height="820" fill="url(#skyGlowWine)" />

        {/* Soft luminous clouds */}
        <ellipse cx="420" cy="140" rx="220" ry="44" fill="#FFFFFF" fillOpacity="0.8" />
        <ellipse cx="640" cy="190" rx="180" ry="34" fill="#FFFFFF" fillOpacity="0.65" />
        <ellipse cx="960" cy="120" rx="240" ry="48" fill="#FFFFFF" fillOpacity="0.55" />

        {/* Distant Luanda Bay skyline towers in subtle wine-stone */}
        <g fill="#C49BA8" fillOpacity="0.28">
          <rect x="495" y="250" width="46" height="320" rx="3" />
          <rect x="550" y="310" width="38" height="260" rx="2" />
          <rect x="598" y="220" width="54" height="350" rx="3" />
          <rect x="740" y="280" width="48" height="290" rx="2" />
          <rect x="795" y="340" width="42" height="230" rx="2" />
        </g>

        {/* Agostinho Neto Memorial Monument silhouette (Luanda landmark) */}
        <g transform="translate(615, 75)" opacity="0.62">
          <polygon points="75,0 105,270 45,270" fill="url(#memorialStoneWine)" />
          <polygon points="75,18 92,270 58,270" fill="#A67A89" fillOpacity="0.35" />
          <rect x="20" y="270" width="110" height="24" rx="2" fill="#E6D2D8" />
          <rect x="6" y="294" width="138" height="175" rx="3" fill="url(#memorialStoneWine)" />
          <g fill="#7A4557" fillOpacity="0.24">
            <rect x="16" y="304" width="11" height="155" />
            <rect x="35" y="304" width="11" height="155" />
            <rect x="54" y="304" width="11" height="155" />
            <rect x="73" y="304" width="11" height="155" />
            <rect x="92" y="304" width="11" height="155" />
            <rect x="111" y="304" width="11" height="155" />
            <rect x="128" y="304" width="10" height="155" />
          </g>
          <rect x="-24" y="465" width="198" height="45" rx="2" fill="#D4B7C0" />
        </g>

        {/* Stylized tropical palm silhouettes framing plaza */}
        <g fill="#6B122B" fillOpacity="0.16">
          <path d="M515 620 L520 430 L527 430 L524 620 Z" />
          <path d="M523 432 C490 412, 468 424, 455 440 C480 432, 502 435, 523 432 Z" />
          <path d="M523 432 C495 398, 472 396, 452 406 C478 408, 500 418, 523 432 Z" />
          <path d="M523 432 C552 405, 578 408, 596 426 C570 422, 546 424, 523 432 Z" />
          <path d="M523 432 C555 430, 576 446, 588 465 C564 452, 544 442, 523 432 Z" />
        </g>

        {/* Right side deep wine architectural swooshes behind card */}
        <path
          d="M1185 0 L1440 0 L1440 820 L1025 820 C1145 610, 1255 320, 1185 0 Z"
          fill="#4A0B1D"
          fillOpacity="0.94"
        />
        <path
          d="M1285 0 L1440 0 L1440 760 C1340 540, 1340 240, 1285 0 Z"
          fill="#881637"
          fillOpacity="0.65"
        />

        {/* Sweeping deep wine wave across bottom */}
        <path
          d="M0 660 C280 715, 580 570, 920 635 C1150 680, 1320 615, 1440 580 L1440 820 L0 820 Z"
          fill="url(#wineWaveBright)"
        />
        <path
          d="M0 705 C320 645, 640 735, 980 680 C1210 645, 1345 690, 1440 665 L1440 820 L0 820 Z"
          fill="url(#wineWaveDark)"
        />
      </svg>

      {/* Stylized Angolan flag banner swoosh at bottom-left */}
      <svg
        viewBox="0 0 380 240"
        className="hidden lg:block absolute bottom-8 left-0 w-72 xl:w-80 drop-shadow-xl"
      >
        <path d="M0 24 C105 56, 200 72, 315 62 L302 148 C195 156, 98 142, 0 112 Z" fill="#A61430" />
        <path d="M0 112 C98 142, 195 156, 302 148 L290 232 C185 238, 95 224, 0 198 Z" fill="#181214" />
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
  defaultCompany,
  passwordRecoveryMode,
  onLogin,
  onRegister,
  onRequestPasswordReset,
  onCompletePasswordRecovery,
}: AuthGateScreenProps) {
  const [mode, setMode] = useState<AuthScreenMode>('login');

  // Login / shared email & password state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Registration fields
  const [adminName, setAdminName] = useState('');
  const [companyName, setCompanyName] = useState(defaultCompany.name);
  const [companyNif, setCompanyNif] = useState(defaultCompany.nif);
  const [province, setProvince] = useState(defaultCompany.province || 'Luanda');
  const [registrationNotice, setRegistrationNotice] = useState('');

  // Password reset / recovery state
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const resetMessages = () => {
    setError('');
    setSuccessMessage('');
    setRegistrationNotice('');
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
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

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    if (!adminName.trim()) {
      setError('Indique o seu nome completo.');
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Indique um endereço de email válido.');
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
      const res = await onRegister({
        adminName,
        email,
        password,
        companyName,
        companyNif,
        province,
      });
      if (!res.ok) {
        setError(res.error || 'Erro ao criar a conta.');
      } else if (res.needsEmailConfirmation) {
        setRegistrationNotice(
          `Conta criada para ${email.trim().toLowerCase()}! Enviámos um link de confirmação para o seu email. Confirme a sua caixa de entrada (ou spam) antes de iniciar sessão.`
        );
        setPassword('');
        setConfirmPassword('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    setSubmitting(true);
    try {
      const res = await onRequestPasswordReset(recoveryEmail);
      if (!res.ok) {
        setError(res.error || 'Não foi possível enviar o email de recuperação.');
      } else {
        setSuccessMessage(
          `Enviámos instruções de recuperação para ${recoveryEmail.trim().toLowerCase()}. Abra o link recebido no seu email para definir uma nova palavra-passe.`
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteRecoverySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    if (newPassword.length < 6) {
      setError('A nova palavra-passe deve ter pelo menos 6 caracteres.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError('As palavras-passe digitadas não coincidem.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await onCompletePasswordRecovery(newPassword);
      if (!res.ok) {
        setError(res.error || 'Não foi possível actualizar a palavra-passe.');
      } else {
        setSuccessMessage('Palavra-passe actualizada com sucesso!');
        setNewPassword('');
        setConfirmNewPassword('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const cardTitle = passwordRecoveryMode
    ? 'Nova Palavra-passe'
    : mode === 'register'
    ? 'Criar Nova Conta'
    : mode === 'forgot'
    ? 'Recuperar Acesso'
    : 'Acesse a sua Conta';

  return (
    <div className="min-h-screen flex flex-col justify-between relative overflow-x-clip bg-[#FAF4F6]">
      <LuandaScenicBackdrop />

      {/* Main Two-Column Showcase + Floating Login Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-10 py-6 sm:py-8">
        <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-10 items-center">
          {/* LEFT HERO SHOWCASE */}
          <div className="lg:col-span-6 space-y-4 sm:space-y-5 text-center lg:text-left">
            <div className="inline-flex items-center gap-3 justify-center lg:justify-start">
              <BaFacturaLogo size={48} />
              <div className="text-left">
                <div className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight leading-none">
                  <span className="text-[#6B122B]">BA</span>{' '}
                  <span className="text-[#1F1216]">FACTURA</span>
                </div>
                <div className="mt-1 inline-block">
                  <span className="text-xs sm:text-base font-semibold italic text-[#4A0B1D]">
                    Facturar é Crescer o Seu Negócio!
                  </span>
                  <svg
                    viewBox="0 0 240 12"
                    className="w-40 sm:w-56 h-2.5 -mt-0.5 text-[#881637]"
                    aria-hidden="true"
                  >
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

            <div className="space-y-2 max-w-xl mx-auto lg:mx-0">
              <h1 className="font-display text-xl sm:text-3xl lg:text-[34px] font-bold text-[#1F1216] leading-[1.18] text-balance">
                Solução Completa de Facturação e Gestão Empresarial{' '}
                <span className="text-[#6B122B]">em Angola</span>
              </h1>
              <p className="text-xs sm:text-[15px] font-medium text-[#5B3D46] leading-relaxed">
                Organize, Controle e Faça Crescer o seu Negócio com Simplicidade, Segurança na Nuvem e Sincronização em Tempo Real.
              </p>
            </div>

            <div className="hidden lg:flex flex-col gap-2.5 max-w-[300px]">
              {CAPABILITIES.map((cap) => {
                const Icon = cap.icon;
                return (
                  <div
                    key={cap.text}
                    className="flex items-center gap-3 bg-white/95 backdrop-blur-xs border border-[#EADEE2] rounded-xl pr-4 pl-2 py-2 shadow-xs"
                  >
                    <span className="w-8 h-8 rounded-lg bg-[#6B122B] text-white flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="text-sm font-semibold text-[#1F1216] whitespace-nowrap">
                      {cap.text}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="hidden lg:block pt-8 pl-40 xl:pl-48">
              <div className="inline-block text-center">
                <p className="font-display text-xl xl:text-2xl font-bold italic text-white drop-shadow-sm leading-tight">
                  Juntos pelo
                  <br />
                  Desenvolvimento de Angola!
                </p>
                <svg
                  viewBox="0 0 220 14"
                  className="w-48 h-3 mx-auto -mt-0.5 text-[#F3B6C6]"
                  aria-hidden="true"
                >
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

          {/* RIGHT FLOATING WHITE LOGIN / REGISTER / RECOVERY CARD */}
          <div className="lg:col-span-6 w-full max-w-[445px] mx-auto space-y-4">
            <div className="bg-white text-[#1F1216] border border-[#EADEE2] rounded-2xl p-5 sm:p-8 shadow-[0_20px_50px_rgba(74,11,29,0.12)] space-y-5">
              {/* Centered Logo Inside White Card */}
              <div className="flex flex-col items-center text-center">
                <div className="inline-flex items-center gap-2.5">
                  <BaFacturaLogo size={38} />
                  <div className="text-left">
                    <div className="font-display text-2xl font-extrabold tracking-tight leading-none">
                      <span className="text-[#6B122B]">BA</span>{' '}
                      <span className="text-[#1F1216]">FACTURA</span>
                    </div>
                    <div className="text-[11px] font-semibold italic text-[#6B122B] mt-0.5">
                      Facturar é Crescer o Seu Negócio!
                    </div>
                  </div>
                </div>

                {/* Flanking Wine Lines Section Title */}
                <div className="w-full flex items-center gap-3 mt-5">
                  <div className="flex-1 h-px bg-[#6B122B]/30" />
                  <h2 className="font-display text-base sm:text-lg font-bold text-[#1F1216] whitespace-nowrap shrink-0">
                    {cardTitle}
                  </h2>
                  <div className="flex-1 h-px bg-[#6B122B]/30" />
                </div>
              </div>

              {/* Alerts */}
              {!isSupabaseConfigured && (
                <div
                  role="alert"
                  className="p-3 bg-amber-50 border border-amber-200 text-amber-900 text-xs rounded-lg leading-relaxed"
                >
                  <strong className="font-semibold">Ligação Supabase por configurar neste domínio:</strong>{' '}
                  adicione as variáveis <span className="font-mono">VITE_SUPABASE_URL</span> e{' '}
                  <span className="font-mono">VITE_SUPABASE_ANON_KEY</span> nas definições do projecto (Vercel) e faça um novo deploy.
                </div>
              )}
              {error && (
                <div
                  role="alert"
                  className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-lg leading-relaxed"
                >
                  {error}
                </div>
              )}
              {successMessage && (
                <div
                  role="status"
                  className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-lg leading-relaxed flex items-start gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
                  <span>{successMessage}</span>
                </div>
              )}
              {registrationNotice && (
                <div
                  role="status"
                  className="p-3.5 bg-[#FDF2F5] border border-[#E8C5D0] text-[#4A0B1D] text-xs rounded-xl space-y-2.5 leading-relaxed"
                >
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#6B122B]" />
                    <span>{registrationNotice}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      resetMessages();
                      setMode('login');
                    }}
                    className="w-full py-2 px-3 bg-[#6B122B] hover:bg-[#881637] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    Ir para Iniciar Sessão
                  </button>
                </div>
              )}

              {passwordRecoveryMode ? (
                /* SET NEW PASSWORD AFTER EMAIL RECOVERY LINK */
                <form onSubmit={handleCompleteRecoverySubmit} className="space-y-3.5">
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Defina abaixo a sua nova palavra-passe segura para aceder à sua conta BA FACTURA.
                  </p>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Nova Palavra-passe (mín. 6 caracteres) *
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-[#6B122B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Nova palavra-passe"
                        className="w-full pl-10 pr-10 py-2.5 bg-[#FAF7F8] border border-[#EADEE2] rounded-xl text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#6B122B] focus:border-[#6B122B]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-[#6B122B] cursor-pointer"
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

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Confirmar Nova Palavra-passe *
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#6B122B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        placeholder="Repetir nova palavra-passe"
                        className="w-full pl-10 pr-3.5 py-2.5 bg-[#FAF7F8] border border-[#EADEE2] rounded-xl text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#6B122B] focus:border-[#6B122B]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full min-h-[44px] py-3 px-4 bg-[#6B122B] hover:bg-[#881637] disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
                  >
                    {submitting ? 'A guardar palavra-passe...' : 'Guardar Nova Palavra-passe'}
                  </button>
                </form>
              ) : mode === 'register' ? (
                /* CREATE NEW ACCOUNT VIA SUPABASE AUTH */
                <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
                  <p className="text-xs text-slate-500 text-center -mt-1">
                    Registe a sua conta segura para sincronizar faturas, stock e finanças em todos os dispositivos.
                  </p>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Nome Completo *
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-[#6B122B]/70 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        required
                        autoComplete="name"
                        value={adminName}
                        onChange={(e) => setAdminName(e.target.value)}
                        placeholder="Ex.: Bernardo Ariano"
                        className="w-full pl-10 pr-3.5 py-2.5 bg-[#FAF7F8] border border-[#EADEE2] rounded-xl text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#6B122B] focus:border-[#6B122B]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Email de Acesso *
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#6B122B]/70 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="admin@suaempresa.co.ao"
                        className="w-full pl-10 pr-3.5 py-2.5 bg-[#FAF7F8] border border-[#EADEE2] rounded-xl text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#6B122B] focus:border-[#6B122B]"
                      />
                    </div>
                    {isSuperAdminEmail(email) && (
                      <div className="mt-1.5 px-2.5 py-1.5 bg-[#FDF2F5] border border-[#E8C5D0] rounded-lg text-[11px] font-medium text-[#6B122B] flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#6B122B] shrink-0" />
                        <span>
                          Conta reconhecida como Super Administrador (permissão exclusiva para cadastrar empresas).
                        </span>
                      </div>
                    )}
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
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Mín. 6 caract."
                        className="w-full px-3.5 py-2.5 bg-[#FAF7F8] border border-[#EADEE2] rounded-xl text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#6B122B] focus:border-[#6B122B]"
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
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Repetir senha"
                        className="w-full px-3.5 py-2.5 bg-[#FAF7F8] border border-[#EADEE2] rounded-xl text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#6B122B] focus:border-[#6B122B]"
                      />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[#F2E7EB] space-y-2.5">
                    <div className="text-[11px] font-semibold text-slate-600">
                      Dados Iniciais da Empresa (Opcional)
                    </div>
                    <input
                      type="text"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Denominação Social"
                      className="w-full px-3.5 py-2 bg-[#FAF7F8] border border-[#EADEE2] rounded-xl text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#6B122B] focus:border-[#6B122B]"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={companyNif}
                        onChange={(e) => setCompanyNif(e.target.value)}
                        placeholder="NIF"
                        className="w-full px-3 py-2 bg-[#FAF7F8] border border-[#EADEE2] rounded-xl text-sm font-mono focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#6B122B] focus:border-[#6B122B]"
                      />
                      <select
                        value={province}
                        onChange={(e) => setProvince(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-[#EADEE2] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#6B122B] focus:border-[#6B122B]"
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
                    className="w-full min-h-[44px] py-3 px-4 bg-[#6B122B] hover:bg-[#881637] disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>
                      {submitting ? 'A criar conta...' : 'Criar Conta'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      resetMessages();
                      setMode('login');
                    }}
                    className="w-full py-1.5 text-xs font-medium text-slate-600 hover:text-[#6B122B] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Já tem conta? Iniciar Sessão</span>
                  </button>
                </form>
              ) : mode === 'forgot' ? (
                /* PASSWORD RECOVERY EMAIL FLOW */
                <form onSubmit={handleForgotSubmit} className="space-y-3.5">
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Indique o endereço de email associado à sua conta. Enviaremos um link seguro para redefinir a sua palavra-passe.
                  </p>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Email da Conta *
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#6B122B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="email"
                        required
                        autoComplete="email"
                        value={recoveryEmail}
                        onChange={(e) => setRecoveryEmail(e.target.value)}
                        placeholder="admin@empresa.co.ao"
                        className="w-full pl-10 pr-3.5 py-2.5 bg-[#FAF7F8] border border-[#EADEE2] rounded-xl text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#6B122B] focus:border-[#6B122B]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full min-h-[44px] py-3 px-4 bg-[#6B122B] hover:bg-[#881637] disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
                  >
                    {submitting
                      ? 'A enviar link de recuperação...'
                      : 'Enviar Link de Recuperação'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      resetMessages();
                      setMode('login');
                    }}
                    className="w-full py-1.5 text-xs font-medium text-slate-600 hover:text-[#6B122B] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Voltar para Iniciar Sessão</span>
                  </button>
                </form>
              ) : (
                /* STANDARD LOGIN FORM */
                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div>
                    <div className="relative">
                      <User className="w-4 h-4 text-[#6B122B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="email"
                        required
                        autoComplete="email"
                        aria-label="Email de Acesso"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Email de Acesso"
                        className="w-full pl-10 pr-3.5 py-3 bg-[#FAF7F8] border border-[#EADEE2] rounded-xl text-sm text-[#1F1216] placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#6B122B] focus:border-[#6B122B] transition-colors"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#6B122B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        aria-label="Palavra-passe"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Palavra-passe"
                        className="w-full pl-10 pr-10 py-3 bg-[#FAF7F8] border border-[#EADEE2] rounded-xl text-sm text-[#1F1216] placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#6B122B] focus:border-[#6B122B] transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-[#6B122B] cursor-pointer"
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

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-slate-600">
                      <ShieldCheck className="w-4 h-4 text-[#6B122B]" />
                      <span>Sessão encriptada</span>
                    </span>

                    <button
                      type="button"
                      onClick={() => {
                        resetMessages();
                        if (email.includes('@')) {
                          setRecoveryEmail(email);
                        }
                        setMode('forgot');
                      }}
                      className="font-semibold text-[#6B122B] hover:text-[#881637] hover:underline whitespace-nowrap cursor-pointer"
                    >
                      Esqueceu a palavra-passe?
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full min-h-[44px] py-3 px-4 bg-[#6B122B] hover:bg-[#881637] disabled:opacity-60 text-white text-sm font-semibold rounded-xl shadow-sm transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>{submitting ? 'A validar acesso...' : 'Entrar'}</span>
                  </button>

                  <div className="text-center pt-1 space-y-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        resetMessages();
                        setMode('register');
                      }}
                      className="text-xs font-semibold text-[#1F1216] hover:text-[#6B122B] transition-colors cursor-pointer block w-full"
                    >
                      Ainda não tem conta?{' '}
                      <span className="text-[#6B122B] underline underline-offset-2">
                        Criar Conta Gratuita
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        resetMessages();
                        setAdminName('Bernardo Ariano');
                        setEmail(SUPER_ADMIN_EMAIL);
                        setMode('register');
                      }}
                      className="text-[11px] font-medium text-slate-500 hover:text-[#6B122B] transition-colors cursor-pointer inline-flex items-center gap-1"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-[#6B122B] shrink-0" />
                      <span>Primeiro acesso do Super Administrador ({SUPER_ADMIN_EMAIL})</span>
                    </button>
                  </div>
                </form>
              )}

              {/* Desktop App Install Action */}
              <div className="pt-1">
                <div className="flex items-center gap-3 mb-3">
                  <div className="flex-1 h-px bg-[#EADEE2]" />
                  <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap">
                    Acesso Desktop e Offline
                  </span>
                  <div className="flex-1 h-px bg-[#EADEE2]" />
                </div>
                <DesktopInstallButton />
              </div>

              {/* Technical Support Strip inside bottom of Card */}
              <div className="bg-[#FDF2F5] border border-[#EBD0D9] rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-7 h-7 rounded-full bg-white text-[#6B122B] border border-[#EBD0D9] flex items-center justify-center shrink-0">
                    <Headphones className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="font-bold text-[#1F1216] leading-tight">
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
                  <Phone className="w-3.5 h-3.5 text-[#6B122B]" />
                  <div>
                    <div className="font-mono font-bold text-[#1F1216] tabular-nums leading-tight">
                      +244 923 000 000
                    </div>
                    <div className="text-[10px] text-slate-500 text-right">
                      (Angola)
                    </div>
                  </div>
                </a>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Bottom Deep Wine Trust Footer */}
      <footer className="relative z-10 bg-[#380715] text-rose-100 border-t border-white/10 px-4 sm:px-8 py-3">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <AngolaMapOutline className="w-5 h-5 text-[#F3B6C6] shrink-0" />
            <span className="font-display font-bold text-white tracking-tight">
              BA FACTURA
            </span>
            <span className="text-rose-300/40" aria-hidden="true">
              |
            </span>
            <span className="text-rose-100/85">Feito em Angola, para Angola.</span>
          </div>

          <div className="flex items-center gap-4 ml-auto">
            <span className="inline-flex items-center gap-1.5 text-rose-100/90">
              <ShieldCheck className="w-4 h-4 text-[#F3B6C6]" />
              <span>Segurança em Primeiro Lugar</span>
            </span>
            <span className="text-rose-300/40 hidden sm:inline" aria-hidden="true">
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
