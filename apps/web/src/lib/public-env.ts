export interface PublicSupabaseEnv {
  url: string;
  anonKey: string;
}

/**
 * Resolves ONLY public Supabase browser credentials (URL + anon/publishable key).
 * Never reads SUPABASE_SERVICE_ROLE_KEY and refuses any key prefixed with `sb_secret_`.
 */
export function resolvePublicSupabaseEnv(
  env: Record<string, string | undefined>,
): PublicSupabaseEnv {
  const pick = (...keys: string[]): string => {
    for (const key of keys) {
      const value = (env[key] ?? '').trim();
      if (value) return value;
    }
    return '';
  };

  const rawUrl = pick('VITE_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_URL');
  const url = rawUrl.replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
  const rawKey = pick(
    'VITE_SUPABASE_ANON_KEY',
    'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    'SUPABASE_ANON_KEY',
    'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
    'SUPABASE_PUBLISHABLE_KEY',
  );
  const anonKey = rawKey.startsWith('sb_secret_') ? '' : rawKey;

  return { url, anonKey };
}
