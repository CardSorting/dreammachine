'use client';

import React from 'react';
import { DiscoverSlideCard } from './DiscoverSlideCard';
import { EmptyState } from '@/components/ui/EmptyState';
import type { DiscoverSlide } from '@/types';

interface DiscoverGridProps {
  slides: DiscoverSlide[];
  isLoading?: boolean;
}

export const DiscoverGrid: React.FC<DiscoverGridProps> = ({ slides, isLoading = false }) => {
  if (isLoading && slides.length === 0) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2 md:gap-4">
        {[...Array(12)].map((_, i) => (
          <div
            key={i}
            className="aspect-square bg-stone-200 rounded-lg animate-pulse"
          />
        ))}
      </div>
    );
  }

  if (slides.length === 0) {
    return (
      <EmptyState
        title="No slides found"
        description="Check back later for new content!"
      />
    );
  }

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2 md:gap-4">
      {slides.map((slide, index) => (
        <DiscoverSlideCard key={`${slide.storyId}-${slide.pageIndex}-${index}`} slide={slide} />
      ))}
    </div>
  );
};
