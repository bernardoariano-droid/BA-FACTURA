import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Normalizes a Supabase URL so project root URLs (`https://<ref>.supabase.co`),
 * REST URLs (`https://<ref>.supabase.co/rest/v1/` or `/rest/v1/.`), protocol-relative
 * URLs (`//<ref>.supabase.co/...`), and bare hostnames work reliably with @supabase/supabase-js.
 */
export function normalizeSupabaseUrl(rawUrl?: string): string {
  if (!rawUrl) return '';
  let cleaned = rawUrl
    .trim()
    .replace(/^['"]+|['"]+$/g, '')
    .trim()
    .replace(/[.,;]+$/g, '')
    .trim();
  if (!cleaned) return '';

  if (cleaned.startsWith('//')) {
    cleaned = `https:${cleaned}`;
  } else if (!/^https?:\/\//i.test(cleaned)) {
    cleaned = `https://${cleaned}`;
  }

  cleaned = cleaned
    .replace(/\/(rest|auth|realtime|storage)\/v\d+.*$/i, '')
    .replace(/[./\s]+$/, '');

  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    const cleanHost = parsed.host.replace(/\.+$/, '');
    if (!cleanHost) return '';

    // Hosted Supabase projects always use the bare origin without path segments
    if (/\.supabase\.(co|in|net)$/i.test(parsed.hostname.replace(/\.+$/, ''))) {
      return `${parsed.protocol}//${cleanHost}`;
    }

    const cleanPath = parsed.pathname
      .replace(/\/(rest|auth|realtime|storage)\/v\d+.*$/i, '')
      .replace(/\/+$/, '');
    return `${parsed.protocol}//${cleanHost}${cleanPath}`;
  } catch {
    return '';
  }
}

const rawSupabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const rawSupabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const SUPABASE_PROJECT_URL = normalizeSupabaseUrl(rawSupabaseUrl);
const SUPABASE_PUBLISHABLE_KEY = (rawSupabaseAnonKey || '')
  .trim()
  .replace(/^['"]+|['"]+$/g, '');

export const isSupabaseConfigured = Boolean(
  SUPABASE_PROJECT_URL && SUPABASE_PUBLISHABLE_KEY
);

function createSafeBrowserStorage() {
  const memoryFallback = new Map<string, string>();
  const getLocalStorage = (): Storage | null => {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return null;
      const testKey = '__ba_factura_storage_test__';
      window.localStorage.setItem(testKey, '1');
      window.localStorage.removeItem(testKey);
      return window.localStorage;
    } catch {
      return null;
    }
  };

  return {
    getItem: (key: string): string | null => {
      const storage = getLocalStorage();
      if (storage) {
        try {
          return storage.getItem(key);
        } catch {
          return memoryFallback.get(key) ?? null;
        }
      }
      return memoryFallback.get(key) ?? null;
    },
    setItem: (key: string, value: string): void => {
      const storage = getLocalStorage();
      if (storage) {
        try {
          storage.setItem(key, value);
          return;
        } catch {
          // Fall back to in-memory storage on quota/privacy error
        }
      }
      memoryFallback.set(key, value);
    },
    removeItem: (key: string): void => {
      const storage = getLocalStorage();
      if (storage) {
        try {
          storage.removeItem(key);
        } catch {
          // Ignore storage error
        }
      }
      memoryFallback.delete(key);
    },
  };
}

let clientInstance: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  if (!clientInstance) {
    try {
      clientInstance = createClient(SUPABASE_PROJECT_URL, SUPABASE_PUBLISHABLE_KEY, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          storageKey: 'ba_factura_supabase_auth',
          storage: createSafeBrowserStorage(),
        },
        realtime: {
          params: {
            eventsPerSecond: 10,
          },
        },
      });
    } catch {
      return null;
    }
  }
  return clientInstance;
}

export const supabase = getSupabaseClient();

export interface ProvisionCompanyAdminParams {
  adminName: string;
  adminEmail: string;
  adminPassword: string;
  adminPhone?: string;
  company: {
    id: string;
    name: string;
    nif: string;
    taxRegime: string;
    province: string;
    municipality: string;
    address: string;
    phone: string;
    email: string;
    conservatoria?: string;
    matricula?: string;
    capitalSocial?: string;
    bankName?: string;
    iban?: string;
    invoiceSeries?: string;
    defaultPaymentDays?: number;
    defaultNotes?: string;
  };
}

export interface ProvisionCompanyAdminResult {
  ok: boolean;
  authUserId?: string;
  needsEmailConfirmation?: boolean;
  error?: string;
}

/**
 * Provisions a real Supabase Auth account (email + password) for a Company Administrator
 * associated with a specific company, using an isolated non-persistent client so the
 * currently logged-in Super Administrator session is never overwritten or signed out.
 */
export async function provisionCompanyAdminAuthAccount(
  params: ProvisionCompanyAdminParams
): Promise<ProvisionCompanyAdminResult> {
  if (!isSupabaseConfigured || !SUPABASE_PROJECT_URL || !SUPABASE_PUBLISHABLE_KEY) {
    return {
      ok: false,
      error: 'Ligação ao Supabase não configurada.',
    };
  }

  const cleanEmail = params.adminEmail.trim().toLowerCase();
  const cleanName = params.adminName.trim();
  const cleanPassword = params.adminPassword;

  if (!cleanName) {
    return { ok: false, error: 'Indique o nome completo do Administrador da empresa.' };
  }
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { ok: false, error: 'Indique um endereço de email válido para o Administrador.' };
  }
  if (!cleanPassword || cleanPassword.length < 6) {
    return {
      ok: false,
      error: 'A palavra-passe do Administrador deve ter pelo menos 6 caracteres.',
    };
  }

  try {
    const ephemeralClient = createClient(SUPABASE_PROJECT_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
        storage: {
          getItem: () => null,
          setItem: () => {},
          removeItem: () => {},
        },
      },
    });

    const { data, error } = await ephemeralClient.auth.signUp({
      email: cleanEmail,
      password: cleanPassword,
      options: {
        emailRedirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
        data: {
          full_name: cleanName,
          role: 'ADMIN',
          phone: (params.adminPhone || '').trim(),
          assigned_company_id: params.company.id,
          company_name: params.company.name.trim(),
          company_nif: params.company.nif.trim(),
          company_tax_regime: params.company.taxRegime,
          company_province: params.company.province || 'Luanda',
          company_municipality: params.company.municipality || params.company.province || 'Luanda',
          company_address: params.company.address || '',
          company_phone: params.company.phone || '',
          company_email: params.company.email || cleanEmail,
          company_conservatoria: params.company.conservatoria || '',
          company_matricula: params.company.matricula || '',
          company_capital_social: params.company.capitalSocial || '',
          company_bank_name: params.company.bankName || '',
          company_iban: params.company.iban || '',
          company_invoice_series: params.company.invoiceSeries || String(new Date().getFullYear()),
          company_default_payment_days: params.company.defaultPaymentDays ?? 15,
          company_default_notes: params.company.defaultNotes || '',
        },
      },
    });

    // Ensure no ephemeral token lingers in memory
    await ephemeralClient.auth.signOut().catch(() => {});

    if (error) {
      return { ok: false, error: translateSupabaseError(error) };
    }

    // Supabase returns an empty identities array when email already exists and confirmation is enabled
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return {
        ok: false,
        error: 'Já existe uma conta registada com este endereço de email.',
      };
    }

    return {
      ok: true,
      authUserId: data.user?.id,
      needsEmailConfirmation: Boolean(data.user && !data.session),
    };
  } catch (err) {
    return {
      ok: false,
      error: translateSupabaseError(err),
    };
  }
}

/**
 * Translates common Supabase Auth & PostgREST error messages into clear Angolan Portuguese.
 */
export function translateSupabaseError(error: unknown): string {
  const message =
    typeof error === 'string'
      ? error
      : error && typeof error === 'object' && 'message' in error
      ? String((error as { message: unknown }).message)
      : 'Ocorreu um erro inesperado ao comunicar com o servidor.';

  const lower = message.toLowerCase();

  if (lower.includes('invalid login credentials')) {
    return 'Email ou palavra-passe incorrectos. Verifique os seus dados e tente novamente.';
  }
  if (lower.includes('email not confirmed')) {
    return 'O seu email ainda não foi confirmado. Verifique a sua caixa de entrada e clique no link de confirmação.';
  }
  if (lower.includes('user already registered') || lower.includes('already been registered')) {
    return 'Já existe uma conta registada com este endereço de email.';
  }
  if (lower.includes('password should be at least')) {
    return 'A palavra-passe deve conter pelo menos 6 caracteres.';
  }
  if (lower.includes('unable to validate email address') || lower.includes('invalid email')) {
    return 'Indique um endereço de email válido.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Demasiadas tentativas seguidas. Aguarde alguns instantes antes de tentar novamente.';
  }
  if (lower.includes('row-level security') || lower.includes('permission denied')) {
    return 'Operação bloqueada pelas regras de segurança (RLS). Inicie sessão com uma conta autorizada.';
  }
  if (lower.includes('failed to fetch') || lower.includes('networkerror')) {
    return 'Sem ligação à Internet ou servidor Supabase temporariamente indisponível.';
  }
  if (
    lower.includes('could not find the table') ||
    lower.includes('does not exist') ||
    lower.includes('schema cache')
  ) {
    return 'As tabelas do BA FACTURA ainda não foram criadas no Supabase. Execute o script SQL em Configurações.';
  }

  return message;
}
