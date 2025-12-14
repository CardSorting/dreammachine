/**
 * Centralized Cookie Management Service
 * 
 * Provides type-safe, reusable cookie operations for Supabase SSR.
 * All cookie handling is centralized here to ensure consistency and proper error handling.
 * 
 * Features:
 * - Atomic cookie operations
 * - Comprehensive error handling
 * - Observability and logging
 * - Type-safe operations
 * - Consistent cookie options
 */

import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import type { ReadonlyRequestCookies } from 'next/dist/server/web/spec-extension/adapters/request-cookies';
import type { SerializeOptions } from 'cookie';

const ENABLE_DEBUG_LOGGING = process.env.NODE_ENV === 'development';

/**
 * Cookie handler for Next.js middleware
 * Creates a cookie getter/setter that works with NextRequest/NextResponse
 * Matches the interface expected by @supabase/ssr
 * 
 * This handler ensures proper session persistence by:
 * - Synchronizing cookies between request and response
 * - Preserving cookie options (httpOnly, secure, sameSite, etc.)
 * - Updating the response object correctly for middleware
 * - Ensuring cookies are properly set with correct options for security
 * - Atomic operations with error handling
 * 
 * @param request - Next.js request object
 * @param responseRef - Reference to response object that will be updated
 * @returns Cookie handler matching @supabase/ssr interface
 */
export function createMiddlewareCookieHandler(
  request: NextRequest,
  responseRef: { current: NextResponse }
) {
  return {
    getAll() {
      try {
        const cookies = request.cookies.getAll();
        if (ENABLE_DEBUG_LOGGING && cookies.length > 0) {
          const sessionCookies = cookies.filter((c) =>
            c.name.includes('sb-') || c.name.includes('supabase')
          );
          if (sessionCookies.length > 0) {
            console.log('[CookieHandler] Found session cookies:', {
              count: sessionCookies.length,
              names: sessionCookies.map((c) => c.name),
            });
          }
        }
        return cookies;
      } catch (error) {
        console.error('[CookieHandler] Error getting cookies:', error);
        return [];
      }
    },
    setAll(
      cookiesToSet: Array<{
        name: string;
        value: string;
        options?: Partial<SerializeOptions>;
      }>
    ) {
      try {
        // Update request cookies for subsequent reads in the same request
        // This ensures that any code reading cookies later in the request sees the updated values
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });

        if (ENABLE_DEBUG_LOGGING) {
          const sessionCookies = cookiesToSet.filter(
            (c) => c.name.includes('sb-') || c.name.includes('supabase')
          );
          if (sessionCookies.length > 0) {
            console.log('[CookieHandler] Setting session cookies:', {
              count: sessionCookies.length,
              names: sessionCookies.map((c) => c.name),
            });
          }
        }

        // Create a new response to ensure cookies are properly set
        // The @supabase/ssr package will set appropriate cookie options automatically
        const updatedResponse = NextResponse.next({
          request,
        });

        // Copy existing headers from the previous response to preserve them
        // This ensures we don't lose any headers set by other middleware or handlers
        responseRef.current.headers.forEach((value, key) => {
          // Don't overwrite Set-Cookie headers - they'll be set by cookies.set() below
          if (key.toLowerCase() !== 'set-cookie') {
            updatedResponse.headers.set(key, value);
          }
        });

        // Apply cookies with options provided by @supabase/ssr
        // The @supabase/ssr package handles security options (httpOnly, secure, sameSite) automatically
        cookiesToSet.forEach(({ name, value, options }) => {
          try {
            updatedResponse.cookies.set(name, value, options);
          } catch (cookieError) {
            console.error(
              `[CookieHandler] Error setting cookie ${name}:`,
              cookieError
            );
            // Continue with other cookies even if one fails
          }
        });

        // Update the response reference so caller gets the updated response with cookies
        responseRef.current = updatedResponse;
      } catch (error) {
        console.error('[CookieHandler] Error in setAll:', error);
        // Don't throw - allow request to continue even if cookie setting fails
        // The middleware will handle the error gracefully
      }
    },
  };
}

/**
 * Cookie handler for Next.js server components
 * Creates a cookie getter/setter that works with ReadonlyRequestCookies
 * Matches the interface expected by @supabase/ssr
 * 
 * @param cookieStore - Next.js cookie store from cookies()
 * @returns Cookie handler matching @supabase/ssr interface
 */
export function createServerCookieHandler(
  cookieStore: ReadonlyRequestCookies
) {
  return {
    getAll() {
      try {
        const cookies = cookieStore.getAll();
        if (ENABLE_DEBUG_LOGGING && cookies.length > 0) {
          const sessionCookies = cookies.filter(
            (c) => c.name.includes('sb-') || c.name.includes('supabase')
          );
          if (sessionCookies.length > 0) {
            console.log('[CookieHandler] Server found session cookies:', {
              count: sessionCookies.length,
              names: sessionCookies.map((c) => c.name),
            });
          }
        }
        return cookies;
      } catch (error) {
        console.error('[CookieHandler] Error getting server cookies:', error);
        return [];
      }
    },
    setAll(
      cookiesToSet: Array<{
        name: string;
        value: string;
        options?: Partial<SerializeOptions>;
      }>
    ) {
      try {
        if (ENABLE_DEBUG_LOGGING) {
          const sessionCookies = cookiesToSet.filter(
            (c) => c.name.includes('sb-') || c.name.includes('supabase')
          );
          if (sessionCookies.length > 0) {
            console.log('[CookieHandler] Server setting session cookies:', {
              count: sessionCookies.length,
              names: sessionCookies.map((c) => c.name),
            });
          }
        }

        cookiesToSet.forEach(({ name, value, options }) => {
          try {
            cookieStore.set(name, value, options);
          } catch (cookieError) {
            // The `setAll` method was called from a Server Component.
            // This can be ignored if you have middleware refreshing
            // user sessions. The middleware will handle cookie updates.
            if (ENABLE_DEBUG_LOGGING) {
              console.warn(
                `[CookieHandler] Cannot set cookie ${name} in Server Component:`,
                cookieError
              );
            }
          }
        });
      } catch (error) {
        // The `setAll` method was called from a Server Component.
        // This can be ignored if you have middleware refreshing
        // user sessions. The middleware will handle cookie updates.
        if (ENABLE_DEBUG_LOGGING) {
          console.warn(
            '[CookieHandler] Error in server setAll (expected in Server Components):',
            error
          );
        }
      }
    },
  };
}

/**
 * Validate cookie configuration
 * Checks if cookies are properly configured for session management
 * 
 * @param cookies - Array of cookies to validate
 * @returns Validation result
 */
export function validateSessionCookies(
  cookies: Array<{ name: string; value: string }>
): {
  isValid: boolean;
  hasSessionCookies: boolean;
  missingCookies: string[];
} {
  const sessionCookieNames = [
    'sb-access-token',
    'sb-refresh-token',
    'supabase-auth-token',
  ];

  const cookieNames = new Set(cookies.map((c) => c.name));
  const hasSessionCookies = sessionCookieNames.some((name) =>
    cookieNames.has(name)
  );

  // Check for any Supabase-related cookies
  const hasSupabaseCookies = cookies.some(
    (c) => c.name.includes('sb-') || c.name.includes('supabase')
  );

  return {
    isValid: hasSessionCookies || hasSupabaseCookies,
    hasSessionCookies: hasSessionCookies || hasSupabaseCookies,
    missingCookies: sessionCookieNames.filter((name) => !cookieNames.has(name)),
  };
}

