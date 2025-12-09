'use client';

import React, { createContext, useContext, ReactNode } from 'react';
import { useLandingCTA } from '../hooks/useLandingCTA';
import { useSmoothScroll } from '../hooks/useSmoothScroll';

interface LandingPageContextValue {
  handleGetStarted: () => void;
  scrollToSection: (id: string) => void;
  authModal: {
    isOpen: boolean;
    closeModal: () => void;
    handleSuccess: () => void;
  };
}

const LandingPageContext = createContext<LandingPageContextValue | undefined>(
  undefined
);

/**
 * Landing page context provider
 * Centralizes landing page state and interactions
 * Prevents prop drilling and duplicate hook calls across components
 */
export const LandingPageProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const { handleGetStarted, authModal } = useLandingCTA();
  const { scrollToSection } = useSmoothScroll();

  const value: LandingPageContextValue = {
    handleGetStarted,
    scrollToSection,
    authModal,
  };

  return (
    <LandingPageContext.Provider value={value}>
      {children}
    </LandingPageContext.Provider>
  );
};

/**
 * Hook to access landing page context
 * Throws error if used outside LandingPageProvider
 */
export const useLandingPageContext = (): LandingPageContextValue => {
  const context = useContext(LandingPageContext);
  if (context === undefined) {
    throw new Error(
      'useLandingPageContext must be used within a LandingPageProvider'
    );
  }
  return context;
};

