'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { readResource } from '../utils/resourceCache';
import { isImageUrl, getImageSource } from '../utils/imageUtils';
import { getStoryImageGenerationCoordinator } from '../services/imageBufferService/StoryImageGenerationCoordinator';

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

  const [generationError, setGenerationError] = useState<Error | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const coordinator = useMemo(() => getStoryImageGenerationCoordinator(), []);

  // If data was passed in (e.g. from previous generation), use it, otherwise suspend
  const fetcher = useMemo(
    () => async () => {
      if (cachedData) return cachedData;
      
      setIsGenerating(true);
      setGenerationError(null);
      
      try {
        // Use coordinator for rate-limited, priority-based generation
        const imageData = await coordinator.requestGeneration(
          pageIndex,
          imagePrompt,
          styleModifier,
          'high' // High priority for visible pages
        );
        setIsGenerating(false);
        return imageData;
      } catch (error) {
        setIsGenerating(false);
        const err = error instanceof Error ? error : new Error('Image generation failed');
        setGenerationError(err);
        throw err;
      }
    },
    [cachedData, imagePrompt, styleModifier, pageIndex, coordinator, retryKey]
  );

  // Use ErrorBoundary to catch errors, but also track them in state
  let imageData: string | undefined;
  try {
    imageData = readResource<string>(cacheKey, fetcher);
  } catch (error) {
    // If Suspense throws (pending promise), re-throw it for Suspense
    if (error && typeof error === 'object' && 'then' in error && typeof (error as any).then === 'function') {
      throw error;
    }
    // If it's an actual error, ErrorBoundary will catch it
    // But we also set state for UI feedback
    if (error instanceof Error) {
      setGenerationError(error);
    }
    throw error; // Re-throw for ErrorBoundary
  }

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

  // Show error state if generation failed
  if (generationError) {
    const isRateLimit = generationError.message.toLowerCase().includes('rate limit');
    
    return (
      <div className="relative z-10 w-full h-auto flex flex-col items-center justify-center p-8 bg-stone-50 rounded-lg border-2 border-dashed border-stone-300">
        <svg className="w-12 h-12 text-stone-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
        </svg>
        <p className="text-stone-600 font-medium mb-2">Image generation failed</p>
        <p className="text-stone-500 text-sm text-center">
          {isRateLimit 
            ? 'Rate limit reached. Please wait a moment and try again.'
            : generationError.message}
        </p>
        {isRateLimit && (
          <button
            onClick={() => {
              setGenerationError(null);
              // Trigger retry by incrementing retry key (changes fetcher dependency)
              setRetryKey(prev => prev + 1);
            }}
            className="mt-4 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-sm"
          >
            Retry
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="relative">
      {isGenerating && (
        <div className="absolute inset-0 flex items-center justify-center bg-stone-100/80 rounded-lg z-20">
          <div className="flex flex-col items-center">
            <div className="relative w-8 h-8 mb-2">
              <div className="absolute inset-0 border-2 border-stone-300 rounded-full"></div>
              <div className="absolute inset-0 border-2 border-indigo-600 rounded-full border-t-transparent animate-spin"></div>
            </div>
            <p className="text-xs text-stone-600 font-medium">Generating...</p>
          </div>
        </div>
      )}
      <img 
        src={imageSource} 
        alt={`Illustration for page ${pageIndex + 1}`}
        className="relative z-10 w-full h-auto object-cover rounded-lg shadow-md animate-fade-in"
        loading="lazy"
      />
    </div>
  );
};
