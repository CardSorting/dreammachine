'use client';

import React from 'react';
import { Button } from '../Button';
import { SectionHeader } from './SectionHeader';
import { SectionWrapper } from './SectionWrapper';
import { useLandingPageContext } from '../../contexts/LandingPageContext';
import { pricingTiers } from '../../data/landing/content';

export const PricingSection: React.FC = () => {
  const { handleGetStarted } = useLandingPageContext();

  return (
    <SectionWrapper id="pricing" variant="white">
      <SectionHeader
        title="Simple, Transparent Pricing"
        subtitle="Choose the plan that works best for you"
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

      <div className="mt-12 text-center">
        <div className="bg-indigo-50 rounded-xl p-6 mb-6 max-w-2xl mx-auto">
          <p className="text-stone-900 font-semibold mb-2">
            💰 Save $500+ per video vs. traditional production
          </p>
          <p className="text-stone-600 text-sm">
            Professional music videos typically cost $500-$5,000. With Storybook Weaver, create unlimited videos starting at just $19/month.
          </p>
        </div>
        <p className="text-stone-600 mb-4">
          All plans include a 14-day free trial. No credit card required.
        </p>
        <p className="text-sm text-stone-500">
          Questions? <a href="#faq" className="text-indigo-600 hover:text-indigo-700 underline">View FAQ</a> or <a href="#contact" className="text-indigo-600 hover:text-indigo-700 underline">Contact us</a>
        </p>
      </div>
    </SectionWrapper>
  );
};

