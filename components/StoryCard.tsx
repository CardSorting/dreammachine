'use client';

import React from 'react';
import type { Story } from '../types';
import Link from 'next/link';

interface StoryCardProps {
  story: Story;
}

export const StoryCard: React.FC<StoryCardProps> = ({ story }) => {
  const isPublic = story.isPublic || false;
  const hasVideo = story.hasVideo || false;

  // If video exists, link to video URL, otherwise just show card
  const cardContent = (
    <div className="p-6">
      <div className="flex items-start justify-between mb-2">
        <h3 className="text-xl font-semibold text-stone-800 line-clamp-2 flex-1">
          {story.title}
        </h3>
        {isPublic && (
          <span className="ml-2 px-2 py-1 bg-green-100 text-green-700 text-xs font-medium rounded-full whitespace-nowrap">
            Public
          </span>
        )}
      </div>
      <div className="flex items-center gap-4 text-sm text-stone-600">
        {hasVideo && story.videoUrl && (
          <p className="flex items-center gap-1">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
            </svg>
            Video
          </p>
        )}
        {isPublic && story.viewCount !== undefined && (
          <p className="flex items-center gap-1">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
            {story.viewCount} views
          </p>
        )}
      </div>
    </div>
  );

  if (hasVideo && story.videoUrl) {
    return (
      <a
        href={story.videoUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="block bg-white rounded-xl shadow-sm border border-stone-200 overflow-hidden hover:shadow-md transition-shadow"
      >
        {cardContent}
      </a>
    );
  }

  return (
    <div className="block bg-white rounded-xl shadow-sm border border-stone-200 overflow-hidden">
      {cardContent}
    </div>
  );
};

