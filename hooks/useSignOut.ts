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

import { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';

// Sign out utilities
const DEFAULT_SIGN_OUT_OPTIONS = {
  redirectTo: '/',
  redirectDelay: 500,
  useFullReload: false,
};

type SignOutOptions = {
  redirectTo?: string;
  redirectDelay?: number;
  useFullReload?: boolean;
  onBeforeRedirect?: () => void;
};

function performSignOutRedirect(options: SignOutOptions) {
  const { redirectTo = '/', redirectDelay = 500, useFullReload = false, onBeforeRedirect } = options;
  
  onBeforeRedirect?.();
  
  setTimeout(() => {
    if (useFullReload) {
      window.location.href = redirectTo;
    } else {
      window.location.href = redirectTo;
    }
  }, redirectDelay);
}

function logSignOutError(error: Error, prefix = '') {
  if (process.env.NODE_ENV === 'development') {
    console.error(`[useSignOut]${prefix} Error:`, error);
  }
}

/**
 * Normalize error to Error type
 */
function normalizeError(error: Error | unknown): Error {
  if (error instanceof Error) {
    return error;
  }
  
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
  /**
   * Callback executed on signout error
   */
  onError?: (error: Error) => void;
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
  error: Error | null;
  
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
  const { signOut: authSignOut, isLoading: isAuthLoading, user } = useAuth();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const redirectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const resetTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isRedirectingRef = useRef(false);
  const signOutCompleteRef = useRef(false);

  const {
    onSuccess,
    onError,
    onBeforeRedirect,
    ...redirectOptionsRaw
  } = options;

  // Memoize redirectOptions to prevent unnecessary callback recreations
  const redirectOptions = useMemo(
    () => redirectOptionsRaw,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      redirectOptionsRaw.redirectTo,
      redirectOptionsRaw.redirectDelay,
      redirectOptionsRaw.useFullReload,
    ]
  );

  // Cleanup timeouts on unmount
  useEffect(() => {
    return () => {
      if (redirectTimeoutRef.current) {
        clearTimeout(redirectTimeoutRef.current);
      }
      if (resetTimeoutRef.current) {
        clearTimeout(resetTimeoutRef.current);
      }
    };
  }, []);

  // Wait for auth state to clear (user becomes null) before redirecting
  // This ensures the session is fully cleared before we redirect
  useEffect(() => {
    if (isSigningOut && signOutCompleteRef.current && !user && !isRedirectingRef.current) {
      // Session has been cleared, now we can safely redirect
      isRedirectingRef.current = true;
      
      // Clear safety timeout since we're redirecting
      if (resetTimeoutRef.current) {
        clearTimeout(resetTimeoutRef.current);
        resetTimeoutRef.current = null;
      }
      
      performSignOutRedirect({
        ...redirectOptions,
        onBeforeRedirect,
      });
      
      // Reset state after redirect delay + buffer
      const redirectDelay = redirectOptions.redirectDelay ?? DEFAULT_SIGN_OUT_OPTIONS.redirectDelay;
      redirectTimeoutRef.current = setTimeout(() => {
        setIsSigningOut(false);
        isRedirectingRef.current = false;
        signOutCompleteRef.current = false;
      }, redirectDelay + 1000);
    }
  }, [isSigningOut, user, redirectOptions, onBeforeRedirect]);

  // Reset isSigningOut if redirect doesn't happen within reasonable time
  // This prevents infinite loops if redirect fails
  useEffect(() => {
    if (isSigningOut && !isRedirectingRef.current) {
      resetTimeoutRef.current = setTimeout(() => {
        // Check ref value at timeout execution time (not when timeout is set)
        // Only reset if we're still signing out and redirect hasn't started
        // This means the redirect likely failed
        if (isSigningOut && !isRedirectingRef.current) {
          if (process.env.NODE_ENV === 'development') {
            console.warn('[useSignOut] Signout state reset after timeout - redirect may have failed');
          }
          setIsSigningOut(false);
          signOutCompleteRef.current = false;
        }
      }, 10000); // 10 second safety timeout (increased to allow time for session clear)
    }

    return () => {
      if (resetTimeoutRef.current) {
        clearTimeout(resetTimeoutRef.current);
        resetTimeoutRef.current = null;
      }
    };
  }, [isSigningOut]);

  const signOut = useCallback(async () => {
    // Prevent concurrent signout attempts
    if (isSigningOut || isAuthLoading || isRedirectingRef.current) {
      return;
    }

    setIsSigningOut(true);
    setError(null);
    isRedirectingRef.current = false;
    signOutCompleteRef.current = false;

    try {
      // Execute signout via auth service
      const { error: signOutError } = await authSignOut();

      // Give auth state time to update after signout
      // This ensures the SIGNED_OUT event is processed and session is cleared
      // Wait longer to ensure localStorage/cookies are cleared
      await new Promise(resolve => setTimeout(resolve, 500));

      if (signOutError) {
        // Normalize error to Error type for consistent handling
        const normalizedError = normalizeError(signOutError);
        
        logSignOutError(normalizedError);
        setError(normalizedError);
        if (onError) {
          onError(normalizedError);
        }
        
        // Mark signout as complete
        signOutCompleteRef.current = true;
        onSuccess?.();
        
        // Wait a bit more to ensure session is fully cleared from storage
        await new Promise(resolve => setTimeout(resolve, 300));
        
        // Now redirect - session should be cleared by now
        // The useEffect will also handle redirect if user becomes null first
        if (!user || !isRedirectingRef.current) {
          isRedirectingRef.current = true;
          performSignOutRedirect({
            ...redirectOptions,
            onBeforeRedirect: () => {
              onBeforeRedirect?.();
            },
          });
          
          const redirectDelay = redirectOptions.redirectDelay ?? DEFAULT_SIGN_OUT_OPTIONS.redirectDelay;
          redirectTimeoutRef.current = setTimeout(() => {
            setIsSigningOut(false);
            isRedirectingRef.current = false;
            signOutCompleteRef.current = false;
          }, redirectDelay + 1000);
        }
        
        return;
      }

      // Success path
      signOutCompleteRef.current = true;
      onSuccess?.();
      
      // Wait a bit more to ensure session is fully cleared from storage
      await new Promise(resolve => setTimeout(resolve, 300));
      
      // Now redirect - session should be cleared by now
      // The useEffect will also handle redirect if user becomes null first
      if (!user || !isRedirectingRef.current) {
        isRedirectingRef.current = true;
        performSignOutRedirect({
          ...redirectOptions,
          onBeforeRedirect,
        });
        
        const redirectDelay = redirectOptions.redirectDelay ?? DEFAULT_SIGN_OUT_OPTIONS.redirectDelay;
        redirectTimeoutRef.current = setTimeout(() => {
          setIsSigningOut(false);
          isRedirectingRef.current = false;
          signOutCompleteRef.current = false;
        }, redirectDelay + 1000);
      }
    } catch (err) {
      // Handle unexpected errors
      const normalizedError = normalizeError(err);
      
      logSignOutError(normalizedError, ' Unexpected');
      setError(normalizedError);
      if (onError) {
        onError(normalizedError);
      }
      
      // Mark signout as complete
      signOutCompleteRef.current = true;
      onSuccess?.();
      
      // Wait a bit more to ensure session is fully cleared from storage
      await new Promise(resolve => setTimeout(resolve, 300));
      
      // Now redirect - session should be cleared by now
      // The useEffect will also handle redirect if user becomes null first
      if (!user || !isRedirectingRef.current) {
        isRedirectingRef.current = true;
        performSignOutRedirect({
          ...redirectOptions,
          onBeforeRedirect: () => {
            onBeforeRedirect?.();
          },
        });
        
        const redirectDelay = redirectOptions.redirectDelay ?? DEFAULT_SIGN_OUT_OPTIONS.redirectDelay;
        redirectTimeoutRef.current = setTimeout(() => {
          setIsSigningOut(false);
          isRedirectingRef.current = false;
          signOutCompleteRef.current = false;
        }, redirectDelay + 1000);
      }
    }
  }, [
    authSignOut,
    isSigningOut,
    isAuthLoading,
    user,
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
