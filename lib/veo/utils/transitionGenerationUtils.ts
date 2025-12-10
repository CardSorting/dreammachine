/**
 * Utility functions for transition video generation
 * Handles transition-specific logic and prompt generation
 */

import type { TransitionRequest } from '@/services/veo/orchestration/types';
import type { VeoVideoConfig } from '@/services/veo/types';

/**
 * Create a transition request from start and end images
 */
export function createTransitionRequest(
  startImageData: string,
  endImageData: string | undefined,
  prompt: string,
  config?: VeoVideoConfig,
  storyId?: string,
  pageNumber?: number
): TransitionRequest {
  return {
    type: 'transition',
    prompt,
    startImageData,
    endImageData,
    config,
    storyId,
    pageNumber,
  };
}

/**
 * Determine if interpolation should be used for transition
 */
export function shouldUseInterpolation(
  startImageData: string,
  endImageData?: string
): boolean {
  // Use interpolation if end image is provided and both images are valid
  return !!(
    endImageData &&
    endImageData.trim().length > 0 &&
    startImageData &&
    startImageData.trim().length > 0
  );
}

/**
 * Generate a transition prompt from narration and image prompts
 */
export function generateTransitionPrompt(
  narration: string,
  startPrompt?: string,
  endPrompt?: string
): string {
  // Use narration as primary prompt
  let prompt = narration.trim();
  
  // Enhance with context if available
  if (startPrompt || endPrompt) {
    const context: string[] = [];
    if (startPrompt) {
      context.push(`Starting from: ${startPrompt}`);
    }
    if (endPrompt) {
      context.push(`Transitioning to: ${endPrompt}`);
    }
    prompt = `${prompt}. ${context.join('. ')}`;
  }
  
  return prompt;
}

/**
 * Create transition requests for story pages
 */
export function createTransitionRequestsForStory(
  pages: Array<{
    imageData?: string;
    imageDataPortrait?: string;
    narration?: string;
    imagePrompt?: string;
    pageNumber?: number;
  }>,
  options: {
    storyId?: string;
    config?: VeoVideoConfig;
    usePortrait?: boolean;
  } = {}
): TransitionRequest[] {
  const { storyId, config, usePortrait = false } = options;
  const requests: TransitionRequest[] = [];
  
  for (let i = 0; i < pages.length - 1; i++) {
    const currentPage = pages[i];
    const nextPage = pages[i + 1];
    
    const startImage = usePortrait 
      ? (currentPage.imageDataPortrait || currentPage.imageData)
      : currentPage.imageData;
    
    const endImage = usePortrait
      ? (nextPage.imageDataPortrait || nextPage.imageData)
      : nextPage.imageData;
    
    if (startImage && endImage) {
      const prompt = generateTransitionPrompt(
        currentPage.narration || `Transition from page ${currentPage.pageNumber || i + 1} to ${nextPage.pageNumber || i + 2}`,
        currentPage.imagePrompt,
        nextPage.imagePrompt
      );
      
      requests.push(createTransitionRequest(
        startImage,
        endImage,
        prompt,
        config,
        storyId,
        currentPage.pageNumber || i + 1
      ));
    }
  }
  
  return requests;
}

/**
 * Validate transition request
 */
export function validateTransitionRequest(request: TransitionRequest): {
  valid: boolean;
  error?: string;
} {
  if (!request.startImageData || request.startImageData.trim().length === 0) {
    return {
      valid: false,
      error: 'Start image data is required for transition',
    };
  }
  
  if (!request.prompt || request.prompt.trim().length === 0) {
    return {
      valid: false,
      error: 'Prompt is required for transition',
    };
  }
  
  // End image is optional (interpolation vs simple transition)
  if (request.endImageData && request.endImageData.trim().length === 0) {
    return {
      valid: false,
      error: 'End image data must be non-empty if provided',
    };
  }
  
  return { valid: true };
}
