/**
 * Route protection utilities
 * 
 * Provides utilities for determining route access and protection requirements.
 */

/**
 * Public routes that don't require authentication
 */
const PUBLIC_ROUTES = [
  '/',
  '/landing',
  '/discover',
  '/auth',
  '/api/auth',
  '/_next',
] as const;

/**
 * Check if a route is public and doesn't require authentication
 * 
 * @param pathname - Route pathname
 * @returns True if route is public
 * 
 * @example
 * ```ts
 * if (isPublicRoute('/landing')) {
 *   // Allow access without authentication
 * }
 * ```
 */
export function isPublicRoute(pathname: string): boolean {
  // Normalize pathname
  const normalized = pathname.toLowerCase();
  
  // Check exact matches
  if (normalized === '/') {
    return true;
  }
  
  // Check route prefixes
  return PUBLIC_ROUTES.some(route => {
    if (route === '/') return false; // Already handled
    return normalized.startsWith(route.toLowerCase());
  });
}

/**
 * Check if a route requires authentication
 * 
 * @param pathname - Route pathname
 * @returns True if route requires authentication
 * 
 * @example
 * ```ts
 * if (requiresAuth('/dashboard')) {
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
 * @param defaultPath - Default redirect path (default: '/dashboard')
 * @param returnTo - Optional return-to path from query params
 * @returns Redirect URL
 * 
 * @example
 * ```ts
 * const redirectUrl = getAuthenticatedRedirect('/dashboard', searchParams.get('returnTo'));
 * ```
 */
export function getAuthenticatedRedirect(
  defaultPath: string = '/dashboard',
  returnTo?: string | null
): string {
  // Validate returnTo to prevent open redirects
  if (returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//')) {
    return returnTo;
  }
  
  return defaultPath;
}

