import { exchangeCodeForSession, getAuthErrorMessage } from '@/lib/supabase/server/services/authService';
import { getAuthenticatedRedirect } from '@/lib/supabase/auth/utils/routeProtection';
import { NextResponse } from 'next/server';

/**
 * Optimized OAuth callback handler
 * 
 * Handles OAuth callbacks from providers (Google, GitHub, etc.)
 * with modern PKCE flow support. The @supabase/ssr package automatically
 * handles PKCE code exchange and session management.
 * 
 * Best practices:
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

  // Handle OAuth errors from provider
  if (error) {
    console.error('OAuth provider error:', { error, errorDescription });
    
    // Redirect to auth page with error state
    const redirectUrl = new URL('/auth', requestUrl.origin);
    redirectUrl.searchParams.set('mode', 'login');
    redirectUrl.searchParams.set('error', error);
    if (errorDescription) {
      redirectUrl.searchParams.set('error_description', errorDescription);
    }
    // Preserve returnTo if it was in the original request
    if (next) {
      redirectUrl.searchParams.set('returnTo', next);
    }
    
    return NextResponse.redirect(redirectUrl);
  }

  // Exchange authorization code for session
  // PKCE is handled automatically by @supabase/ssr
  if (code) {
    try {
      const { error: exchangeError } = await exchangeCodeForSession(code);

      if (exchangeError) {
        console.error('Session exchange error:', exchangeError);
        
        // Redirect to auth page with error
        const redirectUrl = new URL('/auth', requestUrl.origin);
        redirectUrl.searchParams.set('mode', 'login');
        redirectUrl.searchParams.set('error', getAuthErrorMessage(exchangeError));
        if (next) {
          redirectUrl.searchParams.set('returnTo', next);
        }
        
        return NextResponse.redirect(redirectUrl);
      }
    } catch (err) {
      console.error('Unexpected error during OAuth callback:', err);
      
      // Redirect to auth page with generic error
      const redirectUrl = new URL('/auth', requestUrl.origin);
      redirectUrl.searchParams.set('mode', 'login');
      redirectUrl.searchParams.set('error', 'Authentication failed. Please try again.');
      if (next) {
        redirectUrl.searchParams.set('returnTo', next);
      }
      
      return NextResponse.redirect(redirectUrl);
    }
  }

  // Redirect to the intended destination or default authenticated route
  // getAuthenticatedRedirect validates the path to prevent open redirects
  const redirectPath = getAuthenticatedRedirect('/dashboard', next);
  return NextResponse.redirect(new URL(redirectPath, requestUrl.origin));
}

