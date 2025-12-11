import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import type { Database } from './types';
import { supabaseConfig } from './config';
import { isPublicRoute } from './auth/utils/routeProtection';

/**
 * Update Supabase session in middleware using native session management
 * 
 * This function leverages Supabase's native session refresh mechanism via getUser(),
 * which automatically refreshes expired sessions. This eliminates the need for
 * manual session refresh logic and ensures optimal session management.
 * 
 * Best practices:
 * - Uses native Supabase session refresh (getUser() auto-refreshes)
 * - Minimal logic between client creation and getUser() call
 * - Graceful error handling that doesn't block requests
 * - Efficient route protection with early returns
 * 
 * @param request - Next.js request object
 * @returns NextResponse with updated session cookies
 * 
 * @example
 * ```ts
 * // In middleware.ts
 * export async function middleware(request: NextRequest) {
 *   return await updateSession(request);
 * }
 * ```
 */
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  try {
    // Create Supabase client with cookie handler
    // The cookie handler updates supabaseResponse as cookies are set
    const supabase = createServerClient<Database>(
      supabaseConfig.url,
      supabaseConfig.anonKey,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet) {
            // Update request cookies
            cookiesToSet.forEach(({ name, value }) => {
              request.cookies.set(name, value);
            });
            // Recreate response to capture cookie changes
            supabaseResponse = NextResponse.next({ request });
            // Set cookies with options on response
            cookiesToSet.forEach(({ name, value, options }) => {
              supabaseResponse.cookies.set(name, value, options);
            });
          },
        },
      }
    );

    // IMPORTANT: getUser() automatically refreshes expired sessions
    // This is the native Supabase way - no manual refresh needed
    // Avoid any logic between createServerClient and getUser()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    // Handle auth errors gracefully (missing sessions are expected for unauthenticated users)
    if (authError && !authError.message.includes('session missing')) {
      if (process.env.NODE_ENV === 'development') {
        console.error('[Middleware] Auth error:', authError.message);
      }
    }

    // Early return for public routes
    const pathname = request.nextUrl.pathname;
    if (isPublicRoute(pathname)) {
      return supabaseResponse;
    }

    // Protected routes require authentication
    if (!user) {
      const url = request.nextUrl.clone();
      url.pathname = '/auth';
      url.searchParams.set('mode', 'login');
      url.searchParams.set('returnTo', pathname);
      return NextResponse.redirect(url);
    }
  } catch (error) {
    // Log errors in development, but don't block requests
    if (process.env.NODE_ENV === 'development') {
      console.error('[Middleware] Unexpected error:', error);
    }

    // Allow public routes to proceed even on error
    const pathname = request.nextUrl.pathname;
    if (isPublicRoute(pathname)) {
      return supabaseResponse;
    }

    // For protected routes, redirect to auth on error
    const url = request.nextUrl.clone();
    url.pathname = '/auth';
    url.searchParams.set('mode', 'login');
    return NextResponse.redirect(url);
  }

  // Return response with updated session cookies
  // The supabaseResponse object contains all cookie updates from the session refresh
  return supabaseResponse;
}

