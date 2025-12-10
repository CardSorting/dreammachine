/**
 * Utility functions for generating cache keys and hashing generation parameters
 * Ensures consistent key generation for request deduplication
 */

import { createHash } from 'crypto';
import type { VeoVideoConfig, VeoReferenceImage, VeoVideoExtensionConfig } from '@/services/veo/types';
import type { GenerationRequest } from '@/services/veo/orchestration/types';

/**
 * Normalize a prompt string for consistent hashing
 */
export function normalizePrompt(prompt: string): string {
  return prompt
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ') // Normalize whitespace
    .replace(/[^\w\s]/g, ''); // Remove special characters for comparison
}

/**
 * Normalize image data for comparison
 * Creates a hash of the image data to compare without storing full base64
 */
export function normalizeImageData(imageData: string): string {
  if (!imageData || imageData.trim().length === 0) {
    return '';
  }
  
  // Remove data URL prefix if present
  const base64Data = imageData.includes(',') 
    ? imageData.split(',')[1] 
    : imageData;
  
  // Create hash of image data (first 1000 chars for speed)
  const sample = base64Data.substring(0, Math.min(1000, base64Data.length));
  return createHash('sha256')
    .update(sample)
    .digest('hex')
    .substring(0, 16); // Use first 16 chars of hash
}

/**
 * Normalize video config for consistent hashing
 */
export function normalizeConfig(config?: VeoVideoConfig): string {
  if (!config) {
    return 'default';
  }
  
  const normalized = {
    aspectRatio: config.aspectRatio || 'default',
    resolution: config.resolution || 'default',
    durationSeconds: config.durationSeconds || 'default',
    negativePrompt: config.negativePrompt ? normalizePrompt(config.negativePrompt) : undefined,
    personGeneration: config.personGeneration || 'default',
    numberOfVideos: config.numberOfVideos || 1,
  };
  
  return JSON.stringify(normalized);
}

/**
 * Normalize reference images for hashing
 */
export function normalizeReferenceImages(referenceImages: VeoReferenceImage[]): string {
  if (!referenceImages || referenceImages.length === 0) {
    return '';
  }
  
  // Sort by reference type for consistent ordering
  const sorted = [...referenceImages].sort((a, b) => 
    a.referenceType.localeCompare(b.referenceType)
  );
  
  // Create hash of normalized image data and types
  const normalized = sorted.map(ref => ({
    type: ref.referenceType,
    imageHash: normalizeImageData(ref.imageData),
  }));
  
  return createHash('sha256')
    .update(JSON.stringify(normalized))
    .digest('hex')
    .substring(0, 16);
}

/**
 * Normalize extension config for hashing
 */
export function normalizeExtensionConfig(config: VeoVideoExtensionConfig): string {
  return JSON.stringify({
    extensionSeconds: config.extensionSeconds,
    prompt: config.prompt ? normalizePrompt(config.prompt) : undefined,
    maxExtensions: config.maxExtensions || 20,
  });
}

/**
 * Generate a cache key for a generation request
 */
export function generateCacheKey(request: GenerationRequest): string {
  const parts: string[] = [request.type];
  
  // Add normalized prompt
  parts.push(`prompt:${normalizePrompt(request.prompt)}`);
  
  // Add config hash
  if (request.config) {
    const configHash = createHash('sha256')
      .update(normalizeConfig(request.config))
      .digest('hex')
      .substring(0, 16);
    parts.push(`config:${configHash}`);
  }
  
  // Type-specific parameters
  switch (request.type) {
    case 'image-to-video':
      parts.push(`image:${normalizeImageData(request.imageData)}`);
      break;
      
    case 'reference-images':
      parts.push(`refs:${normalizeReferenceImages(request.referenceImages)}`);
      break;
      
    case 'transition':
      parts.push(`start:${normalizeImageData(request.startImageData)}`);
      if (request.endImageData) {
        parts.push(`end:${normalizeImageData(request.endImageData)}`);
      }
      break;
      
    case 'extension':
      parts.push(`video:${request.videoUri}`);
      parts.push(`ext:${normalizeExtensionConfig(request.extensionConfig)}`);
      break;
      
    case 'key-moment':
      if (request.imageData) {
        parts.push(`image:${normalizeImageData(request.imageData)}`);
      }
      break;
  }
  
  // Create final hash for shorter key
  return createHash('sha256')
    .update(parts.join('|'))
    .digest('hex')
    .substring(0, 32);
}

/**
 * Generate a hash for generation parameters (for request deduplication)
 */
export function hashGenerationParams(request: GenerationRequest): string {
  return generateCacheKey(request);
}

/**
 * Generate a key for operation tracking
 */
export function generateOperationKey(
  storyId: string | undefined,
  pageNumber: number | undefined
): string {
  if (storyId && pageNumber !== undefined) {
    return `op:${storyId}:${pageNumber}`;
  }
  if (storyId) {
    return `op:${storyId}`;
  }
  return `op:${Date.now()}`;
}
