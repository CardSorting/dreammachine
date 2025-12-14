'use client';

import React from 'react';
import { useSafeTranslations } from '@/hooks/useSafeTranslations';
import { Button } from '../Button';
import { SectionWrapper } from './SectionWrapper';
import { useLandingPageContext } from '../../contexts/LandingPageContext';

export const CTASection: React.FC = () => {
  const { handleGetStarted, scrollToSection } = useLandingPageContext();
  const t = useSafeTranslations('cta.primary');

  return (
    <SectionWrapper variant="gradient" containerClassName="max-w-4xl">
      <div className="text-center">
        <h2 className="text-3xl md:text-5xl font-serif font-bold text-white mb-6">
          {t('title')}
        </h2>
        <p className="text-xl text-indigo-100 mb-4 max-w-2xl mx-auto">
          {t('description')}
        </p>
        {t('urgency') && (
          <p className="text-lg text-white font-semibold mb-6">
            {t('urgency')}
          </p>
        )}
        <div className="flex flex-col sm:flex-row gap-4 justify-center mb-6">
          <Button
            onClick={handleGetStarted}
            variant="primary"
            className="bg-white text-indigo-600 hover:bg-indigo-50 text-lg px-8 py-4 shadow-xl"
          >
            {t('ctaPrimary')}
          </Button>
          <Button
            variant="outline"
            className="border-2 border-white text-white hover:bg-white/10 text-lg px-8 py-4"
            onClick={() => scrollToSection('how-it-works')}
          >
            {t('ctaSecondary')}
          </Button>
        </div>
        {t('riskReversal') && (
          <p className="text-sm text-indigo-200">
            {t('riskReversal')}
          </p>
        )}
      </div>
    </SectionWrapper>
  );
};

