/**
 * Replicate API Integration Test
 * Tests the actual Replicate API to verify image generation works
 * 
 * Run with: npm run test:replicate
 * Or standalone: npm run test:replicate:script
 * 
 * Note: This test makes real API calls to Replicate and requires a valid API token.
 * Set NEXT_PUBLIC_REPLICATE_API_TOKEN or REPLICATE_API_TOKEN in your environment.
 */

import { describe, it, expect, beforeAll } from 'vitest';
import { getReplicateClient } from '@/services/imageBufferService/core/ReplicateClientService';
import { generateImageWithReplicate } from '@/services/imageBufferService/core/ReplicateImageGenerationCore';
import { extractImageUrl } from '@/services/imageBufferService/core/ImageGenerationCore';
import { buildReplicateInput } from '@/services/imageBufferService/core/ImageGenerationCore';
import type { ImageFormat } from '@/services/imageBufferService/types';

describe('Replicate API Integration', () => {
  let replicate: ReturnType<typeof getReplicateClient>;

  beforeAll(() => {
    // Check if API token is available
    const apiToken = process.env.NEXT_PUBLIC_REPLICATE_API_TOKEN || process.env.REPLICATE_API_TOKEN;
    if (!apiToken) {
      throw new Error(
        'REPLICATE_API_TOKEN or NEXT_PUBLIC_REPLICATE_API_TOKEN environment variable is required for this test'
      );
    }
    console.log(`[Test] Using API token: ${apiToken.substring(0, 10)}...${apiToken.substring(apiToken.length - 4)}`);
    
    replicate = getReplicateClient();
  });

  describe('Client Initialization', () => {
    it('should initialize Replicate client successfully', () => {
      expect(replicate).toBeDefined();
      expect(typeof replicate.run).toBe('function');
    });
  });

  describe('Direct API Call', () => {
    it('should call Replicate API and get output', async () => {
      const testInput = {
        prompt: 'A beautiful sunset over mountains',
        width: 1024,
        height: 1024,
        output_format: 'jpg' as const,
        guidance_scale: 0,
        output_quality: 80,
        num_inference_steps: 8,
      };

      console.log('[Test] Calling Replicate API directly...');
      const output = await replicate.run('prunaai/z-image-turbo', {
        input: testInput,
      });

      console.log('[Test] API call successful');
      console.log('[Test] Output type:', typeof output);
      console.log('[Test] Output is array:', Array.isArray(output));
      
      if (output && typeof output === 'object') {
        const keys = Object.keys(output);
        console.log('[Test] Output keys:', keys);
        
        if ('url' in output) {
          console.log('[Test] Output has url property, type:', typeof (output as { url?: unknown }).url);
        }
      }

      expect(output).toBeDefined();
      
      // Try to extract URL
      const url = extractImageUrl(output);
      console.log('[Test] Extracted URL:', url ? url.substring(0, 50) + '...' : 'null');
      
      if (url) {
        expect(url).toMatch(/^https?:\/\//);
        console.log('[Test] ✅ URL extraction successful');
      } else {
        console.error('[Test] ❌ URL extraction failed');
        console.error('[Test] Output structure:', JSON.stringify(output, null, 2).substring(0, 500));
      }
    }, 60000); // 60 second timeout for API call
  });

  describe('Image Generation Core Function', () => {
    it('should generate image using generateImageWithReplicate', async () => {
      const testPrompt = 'A magical forest with glowing mushrooms';
      const testFormat: ImageFormat = 'square';

      console.log('[Test] Testing generateImageWithReplicate...');
      
      const imageUrl = await generateImageWithReplicate({
        imagePrompt: testPrompt,
        styleModifier: '',
        format: testFormat,
      });

      console.log('[Test] Generation result:', imageUrl ? imageUrl.substring(0, 50) + '...' : 'null');
      
      expect(imageUrl).toBeDefined();
      expect(typeof imageUrl).toBe('string');
      expect(imageUrl).toMatch(/^https?:\/\//);
      
      console.log('[Test] ✅ Image generation successful');
    }, 60000);
  });

  describe('Input Building', () => {
    it('should build correct Replicate input', () => {
      const prompt = 'Test prompt';
      const format: ImageFormat = 'portrait';
      
      const input = buildReplicateInput(prompt, format);
      
      expect(input).toEqual({
        prompt,
        width: 576,
        height: 1024,
        output_format: 'jpg',
        guidance_scale: 0,
        output_quality: 80,
        num_inference_steps: 8,
      });
    });

    it('should build square format input correctly', () => {
      const prompt = 'Test prompt';
      const format: ImageFormat = 'square';
      
      const input = buildReplicateInput(prompt, format);
      
      expect(input.width).toBe(1024);
      expect(input.height).toBe(1024);
    });
  });

  describe('URL Extraction', () => {
    it('should extract URL from object with url() method', () => {
      const mockOutput = {
        url: () => 'https://replicate.delivery/test/image.jpg',
      };
      
      const url = extractImageUrl(mockOutput);
      expect(url).toBe('https://replicate.delivery/test/image.jpg');
    });

    it('should extract URL from string', () => {
      const mockOutput = 'https://replicate.delivery/test/image.jpg';
      const url = extractImageUrl(mockOutput);
      expect(url).toBe('https://replicate.delivery/test/image.jpg');
    });

    it('should extract URL from array', () => {
      const mockOutput = ['https://replicate.delivery/test/image.jpg'];
      const url = extractImageUrl(mockOutput);
      expect(url).toBe('https://replicate.delivery/test/image.jpg');
    });

    it('should return null for invalid input', () => {
      expect(extractImageUrl(null)).toBeNull();
      expect(extractImageUrl(undefined)).toBeNull();
      expect(extractImageUrl(123)).toBeNull();
    });
  });
});
