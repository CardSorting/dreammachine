/**
 * Utility functions for batch video generation
 * Handles batch request creation, validation, and result processing
 */

import type { Story, StoryPage } from '@/types';
import type { GenerationRequest, BatchGenerationResult, GenerationResult } from '@/services/veo/orchestration/types';
import type { BatchGenerationOptions } from '@/services/veo/orchestration/types';

/**
 * Create batch requests from story pages
 */
export function createBatchRequest(
  pages: StoryPage[],
  options: {
    storyId?: string;
    type?: 'transition' | 'image-to-video';
    config?: import('@/services/veo/types').VeoVideoConfig;
  } = {}
): GenerationRequest[] {
  const { storyId, type = 'image-to-video', config } = options;
  const requests: GenerationRequest[] = [];
  
  for (let i = 0; i < pages.length; i++) {
    const page = pages[i];
    const pageNumber = page.pageNumber || i + 1;
    
    if (type === 'transition' && i < pages.length - 1) {
      // Create transition request between current and next page
      if (page.imageData && pages[i + 1]?.imageData) {
        requests.push({
          type: 'transition',
          prompt: page.narration || `Transition from page ${pageNumber} to ${pageNumber + 1}`,
          startImageData: page.imageData,
          endImageData: pages[i + 1].imageData,
          config,
          storyId,
          pageNumber,
        });
      }
    } else if (type === 'image-to-video' && page.imageData) {
      // Create image-to-video request for this page
      requests.push({
        type: 'image-to-video',
        prompt: page.narration || page.imagePrompt || `Video for page ${pageNumber}`,
        imageData: page.imageData,
        config,
        storyId,
        pageNumber,
      });
    }
  }
  
  return requests;
}

/**
 * Validate batch request parameters
 */
export function validateBatchRequest(requests: GenerationRequest[]): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  
  if (!requests || requests.length === 0) {
    errors.push('Batch request must contain at least one request');
    return { valid: false, errors };
  }
  
  for (let i = 0; i < requests.length; i++) {
    const request = requests[i];
    
    // Validate prompt
    if (!request.prompt || request.prompt.trim().length === 0) {
      errors.push(`Request ${i + 1}: Prompt is required`);
    }
    
    // Type-specific validation
    switch (request.type) {
      case 'image-to-video':
        if (!request.imageData || request.imageData.trim().length === 0) {
          errors.push(`Request ${i + 1}: Image data is required for image-to-video`);
        }
        break;
        
      case 'reference-images':
        if (!request.referenceImages || request.referenceImages.length === 0) {
          errors.push(`Request ${i + 1}: Reference images are required`);
        }
        if (request.referenceImages.length > 3) {
          errors.push(`Request ${i + 1}: Maximum 3 reference images allowed`);
        }
        break;
        
      case 'transition':
        if (!request.startImageData || request.startImageData.trim().length === 0) {
          errors.push(`Request ${i + 1}: Start image data is required for transition`);
        }
        break;
        
      case 'extension':
        if (!request.videoUri || request.videoUri.trim().length === 0) {
          errors.push(`Request ${i + 1}: Video URI is required for extension`);
        }
        if (!request.extensionConfig) {
          errors.push(`Request ${i + 1}: Extension config is required`);
        }
        break;
    }
  }
  
  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Process batch results and map them back to pages
 */
export function processBatchResults(
  results: GenerationResult[],
  requests: GenerationRequest[],
  storyId?: string
): BatchGenerationResult {
  const successful = results.filter(r => r.success && r.videoUrl).length;
  const failed = results.filter(r => !r.success).length;
  const cached = results.filter(r => r.cacheHit).length;
  
  return {
    results,
    total: results.length,
    successful,
    failed,
    cached,
  };
}

/**
 * Deduplicate requests in a batch
 * Returns unique requests and a mapping from original index to unique index
 */
export function deduplicateRequests(
  requests: GenerationRequest[]
): {
  uniqueRequests: GenerationRequest[];
  mapping: Map<number, number>; // original index -> unique index
} {
  const seen = new Map<string, number>(); // cache key -> unique index
  const uniqueRequests: GenerationRequest[] = [];
  const mapping = new Map<number, number>();
  
  // Import generateCacheKey
  const { generateCacheKey } = require('./generationKeyUtils');
  
  for (let i = 0; i < requests.length; i++) {
    const request = requests[i];
    const key = generateCacheKey(request);
    
    if (seen.has(key)) {
      // Map to existing unique request
      mapping.set(i, seen.get(key)!);
    } else {
      // New unique request
      const uniqueIndex = uniqueRequests.length;
      uniqueRequests.push(request);
      seen.set(key, uniqueIndex);
      mapping.set(i, uniqueIndex);
    }
  }
  
  return { uniqueRequests, mapping };
}

/**
 * Map batch results back to original request indices
 */
export function mapResultsToRequests(
  uniqueResults: GenerationResult[],
  mapping: Map<number, number>
): GenerationResult[] {
  const results: GenerationResult[] = [];
  
  for (let i = 0; i < mapping.size; i++) {
    const uniqueIndex = mapping.get(i);
    if (uniqueIndex !== undefined && uniqueIndex < uniqueResults.length) {
      results.push(uniqueResults[uniqueIndex]);
    } else {
      // Should not happen, but provide error result
      results.push({
        success: false,
        error: 'Result mapping error',
      });
    }
  }
  
  return results;
}
