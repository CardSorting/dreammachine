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
/**
 * Check if the configuration values are placeholders (invalid for production)
 */
function isPlaceholderConfig(url: string, key: string): boolean {
  const PLACEHOLDER_URL = 'https://placeholder.supabase.co';
  const PLACEHOLDER_KEY_PREFIX = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBsYWNlaG9sZGVyIiwicm9sZSI6ImFub24iLCJpYXQiOjE2NDYyMzkwMjIsImV4cCI6MTk2MTgxNTAyMn0.placeholder-signature-for-build';
  
  return url === PLACEHOLDER_URL || key === PLACEHOLDER_KEY_PREFIX || !url || !key;
}

/**
 * Try to get runtime environment variables from window (if injected by server)
 * This is a fallback for cases where NEXT_PUBLIC_* vars weren't set at build time
 */
function getRuntimeEnv(): { url?: string; key?: string } {
  if (typeof window === 'undefined') {
    return {};
  }

  // Check if runtime env vars are available (e.g., injected by server)
  // This is a fallback mechanism for deployment scenarios
  const runtimeUrl = (window as any).__NEXT_PUBLIC_SUPABASE_URL__;
  const runtimeKey = (window as any).__NEXT_PUBLIC_SUPABASE_ANON_KEY__ || 
                     (window as any).__NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY__;

  return {
    url: runtimeUrl,
    key: runtimeKey,
  };
}

export function createClient() {
  // Return existing instance if available (singleton pattern)
  if (clientInstance) {
    return clientInstance;
  }

  // Get configuration values
  let url = supabaseConfig.url;
  let anonKey = supabaseConfig.anonKey;

  // Check if we're using placeholder values (build-time fallbacks)
  const isPlaceholder = isPlaceholderConfig(url, anonKey);

  // If placeholders detected, try to get runtime values as fallback
  if (isPlaceholder && typeof window !== 'undefined') {
    const runtimeEnv = getRuntimeEnv();
    if (runtimeEnv.url && runtimeEnv.key) {
      console.warn('[Supabase Client] Using runtime environment variables as fallback');
      url = runtimeEnv.url;
      anonKey = runtimeEnv.key;
    }
  }

  // Validate configuration before creating client
  if (!url || !anonKey) {
    const error = new Error(
      'Supabase configuration is missing. NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY (or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) must be set as build arguments during deployment.'
    );
    console.error('[Supabase Client] Configuration error:', error.message);
    console.error('[Supabase Client] This usually means NEXT_PUBLIC_* variables were not passed as build arguments during Docker build.');
    console.error('[Supabase Client] Please ensure your deployment script passes these as --build-arg flags.');
    
    // Instead of throwing, create a client that will fail gracefully when used
    // This prevents the app from crashing on initialization
    console.warn('[Supabase Client] Creating client with invalid config - operations will fail');
    try {
      clientInstance = createBrowserClient<Database>(
        url || 'https://placeholder.supabase.co',
        anonKey || 'placeholder-key'
      );
      return clientInstance;
    } catch (err) {
      // If even placeholder client creation fails, we're in a bad state
      console.error('[Supabase Client] Critical: Cannot create client even with placeholders');
      throw new SupabaseError(
        'Failed to create Supabase client: Missing configuration',
        'MISSING_CONFIG',
        error
      );
    }
  }

  // Check if we're still using placeholder values after runtime fallback
  if (isPlaceholderConfig(url, anonKey)) {
    const error = new Error(
      'Supabase configuration appears to be using placeholder values. This usually means environment variables were not set correctly during build. Please ensure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are set as build arguments.'
    );
    console.error('[Supabase Client] Placeholder config detected:', {
      url: url.substring(0, 30) + '...',
      keyPrefix: anonKey.substring(0, 20) + '...',
    });
    console.error('[Supabase Client] Deployment fix: Pass NEXT_PUBLIC_* variables as --build-arg during flyctl deploy');
    
    // In production, log error but don't throw - create client anyway
    // The client will fail when used, but at least the app won't crash on load
    // This allows the error boundary to catch and display a user-friendly message
    if (process.env.NODE_ENV === 'production') {
      console.error('[Supabase Client] Creating client with placeholder values - Supabase operations will fail');
      console.error('[Supabase Client] This is a deployment configuration issue. Please rebuild with correct build arguments.');
    } else {
      console.warn('[Supabase Client] Using placeholder config in development mode');
    }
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
      url,
      anonKey
    );

    return clientInstance;
  } catch (error) {
    console.error('[Supabase Client] Failed to create client:', error);
    // Don't throw - instead create a placeholder client that will fail gracefully
    // This prevents the app from crashing on initialization
    console.warn('[Supabase Client] Attempting to create client with fallback values');
    try {
      clientInstance = createBrowserClient<Database>(
        'https://placeholder.supabase.co',
        'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBsYWNlaG9sZGVyIiwicm9sZSI6ImFub24iLCJpYXQiOjE2NDYyMzkwMjIsImV4cCI6MTk2MTgxNTAyMn0.placeholder-signature-for-build'
      );
      return clientInstance;
    } catch (fallbackError) {
      // If even fallback fails, we must throw
      throw new SupabaseError(
        'Failed to create Supabase client',
        'CLIENT_CREATION_FAILED',
        error
      );
    }
  }
}

/**
 * Reset the client instance (useful for testing)
 * @internal
 */
export function resetClient() {
  clientInstance = null;
}

