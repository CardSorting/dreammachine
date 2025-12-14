/**
 * Optimized authentication actions hook
 * 
 * Provides streamlined authentication actions with consolidated error handling.
 * Uses native Supabase auth methods with proper error transformation.
 * 
 * ⚠️ CLIENT-ONLY: This hook must only be used in client components.
 * 
 * Best practices:
 * - Single error handling pattern
 * - Consistent return types
 * - Proper loading state management
 * - Callback support for success/error handling
 */

'use client';

import { useState, useCallback } from 'react';
import { AuthError } from '@supabase/supabase-js';
import * as authService from '../services/authService';
import type { OAuthProvider } from '../types';

// Note: This hook is client-only by design (uses React hooks and 'use client' directive)
// The 'use client' directive ensures this code only runs on the client
// Runtime guards are not needed here as React hooks cannot be used on the server anyway
export interface AuthActions {
  signIn: (email: string, password: string) => Promise<{ error: AuthError | null }>;
  signUp: (email: string, password: string, fullName?: string) => Promise<{ error: AuthError | null; data?: { user: import('@supabase/supabase-js').User | null; session: import('@supabase/supabase-js').Session | null } }>;
  signOut: () => Promise<{ error: AuthError | null }>;
  signInWithOAuth: (provider: OAuthProvider, redirectTo?: string) => Promise<{ error: AuthError | null }>;
  resetPassword: (email: string) => Promise<{ error: AuthError | null }>;
  updatePassword: (newPassword: string) => Promise<{ error: AuthError | null }>;
}

export interface UseAuthActionsOptions {
  onSignInSuccess?: () => void;
  onSignUpSuccess?: () => void;
  onSignOutSuccess?: () => void;
  onError?: (error: AuthError) => void;
}

/**
 * Consolidated error normalization
 * Uses shared normalization from core operations (DRY principle)
 * This ensures consistent error handling across all auth operations
 */
import { normalizeAuthError as coreNormalizeAuthError } from '../core/authOperations';

function normalizeAuthError(error: unknown): AuthError {
  return coreNormalizeAuthError(error);
}

/**
 * Hook for authentication actions with optimized error handling
 * 
 * @param options - Optional callbacks for success/error handling
 * @returns Auth actions object and loading state
 * 
 * @example
 * ```tsx
 * function LoginForm() {
 *   const { signIn, isLoading } = useAuthActions({
 *     onSignInSuccess: () => router.push('/feed'),
 *     onError: (error) => toast.error(error.message),
 *   });
 *   
 *   const handleSubmit = async (e) => {
 *     e.preventDefault();
 *     await signIn(email, password);
 *   };
 * }
 * ```
 */
export function useAuthActions(
  options: UseAuthActionsOptions = {}
): AuthActions & { isLoading: boolean } {
  const [isLoading, setIsLoading] = useState(false);
  const { onSignInSuccess, onSignUpSuccess, onSignOutSuccess, onError } = options;

  const signIn = useCallback(
    async (email: string, password: string) => {
      setIsLoading(true);
      try {
        const { error } = await authService.signIn(email, password);
        
        if (error) {
          const authError = normalizeAuthError(error);
          onError?.(authError);
          return { error: authError };
        }
        
        onSignInSuccess?.();
        return { error: null };
      } catch (err) {
        const error = normalizeAuthError(err);
        onError?.(error);
        return { error };
      } finally {
        setIsLoading(false);
      }
    },
    [onSignInSuccess, onError]
  );

  const signUp = useCallback(
    async (email: string, password: string, fullName?: string) => {
      setIsLoading(true);
      try {
        const { error, data } = await authService.signUp(email, password, fullName);
        
        if (error) {
          const authError = normalizeAuthError(error);
          onError?.(authError);
          return { error: authError };
        }
        
        onSignUpSuccess?.();
        return { error: null, data: data || undefined };
      } catch (err) {
        const error = normalizeAuthError(err);
        onError?.(error);
        return { error };
      } finally {
        setIsLoading(false);
      }
    },
    [onSignUpSuccess, onError]
  );

  const signOut = useCallback(async () => {
    setIsLoading(true);
    try {
      const { error } = await authService.signOut();
      
      if (error) {
        const authError = normalizeAuthError(error);
        onError?.(authError);
        return { error: authError };
      }
      
      onSignOutSuccess?.();
      return { error: null };
    } catch (err) {
      const error = normalizeAuthError(err);
      onError?.(error);
      return { error };
    } finally {
      setIsLoading(false);
    }
  }, [onSignOutSuccess, onError]);

  const signInWithOAuth = useCallback(
    async (provider: OAuthProvider, redirectTo?: string) => {
      setIsLoading(true);
      try {
        const { data, error } = await authService.signInWithOAuth(provider, redirectTo);
        
        if (error) {
          const authError = normalizeAuthError(error);
          onError?.(authError);
          setIsLoading(false);
          return { error: authError };
        }
        
        // OAuth redirects, so we don't call onSignInSuccess here
        // The redirect will happen automatically
        if (data?.url) {
          window.location.href = data.url;
        }
        
        return { error: null };
      } catch (err) {
        const error = normalizeAuthError(err);
        onError?.(error);
        setIsLoading(false);
        return { error };
      }
    },
    [onError]
  );

  const resetPassword = useCallback(
    async (email: string) => {
      setIsLoading(true);
      try {
        const { error } = await authService.resetPassword(email);
        
        if (error) {
          const authError = normalizeAuthError(error);
          onError?.(authError);
          return { error: authError };
        }
        
        return { error: null };
      } catch (err) {
        const error = normalizeAuthError(err);
        onError?.(error);
        return { error };
      } finally {
        setIsLoading(false);
      }
    },
    [onError]
  );

  const updatePassword = useCallback(
    async (newPassword: string) => {
      setIsLoading(true);
      try {
        const { error } = await authService.updatePassword(newPassword);
        
        if (error) {
          const authError = normalizeAuthError(error);
          onError?.(authError);
          return { error: authError };
        }
        
        return { error: null };
      } catch (err) {
        const error = normalizeAuthError(err);
        onError?.(error);
        return { error };
      } finally {
        setIsLoading(false);
      }
    },
    [onError]
  );

  return {
    signIn,
    signUp,
    signOut,
    signInWithOAuth,
    resetPassword,
    updatePassword,
    isLoading,
  };
}
