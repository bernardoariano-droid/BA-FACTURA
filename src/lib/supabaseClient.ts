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
