/**
 * Authentication actions hook
 * 
 * Provides authentication action functions (signIn, signUp, signOut, etc.)
 * that can be used in React components.
 */

'use client';

import { useState, useCallback } from 'react';
import { AuthError } from '@supabase/supabase-js';
import * as authService from '../services/authService';
import type { OAuthProvider } from '../types';
import { getAuthErrorMessage } from '../services/authService';

export interface AuthActions {
  signIn: (email: string, password: string) => Promise<{ error: AuthError | null }>;
  signUp: (email: string, password: string, fullName?: string) => Promise<{ error: AuthError | null }>;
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
 * Hook for authentication actions
 * 
 * @param options - Optional callbacks for success/error handling
 * @returns Auth actions object and loading state
 * 
 * @example
 * ```tsx
 * function LoginForm() {
 *   const { signIn, isLoading } = useAuthActions({
 *     onSignInSuccess: () => router.push('/dashboard'),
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
        const { data, error } = await authService.signIn(email, password);
        
        if (error) {
          const authError = typeof error === 'string' 
            ? { message: error, status: 500 } as AuthError
            : error;
          onError?.(authError);
          return { error: authError };
        }
        
        if (data) {
          onSignInSuccess?.();
        }
        
        return { error: null };
      } catch (err) {
        const error = {
          message: getAuthErrorMessage(err),
          status: 500,
        } as AuthError;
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
        const { data, error } = await authService.signUp(email, password, fullName);
        
        if (error) {
          const authError = typeof error === 'string' 
            ? { message: error, status: 500 } as AuthError
            : error;
          onError?.(authError);
          return { error: authError };
        }
        
        if (data) {
          onSignUpSuccess?.();
        }
        
        return { error: null };
      } catch (err) {
        const error = {
          message: getAuthErrorMessage(err),
          status: 500,
        } as AuthError;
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
        const authError = typeof error === 'string' 
          ? { message: error, status: 500 } as AuthError
          : error;
        onError?.(authError);
        return { error: authError };
      }
      
      onSignOutSuccess?.();
      return { error: null };
    } catch (err) {
      const error = {
        message: getAuthErrorMessage(err),
        status: 500,
      } as AuthError;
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
          const authError = typeof error === 'string' 
            ? { message: error, status: 500 } as AuthError
            : error;
          onError?.(authError);
          setIsLoading(false);
          return { error: authError };
        }
        
        // OAuth redirects, so we don't call onSignInSuccess here
        if (data?.url) {
          window.location.href = data.url;
        }
        
        return { error: null };
      } catch (err) {
        const error = {
          message: getAuthErrorMessage(err),
          status: 500,
        } as AuthError;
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
          const authError = typeof error === 'string' 
            ? { message: error, status: 500 } as AuthError
            : error;
          onError?.(authError);
          return { error: authError };
        }
        
        return { error: null };
      } catch (err) {
        const error = {
          message: getAuthErrorMessage(err),
          status: 500,
        } as AuthError;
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
          const authError = typeof error === 'string' 
            ? { message: error, status: 500 } as AuthError
            : error;
          onError?.(authError);
          return { error: authError };
        }
        
        return { error: null };
      } catch (err) {
        const error = {
          message: getAuthErrorMessage(err),
          status: 500,
        } as AuthError;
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

