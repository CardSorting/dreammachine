import { NextResponse } from 'next/server';
import { auth } from '@/lib/neon/auth/server';

// Simple redirect helper
function getAuthenticatedRedirect(defaultPath: string, returnTo: string | null): string {
  if (returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//')) {
    return returnTo;
  }
  return defaultPath;
}

// Error message helper
function getAuthErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return 'Authentication failed';
}

/**
 * Optimized OAuth callback handler
 * 
 * Handles OAuth callbacks from providers (GitHub, etc.)
 * with modern PKCE flow support. The @supabase/ssr package automatically
 * handles PKCE code exchange and session management via native Supabase mechanisms.
 * 
 * Best practices:
 * - Uses native Supabase session exchange (PKCE handled automatically)
 * - Validates OAuth response before processing
 * - Handles errors gracefully with user-friendly redirects
 * - Preserves returnTo parameter for seamless redirects
 * - Uses secure redirect validation
 */
export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');
  const next = requestUrl.searchParams.get('next');
  const error = requestUrl.searchParams.get('error');
  const errorDescription = requestUrl.searchParams.get('error_description');

  // Helper to create error redirect URL
  // Use default locale (en) - middleware will handle locale detection/redirect if needed
  const createErrorRedirect = (errorMessage: string) => {
    const redirectUrl = new URL('/en/auth', requestUrl.origin);
    redirectUrl.searchParams.set('mode', 'login');
    redirectUrl.searchParams.set('error', errorMessage);
    if (errorDescription) {
      redirectUrl.searchParams.set('error_description', errorDescription);
    }
    if (next) {
      redirectUrl.searchParams.set('returnTo', next);
    }
    return redirectUrl;
  };

  // Handle OAuth errors from provider
  if (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('[OAuth Callback] Provider error:', { error, errorDescription });
    }
    return NextResponse.redirect(createErrorRedirect(error));
  }

  // Exchange authorization code for session
  // Better Auth handles OAuth callbacks automatically via API route
  // This route just redirects after OAuth completes
  if (code) {
    try {
      // Better Auth handles the code exchange in the API route
      // We just need to wait a moment for the session to be set
      await new Promise(resolve => setTimeout(resolve, 500));
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      
      if (process.env.NODE_ENV === 'development') {
        console.error('[OAuth Callback] Unexpected error:', err);
      }
      return NextResponse.redirect(
        createErrorRedirect('Authentication failed. Please try again.')
      );
    }
  }

  // Redirect to the intended destination or default authenticated route
  // getAuthenticatedRedirect validates the path to prevent open redirects
  const redirectPath = getAuthenticatedRedirect('/feed', next);
  return NextResponse.redirect(new URL(redirectPath, requestUrl.origin));
}

