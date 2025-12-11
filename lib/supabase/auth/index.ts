/**
 * Authentication module
 * 
 * Client-safe exports for authentication functionality.
 * 
 * ⚠️ IMPORTANT: This module only exports client-safe code.
 * For server-side auth utilities, import directly from:
 * - `@/lib/supabase/auth/server` - Server-only auth functions
 * 
 * This separation prevents server-only code (like `next/headers`) from being
 * bundled in client code, which causes build errors.
 */

// Types (client-safe)
export * from './types';

// Client-side utilities (client-safe)
export * from './client';

// Services (client-safe - client-side auth service)
export * from './services';

// Hooks (client-safe)
export * from './hooks';

// Utils (client-safe)
export * from './utils';

// Cookie handlers (client-safe)
export * from './cookies';

// NOTE: Server-side utilities are NOT exported here to prevent client bundling.
// Import server auth functions directly from '@/lib/supabase/auth/server'

