'use client';

import React from 'react';
import { Button } from '../Button';
import { SectionWrapper } from './SectionWrapper';
import { useLandingPageContext } from '../../contexts/LandingPageContext';
import { ctaContent } from '../../data/landing/content';

export const CTASection: React.FC = () => {
  const { handleGetStarted, scrollToSection } = useLandingPageContext();

  return (
    <SectionWrapper variant="gradient" containerClassName="max-w-4xl">
      <div className="text-center">
        <h2 className="text-3xl md:text-5xl font-serif font-bold text-white mb-6">
          {ctaContent.primary.title}
        </h2>
        <p className="text-xl text-indigo-100 mb-4 max-w-2xl mx-auto">
          {ctaContent.primary.description}
        </p>
        {ctaContent.primary.urgency && (
          <p className="text-lg text-white font-semibold mb-6">
            {ctaContent.primary.urgency}
          </p>
        )}
        <div className="flex flex-col sm:flex-row gap-4 justify-center mb-6">
          <Button
            onClick={handleGetStarted}
            variant="primary"
            className="bg-white text-indigo-600 hover:bg-indigo-50 text-lg px-8 py-4 shadow-xl"
          >
            {ctaContent.primary.ctaPrimary}
          </Button>
          <Button
            variant="outline"
            className="border-2 border-white text-white hover:bg-white/10 text-lg px-8 py-4"
            onClick={() => scrollToSection('pricing')}
          >
            {ctaContent.primary.ctaSecondary}
          </Button>
        </div>
        {ctaContent.primary.riskReversal && (
          <p className="text-sm text-indigo-200">
            {ctaContent.primary.riskReversal}
          </p>
        )}
      </div>
    </SectionWrapper>
  );
};

