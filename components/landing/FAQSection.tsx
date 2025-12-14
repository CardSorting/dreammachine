'use client';

import React, { useState } from 'react';
import { useTranslations } from '@/hooks/useSafeTranslations';
import { SectionWrapper } from './SectionWrapper';
import { SectionHeader } from './SectionHeader';

interface FAQItemProps {
  question: string;
  answer: string;
  isOpen: boolean;
  onToggle: () => void;
}

const FAQItem: React.FC<FAQItemProps> = ({ question, answer, isOpen, onToggle }) => {
  return (
    <div className="border-b border-stone-200 last:border-b-0">
      <button
        onClick={onToggle}
        className="w-full py-6 text-left flex items-center justify-between gap-4 hover:text-indigo-600 transition-colors"
      >
        <span className="font-semibold text-stone-900 text-lg">{question}</span>
        <svg
          className={`w-5 h-5 text-stone-500 flex-shrink-0 transition-transform ${
            isOpen ? 'rotate-180' : ''
          }`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M19 9l-7 7-7-7"
          />
        </svg>
      </button>
      {isOpen && (
        <div className="pb-6 text-stone-600 leading-relaxed">{answer}</div>
      )}
    </div>
  );
};

export const FAQSection: React.FC = () => {
  const t = useSafeTranslations('faq');
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const handleToggle = (index: number) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  const faqKeys = [
    'generationTime',
    'audioFormats',
    'skills',
    'commercial',
    'limits',
    'security',
    'customization',
    'quality',
  ];

  return (
    <SectionWrapper id="faq" variant="white">
      <SectionHeader
        title={t('title')}
        subtitle={t('subtitle')}
      />

      <div className="max-w-3xl mx-auto">
        <div className="bg-white rounded-2xl border-2 border-stone-200 shadow-lg overflow-hidden">
          {faqKeys.map((key, index) => (
            <FAQItem
              key={key}
              question={t(`items.${key}.question`)}
              answer={t(`items.${key}.answer`)}
              isOpen={openIndex === index}
              onToggle={() => handleToggle(index)}
            />
          ))}
        </div>
      </div>
    </SectionWrapper>
  );
};

