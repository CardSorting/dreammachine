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
 */
export function createMiddlewareCookieHandler(
  request: NextRequest,
  response: NextResponse
) {
  return {
    getAll() {
      return request.cookies.getAll();
    },
    setAll(cookiesToSet: Array<{ name: string; value: string; options?: Partial<SerializeOptions> }>) {
      // Update request cookies
      cookiesToSet.forEach(({ name, value }) => {
        request.cookies.set(name, value);
      });

      // Recreate response to capture cookie changes
      const updatedResponse = NextResponse.next({
        request,
      });

      // Update response cookies with options
      cookiesToSet.forEach(({ name, value, options }) => {
        updatedResponse.cookies.set(name, value, options);
      });

      // Copy all cookies to the response object
      Object.assign(response.cookies, updatedResponse.cookies);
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

