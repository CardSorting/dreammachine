/**
 * Authentication module - CLIENT-SAFE EXPORTS ONLY
 * 
 * ⚠️ IMPORTANT: This module only exports client-safe code.
 * 
 * This module provides client-side authentication functionality for use in:
 * - Client components ('use client')
 * - Client-side hooks and utilities
 * - Browser-only code
 * 
 * For server-side auth utilities, import directly from:
 * - `@/lib/supabase/server/services/authService` - Server-only auth service
 * - `@/lib/supabase/auth/server` - Server-only auth functions
 * 
 * This separation prevents server-only code (like `next/headers`) from being
 * bundled in client code, which causes build errors.
 * 
 * Architecture:
 * - Client components → Use hooks (useAuthState, useAuthActions)
 * - Client components → Use client services (authService)
 * - Server components → Use server services (server/services/authService)
 * - Route handlers → Use server services (server/services/authService)
 * - Server actions → Use server services (server/services/authService)
 */

// Types (client-safe, shared)
export * from './types';

// Client-side utilities (client-safe)
export * from './client';

// Services (client-safe - client-side auth service only)
export * from './services';

// Hooks (client-safe - React hooks for client components)
export * from './hooks';

// Utils (client-safe - environment-agnostic utilities)
export * from './utils';

// Cookie handlers (client-safe)
export * from './cookies';

// Core operations (shared, environment-agnostic)
export * from './core';

// NOTE: Server-side utilities are NOT exported here to prevent client bundling.
// Import server auth functions directly from '@/lib/supabase/server/services/authService'

