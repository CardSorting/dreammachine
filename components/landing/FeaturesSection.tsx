'use client';

import React from 'react';
import { SectionHeader } from './SectionHeader';
import { SectionWrapper } from './SectionWrapper';
import { FeatureCard } from './FeatureCard';
import { features } from '../../data/landing/content';

export const FeaturesSection: React.FC = () => {
  return (
    <SectionWrapper id="features" variant="white">
      <SectionHeader
        title="Everything You Need"
        subtitle="Powerful features to transform your music into stunning visual storybooks"
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {features.map((feature, index) => (
          <FeatureCard
            key={index}
            icon={feature.icon}
            title={feature.title}
            description={feature.description}
          />
        ))}
      </div>
    </SectionWrapper>
  );
};

