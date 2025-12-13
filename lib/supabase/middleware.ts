import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import type { Database } from './types';
import { supabaseConfig } from './config';
import { isPublicRoute } from './auth/utils/routeProtection';
import { createMiddlewareCookieHandler } from './auth/cookies';

/**
 * Update Supabase session in middleware using native session management
 * 
 * This function leverages Supabase's native session refresh mechanism via getUser(),
 * which automatically refreshes expired sessions. This eliminates the need for
 * manual session refresh logic and ensures optimal session management.
 * 
 * Best practices:
 * - Uses native Supabase session refresh (getUser() auto-refreshes)
 * - Centralized cookie handling via createMiddlewareCookieHandler
 * - Minimal logic between client creation and getUser() call
 * - Graceful error handling that doesn't block requests
 * - Efficient route protection with early returns
 * - Automatic session persistence via cookies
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
  // Response reference that will be updated by cookie handler
  const responseRef: { current: NextResponse } = {
    current: NextResponse.next({ request }),
  };

  try {
    // Validate configuration before creating client
    const url = supabaseConfig.url;
    const anonKey = supabaseConfig.anonKey;
    
    // Check for placeholder values
    const PLACEHOLDER_URL = 'https://placeholder.supabase.co';
    const PLACEHOLDER_KEY_PREFIX = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBsYWNlaG9sZGVyIiwicm9sZSI6ImFub24iLCJpYXQiOjE2NDYyMzkwMjIsImV4cCI6MTk2MTgxNTAyMn0.placeholder-signature-for-build';
    const isPlaceholder = !url || !anonKey || 
      url === PLACEHOLDER_URL || 
      anonKey === PLACEHOLDER_KEY_PREFIX;

    if (isPlaceholder) {
      // Log error but don't crash - allow public routes to proceed
      if (process.env.NODE_ENV === 'production') {
        console.error('[Middleware] Invalid Supabase configuration detected. NEXT_PUBLIC_* variables must be set as environment variables.');
      }
      
      // For public routes, allow them to proceed even with invalid config
      const pathname = request.nextUrl.pathname;
      if (isPublicRoute(pathname)) {
        return responseRef.current;
      }
      
      // For protected routes, redirect to auth (but auth page will also fail)
      const url = request.nextUrl.clone();
      url.pathname = '/auth';
      url.searchParams.set('mode', 'login');
      return NextResponse.redirect(url);
    }

    // Create Supabase client with centralized cookie handler
    // This ensures consistent cookie management across the application
    // The cookie handler automatically updates responseRef.current as cookies are set
    const supabase = createServerClient<Database>(
      url,
      anonKey,
      {
        cookies: createMiddlewareCookieHandler(request, responseRef),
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
      // Return the current response with any cookie updates
      return responseRef.current;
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
      // Return the current response even on error
      return responseRef.current;
    }

    // For protected routes, redirect to auth on error
    const url = request.nextUrl.clone();
    url.pathname = '/auth';
    url.searchParams.set('mode', 'login');
    return NextResponse.redirect(url);
  }

  // Return response with updated session cookies
  // The responseRef.current contains all cookie updates from the session refresh
  return responseRef.current;
}

