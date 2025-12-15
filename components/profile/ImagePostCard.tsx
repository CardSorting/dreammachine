'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { isImageUrl } from '@/utils/imageUtils';

export interface ImagePost {
  id: string;
  storyId: string;
  userId: string;
  pageIndex: number;
  imagePrompt: string;
  styleModifier: string | null;
  finalPrompt: string;
  imageUrl: string;
  format: 'square' | 'portrait';
  model: string;
  generationTimeMs: number | null;
  createdAt: string;
  storyTitle?: string;
}

interface ImagePostCardProps {
  image: ImagePost;
}

export const ImagePostCard: React.FC<ImagePostCardProps> = ({ image }) => {
  const [imageError, setImageError] = useState(false);
  const [imageLoading, setImageLoading] = useState(true);
  const aspectRatio = image.format === 'portrait' ? 'aspect-[9/16]' : 'aspect-square';
  
  // Validate imageUrl
  const hasValidUrl = image.imageUrl && isImageUrl(image.imageUrl);

  const handleImageError = () => {
    console.warn('Image failed to load:', image.imageUrl?.substring(0, 100));
    setImageError(true);
    setImageLoading(false);
  };

  const handleImageLoad = () => {
    setImageLoading(false);
  };

  // Link to creator's profile or create page
  const href = image.userId ? `/profile/${image.userId}` : '/create';

  return (
    <Link
      href={href}
      className="block bg-white rounded-xl shadow-sm border border-stone-200 overflow-hidden hover:shadow-lg transition-all duration-200 group"
    >
      {/* Image */}
      <div className={`relative w-full ${aspectRatio} bg-stone-100 overflow-hidden`}>
        {!hasValidUrl || imageError ? (
          // Fallback UI when image URL is invalid or failed to load
          <div className="w-full h-full flex flex-col items-center justify-center bg-stone-200 text-stone-400">
            <svg
              className="w-12 h-12 mb-2"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
            <p className="text-xs text-center px-2">Image unavailable</p>
          </div>
        ) : (
          <>
            {imageLoading && (
              <div className="absolute inset-0 flex items-center justify-center bg-stone-100">
                <div className="w-8 h-8 border-2 border-stone-300 border-t-stone-600 rounded-full animate-spin" />
              </div>
            )}
            <img
              src={image.imageUrl}
              alt={image.imagePrompt || 'Generated image'}
              className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-200 ${
                imageLoading ? 'opacity-0' : 'opacity-100'
              }`}
              loading="lazy"
              onError={handleImageError}
              onLoad={handleImageLoad}
            />
          </>
        )}
        {/* Overlay on hover */}
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
      </div>

      {/* Info */}
      <div className="p-4">
        {image.storyTitle && (
          <h3 className="text-sm font-semibold text-stone-800 mb-1 line-clamp-1 group-hover:text-indigo-600 transition-colors">
            {image.storyTitle}
          </h3>
        )}
        {image.imagePrompt && (
          <p className="text-xs text-stone-600 line-clamp-2">
            {image.imagePrompt}
          </p>
        )}
        <div className="mt-2 flex items-center gap-2 text-xs text-stone-500">
          <span className="px-2 py-0.5 bg-stone-100 rounded text-xs font-medium">
            {image.format}
          </span>
          {image.createdAt && (
            <span>
              {new Date(image.createdAt).toLocaleDateString()}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
};
