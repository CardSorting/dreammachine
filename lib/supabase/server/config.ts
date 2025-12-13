/**
 * Server-only Supabase configuration
 * 
 * This module contains configuration that should ONLY be used on the server.
 * It includes sensitive values like the service role key.
 * 
 * ⚠️ SECURITY WARNING:
 * - NEVER import this in client-side code
 * - NEVER expose these values to the browser
 * - This module uses 'server-only' to enforce build-time separation
 */

import 'server-only';

import { getSupabaseServiceRoleKey } from '../env';

/**
 * Server-only configuration values
 */
export const serverConfig = {
  /**
   * Service role key (server-side only)
   * Use this for admin operations that bypass RLS
   * NEVER expose this to the client
   * 
   * This is a getter function to avoid accessing the service role key
   * during module evaluation.
   */
  get serviceRoleKey() {
    return getSupabaseServiceRoleKey();
  },
};

