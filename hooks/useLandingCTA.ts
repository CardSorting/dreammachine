'use client';

import { useCallback } from 'react';
import { useAuthNavigation } from './useAuthNavigation';

/**
 * Custom hook for landing page CTA handlers
 * Centralizes the "Get Started" action that navigates to auth page
 * @returns Object with handleGetStarted function
 */
export function useLandingCTA() {
  const { navigateToAuth } = useAuthNavigation();

  const handleGetStarted = useCallback(() => {
    navigateToAuth('signup');
  }, [navigateToAuth]);

  return {
    handleGetStarted,
  };
}

