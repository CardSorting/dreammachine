/**
 * Signout utility functions and constants
 * 
 * Centralized configuration and helpers for signout operations.
 * Follows DRY principles by consolidating signout-related constants.
 */

/**
 * Default redirect path after signout
 */
export const SIGN_OUT_REDIRECT_PATH = '/' as const;

/**
 * Delay in milliseconds before redirecting after signout
 * Provides visual feedback to users that signout is processing
 */
export const SIGN_OUT_REDIRECT_DELAY_MS = 300 as const;

/**
 * Options for signout operation
 */
export interface SignOutOptions {
  /**
   * Custom redirect path after signout
   * @default '/'
   */
  redirectTo?: string;
  
  /**
   * Delay before redirect in milliseconds
   * @default 300
   */
  redirectDelay?: number;
  
  /**
   * Whether to use full page reload for redirect
   * Full reload ensures all state is cleared
   * @default true
   */
  useFullReload?: boolean;
  
  /**
   * Callback executed before redirect
   */
  onBeforeRedirect?: () => void;
  
  /**
   * Callback executed on signout error
   */
  onError?: (error: Error) => void;
}

/**
 * Default signout options
 */
export const DEFAULT_SIGN_OUT_OPTIONS: Required<Omit<SignOutOptions, 'onBeforeRedirect' | 'onError'>> = {
  redirectTo: SIGN_OUT_REDIRECT_PATH,
  redirectDelay: SIGN_OUT_REDIRECT_DELAY_MS,
  useFullReload: true,
} as const;

/**
 * Perform redirect after signout
 * 
 * @param options - Signout options
 */
export function performSignOutRedirect(options: SignOutOptions = {}): void {
  const {
    redirectTo = DEFAULT_SIGN_OUT_OPTIONS.redirectTo,
    redirectDelay = DEFAULT_SIGN_OUT_OPTIONS.redirectDelay,
    useFullReload = DEFAULT_SIGN_OUT_OPTIONS.useFullReload,
    onBeforeRedirect,
  } = options;

  const redirect = () => {
    onBeforeRedirect?.();
    
    if (useFullReload) {
      // Full page reload ensures all state is cleared
      window.location.href = redirectTo;
    } else {
      // Client-side navigation (less reliable for clearing state)
      window.location.pathname = redirectTo;
    }
  };

  if (redirectDelay > 0) {
    setTimeout(redirect, redirectDelay);
  } else {
    redirect();
  }
}

/**
 * Log signout error in development
 * 
 * @param error - Error to log
 * @param context - Additional context for the error
 */
export function logSignOutError(error: unknown, context?: string): void {
  if (process.env.NODE_ENV === 'development') {
    const prefix = context ? `[SignOut${context}]` : '[SignOut]';
    console.error(`${prefix} Error:`, error);
  }
}
