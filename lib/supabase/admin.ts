import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import type { Database } from './types';
import { supabaseConfig } from './config';
import { SupabaseError } from './errors';

/**
 * Singleton instance of the Supabase admin client
 * Uses service role key to bypass RLS policies
 * 
 * WARNING: This client has full access to the database.
 * Only use in server-side code and never expose to the client.
 */
let adminClientInstance: ReturnType<typeof createSupabaseClient<Database>> | null = null;

/**
 * Create or get the singleton Supabase admin client
 * 
 * This client uses the service role key and bypasses Row Level Security (RLS).
 * Use this for administrative operations that need to access all data.
 * 
 * ⚠️ SECURITY WARNING:
 * - NEVER expose this client to the client-side code
 * - NEVER commit the service role key to version control
 * - Only use in Server Actions, API routes, and server-side code
 * - Always validate user permissions before performing admin operations
 * 
 * @returns Supabase admin client instance
 * @throws {SupabaseError} If configuration is invalid or service role key is missing
 * 
 * @example
 * ```ts
 * // In a Server Action
 * const admin = createAdminClient();
 * const { data } = await admin.from('stories').select('*');
 * ```
 */
export function createAdminClient() {
  // Return existing instance if available
  if (adminClientInstance) {
    return adminClientInstance;
  }

  // Validate that we're in a server environment
  if (typeof window !== 'undefined') {
    throw new SupabaseError(
      'Admin client cannot be used in client-side code. This is a security risk.'
    );
  }

  // Validate configuration
  try {
    adminClientInstance = createSupabaseClient<Database>(
      supabaseConfig.url,
      supabaseConfig.serviceRoleKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );
    return adminClientInstance;
  } catch (error) {
    throw new SupabaseError(
      'Failed to create Supabase admin client. Ensure SUPABASE_SERVICE_ROLE_KEY is set.',
      undefined,
      error
    );
  }
}

/**
 * Reset the admin client instance (useful for testing)
 * @internal
 */
export function resetAdminClient() {
  adminClientInstance = null;
}

