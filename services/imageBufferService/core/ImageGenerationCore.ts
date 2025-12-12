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
 * According to Replicate docs, replicate.run() returns an object with a url() method:
 * const output = await replicate.run("prunaai/z-image-turbo", { input });
 * const url = output.url(); // "https://replicate.delivery/.../output.jpeg"
 * 
 * @param output - Replicate API output (can be string, array, object with url method, etc.)
 * @returns Image URL string or null if extraction fails
 */
export function extractImageUrl(output: unknown): string | null {
  console.log(`[extractImageUrl] Input type: ${typeof output}, isArray: ${Array.isArray(output)}`);
  
  // Handle direct string URL
  if (typeof output === 'string') {
    if (output.startsWith('http://') || output.startsWith('https://')) {
      console.log(`[extractImageUrl] Found direct string URL: ${output.substring(0, 50)}...`);
      return output;
    }
    return null;
  }
  
  // Handle array of URLs (Replicate may return arrays for some models)
  if (Array.isArray(output)) {
    console.log(`[extractImageUrl] Processing array with ${output.length} items`);
    if (output.length > 0) {
      const firstItem = output[0];
      if (typeof firstItem === 'string' && (firstItem.startsWith('http://') || firstItem.startsWith('https://'))) {
        console.log(`[extractImageUrl] Found URL in array: ${firstItem.substring(0, 50)}...`);
        return firstItem;
      }
      // Recursively try to extract from first item
      return extractImageUrl(firstItem);
    }
    return null;
  }
  
  if (!output || typeof output !== 'object') {
    console.log(`[extractImageUrl] Output is not an object: ${typeof output}`);
    return null;
  }

  // PRIMARY: Object with url() method (standard Replicate output per docs)
  // According to docs: output.url() returns the URL string
  if ('url' in output) {
    const urlProperty = (output as { url?: unknown }).url;
    
    // Check if it's a function (the standard case)
    if (typeof urlProperty === 'function') {
      try {
        console.log(`[extractImageUrl] Calling url() method...`);
        const url = urlProperty();
        console.log(`[extractImageUrl] url() returned: ${typeof url}, value: ${typeof url === 'string' ? url.substring(0, 50) + '...' : String(url)}`);
        
        if (typeof url === 'string' && (url.startsWith('http://') || url.startsWith('https://'))) {
          console.log(`[extractImageUrl] Successfully extracted URL: ${url.substring(0, 50)}...`);
          return url;
        }
        // If url() returns something else, try to extract from it
        if (url) {
          return extractImageUrl(url);
        }
      } catch (e) {
        console.error(`[extractImageUrl] Error calling url() method:`, e);
        // Continue to other checks
      }
    }
    
    // Check if it's a string property (alternative format)
    if (typeof urlProperty === 'string') {
      if (urlProperty.startsWith('http://') || urlProperty.startsWith('https://')) {
        console.log(`[extractImageUrl] Found URL property: ${urlProperty.substring(0, 50)}...`);
        return urlProperty;
      }
    }
  }
  
  // Object with output property (nested result from predictions API)
  if ('output' in output) {
    console.log(`[extractImageUrl] Found 'output' property, recursing...`);
    return extractImageUrl((output as { output: unknown }).output);
  }
  
  // Try to convert to string (might be a File/Blob)
  if ('toString' in output && typeof (output as { toString?: unknown }).toString === 'function') {
    try {
      const str = (output as { toString: () => string }).toString();
      // Only return if it looks like a URL
      if (str.startsWith('http://') || str.startsWith('https://')) {
        console.log(`[extractImageUrl] Found URL via toString(): ${str.substring(0, 50)}...`);
        return str;
      }
    } catch (e) {
      // toString() might throw, continue
    }
  }
  
  // Log the output structure for debugging
  console.error(`[extractImageUrl] Failed to extract URL. Output keys:`, Object.keys(output as object));
  console.error(`[extractImageUrl] Output structure:`, JSON.stringify(output, null, 2).substring(0, 500));
  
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
