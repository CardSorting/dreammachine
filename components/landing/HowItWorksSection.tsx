'use client';

import React from 'react';
import { SectionHeader } from './SectionHeader';
import { SectionWrapper } from './SectionWrapper';
import { StepCard } from './StepCard';

export const HowItWorksSection: React.FC = () => {
  const steps = [
    {
      number: '1',
      title: 'Upload Your Music',
      description: 'Upload your audio file in any format. Whether it\'s a full track, demo, or snippet, our platform accepts it all. Add optional context about the mood or theme to guide the visualization.',
      icon: (
        <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
        </svg>
      ),
    },
    {
      number: '2',
      title: 'Watch the Machine Dream',
      description: 'Our AI analyzes your music and generates stunning visuals that sync with every beat and melody. It creates a video where each scene flows seamlessly with your sound.',
      icon: (
        <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
        </svg>
      ),
    },
    {
      number: '3',
      title: 'Your Video Awaits',
      description: 'Download your beautifully crafted video. Share it on social media, use it for promotion, or keep it as a unique visual representation of your music.',
      icon: (
        <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
        </svg>
      ),
    },
  ];

  return (
    <SectionWrapper id="how-it-works" variant="stone">
      <SectionHeader
        title="How It Works"
        subtitle="Create your music video in three simple steps"
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-12">
        {steps.map((step, index) => (
          <StepCard
            key={index}
            number={step.number}
            title={step.title}
            description={step.description}
            icon={step.icon}
            showConnector={index < steps.length - 1}
          />
        ))}
      </div>
    </SectionWrapper>
  );
};
