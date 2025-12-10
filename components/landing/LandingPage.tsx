'use client';

import React from 'react';
import { HeroSection } from './HeroSection';
import { SocialProofSection } from './SocialProofSection';
import { FeaturedStoriesSection } from './FeaturedStoriesSection';
import { FeaturesSection } from './FeaturesSection';
import { UseCasesSection } from './UseCasesSection';
import { HowItWorksSection } from './HowItWorksSection';
import { PricingSection } from './PricingSection';
import { FAQSection } from './FAQSection';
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
      <SocialProofSection />
      <FeaturedStoriesSection />
      <FeaturesSection />
      <UseCasesSection />
      <HowItWorksSection />
      <PricingSection />
      <FAQSection />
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

