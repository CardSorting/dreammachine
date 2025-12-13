import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import type { ReadonlyRequestCookies } from 'next/dist/server/web/spec-extension/adapters/request-cookies';
import type { SerializeOptions } from 'cookie';

/**
 * Centralized cookie handling utilities for Supabase SSR
 * 
 * These utilities provide type-safe, reusable cookie operations
 * for both middleware and server components.
 */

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
 */
export function createMiddlewareCookieHandler(
  request: NextRequest,
  responseRef: { current: NextResponse }
) {
  return {
    getAll() {
      return request.cookies.getAll();
    },
    setAll(cookiesToSet: Array<{ name: string; value: string; options?: Partial<SerializeOptions> }>) {
      // Update request cookies for subsequent reads in the same request
      cookiesToSet.forEach(({ name, value }) => {
        request.cookies.set(name, value);
      });

      // Update request cookies for subsequent reads in the same request
      // This ensures that any code reading cookies later in the request sees the updated values
      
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
        updatedResponse.cookies.set(name, value, options);
      });

      // Update the response reference so caller gets the updated response with cookies
      responseRef.current = updatedResponse;
    },
  };
}

/**
 * Cookie handler for Next.js server components
 * Creates a cookie getter/setter that works with ReadonlyRequestCookies
 * Matches the interface expected by @supabase/ssr
 */
export function createServerCookieHandler(cookieStore: ReadonlyRequestCookies) {
  return {
    getAll() {
      return cookieStore.getAll();
    },
    setAll(cookiesToSet: Array<{ name: string; value: string; options?: Partial<SerializeOptions> }>) {
      try {
        cookiesToSet.forEach(({ name, value, options }) => {
          cookieStore.set(name, value, options);
        });
      } catch {
        // The `setAll` method was called from a Server Component.
        // This can be ignored if you have middleware refreshing
        // user sessions. The middleware will handle cookie updates.
      }
    },
  };
}

