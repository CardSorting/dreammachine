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
import { LandingPageProvider } from '../../contexts/LandingPageContext';

/**
 * Landing page content component
 * Uses LandingPageContext to access auth navigation handlers
 */
const LandingPageContent: React.FC = () => {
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

