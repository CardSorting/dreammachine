'use client';

import React from 'react';
import { useTranslations } from '@/hooks/useSafeTranslations';
import { SectionWrapper } from './SectionWrapper';
import { SectionHeader } from './SectionHeader';

const segmentIcons = {
  musicians: (
    <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
    </svg>
  ),
  creators: (
    <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
    </svg>
  ),
  labels: (
    <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
    </svg>
  ),
};

const segmentColors = {
  musicians: 'bg-indigo-100 text-indigo-600',
  creators: 'bg-pink-100 text-pink-600',
  labels: 'bg-purple-100 text-purple-600',
};

export const UseCasesSection: React.FC = () => {
  const t = useSafeTranslations('useCases');

  const useCases = [
    {
      segment: 'musicians' as const,
      title: t('items.musicians.title'),
      description: t('items.musicians.description'),
      benefits: [
        t('items.musicians.benefits.0'),
        t('items.musicians.benefits.1'),
        t('items.musicians.benefits.2'),
      ],
    },
    {
      segment: 'creators' as const,
      title: t('items.creators.title'),
      description: t('items.creators.description'),
      benefits: [
        t('items.creators.benefits.0'),
        t('items.creators.benefits.1'),
        t('items.creators.benefits.2'),
      ],
    },
    {
      segment: 'labels' as const,
      title: t('items.labels.title'),
      description: t('items.labels.description'),
      benefits: [
        t('items.labels.benefits.0'),
        t('items.labels.benefits.1'),
        t('items.labels.benefits.2'),
      ],
    },
  ];

  return (
    <SectionWrapper id="use-cases" variant="stone">
      <SectionHeader
        title={t('title')}
        subtitle={t('subtitle')}
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {useCases.map((useCase, index) => (
          <div
            key={index}
            className="bg-white rounded-2xl p-8 border-2 border-stone-200 hover:border-indigo-300 hover:shadow-xl transition-all"
          >
            <div className={`w-16 h-16 ${segmentColors[useCase.segment]} rounded-xl flex items-center justify-center mb-6`}>
              {segmentIcons[useCase.segment]}
            </div>
            <h3 className="text-2xl font-serif font-bold text-stone-900 mb-3">
              {useCase.title}
            </h3>
            <p className="text-stone-600 mb-6">{useCase.description}</p>
            <ul className="space-y-3">
              {useCase.benefits.map((benefit, benefitIndex) => (
                <li key={benefitIndex} className="flex items-start gap-3">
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
                  <span className="text-stone-700">{benefit}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </SectionWrapper>
  );
};

