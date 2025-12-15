/**
 * Middleware for NeonDB authentication using Better Auth
 * Handles session validation and route protection
 */

import { NextResponse, type NextRequest } from 'next/server';
import { auth } from '@/lib/neon/auth/server';

const PUBLIC_ROUTES = [
  '/',
  '/auth',
  '/api/auth',
  '/_next',
  '/favicon.ico',
];

/**
 * Check if a route is public
 * Handles exact matches and prefix matches correctly
 */
function isPublicRoute(pathname: string): boolean {
  // Exact match for homepage
  if (pathname === '/') {
    return true;
  }
  
  // Check if pathname starts with any public route prefix
  // Using exact prefix matching to avoid false positives
  return PUBLIC_ROUTES.some(route => {
    if (route === '/') return false; // Already handled above
    return pathname === route || pathname.startsWith(`${route}/`);
  });
}

/**
 * Update session in middleware
 * Validates Better Auth session and protects routes
 */
export async function updateSession(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // Allow public routes - skip session validation entirely for better performance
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

    if (!session?.session) {
      // No valid session, redirect to auth
      // Preserve the original path for returnTo functionality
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
    // Don't set returnTo on error to avoid redirect loops
    const url = request.nextUrl.clone();
    url.pathname = '/auth';
    url.searchParams.set('mode', 'login');
    return NextResponse.redirect(url);
  }
}
