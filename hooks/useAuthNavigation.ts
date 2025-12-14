'use client';

import { useCallback } from 'react';
import { useRouter } from '@/i18n/routing';

/**
 * Custom hook to navigate to auth page
 * @returns Object with navigation handlers
 */
export function useAuthNavigation() {
  const router = useRouter();

  const navigateToAuth = useCallback((mode: 'login' | 'signup' = 'signup') => {
    // Auth route is non-localized, so we can use the path directly
    router.push(`/auth?mode=${mode}`);
  }, [router]);

  const navigateHome = useCallback(() => {
    // Navigate to home (which will be locale-aware)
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
