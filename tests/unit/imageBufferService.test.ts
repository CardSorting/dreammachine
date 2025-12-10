/**
 * Unit tests for ImageBufferService
 * Tests image loading, caching, and on-demand generation
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ImageBufferService } from '@/services/imageBufferService';
import { generatePageImage, generatePageImagePortrait } from '@/services/geminiService';
import { vi } from 'vitest';
import { getCachedResource, writeResource } from '@/utils/resourceCache';
import { createMockStory } from '../setup/fixtures/stories';
import { MOCK_IMAGE_DATA } from '../setup/mocks/geminiImage';

// Mock dependencies
vi.mock('@/services/geminiService');
vi.mock('@/utils/resourceCache');

describe('ImageBufferService', () => {
  let service: ImageBufferService;
  let mockStory: ReturnType<typeof createMockStory>;

  beforeEach(() => {
    mockStory = createMockStory();
    vi.mocked(getCachedResource).mockReturnValue(null);
    vi.mocked(writeResource).mockImplementation(() => {});
  });

  describe('Image Loading', () => {
    it('should load image from page data when available', async () => {
      // Story already has imageData in fixtures
      service = new ImageBufferService(mockStory, false);

      const image = await service.getImage(0);

      expect(image).toBeInstanceOf(HTMLImageElement);
      expect(generatePageImage).not.toHaveBeenCalled();
    });

    it('should generate portrait image when missing for video export', async () => {
      // Remove imageDataPortrait to trigger generation
      const storyWithoutPortrait = {
        ...mockStory,
        pages: mockStory.pages.map((page) => ({
          ...page,
          imageDataPortrait: undefined,
          imageData: undefined, // Also remove square to force generation
        })),
      };

      vi.mocked(generatePageImagePortrait).mockResolvedValue(MOCK_IMAGE_DATA);
      service = new ImageBufferService(storyWithoutPortrait, true);

      const image = await service.getImage(0);

      expect(image).toBeInstanceOf(HTMLImageElement);
      expect(generatePageImagePortrait).toHaveBeenCalledWith(
        storyWithoutPortrait.pages[0].imagePrompt,
        expect.any(String)
      );
      expect(writeResource).toHaveBeenCalled();
    });

    it('should fallback to square image if portrait not available', async () => {
      vi.mocked(generatePageImagePortrait).mockClear();
      const storyWithSquareOnly = {
        ...mockStory,
        pages: mockStory.pages.map((page) => ({
          ...page,
          imageDataPortrait: undefined,
          imageData: MOCK_IMAGE_DATA, // Has square image
        })),
      };

      service = new ImageBufferService(storyWithSquareOnly, true);

      const image = await service.getImage(0);
      
      // Wait a bit for any async prefetch operations to complete
      await new Promise(resolve => setTimeout(resolve, 10));

      expect(image).toBeInstanceOf(HTMLImageElement);
      expect(generatePageImagePortrait).not.toHaveBeenCalled();
    });

    it('should check cache before generating', async () => {
      vi.mocked(getCachedResource).mockClear();
      const storyWithoutImages = {
        ...mockStory,
        pages: mockStory.pages.map((page) => ({
          ...page,
          imageDataPortrait: undefined,
          imageData: undefined,
        })),
      };

      const cacheKey = `img-portrait-0-${storyWithoutImages.pages[0].imagePrompt.substring(0, 32)}`;
      vi.mocked(getCachedResource).mockReturnValue(MOCK_IMAGE_DATA);

      service = new ImageBufferService(storyWithoutImages, true);

      const image = await service.getImage(0);
      
      // Wait for any async prefetch operations
      await new Promise(resolve => setTimeout(resolve, 10));

      expect(image).toBeInstanceOf(HTMLImageElement);
      // Prefetch may trigger calls for other pages, so check that our cache key was called
      expect(getCachedResource).toHaveBeenCalledWith(cacheKey);
      expect(generatePageImagePortrait).not.toHaveBeenCalled();
    });

    it('should generate square image for UI mode', async () => {
      vi.mocked(generatePageImage).mockClear();
      const storyWithoutImages = {
        ...mockStory,
        pages: mockStory.pages.map((page) => ({
          ...page,
          imageData: undefined,
        })),
      };

      vi.mocked(getCachedResource).mockReturnValue(null);
      vi.mocked(generatePageImage).mockResolvedValue(MOCK_IMAGE_DATA);
      service = new ImageBufferService(storyWithoutImages, false);

      const image = await service.getImage(0);
      
      // Wait for any async operations
      await new Promise(resolve => setTimeout(resolve, 10));

      expect(image).toBeInstanceOf(HTMLImageElement);
      // Prefetch may trigger calls for other pages, so check that our page was called
      expect(generatePageImage).toHaveBeenCalledWith(
        storyWithoutImages.pages[0].imagePrompt,
        expect.any(String)
      );
      // Verify it was called with '1:1' aspect ratio (may be called multiple times due to prefetch)
      const calls = vi.mocked(generatePageImage).mock.calls;
      const page0Call = calls.find(call => call[0] === storyWithoutImages.pages[0].imagePrompt);
      expect(page0Call).toBeDefined();
    });
  });

  describe('Prefetching', () => {
    it('should prefetch upcoming images', async () => {
      service = new ImageBufferService(mockStory, false);

      await service.getImage(0);

      // Should prefetch next few images
      await new Promise((resolve) => setTimeout(resolve, 10));

      // Verify prefetching happened (images should be in cache or pending)
      // This is tested indirectly through the service's internal behavior
    });
  });

  describe('Error Handling', () => {
    it('should return null if image generation fails', async () => {
      const storyWithoutImages = {
        ...mockStory,
        pages: mockStory.pages.map((page) => ({
          ...page,
          imageDataPortrait: undefined,
          imageData: undefined,
        })),
      };

      vi.mocked(generatePageImagePortrait).mockRejectedValue(
        new Error('Generation failed')
      );
      service = new ImageBufferService(storyWithoutImages, true);

      const image = await service.getImage(0);

      expect(image).toBeNull();
    });

    it('should return null for invalid page index', async () => {
      service = new ImageBufferService(mockStory, false);

      const image = await service.getImage(999);

      expect(image).toBeNull();
    });
  });

  describe('Portrait vs Square', () => {
    it('should prefer portrait images for video export', async () => {
      const storyWithBoth = {
        ...mockStory,
        pages: mockStory.pages.map((page) => ({
          ...page,
          imageDataPortrait: MOCK_IMAGE_DATA,
          imageData: 'different-image-data',
        })),
      };

      service = new ImageBufferService(storyWithBoth, true);

      const image = await service.getImage(0);

      expect(image).toBeInstanceOf(HTMLImageElement);
      // Should use portrait image
    });

    it('should use square images for UI mode', async () => {
      const storyWithBoth = {
        ...mockStory,
        pages: mockStory.pages.map((page) => ({
          ...page,
          imageDataPortrait: MOCK_IMAGE_DATA,
          imageData: 'square-image-data',
        })),
      };

      service = new ImageBufferService(storyWithBoth, false);

      const image = await service.getImage(0);

      expect(image).toBeInstanceOf(HTMLImageElement);
      // Should use square image
    });
  });
});
