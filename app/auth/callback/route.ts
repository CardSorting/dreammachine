import { exchangeCodeForSession, getAuthErrorMessage } from '@/lib/supabase/auth/services/authServerService';
import { getAuthenticatedRedirect } from '@/lib/supabase/auth/utils/routeProtection';
import { NextResponse } from 'next/server';

/**
 * OAuth callback handler
 * 
 * Handles the OAuth callback from providers (Google, GitHub, etc.)
 * with modern PKCE flow support. The @supabase/ssr package automatically
 * handles PKCE code exchange.
 */
export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');
  const next = requestUrl.searchParams.get('next');
  const error = requestUrl.searchParams.get('error');
  const errorDescription = requestUrl.searchParams.get('error_description');

  // Handle OAuth errors
  if (error) {
    console.error('OAuth error:', error, errorDescription);
    const redirectUrl = new URL('/auth/error', requestUrl.origin);
    redirectUrl.searchParams.set('error', error);
    if (errorDescription) {
      redirectUrl.searchParams.set('error_description', errorDescription);
    }
    return NextResponse.redirect(redirectUrl);
  }

  // Exchange code for session (PKCE handled automatically by @supabase/ssr)
  if (code) {
    const { error: exchangeError } = await exchangeCodeForSession(code);

    if (exchangeError) {
      console.error('Session exchange error:', exchangeError);
      const redirectUrl = new URL('/auth/error', requestUrl.origin);
      redirectUrl.searchParams.set('error', getAuthErrorMessage(exchangeError));
      return NextResponse.redirect(redirectUrl);
    }
  }

  // Redirect to the intended destination or default authenticated route
  const redirectPath = getAuthenticatedRedirect('/dashboard', next);
  return NextResponse.redirect(new URL(redirectPath, requestUrl.origin));
}

