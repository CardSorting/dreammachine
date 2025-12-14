'use client';

import React, { useState } from 'react';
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
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const handleToggle = (index: number) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  const faqs = [
    {
      question: 'How long does it take to create a video?',
      answer: 'Most videos are generated in under 5 minutes. Processing time depends on the length of your audio file, but typically ranges from 2-10 minutes.',
    },
    {
      question: 'What audio formats do you support?',
      answer: 'We support all common audio formats including MP3, WAV, M4A, FLAC, and more. Upload any audio file up to 10 minutes in length.',
    },
    {
      question: 'Do I need video production skills?',
      answer: 'Not at all! Our AI handles everything. Just upload your music, choose a style, and let our platform create your visual storybook automatically.',
    },
    {
      question: 'Can I use the videos commercially?',
      answer: 'Yes! All videos created on our platform can be used for commercial purposes, including social media, YouTube, and promotional materials.',
    },
    {
      question: 'Is there a limit on how many videos I can create?',
      answer: 'No! Our platform is free to use with generous rate limits to ensure fair usage. Create as many videos as you need.',
    },
    {
      question: 'Is my music secure and private?',
      answer: 'Absolutely. We use enterprise-grade security and encryption. Your audio files are processed securely and never shared with third parties.',
    },
    {
      question: 'Can I customize the visual style?',
      answer: 'Yes! You can choose from multiple visual styles and customize colors, themes, and visual elements to match your brand.',
    },
    {
      question: 'What video quality do I get?',
      answer: 'All videos are exported in high quality. You can download your videos in HD (1080p) format.',
    },
  ];

  return (
    <SectionWrapper id="faq" variant="white">
      <SectionHeader
        title="Frequently Asked Questions"
        subtitle="Everything you need to know about Storybook Weaver"
      />

      <div className="max-w-3xl mx-auto">
        <div className="bg-white rounded-2xl border-2 border-stone-200 shadow-lg overflow-hidden">
          {faqs.map((faq, index) => (
            <FAQItem
              key={index}
              question={faq.question}
              answer={faq.answer}
              isOpen={openIndex === index}
              onToggle={() => handleToggle(index)}
            />
          ))}
        </div>
      </div>
    </SectionWrapper>
  );
};
