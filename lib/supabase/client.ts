'use client';

import { createBrowserClient } from '@supabase/ssr';
import type { Database } from './types';
import { supabaseConfig } from './config';
import { SupabaseError } from './errors';

/**
 * Singleton instance of the Supabase browser client
 * Created once per module load and reused across the application
 */
let clientInstance: ReturnType<typeof createBrowserClient<Database>> | null = null;

/**
 * Create or get the singleton Supabase browser client
 * 
 * @returns Supabase client instance
 * @throws {SupabaseError} If configuration is invalid
 * 
 * @example
 * ```ts
 * const supabase = createClient();
 * const { data, error } = await supabase.from('stories').select();
 * ```
 */
export function createClient() {
  // Return existing instance if available
  if (clientInstance) {
    return clientInstance;
  }

  // Validate configuration
  try {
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

