/**
 * Image Generation Core Utilities
 * Shared pure functions for image generation operations
 * Extracted common logic following DRY principles
 * 
 * @module services/imageBufferService/core/ImageGenerationCore
 */

import type { ImageFormat } from '../types';

/**
 * Base style applied to all image prompts
 */
const DEFAULT_BASE_STYLE = "A symbolic, dream-like digital painting. High quality, detailed texture.";

/**
 * Image dimensions by format
 */
const FORMAT_DIMENSIONS: Record<ImageFormat, { width: number; height: number }> = {
  square: { width: 1024, height: 1024 },
  portrait: { width: 576, height: 1024 },
};

/**
 * Build final prompt from image prompt and style modifier
 * 
 * @param imagePrompt - Base image prompt
 * @param styleModifier - Style modifier to apply
 * @param baseStyle - Base style (defaults to DEFAULT_BASE_STYLE)
 * @returns Final formatted prompt
 */
export function buildImagePrompt(
  imagePrompt: string,
  styleModifier: string = '',
  baseStyle: string = DEFAULT_BASE_STYLE
): string {
  const combinedStyle = styleModifier || baseStyle;
  return `${combinedStyle}. ${imagePrompt}`;
}

/**
 * Get image dimensions for a given format
 * 
 * @param format - Image format (square or portrait)
 * @returns Object with width and height
 */
export function getImageDimensions(format: ImageFormat): { width: number; height: number } {
  return FORMAT_DIMENSIONS[format];
}

/**
 * Get aspect ratio string for a format
 * 
 * @param format - Image format
 * @returns Aspect ratio string (e.g., "1:1" or "9:16")
 */
export function getAspectRatio(format: ImageFormat): string {
  return format === 'portrait' ? '9:16' : '1:1';
}

/**
 * Extract image URL from Replicate output
 * Handles various output formats that Replicate may return
 * 
 * @param output - Replicate API output (can be string, object with url method, etc.)
 * @returns Image URL string or null if extraction fails
 */
export function extractImageUrl(output: unknown): string | null {
  if (typeof output === 'string') {
    // Direct URL string
    return output;
  }
  
  if (!output || typeof output !== 'object') {
    return null;
  }

  // Object with url() method (standard Replicate output)
  if ('url' in output && typeof (output as { url?: unknown }).url === 'function') {
    return (output as { url: () => string }).url();
  }
  
  // Object with url property
  if ('url' in output && typeof (output as { url?: unknown }).url === 'string') {
    return (output as { url: string }).url;
  }
  
  // Try to convert to string (might be a File/Blob)
  if ('toString' in output && typeof (output as { toString?: unknown }).toString === 'function') {
    const str = (output as { toString: () => string }).toString();
    // Only return if it looks like a URL
    if (str.startsWith('http://') || str.startsWith('https://')) {
      return str;
    }
  }
  
  return null;
}

/**
 * Replicate API input parameters for image generation
 */
export interface ReplicateImageInput {
  prompt: string;
  width: number;
  height: number;
  output_format: 'jpg' | 'png';
  guidance_scale: number;
  output_quality: number;
  num_inference_steps: number;
}

/**
 * Build Replicate API input parameters
 * 
 * @param prompt - Final formatted prompt
 * @param format - Image format
 * @returns Replicate API input parameters
 */
export function buildReplicateInput(
  prompt: string,
  format: ImageFormat
): ReplicateImageInput {
  const dimensions = getImageDimensions(format);
  
  return {
    prompt,
    width: dimensions.width,
    height: dimensions.height,
    output_format: 'jpg',
    guidance_scale: 0, // Should be 0 for Turbo models
    output_quality: 80,
    num_inference_steps: 8,
  };
}
