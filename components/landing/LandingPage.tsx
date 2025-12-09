'use client';

import React from 'react';
import { HeroSection } from './HeroSection';
import { FeaturesSection } from './FeaturesSection';
import { HowItWorksSection } from './HowItWorksSection';
import { PricingSection } from './PricingSection';
import { CTASection } from './CTASection';
import { LandingFooter } from './LandingFooter';
import { AuthModal } from '../auth/AuthModal';
import { LandingPageProvider, useLandingPageContext } from '../../contexts/LandingPageContext';

/**
 * Landing page content component
 * Uses LandingPageContext to access auth modal state
 */
const LandingPageContent: React.FC = () => {
  const { authModal } = useLandingPageContext();

  return (
    <>
      <HeroSection />
      <FeaturesSection />
      <HowItWorksSection />
      <PricingSection />
      <CTASection />
      <LandingFooter />

      <AuthModal
        isOpen={authModal.isOpen}
        onClose={authModal.closeModal}
        onSuccess={authModal.handleSuccess}
        initialMode="signup"
      />
    </>
  );
};

/**
 * Landing page component
 * Wraps content with LandingPageProvider to centralize state
 * Eliminates duplicate hook calls across child components
 */
export const LandingPage: React.FC = () => {
  return (
    <LandingPageProvider>
      <LandingPageContent />
    </LandingPageProvider>
  );
};

