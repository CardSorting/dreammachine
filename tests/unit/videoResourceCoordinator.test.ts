/**
 * Unit tests for VideoResourceCoordinator
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { VideoResourceCoordinator } from '@/services/videoResourceCoordinator';
import { createMockStory, createStoryWithVeoVideos } from '../setup/fixtures/stories';
import { createVeoVideoFrameExtractor } from '@/lib/veo/client/veoVideoFrameExtractor';

// Mock VeoVideoFrameExtractor
vi.mock('@/lib/veo/client/veoVideoFrameExtractor', () => ({
  createVeoVideoFrameExtractor: vi.fn(),
  VeoVideoFrameExtractor: vi.fn(),
}));

describe('VideoResourceCoordinator', () => {
  let coordinator: VideoResourceCoordinator;
  let mockImageBuffer: {
    getImage: (index: number) => Promise<HTMLImageElement | null>;
  };
  let mockGetImage: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    coordinator = new VideoResourceCoordinator();
    mockGetImage = vi.fn().mockResolvedValue(
      Object.assign(document.createElement('img'), {
        src: 'https://test.com/image.png',
        width: 1920,
        height: 1080,
      })
    );
    mockImageBuffer = {
      getImage: mockGetImage,
    };

    vi.mocked(createVeoVideoFrameExtractor).mockResolvedValue({
      dispose: vi.fn(),
      getFrameAtTime: vi.fn(),
    } as any);
  });

  describe('initializeForStory', () => {
    it('should initialize coordinator for story without videos', async () => {
      const story = createMockStory();

      await coordinator.initializeForStory(story, mockImageBuffer);

      expect(coordinator.isInitialized()).toBe(true);
      // getImage may be called for each page, and possibly for prefetching
      expect(mockGetImage).toHaveBeenCalled();
      expect(mockGetImage.mock.calls.length).toBeGreaterThanOrEqual(2);
    });

    it('should initialize extractors for stories with Veo videos', async () => {
      const story = createStoryWithVeoVideos();

      await coordinator.initializeForStory(story, mockImageBuffer);

      expect(coordinator.isInitialized()).toBe(true);
      expect(createVeoVideoFrameExtractor).toHaveBeenCalledWith(
        'https://test.com/video1.mp4',
        false
      );
    });

    it('should handle extractor initialization failures gracefully', async () => {
      const story = createStoryWithVeoVideos();
      vi.mocked(createVeoVideoFrameExtractor).mockRejectedValue(
        new Error('Extractor failed')
      );

      await coordinator.initializeForStory(story, mockImageBuffer);

      expect(coordinator.isInitialized()).toBe(true);
      // Should fallback to static image renderer
    });

    it('should throw error if already initialized', async () => {
      const story = createMockStory();
      await coordinator.initializeForStory(story, mockImageBuffer);

      await expect(
        coordinator.initializeForStory(story, mockImageBuffer)
      ).rejects.toThrow('Coordinator already initialized');
    });
  });

  describe('getRenderer', () => {
    it('should return renderer for initialized page', async () => {
      const story = createMockStory();
      await coordinator.initializeForStory(story, mockImageBuffer);

      const renderer = coordinator.getRenderer(0);
      expect(renderer).not.toBeNull();
    });

    it('should return null for uninitialized coordinator', () => {
      expect(coordinator.getRenderer(0)).toBeNull();
    });
  });

  describe('dispose', () => {
    it('should cleanup all resources', async () => {
      const story = createStoryWithVeoVideos();
      
      const mockExtractor = {
        dispose: vi.fn(),
        getFrameAtTime: vi.fn(),
      };
      vi.mocked(createVeoVideoFrameExtractor).mockResolvedValue(
        mockExtractor as any
      );

      await coordinator.initializeForStory(story, mockImageBuffer);
      coordinator.dispose();

      expect(coordinator.isInitialized()).toBe(false);
      expect(mockExtractor.dispose).toHaveBeenCalled();
    });
  });
});
