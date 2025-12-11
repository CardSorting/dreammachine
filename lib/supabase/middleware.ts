import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import type { Database } from './types';
import { supabaseConfig } from './config';
import { AuthenticationError } from './errors';
import { isPublicRoute } from './auth/utils/routeProtection';

/**
 * Update Supabase session in middleware
 * 
 * This function handles session refresh and authentication checks in Next.js middleware.
 * It ensures that user sessions are kept up-to-date and redirects unauthenticated users
 * to the home page for protected routes.
 * 
 * @param request - Next.js request object
 * @returns NextResponse with updated session cookies
 * @throws {SupabaseError} If client creation fails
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
  let supabaseResponse = NextResponse.next({
    request,
  });

  try {
    // Create Supabase client with cookie handler
    // Note: We need to create the handler inline to properly update supabaseResponse
    const supabase = createServerClient<Database>(
      supabaseConfig.url,
      supabaseConfig.anonKey,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value }) => {
              request.cookies.set(name, value);
            });
            supabaseResponse = NextResponse.next({
              request,
            });
            cookiesToSet.forEach(({ name, value, options }) => {
              supabaseResponse.cookies.set(name, value, options);
            });
          },
        },
      }
    );

    // IMPORTANT: Avoid writing any logic between createServerClient and
    // supabase.auth.getUser(). A simple mistake could make it very hard to debug
    // issues with users being randomly logged out.

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    // Log auth errors but don't block the request
    // Skip logging "missing session" errors as they're expected for unauthenticated users
    if (authError && !authError.message.includes('session missing')) {
      console.error('Auth error in middleware:', authError.message);
    }

    // Check if route is public
    const pathname = request.nextUrl.pathname;
    const publicRoute = isPublicRoute(pathname);

    // Protected routes that require authentication
    if (!user && !publicRoute) {
      // Redirect unauthenticated users to auth page with returnTo parameter
      const url = request.nextUrl.clone();
      url.pathname = '/auth';
      url.searchParams.set('mode', 'login');
      // Preserve the intended destination so user can return after login
      url.searchParams.set('returnTo', pathname);
      return NextResponse.redirect(url);
    }
  } catch (error) {
    // If there's an error creating the client, log it but don't block the request
    console.error('Error in updateSession:', error);
    
    // In production, you might want to handle this differently
    if (error instanceof AuthenticationError) {
      console.error('Supabase authentication error:', error.message);
    }
    
    // Always return a response even on error to prevent blocking requests
    // Allow public routes to proceed even if there's an error
    const pathname = request.nextUrl.pathname;
    if (isPublicRoute(pathname)) {
      return supabaseResponse;
    }
    
    // For protected routes, redirect to home on error
    const url = request.nextUrl.clone();
    url.pathname = '/';
    return NextResponse.redirect(url);
  }

  // IMPORTANT: You *must* return the supabaseResponse object as it is. If you're
  // creating a new response object with NextResponse.next() make sure to:
  // 1. Pass the request in it, like so:
  //    const myNewResponse = NextResponse.next({ request })
  // 2. Copy over the cookies, like so:
  //    myNewResponse.cookies.setAll(supabaseResponse.cookies.getAll())
  // 3. Change the myNewResponse object to fit your needs, but avoid changing
  //    the cookies!
  // 4. Finally:
  //    return myNewResponse
  // If this is not done, you'll be causing issues for yourself, as the cookies
  // will not be set properly, and you might create infinite redirects.

  return supabaseResponse;
}

