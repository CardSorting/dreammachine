/**
 * Unit tests for VideoExportPipeline
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { VideoExportPipeline, PipelineState } from '@/services/videoExportPipeline';
import { renderStoryToVideo } from '@/services/videoExportService';
import { prepareUploadMetadata, createUploadFormData } from '@/services/videoUploadPreparation';
import { uploadStoryVideoAction } from '@/app/actions/videos';
import { addHashtagsToStoryAction } from '@/app/actions/hashtags';
import { createMockStory } from '../setup/fixtures/stories';
import { createMockAbortSignal } from '../utils/testHelpers';

// Mock dependencies
vi.mock('@/services/videoExportService');
vi.mock('@/services/videoUploadPreparation');
vi.mock('@/app/actions/videos');
vi.mock('@/app/actions/hashtags');

describe('VideoExportPipeline', () => {
  let pipeline: VideoExportPipeline;
  let mockVideoBlob: Blob;
  let mockThumbnailBlob: Blob;
  let onProgress: (percent: number) => void;
  let onStateChange: (state: PipelineState) => void;

  beforeEach(() => {
    mockVideoBlob = new Blob(['video data'], { type: 'video/mp4' });
    mockThumbnailBlob = new Blob(['thumbnail data'], { type: 'image/png' });

    onProgress = vi.fn();
    onStateChange = vi.fn();

    pipeline = new VideoExportPipeline({
      onProgress,
      onStateChange,
    });

    vi.mocked(renderStoryToVideo).mockResolvedValue(mockVideoBlob);
    vi.mocked(prepareUploadMetadata).mockResolvedValue({
      thumbnail: mockThumbnailBlob,
      duration: 5.5,
    });
    
    // Mock createUploadFormData to return a FormData object
    const mockFormData = new FormData();
    mockFormData.append('video', mockVideoBlob, 'video.mp4');
    mockFormData.append('thumbnail', mockThumbnailBlob, 'thumbnail.png');
    mockFormData.append('duration', '5.5');
    vi.mocked(createUploadFormData).mockReturnValue(mockFormData);
    
    vi.mocked(uploadStoryVideoAction).mockResolvedValue({
      success: true,
      error: null,
    });
    vi.mocked(addHashtagsToStoryAction).mockResolvedValue({
      success: true,
      error: null,
    });
  });

  describe('State Management', () => {
    it('should start in idle state', () => {
      expect(pipeline.getState()).toBe('idle');
    });

    it('should transition through states during export', async () => {
      const story = createMockStory();
      const exportPromise = pipeline.startExport(story);

      // Wait a bit for state transitions
      await new Promise((resolve) => setTimeout(resolve, 10));

      expect(onStateChange).toHaveBeenCalledWith('preparing');
      expect(onStateChange).toHaveBeenCalledWith('rendering');

      await exportPromise;

      expect(onStateChange).toHaveBeenCalledWith('ready');
      expect(pipeline.getState()).toBe('ready');
    });

    it('should not start export from non-idle state', async () => {
      const story = createMockStory();
      await pipeline.startExport(story);

      await expect(pipeline.startExport(story)).rejects.toThrow(
        'Cannot start export from state: ready'
      );
    });

    it('should allow restart from error state', async () => {
      const story = createMockStory();
      vi.mocked(renderStoryToVideo).mockRejectedValueOnce(
        new Error('Render failed')
      );

      try {
        await pipeline.startExport(story);
      } catch (e) {
        // Expected error
      }

      expect(pipeline.getState()).toBe('error');

      // Should be able to retry
      vi.mocked(renderStoryToVideo).mockResolvedValue(mockVideoBlob);
      await pipeline.startExport(story);
      expect(pipeline.getState()).toBe('ready');
    });
  });

  describe('startExport', () => {
    it('should render video and prepare metadata', async () => {
      const story = createMockStory();
      const result = await pipeline.startExport(story);

      expect(renderStoryToVideo).toHaveBeenCalledWith(
        story,
        expect.any(AbortSignal),
        expect.any(Function)
      );
      expect(prepareUploadMetadata).toHaveBeenCalledWith(mockVideoBlob);

      expect(result).toEqual({
        videoBlob: mockVideoBlob,
        videoUrl: expect.any(String),
        metadata: {
          thumbnail: mockThumbnailBlob,
          duration: 5.5,
        },
      });
    });

    it('should call progress callback during rendering', async () => {
      const story = createMockStory();
      let progressCallback: (percent: number) => void;

      vi.mocked(renderStoryToVideo).mockImplementation(
        async (story, signal, onProgress) => {
          progressCallback = onProgress;
          progressCallback(50);
          return mockVideoBlob;
        }
      );

      await pipeline.startExport(story);

      expect(onProgress).toHaveBeenCalledWith(50);
    });

    it('should handle render errors', async () => {
      const story = createMockStory();
      vi.mocked(renderStoryToVideo).mockRejectedValue(
        new Error('Render failed')
      );

      await expect(pipeline.startExport(story)).rejects.toThrow('Render failed');
      expect(pipeline.getState()).toBe('error');
    });

    it('should handle abort signal', async () => {
      const story = createMockStory();
      const abortSignal = createMockAbortSignal(false);
      const controller = new AbortController();

      vi.mocked(renderStoryToVideo).mockImplementation(async () => {
        controller.abort();
        throw new Error('Aborted');
      });

      try {
        await pipeline.startExport(story, controller.signal);
      } catch (e: any) {
        expect(e.message).toBe('Export aborted');
        expect(pipeline.getState()).toBe('idle');
      }
    });
  });

  describe('uploadVideo', () => {
    it('should upload video when in ready state', async () => {
      const story = createMockStory();
      await pipeline.startExport(story);

      await pipeline.uploadVideo('test-story-1', 'Test description');

      expect(uploadStoryVideoAction).toHaveBeenCalledWith(
        'test-story-1',
        expect.any(FormData)
      );
      expect(pipeline.getState()).toBe('completed');
    });

    it('should create FormData with correct fields', async () => {
      const story = createMockStory();
      await pipeline.startExport(story);

      await pipeline.uploadVideo('test-story-1', 'Test description');

      const formDataCall = vi.mocked(createUploadFormData).mock.calls[0];
      expect(formDataCall[0]).toStrictEqual(mockVideoBlob);
      expect(formDataCall[1]).toEqual({
        thumbnail: mockThumbnailBlob,
        duration: 5.5,
      });
      expect(formDataCall[2]).toBe('Test description');
    });

    it('should not upload hashtags if description is empty', async () => {
      const story = createMockStory();
      vi.mocked(addHashtagsToStoryAction).mockClear();
      await pipeline.startExport(story);

      await pipeline.uploadVideo('test-story-1');

      expect(addHashtagsToStoryAction).not.toHaveBeenCalled();
    });

    it('should handle upload errors', async () => {
      const story = createMockStory();
      await pipeline.startExport(story);

      vi.mocked(uploadStoryVideoAction).mockResolvedValue({
        success: false,
        error: 'Upload failed',
      });

      await expect(
        pipeline.uploadVideo('test-story-1')
      ).rejects.toThrow('Upload failed');
      expect(pipeline.getState()).toBe('error');
    });

    it('should not upload if not in ready state', async () => {
      await expect(
        pipeline.uploadVideo('test-story-1')
      ).rejects.toThrow('Video must be rendered before upload');
    });
  });

  describe('cancel', () => {
    it('should cancel export and reset to idle', async () => {
      const story = createMockStory();
      // Make renderStoryToVideo check abort signal and throw
      vi.mocked(renderStoryToVideo).mockImplementation(async (story, signal, onProgress) => {
        // Check abort signal immediately
        if (signal.aborted) {
          throw new Error('Aborted');
        }
        // Wait a bit to allow cancel to be called
        await new Promise(resolve => setTimeout(resolve, 10));
        if (signal.aborted) {
          throw new Error('Aborted');
        }
        return mockVideoBlob;
      });
      
      const exportPromise = pipeline.startExport(story);
      
      // Cancel immediately
      pipeline.cancel();

      await expect(exportPromise).rejects.toThrow();
      expect(pipeline.getState()).toBe('idle');
    });
  });

  describe('cleanup', () => {
    it('should cleanup resources and revoke object URLs', async () => {
      const story = createMockStory();
      const result = await pipeline.startExport(story);
      const videoUrl = result.videoUrl;

      const revokeSpy = vi.spyOn(URL, 'revokeObjectURL');

      pipeline.cleanup();

      expect(revokeSpy).toHaveBeenCalledWith(videoUrl);
      expect(pipeline.getState()).toBe('idle');
      expect(pipeline.getResult()).toBeNull();
    });
  });
});
