'use client';

import React, { useEffect, useMemo } from 'react';
import { readResource } from '../utils/resourceCache';
import { generatePageImage } from '../services/geminiService';
import { isImageUrl, getImageSource } from '../utils/imageUtils';

interface AsyncPageIllustrationProps {
  pageIndex: number;
  imagePrompt: string;
  styleModifier: string;
  onImageLoaded: (base64Data: string) => void;
  cachedData?: string; // If we already have it in the story object (can be URL or base64)
}

/**
 * AsyncPageIllustration Component
 * 
 * Displays page illustrations with support for:
 * - Cached image data (URLs or base64)
 * - On-demand image generation via React Suspense
 * - Automatic image source formatting
 * 
 * Follows best practices:
 * - Uses consolidated image utilities for validation
 * - Memoizes expensive computations
 * - Handles both URL and base64 formats seamlessly
 */
export const AsyncPageIllustration: React.FC<AsyncPageIllustrationProps> = ({ 
  pageIndex, 
  imagePrompt, 
  styleModifier,
  onImageLoaded,
  cachedData
}) => {
  // Check if cachedData is already a URL (from storage) - use consolidated utility
  const isUrl = useMemo(() => isImageUrl(cachedData), [cachedData]);
  
  // If we have a URL, use it directly without regeneration
  if (isUrl && cachedData) {
    return (
      <img 
        src={cachedData} 
        alt={`Illustration for page ${pageIndex + 1}`}
        className="relative z-10 w-full h-auto object-cover rounded-lg shadow-md animate-fade-in"
        loading="lazy"
      />
    );
  }

  // Create a unique key for the cache based on prompt and style
  // We use pageIndex to ensure uniqueness if prompts are identical
  const cacheKey = useMemo(
    () => `img-${pageIndex}-${imagePrompt.substring(0, 32)}`,
    [pageIndex, imagePrompt]
  );

  // If data was passed in (e.g. from previous generation), use it, otherwise suspend
  const fetcher = useMemo(
    () => async () => {
      if (cachedData) return cachedData;
      return await generatePageImage(imagePrompt, styleModifier);
    },
    [cachedData, imagePrompt, styleModifier]
  );

  const imageData = readResource<string>(cacheKey, fetcher);

  // Get properly formatted image source using consolidated utility
  const imageSource = useMemo(
    () => getImageSource(imageData),
    [imageData]
  );

  // Effect to notify parent when data is available (to update story state for export)
  // Only notify if data changed and it's not a URL (URLs don't need to be saved back)
  useEffect(() => {
    if (imageData && imageData !== cachedData && !isImageUrl(imageData)) {
      onImageLoaded(imageData);
    }
  }, [imageData, cachedData, onImageLoaded]);

  return (
    <img 
      src={imageSource} 
      alt={`Illustration for page ${pageIndex + 1}`}
      className="relative z-10 w-full h-auto object-cover rounded-lg shadow-md animate-fade-in"
      loading="lazy"
    />
  );
};
