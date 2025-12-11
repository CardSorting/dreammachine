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
    // - Cookie synchronization for SSR
    // - Native session refresh via getUser()
    // - Secure token storage with automatic cleanup
    clientInstance = createBrowserClient<Database>(
      supabaseConfig.url,
      supabaseConfig.anonKey,
      {
        // Auth state is persisted automatically by @supabase/ssr
        // No explicit configuration needed - uses best practices
        // Sessions are stored in localStorage and synced via cookies
      }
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

