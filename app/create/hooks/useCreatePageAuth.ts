/**
 * Authentication hook for the create page
 * Handles auth redirect logic
 */

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { AUTH_REDIRECT_PATH } from '../constants';

/**
 * Hook to handle authentication redirect for create page
 */
export function useCreatePageAuth() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!authLoading && !user) {
      router.push(AUTH_REDIRECT_PATH);
    }
  }, [user, authLoading, router]);

  return {
    user,
    authLoading,
    isAuthenticated: !!user,
  };
}
