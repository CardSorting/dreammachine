/**
 * Server-side Image Generation Service
 * Handles actual image generation using Replicate API
 * Used by the queue processor to generate images
 * 
 * @module lib/queues/processors/image/services/imageGenerationService
 */

import Replicate from "replicate";
import { getReplicateRateLimiter } from '../../../../services/imageBufferService/replicateRateLimiter';
import { createRateLimitedReplicateCall, isRateLimitError } from '../../../../services/imageBufferService/ReplicateRateLimitHandler';

/**
 * Configuration for image generation
 */
export interface ImageGenerationParams {
  imagePrompt: string;
  styleModifier: string;
  format: 'square' | 'portrait';
}

/**
 * Result of image generation
 */
export interface ImageGenerationResult {
  imageUrl: string;
  imageBase64?: string;
}

/**
 * Convert image URL to base64 string
 * Works in Node.js environment (server-side)
 */
async function urlToBase64(imageUrl: string): Promise<string> {
  const response = await fetch(imageUrl);
  if (!response.ok) {
    throw new Error(`Failed to fetch image: ${response.statusText}`);
  }
  const arrayBuffer = await response.arrayBuffer();
  
  // Node.js environment - use Buffer
  const buffer = Buffer.from(arrayBuffer);
  return buffer.toString('base64');
}

/**
 * Get or create Replicate client instance
 */
function getReplicateClient(): Replicate {
  const apiToken = process.env.REPLICATE_API_TOKEN || process.env.NEXT_PUBLIC_REPLICATE_API_TOKEN;
  if (!apiToken) {
    throw new Error("Replicate API token not found. Please set REPLICATE_API_TOKEN (or NEXT_PUBLIC_REPLICATE_API_TOKEN) environment variable.");
  }
  
  return new Replicate({ 
    auth: apiToken,
  });
}

/**
 * Server-side image generation service
 * Generates images using Replicate API with rate limiting
 */
export class ImageGenerationService {
  private readonly replicate: Replicate;
  private readonly rateLimiter: ReturnType<typeof getReplicateRateLimiter>;

  constructor() {
    this.replicate = getReplicateClient();
    this.rateLimiter = getReplicateRateLimiter();
  }

  /**
   * Generate an image based on the provided parameters
   * 
   * @param params - Image generation parameters
   * @param convertToBase64 - Whether to convert URL to base64 (default: false)
   * @returns Generated image URL or base64 string
   */
  async generateImage(
    params: ImageGenerationParams,
    convertToBase64: boolean = false
  ): Promise<string> {
    const { imagePrompt, styleModifier, format } = params;

    // Enforce a specific artistic style in the prompt
    const baseStyle = "A symbolic, dream-like digital painting. High quality, detailed texture.";
    const combinedStyle = styleModifier ? `${styleModifier}` : baseStyle;
    const finalPrompt = `${combinedStyle}. ${imagePrompt}`;

    // Set dimensions based on format
    // Square (1:1): 1024x1024
    // Portrait (9:16): 576x1024 (maintains 9:16 ratio)
    const aspectRatio = format === 'portrait' ? '9:16' : '1:1';
    const width = format === 'portrait' ? 576 : 1024;
    const height = 1024;

    // Create rate-limited call wrapper
    const rateLimitedCall = createRateLimitedReplicateCall(this.rateLimiter);

    try {
      // Wrap Replicate API call with rate limiting and retry logic
      const output = await rateLimitedCall(
        async () => {
          return await this.replicate.run("prunaai/z-image-turbo", {
            input: {
              prompt: finalPrompt,
              width: width,
              height: height,
              output_format: "jpg",
              guidance_scale: 0, // Should be 0 for Turbo models
              output_quality: 80,
              num_inference_steps: 8
            }
          });
        },
        {
          maxRetries: 3,
          onRetry: (retryCount, error) => {
            if (isRateLimitError(error)) {
              console.warn(
                `🔄 Retrying image generation after rate limit (attempt ${retryCount}/3)...`
              );
            }
          }
        }
      );

      // Extract image URL from output
      const imageUrl = this.extractImageUrl(output);

      if (!imageUrl || typeof imageUrl !== 'string') {
        throw new Error("Failed to extract image URL from Replicate output");
      }

      // Convert to base64 if requested
      if (convertToBase64) {
        const base64Data = await urlToBase64(imageUrl);
        return base64Data;
      }
      
      // Return URL directly for better performance
      return imageUrl;
    } catch (error) {
      // Recover from rate limit if needed
      this.rateLimiter.recoverFromRateLimit();
      
      if (error instanceof Error) {
        // Preserve rate limit errors for better debugging
        if (isRateLimitError(error)) {
          throw new Error(`Rate limit exceeded: ${error.message}. Please try again in a moment.`);
        }
        throw new Error(`Image generation failed: ${error.message}`);
      }
      throw new Error("No image generated.");
    }
  }

  /**
   * Extract image URL from Replicate output
   * Handles various output formats
   */
  private extractImageUrl(output: any): string | null {
    if (typeof output === 'string') {
      // Direct URL string
      return output;
    } else if (output && typeof (output as any).url === 'function') {
      // Object with url() method (standard Replicate output)
      return (output as any).url();
    } else if (output && typeof output === 'object' && 'url' in output) {
      // Object with url property
      return (output as any).url;
    } else if (output && typeof (output as any).toString === 'function') {
      // Try to convert to string (might be a File/Blob)
      return (output as any).toString();
    }
    
    return null;
  }

  /**
   * Generate image and return both URL and base64
   * Useful when both formats are needed
   */
  async generateImageWithBothFormats(
    params: ImageGenerationParams
  ): Promise<ImageGenerationResult> {
    const imageUrl = await this.generateImage(params, false);
    const imageBase64 = await urlToBase64(imageUrl);
    
    return {
      imageUrl,
      imageBase64,
    };
  }
}
