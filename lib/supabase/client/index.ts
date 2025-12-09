/**
 * Client-side Supabase utilities
 * 
 * All exports from this module are client-side only and must be used
 * in React components marked with 'use client'.
 * 
 * @example
 * ```ts
 * 'use client';
 * import { createClient, getClientUser } from '@/lib/supabase/client';
 * ```
 */

// Client creation
export { createClient, resetClient } from './client';

// Auth utilities
export {
  getBrowserClient,
  getClientUser,
  getClientSession,
  ensureAuthState,
  resetBrowserClient,
} from './auth/client';

// Services
export * from './client/services';

// Queries
export * from './client/queries';

