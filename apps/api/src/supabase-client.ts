import { createClient, type SupabaseClient } from '@supabase/supabase-js';

class DisabledRealtimeWebSocket {
  constructor() {
    throw new Error('Supabase Realtime WebSocket transport is disabled in server API clients.');
  }
}

/**
 * Creates a server-side Supabase client that safely skips native WebSocket initialization
 * on runtimes without global WebSocket (e.g. Node.js 20/21), since server endpoints only
 * use Postgres REST and Auth Admin APIs.
 */
export function createSupabaseServerClient(
  supabaseUrl: string,
  serviceRoleKey: string,
): SupabaseClient {
  return createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    ...(typeof globalThis.WebSocket === 'function'
      ? {}
      : { realtime: { transport: DisabledRealtimeWebSocket as never } }),
  });
}
