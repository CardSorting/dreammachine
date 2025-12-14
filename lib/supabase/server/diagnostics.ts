/**
 * Server Client Diagnostics
 * 
 * Diagnostic utilities to verify session and cookie handling in server actions.
 * Use these to debug issues with session loading and RLS policy violations.
 */

import 'server-only';
import { cookies } from 'next/headers';
import { createClient } from './index';
import { createServerCookieHandler, validateSessionCookies } from '../auth/cookies';
import { sessionService } from '../auth/services/sessionService';

export interface SessionDiagnostics {
  cookiesAvailable: boolean;
  cookieCount: number;
  hasSessionCookies: boolean;
  sessionCookies: Array<{ name: string; hasValue: boolean }>;
  clientCreated: boolean;
  sessionLoaded: boolean;
  userLoaded: boolean;
  userId: string | null;
  authUidAvailable: boolean;
  sessionValid: boolean;
  errors: string[];
}

/**
 * Comprehensive session diagnostics for server actions
 * 
 * This function checks:
 * - Cookie availability
 * - Session cookie presence
 * - Client creation
 * - Session loading
 * - User loading
 * - auth.uid() availability
 * 
 * @returns Detailed diagnostics object
 */
export async function diagnoseServerSession(): Promise<SessionDiagnostics> {
  const diagnostics: SessionDiagnostics = {
    cookiesAvailable: false,
    cookieCount: 0,
    hasSessionCookies: false,
    sessionCookies: [],
    clientCreated: false,
    sessionLoaded: false,
    userLoaded: false,
    userId: null,
    authUidAvailable: false,
    sessionValid: false,
    errors: [],
  };

  try {
    // Step 1: Check if cookies() is available
    console.log('[SessionDiagnostics] Step 1: Checking cookie availability...');
    const cookieStore = await cookies();
    diagnostics.cookiesAvailable = true;
    console.log('[SessionDiagnostics] ✅ Cookies available');

    // Step 2: Get all cookies
    console.log('[SessionDiagnostics] Step 2: Reading cookies...');
    const allCookies = cookieStore.getAll();
    diagnostics.cookieCount = allCookies.length;
    console.log('[SessionDiagnostics] Found', allCookies.length, 'cookies');

    // Step 3: Check for session cookies
    console.log('[SessionDiagnostics] Step 3: Checking for session cookies...');
    const sessionCookieNames = allCookies
      .filter((c) => c.name.includes('sb-') || c.name.includes('supabase'))
      .map((c) => ({
        name: c.name,
        hasValue: !!c.value && c.value.length > 0,
      }));

    diagnostics.sessionCookies = sessionCookieNames;
    diagnostics.hasSessionCookies = sessionCookieNames.length > 0;

    const cookieValidation = validateSessionCookies(allCookies);
    console.log('[SessionDiagnostics] Session cookies:', {
      count: sessionCookieNames.length,
      names: sessionCookieNames.map((c) => c.name),
      hasSessionCookies: cookieValidation.hasSessionCookies,
    });

    // Step 4: Create client
    console.log('[SessionDiagnostics] Step 4: Creating Supabase client...');
    const supabase = await createClient();
    diagnostics.clientCreated = true;
    console.log('[SessionDiagnostics] ✅ Client created');

    // Step 5: Check cookie handler
    console.log('[SessionDiagnostics] Step 5: Verifying cookie handler...');
    const cookieHandler = createServerCookieHandler(cookieStore);
    const handlerCookies = cookieHandler.getAll();
    console.log('[SessionDiagnostics] Cookie handler can read', handlerCookies.length, 'cookies');

    // Step 6: Try to get session
    console.log('[SessionDiagnostics] Step 6: Attempting to load session...');
    const sessionResult = await sessionService.getSession(supabase);

    if (sessionResult.error) {
      diagnostics.errors.push(`Session error: ${sessionResult.error.message}`);
      console.error('[SessionDiagnostics] ❌ Session error:', sessionResult.error.message);
    } else if (sessionResult.session) {
      diagnostics.sessionLoaded = true;
      diagnostics.sessionValid = sessionService.isSessionValid(sessionResult.session);
      console.log('[SessionDiagnostics] ✅ Session loaded:', {
        expiresAt: sessionResult.session.expires_at,
        isValid: diagnostics.sessionValid,
      });
    } else {
      diagnostics.errors.push('No session found');
      console.error('[SessionDiagnostics] ❌ No session found');
    }

    // Step 7: Try to get user
    console.log('[SessionDiagnostics] Step 7: Attempting to load user...');
    if (sessionResult.user) {
      diagnostics.userLoaded = true;
      diagnostics.userId = sessionResult.user.id;
      console.log('[SessionDiagnostics] ✅ User loaded:', sessionResult.user.id);
    } else {
      diagnostics.errors.push('No user found');
      console.error('[SessionDiagnostics] ❌ No user found');
    }

    // Step 8: Verify auth.uid() availability
    console.log('[SessionDiagnostics] Step 8: Verifying auth.uid() availability...');
    if (sessionResult.user && sessionResult.session) {
      // Try to verify session to ensure auth.uid() will work
      try {
        await sessionService.verifySession(supabase, sessionResult.user.id);
        diagnostics.authUidAvailable = true;
        console.log('[SessionDiagnostics] ✅ auth.uid() should be available');
      } catch (error) {
        diagnostics.errors.push(`Session verification failed: ${error instanceof Error ? error.message : String(error)}`);
        console.error('[SessionDiagnostics] ❌ Session verification failed:', error);
      }
    } else {
      diagnostics.errors.push('Cannot verify auth.uid() - no session/user');
      console.error('[SessionDiagnostics] ❌ Cannot verify auth.uid() - no session/user');
    }

    console.log('[SessionDiagnostics] Diagnostics complete:', {
      cookiesAvailable: diagnostics.cookiesAvailable,
      hasSessionCookies: diagnostics.hasSessionCookies,
      sessionLoaded: diagnostics.sessionLoaded,
      userLoaded: diagnostics.userLoaded,
      authUidAvailable: diagnostics.authUidAvailable,
      errors: diagnostics.errors.length,
    });
  } catch (error) {
    diagnostics.errors.push(`Diagnostic error: ${error instanceof Error ? error.message : String(error)}`);
    console.error('[SessionDiagnostics] ❌ Diagnostic error:', error);
  }

  return diagnostics;
}

/**
 * Quick check: Is session available for database operations?
 * 
 * @returns True if session is available and valid
 */
export async function isSessionAvailable(): Promise<boolean> {
  try {
    const supabase = await createClient();
    const sessionResult = await sessionService.getSession(supabase);
    return !!sessionResult.user && !!sessionResult.session && !sessionResult.error;
  } catch {
    return false;
  }
}
