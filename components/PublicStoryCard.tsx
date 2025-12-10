'use client';

import React from 'react';
import type { Story } from '../types';
import Link from 'next/link';

interface PublicStoryCardProps {
  story: Story;
}

export const PublicStoryCard: React.FC<PublicStoryCardProps> = ({ story }) => {
  const firstPageImage = story.pages[0]?.imageData;
  const pageCount = story.pages.length;

  return (
    <Link
      href={`/stories/${story.id}`}
      className="block bg-white rounded-xl shadow-sm border border-stone-200 overflow-hidden hover:shadow-lg transition-all duration-200 group"
    >
      {/* Image Preview */}
      {firstPageImage && (
        <div className="relative w-full h-48 bg-stone-100 overflow-hidden">
          <img
            src={firstPageImage}
            alt={story.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
          />
          <div className="absolute top-2 right-2 bg-black/50 text-white text-xs px-2 py-1 rounded">
            {pageCount} {pageCount === 1 ? 'page' : 'pages'}
          </div>
        </div>
      )}

      <div className="p-6">
        <h3 className="text-xl font-semibold text-stone-800 mb-2 line-clamp-2 group-hover:text-indigo-600 transition-colors">
          {story.title}
        </h3>

        {/* Creator Info */}
        {(story.creatorName || story.creatorAvatar) && (
          <div className="flex items-center gap-2 mb-3">
            {story.creatorAvatar ? (
              <img
                src={story.creatorAvatar}
                alt={story.creatorName || 'Creator'}
                className="w-6 h-6 rounded-full"
              />
            ) : (
              <div className="w-6 h-6 rounded-full bg-indigo-100 flex items-center justify-center">
                <span className="text-xs text-indigo-600 font-semibold">
                  {story.creatorName?.charAt(0).toUpperCase() || '?'}
                </span>
              </div>
            )}
            <span className="text-sm text-stone-600">{story.creatorName || 'Anonymous'}</span>
          </div>
        )}

        {/* Stats */}
        <div className="flex items-center gap-4 text-sm text-stone-500 flex-wrap">
          {story.viewCount !== undefined && (
            <div className="flex items-center gap-1">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
              </svg>
              <span>{story.viewCount}</span>
            </div>
          )}
          {story.likeCount !== undefined && (
            <div className="flex items-center gap-1">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
              </svg>
              <span>{story.likeCount}</span>
            </div>
          )}
          {story.commentCount !== undefined && (
            <div className="flex items-center gap-1">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
              <span>{story.commentCount}</span>
            </div>
          )}
          {story.styleId && (
            <span className="px-2 py-1 bg-stone-100 rounded text-xs font-medium">
              {story.styleId}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
};

