/**
 * Route protection utilities
 * 
 * Provides utilities for determining route access and protection requirements.
 */

import { locales } from '@/i18n/config';

/**
 * Public routes that don't require authentication
 * Note: These routes may be prefixed with locale (e.g., /en/feed)
 */
const PUBLIC_ROUTES = [
  '/',
  '/auth',
  '/api/auth',
  '/_next',
  '/feed',
  '/hashtags',
] as const;

/**
 * Strip locale prefix from pathname
 * @param pathname - Route pathname (may include locale prefix)
 * @returns Pathname without locale prefix
 */
function stripLocalePrefix(pathname: string): string {
  // Check if pathname starts with a locale
  const localePattern = new RegExp(`^/(${locales.join('|')})(/.*)?$`);
  const match = pathname.match(localePattern);
  
  if (match && match[2]) {
    // Return pathname without locale prefix
    return match[2];
  }
  
  // If it's just a locale (e.g., /en), return /
  if (match && !match[2]) {
    return '/';
  }
  
  // No locale prefix, return as-is
  return pathname;
}

/**
 * Protected profile routes that require authentication
 * These routes should not match the public profile pattern
 */
const PROTECTED_PROFILE_ROUTES = [
  '/profile/settings',
] as const;

/**
 * Public route patterns that don't require authentication
 * These are checked after exact route matches
 */
const PUBLIC_ROUTE_PATTERNS = [
  /^\/profile\/[^/]+$/, // Profile pages (e.g., /profile/user123) - excludes /profile/settings
  /^\/hashtags\/[^/]+$/, // Hashtag pages (e.g., /hashtags/art)
  /^\/(en|es|fr|de|it|pt|ja|zh-CN|ko|ar|ru|hi)(\/.*)?$/, // All locale routes (landing pages and localized content)
] as const;

/**
 * Check if a route is public and doesn't require authentication
 * 
 * @param pathname - Route pathname
 * @returns True if route is public
 * 
 * @example
 * ```ts
 * if (isPublicRoute('/feed')) {
 *   // Allow access without authentication
 * }
 * ```
 */
export function isPublicRoute(pathname: string): boolean {
  // Strip locale prefix to normalize the pathname
  const pathWithoutLocale = stripLocalePrefix(pathname);
  const normalized = pathWithoutLocale.toLowerCase();
  
  // Check exact matches
  if (normalized === '/') {
    return true;
  }
  
  // Check if it's a protected profile route (like /profile/settings)
  const isProtectedProfileRoute = PROTECTED_PROFILE_ROUTES.some(route => {
    return normalized === route.toLowerCase() || normalized.startsWith(route.toLowerCase() + '/');
  });
  
  if (isProtectedProfileRoute) {
    return false; // Protected routes are not public
  }
  
  // Check route prefixes (without locale)
  const isPublicPrefix = PUBLIC_ROUTES.some(route => {
    if (route === '/') return false; // Already handled
    return normalized.startsWith(route.toLowerCase());
  });
  
  if (isPublicPrefix) {
    return true;
  }
  
  // Check route patterns (for dynamic routes) - use pathname with locale for pattern matching
  // since patterns may need to match locale-prefixed routes
  return PUBLIC_ROUTE_PATTERNS.some(pattern => pattern.test(pathname));
}

/**
 * Check if a route requires authentication
 * 
 * @param pathname - Route pathname
 * @returns True if route requires authentication
 * 
 * @example
 * ```ts
 * if (requiresAuth('/feed')) {
 *   // Redirect to login if not authenticated
 * }
 * ```
 */
export function requiresAuth(pathname: string): boolean {
  return !isPublicRoute(pathname);
}

/**
 * Get redirect URL for unauthenticated users
 * 
 * @param defaultPath - Default redirect path (default: '/')
 * @returns Redirect URL
 * 
 * @example
 * ```ts
 * const redirectUrl = getUnauthenticatedRedirect('/login');
 * ```
 */
export function getUnauthenticatedRedirect(defaultPath: string = '/'): string {
  return defaultPath;
}

/**
 * Get redirect URL after successful authentication
 * 
 * @param defaultPath - Default redirect path (default: '/feed')
 * @param returnTo - Optional return-to path from query params
 * @returns Redirect URL
 * 
 * @example
 * ```ts
 * const redirectUrl = getAuthenticatedRedirect('/feed', searchParams.get('returnTo'));
 * ```
 */
export function getAuthenticatedRedirect(
  defaultPath: string = '/feed',
  returnTo?: string | null
): string {
  // Validate returnTo to prevent open redirects
  if (returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//')) {
    return returnTo;
  }
  
  return defaultPath;
}

