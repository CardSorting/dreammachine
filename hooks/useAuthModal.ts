'use client';

import { useState, useCallback } from 'react';

/**
 * Custom hook to manage auth modal state
 * @returns Object with modal state and handlers
 */
export function useAuthModal() {
  const [isOpen, setIsOpen] = useState(false);

  const openModal = useCallback(() => {
    setIsOpen(true);
  }, []);

  const closeModal = useCallback(() => {
    setIsOpen(false);
  }, []);

  const handleSuccess = useCallback(() => {
    setIsOpen(false);
  }, []);

  return {
    isOpen,
    openModal,
    closeModal,
    handleSuccess,
  };
}

