import { exchangeCodeForSession, getAuthErrorMessage } from '@/lib/supabase/server/services/authService';
import { getAuthenticatedRedirect } from '@/lib/supabase/auth/utils/routeProtection';
import { NextResponse } from 'next/server';

/**
 * Optimized OAuth callback handler
 * 
 * Handles OAuth callbacks from providers (Google, GitHub, etc.)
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
  const createErrorRedirect = (errorMessage: string) => {
    const redirectUrl = new URL('/auth', requestUrl.origin);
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
  // PKCE is handled automatically by @supabase/ssr - native Supabase way
  if (code) {
    try {
      const { error: exchangeError } = await exchangeCodeForSession(code);

      if (exchangeError) {
        if (process.env.NODE_ENV === 'development') {
          console.error('[OAuth Callback] Session exchange error:', exchangeError);
        }
        return NextResponse.redirect(createErrorRedirect(getAuthErrorMessage(exchangeError)));
      }
    } catch (err) {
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
  const redirectPath = getAuthenticatedRedirect('/dashboard', next);
  return NextResponse.redirect(new URL(redirectPath, requestUrl.origin));
}

