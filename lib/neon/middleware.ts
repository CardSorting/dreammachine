/**
 * Middleware for NeonDB authentication
 * Handles session validation and route protection
 */

import { NextResponse, type NextRequest } from 'next/server';

const PUBLIC_ROUTES = [
  '/auth',
  '/api/auth',
  '/_next',
  '/favicon.ico',
];

/**
 * Check if a route is public
 */
function isPublicRoute(pathname: string): boolean {
  return PUBLIC_ROUTES.some(route => pathname.startsWith(route));
}

/**
 * Update session in middleware
 * For now, this is a simplified version that just checks for session cookie
 */
export async function updateSession(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // Allow public routes
  if (isPublicRoute(pathname)) {
    return NextResponse.next();
  }

  // Check for session cookie
  const sessionCookie = request.cookies.get('neon_session');
  
  if (!sessionCookie) {
    // Redirect to auth for protected routes
    const url = request.nextUrl.clone();
    url.pathname = '/auth';
    url.searchParams.set('mode', 'login');
    url.searchParams.set('returnTo', pathname);
    return NextResponse.redirect(url);
  }

  // Session exists, allow request
  return NextResponse.next();
}
