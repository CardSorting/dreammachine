/**
 * Server-side Supabase utilities
 * 
 * All exports from this module are server-side only and must be used
 * in Server Components, Server Actions, and Route Handlers.
 * 
 * @example
 * ```ts
 * import { createClient, getServerUser } from '@/lib/supabase/server';
 * ```
 */

// Server client creation
export { createClient } from './server';

// Auth utilities
export {
  getServerUser,
  requireServerUser,
  getServerSession,
  requireServerSession,
  getServerUserId,
  requireServerUserId,
} from './auth/server';

// Services
export * from './server/services';

// Queries
export * from './server/queries';

