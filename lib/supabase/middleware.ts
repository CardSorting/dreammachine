/**
 * Enhanced Middleware with Atomic Session Management
 * 
 * This middleware provides atomic session refresh using Supabase native methods
 * with comprehensive observability and error handling.
 * 
 * Features:
 * - Atomic session operations using centralized session service
 * - Comprehensive observability and logging
 * - Centralized cookie handling with validation
 * - Graceful error handling that doesn't block requests
 * - Efficient route protection with early returns
 * - Automatic session persistence via cookies
 */

import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import type { Database } from './types';
import { supabaseConfig } from './config';
import { isPublicRoute } from './auth/utils/routeProtection';
import {
  createMiddlewareCookieHandler,
  validateSessionCookies,
} from './auth/cookies';
import { sessionService } from './auth/services/sessionService';
import { createSessionObservability } from './auth/observability/sessionObservability';

const ENABLE_DEBUG_LOGGING = process.env.NODE_ENV === 'development';

/**
 * Update Supabase session in middleware using native session management
 * 
 * This function leverages Supabase's native session refresh mechanism via getUser(),
 * which automatically refreshes expired sessions. This eliminates the need for
 * manual session refresh logic and ensures optimal session management.
 * 
 * Best practices:
 * - Uses native Supabase session refresh (getUser() auto-refreshes)
 * - Centralized cookie handling via createMiddlewareCookieHandler
 * - Atomic session operations via centralized session service
 * - Comprehensive observability and logging
 * - Minimal logic between client creation and getUser() call
 * - Graceful error handling that doesn't block requests
 * - Efficient route protection with early returns
 * - Automatic session persistence via cookies
 * 
 * @param request - Next.js request object
 * @returns NextResponse with updated session cookies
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
  const observability = createSessionObservability();
  const operationId = observability.startOperation('updateSession');

  // Response reference that will be updated by cookie handler
  const responseRef: { current: NextResponse } = {
    current: NextResponse.next({ request }),
  };

  try {
    // Validate configuration before creating client
    const url = supabaseConfig.url;
    const anonKey = supabaseConfig.anonKey;

    // Check for placeholder values
    const PLACEHOLDER_URL = 'https://placeholder.supabase.co';
    const PLACEHOLDER_KEY_PREFIX =
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBsYWNlaG9sZGVyIiwicm9sZSI6ImFub24iLCJpYXQiOjE2NDYyMzkwMjIsImV4cCI6MTk2MTgxNTAyMn0.placeholder-signature-for-build';
    const isPlaceholder =
      !url ||
      !anonKey ||
      url === PLACEHOLDER_URL ||
      anonKey === PLACEHOLDER_KEY_PREFIX;

    if (isPlaceholder) {
      // Log error but don't crash - allow public routes to proceed
      if (process.env.NODE_ENV === 'production') {
        console.error(
          '[Middleware] Invalid Supabase configuration detected. NEXT_PUBLIC_* variables must be set as environment variables.'
        );
      }

      observability.logError(
        operationId,
        'updateSession',
        new Error('Invalid Supabase configuration (placeholder values)'),
        { isPlaceholder: true }
      );

      // For public routes, allow them to proceed even with invalid config
      const pathname = request.nextUrl.pathname;
      if (isPublicRoute(pathname)) {
        observability.endOperation(operationId);
        return responseRef.current;
      }

      // For protected routes, redirect to auth (but auth page will also fail)
      const url = request.nextUrl.clone();
      url.pathname = '/auth';
      url.searchParams.set('mode', 'login');
      observability.endOperation(operationId);
      return NextResponse.redirect(url);
    }

    // Validate existing cookies for observability
    const existingCookies = request.cookies.getAll();
    const cookieValidation = validateSessionCookies(existingCookies);
    if (ENABLE_DEBUG_LOGGING) {
      observability.logInfo(operationId, 'updateSession', {
        pathname: request.nextUrl.pathname,
        hasSessionCookies: cookieValidation.hasSessionCookies,
        cookieCount: existingCookies.length,
      });
    }

    // Create Supabase client with centralized cookie handler
    // This ensures consistent cookie management across the application
    // The cookie handler automatically updates responseRef.current as cookies are set
    const supabase = createServerClient<Database>(url, anonKey, {
      cookies: createMiddlewareCookieHandler(request, responseRef),
    });

    // IMPORTANT: Use centralized session service for atomic operations
    // getUser() automatically refreshes expired sessions (native Supabase)
    // The session service provides observability and consistent error handling
    const sessionResult = await sessionService.getSession(supabase);

    // Handle auth errors gracefully (missing sessions are expected for unauthenticated users)
    if (sessionResult.error) {
      const isMissingSession = sessionResult.error.message.includes(
        'session missing'
      );
      if (!isMissingSession && ENABLE_DEBUG_LOGGING) {
        observability.logError(
          operationId,
          'updateSession',
          sessionResult.error,
          {
            pathname: request.nextUrl.pathname,
            hasUser: !!sessionResult.user,
            hasSession: !!sessionResult.session,
          }
        );
      }
    } else if (sessionResult.user && sessionResult.session) {
      // Log successful session refresh
      const metadata = sessionService.getSessionMetadata(sessionResult.session);
      if (ENABLE_DEBUG_LOGGING) {
        observability.logSuccess(operationId, 'updateSession', {
          userId: sessionResult.user.id,
          sessionValid: metadata.isValid,
          timeUntilExpiry: metadata.timeUntilExpiry,
          shouldRefresh: metadata.shouldRefresh,
        });
      }
    }

    // Early return for public routes
    const pathname = request.nextUrl.pathname;
    if (isPublicRoute(pathname)) {
      // Return the current response with any cookie updates
      observability.endOperation(operationId);
      return responseRef.current;
    }

    // Protected routes require authentication
    if (!sessionResult.user) {
      observability.logInfo(operationId, 'updateSession', {
        pathname,
        reason: 'Protected route requires authentication',
      });

      const url = request.nextUrl.clone();
      url.pathname = '/auth';
      url.searchParams.set('mode', 'login');
      url.searchParams.set('returnTo', pathname);
      observability.endOperation(operationId);
      return NextResponse.redirect(url);
    }

    // Session is valid, return response with updated cookies
    observability.logSuccess(operationId, 'updateSession', {
      pathname,
      userId: sessionResult.user.id,
      authenticated: true,
    });
    observability.endOperation(operationId);
    return responseRef.current;
  } catch (error) {
    // Log errors in development, but don't block requests
    observability.logError(operationId, 'updateSession', error as Error, {
      pathname: request.nextUrl.pathname,
    });

    // Allow public routes to proceed even on error
    const pathname = request.nextUrl.pathname;
    if (isPublicRoute(pathname)) {
      // Return the current response even on error
      observability.endOperation(operationId);
      return responseRef.current;
    }

    // For protected routes, redirect to auth on error
    const url = request.nextUrl.clone();
    url.pathname = '/auth';
    url.searchParams.set('mode', 'login');
    observability.endOperation(operationId);
    return NextResponse.redirect(url);
  }
}

