/**
 * Middleware for NeonDB authentication using Better Auth
 * Handles session validation and route protection
 */

import { NextResponse, type NextRequest } from 'next/server';
import { auth } from '@/lib/neon/auth/server';

const PUBLIC_ROUTES = [
  '/auth',
  '/api/auth',
  '/_next',
  '/favicon.ico',
  '/api',
];

/**
 * Check if a route is public
 */
function isPublicRoute(pathname: string): boolean {
  return PUBLIC_ROUTES.some(route => pathname.startsWith(route));
}

/**
 * Update session in middleware
 * Validates Better Auth session and protects routes
 */
export async function updateSession(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // Allow public routes
  if (isPublicRoute(pathname)) {
    return NextResponse.next();
  }

  try {
    // Get session from Better Auth
    const cookieHeader = request.headers.get('cookie') || '';
    const session = await auth.api.getSession({
      headers: {
        cookie: cookieHeader,
      },
    });

    if (!session?.data?.session) {
      // No valid session, redirect to auth
      const url = request.nextUrl.clone();
      url.pathname = '/auth';
      url.searchParams.set('mode', 'login');
      url.searchParams.set('returnTo', pathname);
      return NextResponse.redirect(url);
    }

    // Session exists, allow request
    return NextResponse.next();
  } catch (error) {
    console.error('[Middleware] Error validating session:', error);
    
    // On error, redirect to auth for protected routes
    const url = request.nextUrl.clone();
    url.pathname = '/auth';
    url.searchParams.set('mode', 'login');
    return NextResponse.redirect(url);
  }
}
