import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

let supabaseInstance: SupabaseClient | null = null;

if (isSupabaseConfigured) {
  try {
    supabaseInstance = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  } catch (err) {
    console.error('Supabase initialization failed:', err);
  }
}

export const supabase = supabaseInstance;

export function formatSupabaseAuthError(err: unknown): string {
  const raw =
    typeof err === 'object' && err !== null && 'message' in err
      ? String((err as { message?: unknown }).message || '')
      : typeof err === 'string'
        ? err
        : '';

  const lower = raw.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'Invalid email or password. Double-check your credentials and try again.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Email confirmation required: please check your inbox and click the confirmation link before signing in.';
  }
  if (lower.includes('password should be at least') || lower.includes('at least 6 characters')) {
    return 'Password must be at least 6 characters long.';
  }
  if (lower.includes('user already registered') || lower.includes('already been registered')) {
    return 'An account with this email already exists. Switch to Sign In to continue.';
  }
  if (lower.includes('unable to validate email') || lower.includes('invalid email')) {
    return 'Please enter a valid email address.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  return raw || 'Authentication could not be completed. Please try again.';
}

export type SupabaseOAuthProvider = 'google' | 'github';

export async function startSupabaseOAuth(
  provider: SupabaseOAuthProvider,
  options: { skipBrowserRedirect?: boolean } = {}
): Promise<{ url?: string; error?: string }> {
  if (!supabase) {
    return { error: 'Supabase authentication is not configured.' };
  }

  const redirectTo =
    typeof window !== 'undefined' ? window.location.origin : undefined;

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo,
      skipBrowserRedirect: options.skipBrowserRedirect,
    },
  });

  if (error) {
    return { error: formatSupabaseAuthError(error) };
  }

  return { url: data?.url };
}

