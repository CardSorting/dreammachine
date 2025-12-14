'use client';

import React from 'react';
import Link from 'next/link';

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
  const aspectRatio = image.format === 'portrait' ? 'aspect-[9/16]' : 'aspect-square';

  return (
    <Link
      href={`/feed`}
      className="block bg-white rounded-xl shadow-sm border border-stone-200 overflow-hidden hover:shadow-lg transition-all duration-200 group"
    >
      {/* Image */}
      <div className={`relative w-full ${aspectRatio} bg-stone-100 overflow-hidden`}>
        <img
          src={image.imageUrl}
          alt={image.imagePrompt || 'Generated image'}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
          loading="lazy"
        />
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
