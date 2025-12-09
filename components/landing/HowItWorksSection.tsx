'use client';

import React from 'react';
import { SectionHeader } from './SectionHeader';
import { SectionWrapper } from './SectionWrapper';
import { StepCard } from './StepCard';
import { steps } from '../../data/landing/content';

export const HowItWorksSection: React.FC = () => {
  return (
    <SectionWrapper variant="stone">
      <SectionHeader
        title="How It Works"
        subtitle="Transform your music into visual storybooks in three simple steps"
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

