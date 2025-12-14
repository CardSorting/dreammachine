'use client';

import React from 'react';
import { Button } from '../Button';
import { SectionHeader } from './SectionHeader';
import { SectionWrapper } from './SectionWrapper';
import { useLandingPageContext } from '../../contexts/LandingPageContext';

export const PricingSection: React.FC = () => {
  const { handleGetStarted } = useLandingPageContext();

  const pricingTiers = [
    {
      name: 'Free',
      price: '$0',
      period: 'forever',
      description: 'Perfect for trying out the platform',
      features: [
        '3 videos per month',
        'Basic visual styles',
        'Standard processing',
        'Cloud storage',
        'HD video export',
      ],
      cta: 'Get Started',
      popular: false,
      valueComparison: 'vs. $500+ for traditional video production',
    },
    {
      name: 'Pro',
      price: '$19',
      period: 'month',
      description: 'For musicians and creators',
      features: [
        'Unlimited videos',
        'All visual styles',
        'Priority processing',
        'Advanced customization',
        '4K video export',
        'Priority support',
      ],
      cta: 'Start Free Trial',
      popular: true,
      valueComparison: 'Save $500+ per video vs. traditional production',
    },
    {
      name: 'Enterprise',
      price: 'Custom',
      period: '',
      description: 'For labels and organizations',
      features: [
        'Everything in Pro',
        'Custom video limits',
        'API access for automation',
        'Bulk processing capabilities',
        'Dedicated account manager',
        'Custom integrations',
        'SLA guarantee (99.9% uptime)',
        'White-label options',
      ],
      cta: 'Contact Sales',
      popular: false,
      valueComparison: 'Scale content production for your entire roster',
    },
  ];

  return (
    <SectionWrapper id="pricing" variant="white">
      <SectionHeader
        title="Simple, Transparent Pricing"
        subtitle="Choose the plan that's right for you"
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
                  Most Popular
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
