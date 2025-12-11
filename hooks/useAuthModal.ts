'use client';

import { useCallback } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Custom hook to navigate to auth page
 * @returns Object with navigation handlers
 */
export function useAuthModal() {
  const router = useRouter();

  const openModal = useCallback((mode: 'login' | 'signup' = 'signup') => {
    router.push(`/auth?mode=${mode}`);
  }, [router]);

  const closeModal = useCallback(() => {
    router.push('/');
  }, [router]);

  const handleSuccess = useCallback(() => {
    // Success is handled by the auth page itself
    // This is kept for backward compatibility
  }, []);

  return {
    isOpen: false, // Always false since we're using a route now
    openModal,
    closeModal,
    handleSuccess,
  };
}

