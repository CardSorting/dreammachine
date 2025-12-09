'use client';

import React from 'react';
import type { Story } from '../types';
import Link from 'next/link';

interface StoryCardProps {
  story: Story;
}

export const StoryCard: React.FC<StoryCardProps> = ({ story }) => {
  return (
    <Link
      href={`/stories/${story.id}`}
      className="block bg-white rounded-xl shadow-sm border border-stone-200 overflow-hidden hover:shadow-md transition-shadow"
    >
      <div className="p-6">
        <h3 className="text-xl font-semibold text-stone-800 mb-2 line-clamp-2">
          {story.title}
        </h3>
        <p className="text-sm text-stone-600">
          {story.pages.length} {story.pages.length === 1 ? 'page' : 'pages'}
        </p>
      </div>
    </Link>
  );
};

