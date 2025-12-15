'use client';

import React from 'react';
import Link from 'next/link';
import type { DiscoverSlide } from '@/types';

interface DiscoverSlideCardProps {
  slide: DiscoverSlide;
}

export const DiscoverSlideCard: React.FC<DiscoverSlideCardProps> = ({ slide }) => {
  // Link to create page for browsing stories
  const href = slide.creatorId ? `/profile/${slide.creatorId}` : '/create';

  return (
    <Link
      href={href}
      className="group block bg-white rounded-lg overflow-hidden border border-stone-200 hover:shadow-lg transition-all duration-200"
    >
      {/* Slide Image */}
      {slide.imageData ? (
        <div className="relative w-full aspect-square bg-stone-100 overflow-hidden">
          <img
            src={slide.imageData}
            alt={slide.slideTitle || slide.storyTitle}
            className="w-full h-full object-cover"
            loading="lazy"
          />
          
          {/* Gradient Overlay for better text readability */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />
        </div>
      ) : (
        <div className="w-full aspect-square flex items-center justify-center bg-stone-200">
          <svg className="w-12 h-12 text-stone-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        </div>
      )}
      
      {/* Content Section */}
      <div className="p-4">
        {/* Story Title */}
        <h3 className="font-semibold text-sm text-stone-800 mb-2 line-clamp-1 group-hover:text-indigo-600 transition-colors">
          {slide.storyTitle}
        </h3>
        
        {/* Slide Title (if exists) */}
        {slide.slideTitle && (
          <h4 className="font-medium text-xs text-stone-600 mb-2 italic">
            {slide.slideTitle}
          </h4>
        )}
        
        {/* Narration Text */}
        <p className="text-sm text-stone-700 line-clamp-3 mb-3 leading-relaxed">
          {slide.narration}
        </p>
        
        {/* Creator Info */}
        {slide.creatorName && (
          <div className="flex items-center gap-2 mb-3">
            {slide.creatorAvatar ? (
              <img
                src={slide.creatorAvatar}
                alt={slide.creatorName}
                className="w-5 h-5 rounded-full"
              />
            ) : (
              <div className="w-5 h-5 rounded-full bg-indigo-500 flex items-center justify-center">
                <span className="text-xs text-white font-semibold">
                  {slide.creatorName.charAt(0).toUpperCase()}
                </span>
              </div>
            )}
            <span className="text-xs text-stone-600">{slide.creatorName}</span>
          </div>
        )}
        
        {/* Engagement Stats */}
        <div className="flex items-center gap-3 text-xs text-stone-500 pt-2 border-t border-stone-100">
          {slide.likeCount !== undefined && slide.likeCount > 0 && (
            <div className="flex items-center gap-1">
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
              </svg>
              <span>{slide.likeCount}</span>
            </div>
          )}
          {slide.viewCount !== undefined && slide.viewCount > 0 && (
            <div className="flex items-center gap-1">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
              </svg>
              <span>{slide.viewCount}</span>
            </div>
          )}
          {slide.commentCount !== undefined && slide.commentCount > 0 && (
            <div className="flex items-center gap-1">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
              <span>{slide.commentCount}</span>
            </div>
          )}
        </div>
      </div>
    </Link>
  );
};
