/**
 * Custom hook for signout operations
 * 
 * Provides a unified interface for signout with proper state management,
 * error handling, and redirect logic. Follows industry best practices:
 * - Single Responsibility Principle
 * - Proper error handling
 * - Loading state management
 * - Configurable redirect behavior
 * 
 * @example
 * ```tsx
 * function MyComponent() {
 *   const { signOut, isSigningOut, error } = useSignOut({
 *     onSuccess: () => console.log('Signed out successfully'),
 *   });
 *   
 *   return (
 *     <button onClick={signOut} disabled={isSigningOut}>
 *       {isSigningOut ? 'Signing out...' : 'Sign Out'}
 *     </button>
 *   );
 * }
 * ```
 */

'use client';

import { useState, useCallback } from 'react';
import { useAuth } from './useAuth';
import type { AuthError } from '@supabase/supabase-js';
import {
  performSignOutRedirect,
  logSignOutError,
  type SignOutOptions,
  DEFAULT_SIGN_OUT_OPTIONS,
} from '../lib/supabase/auth/utils/signOutUtils';

/**
 * Normalize AuthError to Error type
 */
function normalizeAuthError(error: AuthError | Error | unknown): Error {
  if (error instanceof Error) {
    return error;
  }
  
  // Handle Supabase AuthError
  if (error && typeof error === 'object' && 'message' in error) {
    return new Error(String(error.message));
  }
  
  return new Error('Sign out failed');
}

/**
 * Options for useSignOut hook
 */
export interface UseSignOutOptions extends SignOutOptions {
  /**
   * Callback executed on successful signout (before redirect)
   */
  onSuccess?: () => void;
}

/**
 * Return type for useSignOut hook
 */
export interface UseSignOutReturn {
  /**
   * Function to trigger signout
   */
  signOut: () => Promise<void>;
  
  /**
   * Whether signout is currently in progress
   */
  isSigningOut: boolean;
  
  /**
   * Error that occurred during signout, if any
   */
  error: AuthError | Error | null;
  
  /**
   * Reset error state
   */
  resetError: () => void;
}

/**
 * Hook for handling signout operations
 * 
 * @param options - Configuration options for signout
 * @returns Signout function and state
 */
export function useSignOut(options: UseSignOutOptions = {}): UseSignOutReturn {
  const { signOut: authSignOut, isLoading: isAuthLoading } = useAuth();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [error, setError] = useState<AuthError | Error | null>(null);

  const {
    onSuccess,
    onError,
    onBeforeRedirect,
    ...redirectOptions
  } = options;

  const signOut = useCallback(async () => {
    // Prevent concurrent signout attempts
    if (isSigningOut || isAuthLoading) {
      return;
    }

    setIsSigningOut(true);
    setError(null);

    try {
      // Execute signout via auth service
      const { error: signOutError } = await authSignOut();

      if (signOutError) {
        // Normalize AuthError to Error type for consistent handling
        const normalizedError = normalizeAuthError(signOutError);
        
        logSignOutError(normalizedError);
        setError(normalizedError);
        // onError expects Error type, which we've normalized
        if (onError) {
          onError(normalizedError);
        }
        
        // Still redirect even on error - auth state should update regardless
        // This ensures user is logged out even if there's a network issue
        performSignOutRedirect({
          ...redirectOptions,
          onBeforeRedirect: () => {
            onBeforeRedirect?.();
            onSuccess?.(); // Call success even on error since we're redirecting
          },
        });
        return;
      }

      // Success path
      onSuccess?.();
      
      // Perform redirect with configured options
      performSignOutRedirect({
        ...redirectOptions,
        onBeforeRedirect,
      });
    } catch (err) {
      // Handle unexpected errors
      const normalizedError = normalizeAuthError(err);
      
      logSignOutError(normalizedError, ' Unexpected');
      setError(normalizedError);
      // onError expects Error type, which we've normalized
      if (onError) {
        onError(normalizedError);
      }
      
      // Still redirect on unexpected errors
      performSignOutRedirect({
        ...redirectOptions,
        onBeforeRedirect: () => {
          onBeforeRedirect?.();
          onSuccess?.(); // Call success even on error
        },
      });
    }
    // Note: We don't set isSigningOut(false) here because the page will reload
    // If redirect fails, the component will unmount anyway
  }, [
    authSignOut,
    isSigningOut,
    isAuthLoading,
    onSuccess,
    onError,
    onBeforeRedirect,
    redirectOptions,
  ]);

  const resetError = useCallback(() => {
    setError(null);
  }, []);

  return {
    signOut,
    isSigningOut,
    error,
    resetError,
  };
}
