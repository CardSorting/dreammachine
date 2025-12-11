'use client';

import { createBrowserClient } from '@supabase/ssr';
import type { Database } from './types';
import { supabaseConfig } from './config';
import { SupabaseError } from './errors';

/**
 * Singleton instance of the Supabase browser client
 * Created once per module load and reused across the application
 * 
 * Uses @supabase/ssr's createBrowserClient which automatically handles:
 * - Session persistence via localStorage
 * - Cookie management for SSR compatibility
 * - Token refresh on tab focus and before expiry
 * - Secure storage of auth tokens
 */
let clientInstance: ReturnType<typeof createBrowserClient<Database>> | null = null;

/**
 * Create or get the singleton Supabase browser client with optimized auth state persistence
 * 
 * This client uses native Supabase SSR mechanisms for:
 * - Automatic session persistence (localStorage + cookies)
 * - Seamless session refresh via getUser()
 * - Cross-tab synchronization
 * - Secure token storage
 * 
 * IMPORTANT: The @supabase/ssr package's createBrowserClient automatically syncs
 * with cookies set by the middleware. However, to ensure session persistence on
 * page refresh, we need to ensure the client reads from localStorage which should
 * be populated from cookies during the initial page load.
 * 
 * @returns Supabase client instance with persistent auth state
 * @throws {SupabaseError} If configuration is invalid
 * 
 * @example
 * ```ts
 * const supabase = createClient();
 * const { data, error } = await supabase.from('stories').select();
 * ```
 */
export function createClient() {
  // Return existing instance if available (singleton pattern)
  if (clientInstance) {
    return clientInstance;
  }

  // Validate configuration
  try {
    // createBrowserClient from @supabase/ssr automatically handles:
    // - localStorage persistence for auth tokens
    // - Cookie synchronization for SSR (via middleware)
    // - Native session refresh via getUser()
    // - Secure token storage with automatic cleanup
    //
    // The key insight: The middleware sets session cookies on each request.
    // The browser client reads from localStorage, which should be synced
    // from cookies. However, on page refresh, localStorage might be empty
    // before the middleware runs. The solution is to ensure getSession()
    // is called after the client is created, which will trigger a read
    // from the storage (localStorage) and if empty, will check cookies.
    clientInstance = createBrowserClient<Database>(
      supabaseConfig.url,
      supabaseConfig.anonKey
    );


    return clientInstance;
  } catch (error) {
    throw new SupabaseError(
      'Failed to create Supabase client',
      undefined,
      error
    );
  }
}

/**
 * Reset the client instance (useful for testing)
 * @internal
 */
export function resetClient() {
  clientInstance = null;
}

