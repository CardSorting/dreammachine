import createMiddleware from 'next-intl/middleware';
import { type NextRequest, NextResponse } from 'next/server';
import { updateSession } from './lib/supabase/middleware';
import { routing } from './i18n/routing';

// Create next-intl middleware
const intlMiddleware = createMiddleware(routing);

// Non-localized routes that should bypass i18n middleware
// Only routes that truly don't need localization should be here
// Note: API routes and callback routes are handled separately
const NON_LOCALIZED_ROUTES: string[] = [];

function shouldSkipIntl(pathname: string): boolean {
  return NON_LOCALIZED_ROUTES.some(route => 
    pathname === route || pathname.startsWith(`${route}/`)
  );
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  
  // Skip i18n middleware for non-localized routes
  if (shouldSkipIntl(pathname)) {
    // Just handle Supabase session for these routes
    const sessionResponse = await updateSession(request);
    return sessionResponse || NextResponse.next();
  }

  // First, handle i18n routing for localized routes
  const intlResponse = intlMiddleware(request);
  
  // If intl middleware redirects, return early
  if (intlResponse && intlResponse.status === 307) {
    return intlResponse;
  }

  // Then handle Supabase session
  const sessionResponse = await updateSession(request);
  
  // Merge headers from both middlewares
  if (intlResponse && sessionResponse) {
    intlResponse.headers.forEach((value, key) => {
      sessionResponse.headers.set(key, value);
    });
    return sessionResponse;
  }

  return sessionResponse || intlResponse || NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - api (API routes)
     * Feel free to modify this pattern to include more paths.
     */
    '/((?!_next/static|_next/image|favicon.ico|api|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};

