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

  // Wrap the entire function in try-catch to ensure we never throw synchronously
  // This prevents the app from crashing during initialization
  try {
    // Get configuration values with error handling
    let url: string;
    let anonKey: string;
    
    try {
      url = supabaseConfig.url;
      anonKey = supabaseConfig.anonKey;
      // #region agent log
      const logData = {location:'lib/supabase/client.ts:88',message:'config values retrieved',data:{url:url.substring(0,30),keyPrefix:anonKey.substring(0,20),urlLength:url.length,keyLength:anonKey.length},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'};
      console.log('[DEBUG]', logData);
      fetch('http://127.0.0.1:7242/ingest/f615ceba-2f94-4e1a-a539-c292a1b556f5',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(logData)}).catch(()=>{});
      // #endregion agent log
    } catch (configError) {
      console.error('[Supabase Client] Failed to access configuration:', configError);
      // #region agent log
      const logData = {location:'lib/supabase/client.ts:91',message:'config access failed',data:{error:configError instanceof Error?configError.message:'unknown'},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'};
      console.log('[DEBUG]', logData);
      fetch('http://127.0.0.1:7242/ingest/f615ceba-2f94-4e1a-a539-c292a1b556f5',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(logData)}).catch(()=>{});
      // #endregion agent log
      url = 'https://placeholder.supabase.co';
      anonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBsYWNlaG9sZGVyIiwicm9sZSI6ImFub24iLCJpYXQiOjE2NDYyMzkwMjIsImV4cCI6MTk2MTgxNTAyMn0.placeholder-signature-for-build';
    }

    // Check if we're using placeholder values (build-time fallbacks)
    const isPlaceholder = isPlaceholderConfig(url, anonKey);
    // #region agent log
    const logData1 = {location:'lib/supabase/client.ts:97',message:'placeholder check result',data:{isPlaceholder,url:url.substring(0,30),keyPrefix:anonKey.substring(0,20)},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'};
    console.log('[DEBUG]', logData1);
    fetch('http://127.0.0.1:7242/ingest/f615ceba-2f94-4e1a-a539-c292a1b556f5',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(logData1)}).catch(()=>{});
    // #endregion agent log

    // If placeholders detected, try to get runtime values as fallback
    if (isPlaceholder && typeof window !== 'undefined') {
      const runtimeEnv = getRuntimeEnv();
      // #region agent log
      const logData2 = {location:'lib/supabase/client.ts:101',message:'runtime env fallback check',data:{hasRuntimeUrl:!!runtimeEnv.url,hasRuntimeKey:!!runtimeEnv.key,runtimeUrl:runtimeEnv.url?.substring(0,30),windowHasUrl:!!(window as any).__NEXT_PUBLIC_SUPABASE_URL__,windowHasKey:!!(window as any).__NEXT_PUBLIC_SUPABASE_ANON_KEY__},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'D'};
      console.log('[DEBUG]', logData2);
      fetch('http://127.0.0.1:7242/ingest/f615ceba-2f94-4e1a-a539-c292a1b556f5',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(logData2)}).catch(()=>{});
      // #endregion agent log
      if (runtimeEnv.url && runtimeEnv.key) {
        console.warn('[Supabase Client] Using runtime environment variables as fallback');
        url = runtimeEnv.url;
        anonKey = runtimeEnv.key;
        // #region agent log
        const logData3 = {location:'lib/supabase/client.ts:105',message:'using runtime env fallback',data:{url:url.substring(0,30),keyPrefix:anonKey.substring(0,20)},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'D'};
        console.log('[DEBUG]', logData3);
        fetch('http://127.0.0.1:7242/ingest/f615ceba-2f94-4e1a-a539-c292a1b556f5',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(logData3)}).catch(()=>{});
        // #endregion agent log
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
      url = url || 'https://placeholder.supabase.co';
      anonKey = anonKey || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBsYWNlaG9sZGVyIiwicm9sZSI6ImFub24iLCJpYXQiOjE2NDYyMzkwMjIsImV4cCI6MTk2MTgxNTAyMn0.placeholder-signature-for-build';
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

    // Create the client - wrap in try-catch to ensure we always return a client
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
    } catch (createError) {
      console.error('[Supabase Client] Failed to create client with provided config:', createError);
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
        // Last resort: log error and return a minimal client object
        // This should never happen, but if it does, at least the app won't crash
        console.error('[Supabase Client] Critical: All client creation attempts failed. Creating minimal fallback client.');
        console.error('[Supabase Client] Fallback error:', fallbackError);
        // Return a minimal object that implements the basic client interface
        // This will fail when used, but won't crash the app on initialization
        return {
          auth: {
            getUser: async () => ({ data: { user: null }, error: { message: 'Supabase client initialization failed', name: 'ClientError', status: 500 } as any }),
            getSession: async () => ({ data: { session: null }, error: { message: 'Supabase client initialization failed', name: 'ClientError', status: 500 } as any }),
          },
        } as any;
      }
    }
  } catch (outerError) {
    // Absolute fallback - this should never happen, but ensures we never throw
    console.error('[Supabase Client] Unexpected error in createClient():', outerError);
    console.error('[Supabase Client] Creating absolute fallback client to prevent app crash');
    // Return a minimal client object to prevent the app from crashing
    return {
      auth: {
        getUser: async () => ({ data: { user: null }, error: { message: 'Supabase client initialization failed', name: 'ClientError', status: 500 } as any }),
        getSession: async () => ({ data: { session: null }, error: { message: 'Supabase client initialization failed', name: 'ClientError', status: 500 } as any }),
      },
    } as any;
  }
}

/**
 * Reset the client instance (useful for testing)
 * @internal
 */
export function resetClient() {
  clientInstance = null;
}

