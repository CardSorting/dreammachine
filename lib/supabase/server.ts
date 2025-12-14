// Server-only module - build-time enforcement
import 'server-only';

import { createServerClient } from '@supabase/ssr';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import type { Database } from './types';
import { supabaseConfig } from './config';
import { AuthenticationError, SupabaseError } from './errors';
import { createServerCookieHandler } from './auth/cookies';

/**
 * Check if the configuration values are placeholders (invalid for production)
 */
function isPlaceholderConfig(url: string, key: string): boolean {
  const PLACEHOLDER_URL = 'https://placeholder.supabase.co';
  const PLACEHOLDER_KEY_PREFIX = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBsYWNlaG9sZGVyIiwicm9sZSI6ImFub24iLCJpYXQiOjE2NDYyMzkwMjIsImV4cCI6MTk2MTgxNTAyMn0.placeholder-signature-for-build';
  
  return url === PLACEHOLDER_URL || key === PLACEHOLDER_KEY_PREFIX || !url || !key;
}

/**
 * Create a Supabase server client with cookie-based session management
 * 
 * This function creates a new client instance per request to ensure
 * proper cookie handling in Next.js Server Components and Server Actions.
 * 
 * ⚠️ SERVER-ONLY: This function can only be used in server-side code.
 * Use @/lib/supabase/client for client-side code.
 * 
 * @returns Supabase client instance with session management
 * @throws {AuthenticationError} If configuration is invalid
 * @throws {SupabaseError} If called from client-side code
 * 
 * @example
 * ```ts
 * // In Server Component or Server Action
 * const supabase = await createClient();
 * const { data: { user } } = await supabase.auth.getUser();
 * ```
 */
export async function createClient() {
  const cookieStore = await cookies();

  // Diagnostic logging in development
  if (process.env.NODE_ENV === 'development') {
    const allCookies = cookieStore.getAll();
    const sessionCookies = allCookies.filter(
      (c) => c.name.includes('sb-') || c.name.includes('supabase')
    );
    if (sessionCookies.length === 0) {
      console.warn('[Supabase Server Client] ⚠️ No session cookies found in server action!');
      console.warn('[Supabase Server Client] This may cause RLS policy violations.');
      console.warn('[Supabase Server Client] Total cookies:', allCookies.length);
    } else {
      console.log('[Supabase Server Client] Found session cookies:', {
        count: sessionCookies.length,
        names: sessionCookies.map((c) => c.name),
      });
    }
  }

  // Get configuration values
  const url = supabaseConfig.url;
  const anonKey = supabaseConfig.anonKey;

  // Validate configuration before creating client
  if (!url || !anonKey) {
    const error = new Error(
      'Supabase configuration is missing. NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY (or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) must be set as environment variables.'
    );
    console.error('[Supabase Server Client] Configuration error:', error.message);
    throw new AuthenticationError(
      'Failed to create Supabase server client: Missing configuration',
      undefined,
      undefined
    );
  }

  // Check if we're using placeholder values (build-time fallbacks)
  if (isPlaceholderConfig(url, anonKey)) {
    const error = new Error(
      'Supabase configuration appears to be using placeholder values. This usually means environment variables were not set correctly. Please ensure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are set as environment variables (not just secrets).'
    );
    console.error('[Supabase Server Client] Placeholder config detected:', {
      url: url.substring(0, 30) + '...',
      keyPrefix: anonKey.substring(0, 20) + '...',
    });
    console.error('[Supabase Server Client] Note: NEXT_PUBLIC_* variables must be available at runtime, not just as Fly.io secrets.');
    
    // In production, throw to prevent using invalid config
    if (process.env.NODE_ENV === 'production') {
      throw new AuthenticationError(
        'Failed to create Supabase server client: Invalid configuration (placeholder values detected)',
        undefined,
        undefined
      );
    } else {
      console.warn('[Supabase Server Client] Using placeholder config in development mode');
    }
  }

  try {
    return createServerClient<Database>(
      url,
      anonKey,
      {
        cookies: createServerCookieHandler(cookieStore),
      }
    );
  } catch (error) {
    console.error('[Supabase Server Client] Failed to create client:', error);
    const authError = error && typeof error === 'object' && 'status' in error 
      ? error as import('@supabase/supabase-js').AuthError 
      : undefined;
    throw new AuthenticationError(
      'Failed to create Supabase server client',
      undefined,
      authError
    );
  }
}

/**
 * Create a Supabase client for worker/queue contexts without cookies
 * 
 * This function creates a client that doesn't require Next.js request context.
 * Use this in background workers, queue processors, and other non-request contexts.
 * 
 * ⚠️ WARNING: This client doesn't have session management and won't automatically
 * authenticate users. Only use when you already have a userId from an authenticated source.
 * 
 * @returns Supabase client instance without session management
 * @throws {AuthenticationError} If configuration is invalid
 * 
 * @example
 * ```ts
 * // In a queue processor or worker
 * const supabase = createClientForWorker();
 * // Use admin client or pass userId directly for operations
 * ```
 */
export function createClientForWorker() {
  // Get configuration values
  const url = supabaseConfig.url;
  const anonKey = supabaseConfig.anonKey;

  // Validate configuration before creating client
  if (!url || !anonKey) {
    const error = new Error(
      'Supabase configuration is missing. NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY (or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) must be set as environment variables.'
    );
    console.error('[Supabase Worker Client] Configuration error:', error.message);
    throw new AuthenticationError(
      'Failed to create Supabase worker client: Missing configuration',
      undefined,
      undefined
    );
  }

  // Check if we're using placeholder values (build-time fallbacks)
  if (isPlaceholderConfig(url, anonKey)) {
    const error = new Error(
      'Supabase configuration appears to be using placeholder values. This usually means environment variables were not set correctly.'
    );
    console.error('[Supabase Worker Client] Placeholder config detected:', {
      url: url.substring(0, 30) + '...',
      keyPrefix: anonKey.substring(0, 20) + '...',
    });
    
    // In production, throw to prevent using invalid config
    if (process.env.NODE_ENV === 'production') {
      throw new AuthenticationError(
        'Failed to create Supabase worker client: Invalid configuration (placeholder values detected)',
        undefined,
        undefined
      );
    } else {
      console.warn('[Supabase Worker Client] Using placeholder config in development mode');
    }
  }

  try {
    // Create a client without cookie-based session management
    // This is safe for worker contexts where we don't have request cookies
    return createSupabaseClient<Database>(
      url,
      anonKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );
  } catch (error) {
    console.error('[Supabase Worker Client] Failed to create client:', error);
    const authError = error && typeof error === 'object' && 'status' in error 
      ? error as import('@supabase/supabase-js').AuthError 
      : undefined;
    throw new AuthenticationError(
      'Failed to create Supabase worker client',
      undefined,
      authError
    );
  }
}

