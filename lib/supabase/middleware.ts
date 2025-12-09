import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import type { Database } from './types';
import { supabaseConfig } from './config';
import { SupabaseError } from './errors';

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
    const supabase = createServerClient<Database>(
      supabaseConfig.url,
      supabaseConfig.anonKey,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value, options }) =>
              request.cookies.set(name, value)
            );
            supabaseResponse = NextResponse.next({
              request,
            });
            cookiesToSet.forEach(({ name, value, options }) =>
              supabaseResponse.cookies.set(name, value, options)
            );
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
    if (authError) {
      console.error('Auth error in middleware:', authError.message);
    }

    // Protected routes that require authentication
    const isProtectedRoute =
      !request.nextUrl.pathname.startsWith('/auth') &&
      !request.nextUrl.pathname.startsWith('/api/auth') &&
      request.nextUrl.pathname !== '/' &&
      !request.nextUrl.pathname.startsWith('/_next') &&
      !request.nextUrl.pathname.startsWith('/api');

    if (!user && isProtectedRoute) {
      // Redirect unauthenticated users to home page
      const url = request.nextUrl.clone();
      url.pathname = '/';
      return NextResponse.redirect(url);
    }
  } catch (error) {
    // If there's an error creating the client, log it but don't block the request
    console.error('Error in updateSession:', error);
    
    // In production, you might want to handle this differently
    if (error instanceof SupabaseError) {
      console.error('Supabase configuration error:', error.message);
    }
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

