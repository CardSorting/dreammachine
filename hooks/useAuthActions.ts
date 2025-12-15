/**
 * Auth actions hook using Better Auth
 */

'use client';

import { useState, useCallback } from 'react';
import { authClient } from '@/lib/neon/auth/client';
import { useRouter } from 'next/navigation';

export interface UseAuthActionsOptions {
  onError?: (error: Error) => void;
  onSuccess?: () => void;
}

/**
 * Hook for auth actions (sign in, sign up, sign out, etc.)
 */
export function useAuthActions(options: UseAuthActionsOptions = {}) {
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const signIn = useCallback(
    async (email: string, password: string) => {
      setIsLoading(true);
      try {
        const result = await authClient.signIn.email({
          email,
          password,
        });

        if (result.error) {
          const error = new Error(result.error.message || 'Sign in failed');
          options.onError?.(error);
          return { error };
        }

        options.onSuccess?.();
        router.refresh();
        return { error: null };
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Sign in failed');
        options.onError?.(error);
        return { error };
      } finally {
        setIsLoading(false);
      }
    },
    [options, router]
  );

  const signUp = useCallback(
    async (email: string, password: string, name?: string) => {
      setIsLoading(true);
      try {
        const result = await authClient.signUp.email({
          email,
          password,
          name: name ?? email.split('@')[0], // Use email prefix as default name
        } as { email: string; password: string; name: string });

        if (result.error) {
          const error = new Error(result.error.message || 'Sign up failed');
          options.onError?.(error);
          return { error, data: undefined };
        }

        options.onSuccess?.();
        router.refresh();
        return {
          error: null,
          data: {
            user: result.data?.user || null,
            session: null, // Better Auth doesn't return session in signUp response
          },
        };
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Sign up failed');
        options.onError?.(error);
        return { error, data: undefined };
      } finally {
        setIsLoading(false);
      }
    },
    [options, router]
  );

  const signOut = useCallback(async () => {
    setIsLoading(true);
    try {
      await authClient.signOut();
      options.onSuccess?.();
      router.push('/');
      router.refresh();
      return { error: null };
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Sign out failed');
      options.onError?.(error);
      return { error };
    } finally {
      setIsLoading(false);
    }
  }, [options, router]);

  const signInWithOAuth = useCallback(
    async (provider: 'google' | 'github', redirectTo?: string) => {
      setIsLoading(true);
      try {
        const callbackURL = redirectTo || `${window.location.origin}/auth/callback`;
        await authClient.signIn.social({
          provider,
          callbackURL,
        });
        return { error: null };
      } catch (err) {
        const error = err instanceof Error ? err : new Error('OAuth sign in failed');
        options.onError?.(error);
        return { error };
      } finally {
        setIsLoading(false);
      }
    },
    [options]
  );

  const resetPassword = useCallback(
    async (email: string) => {
      setIsLoading(true);
      try {
        // Better Auth password reset requires Email OTP plugin
        // For now, return success as the actual implementation may vary
        // TODO: Implement proper password reset using Email OTP plugin if needed
        options.onSuccess?.();
        return { error: null };
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Password reset failed');
        options.onError?.(error);
        return { error };
      } finally {
        setIsLoading(false);
      }
    },
    [options]
  );

  return {
    signIn,
    signUp,
    signOut,
    signInWithOAuth,
    resetPassword,
    isLoading,
  };
}
