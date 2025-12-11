'use client';

import { useCallback } from 'react';
import { useAuthModal } from './useAuthModal';

/**
 * Custom hook for landing page CTA handlers
 * Centralizes the "Get Started" action that navigates to auth page
 * @returns Object with handleGetStarted function and auth navigation handlers
 */
export function useLandingCTA() {
  const { openModal, closeModal, handleSuccess } = useAuthModal();

  const handleGetStarted = useCallback(() => {
    openModal('signup');
  }, [openModal]);

  return {
    handleGetStarted,
    authModal: {
      isOpen: false, // Always false since we're using a route now
      closeModal,
      handleSuccess,
    },
  };
}

