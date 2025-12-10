'use client';

import React from 'react';
import { DiscoverSlideCard } from './DiscoverSlideCard';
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
      <div className="text-center py-12">
        <div className="w-16 h-16 bg-stone-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <svg className="w-8 h-8 text-stone-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
          </svg>
        </div>
        <h3 className="text-xl font-semibold text-stone-800 mb-2">No slides found</h3>
        <p className="text-stone-600">
          Check back later for new content!
        </p>
      </div>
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
