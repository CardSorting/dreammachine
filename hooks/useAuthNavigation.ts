'use client';

import { useCallback } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Custom hook to navigate to auth page
 * @returns Object with navigation handlers
 */
export function useAuthNavigation() {
  const router = useRouter();

  const navigateToAuth = useCallback((mode: 'login' | 'signup' = 'signup') => {
    router.push(`/auth?mode=${mode}`);
  }, [router]);

  const navigateHome = useCallback(() => {
    router.push('/');
  }, [router]);

  const handleSuccess = useCallback(() => {
    // Success is handled by the auth page itself
    // This is kept for backward compatibility
  }, []);

  return {
    navigateToAuth,
    navigateHome,
    handleSuccess,
  };
}
