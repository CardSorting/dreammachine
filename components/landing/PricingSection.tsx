'use client';

import React from 'react';
import { useTranslations } from '@/hooks/useSafeTranslations';
import { Button } from '../Button';
import { SectionHeader } from './SectionHeader';
import { SectionWrapper } from './SectionWrapper';
import { useLandingPageContext } from '../../contexts/LandingPageContext';

export const PricingSection: React.FC = () => {
  const { handleGetStarted } = useLandingPageContext();
  const t = useSafeTranslations('pricing');

  const pricingTiers = [
    {
      name: t('tiers.free.name'),
      price: t('tiers.free.price'),
      period: t('tiers.free.period'),
      description: t('tiers.free.description'),
      features: [
        t('tiers.free.features.0'),
        t('tiers.free.features.1'),
        t('tiers.free.features.2'),
        t('tiers.free.features.3'),
        t('tiers.free.features.4'),
      ],
      cta: t('tiers.free.cta'),
      popular: false,
      valueComparison: t('tiers.free.valueComparison'),
    },
    {
      name: t('tiers.pro.name'),
      price: t('tiers.pro.price'),
      period: t('tiers.pro.period'),
      description: t('tiers.pro.description'),
      features: [
        t('tiers.pro.features.0'),
        t('tiers.pro.features.1'),
        t('tiers.pro.features.2'),
        t('tiers.pro.features.3'),
        t('tiers.pro.features.4'),
        t('tiers.pro.features.5'),
      ],
      cta: t('tiers.pro.cta'),
      popular: true,
      valueComparison: t('tiers.pro.valueComparison'),
    },
    {
      name: t('tiers.enterprise.name'),
      price: t('tiers.enterprise.price'),
      period: t('tiers.enterprise.period'),
      description: t('tiers.enterprise.description'),
      features: [
        t('tiers.enterprise.features.0'),
        t('tiers.enterprise.features.1'),
        t('tiers.enterprise.features.2'),
        t('tiers.enterprise.features.3'),
        t('tiers.enterprise.features.4'),
        t('tiers.enterprise.features.5'),
        t('tiers.enterprise.features.6'),
        t('tiers.enterprise.features.7'),
      ],
      cta: t('tiers.enterprise.cta'),
      popular: false,
      valueComparison: t('tiers.enterprise.valueComparison'),
    },
  ];

  return (
    <SectionWrapper id="pricing" variant="white">
      <SectionHeader
        title={t('title')}
        subtitle={t('subtitle')}
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl mx-auto">
        {pricingTiers.map((tier, index) => (
          <div
            key={index}
            className={`relative rounded-2xl p-8 border-2 transition-all duration-300 ${
              tier.popular
                ? 'border-indigo-600 shadow-xl scale-105 bg-indigo-50/50'
                : 'border-stone-200 bg-white hover:border-indigo-300 hover:shadow-lg'
            }`}
          >
            {tier.popular && (
              <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
                <span className="bg-indigo-600 text-white px-4 py-1 rounded-full text-sm font-semibold">
                  {t('mostPopular')}
                </span>
              </div>
            )}

            <div className="text-center mb-8">
              <h3 className="text-2xl font-serif font-bold text-stone-900 mb-2">
                {tier.name}
              </h3>
              <div className="flex items-baseline justify-center gap-2 mb-2">
                <span className="text-4xl md:text-5xl font-bold text-stone-900">
                  {tier.price}
                </span>
                {tier.period && (
                  <span className="text-stone-600">/{tier.period}</span>
                )}
              </div>
              <p className="text-stone-600 text-sm mb-2">{tier.description}</p>
              {tier.valueComparison && (
                <p className="text-xs text-indigo-600 font-semibold">
                  {tier.valueComparison}
                </p>
              )}
            </div>

            <ul className="space-y-4 mb-8">
              {tier.features.map((feature, featureIndex) => (
                <li key={featureIndex} className="flex items-start gap-3">
                  <svg
                    className="w-5 h-5 text-indigo-600 flex-shrink-0 mt-0.5"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                  <span className="text-stone-700">{feature}</span>
                </li>
              ))}
            </ul>

            <Button
              onClick={handleGetStarted}
              variant={tier.popular ? 'primary' : 'outline'}
              className="w-full"
            >
              {tier.cta}
            </Button>
          </div>
        ))}
      </div>
    </SectionWrapper>
  );
};

