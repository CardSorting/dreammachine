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
      // Update request cookies for subsequent reads
      cookiesToSet.forEach(({ name, value }) => {
        request.cookies.set(name, value);
      });

      // Recreate response with updated request to capture cookie changes
      // This ensures cookies are properly set on the response
      const updatedResponse = NextResponse.next({
        request,
      });

      // Apply cookie options to the response
      cookiesToSet.forEach(({ name, value, options }) => {
        updatedResponse.cookies.set(name, value, options);
      });

      // Update the response reference so caller gets the updated response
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

