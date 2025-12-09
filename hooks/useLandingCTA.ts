'use client';

import { useCallback } from 'react';
import { useAuthModal } from './useAuthModal';

/**
 * Custom hook for landing page CTA handlers
 * Centralizes the "Get Started" action that opens the auth modal
 * @returns Object with handleGetStarted function and auth modal state
 */
export function useLandingCTA() {
  const { isOpen, openModal, closeModal, handleSuccess } = useAuthModal();

  const handleGetStarted = useCallback(() => {
    openModal();
  }, [openModal]);

  return {
    handleGetStarted,
    authModal: {
      isOpen,
      closeModal,
      handleSuccess,
    },
  };
}

