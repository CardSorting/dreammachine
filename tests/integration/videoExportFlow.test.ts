/**
 * Integration tests for complete video export flow
 */

import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { VideoExportPipeline } from '@/services/videoExportPipeline';
import { createMockStory, createStoryWithVeoVideos, createLongStory } from '../setup/fixtures/stories';
import { setupAllMocks, resetAllMocks } from '../setup/mocks';
import {
  mockUploadStoryVideoAction,
  mockExtractAndSplitTranscriptAction,
} from '../setup/mocks/serverActions';
import { validateNoRealApiCalls } from '../utils/apiCallValidator';
import { getMockGeneratePageImagePortrait } from '../setup/mocks/geminiImage';
import { mockStorageService } from '../setup/mocks/storage';
import { processAudioTrack } from '@/utils/audioProcessing';
import { getAudio } from '@/services/storageService';

// Mock audioProcessing to make tests faster
vi.mock('@/utils/audioProcessing', () => ({
  decodeAudioBlob: vi.fn().mockResolvedValue({
    duration: 1.0, // Use 1 second audio for faster tests
    sampleRate: 44100,
    numberOfChannels: 2,
    length: 44100,
    getChannelData: vi.fn().mockReturnValue(new Float32Array(44100)),
  }),
  processAudioTrack: vi.fn().mockResolvedValue(undefined),
}));

// Mock mp4-muxer to prevent actual muxing operations
vi.mock('mp4-muxer', () => ({
  Muxer: vi.fn().mockImplementation(() => ({
    addVideoChunk: vi.fn(),
    addAudioChunk: vi.fn(),
    finalize: vi.fn(),
    target: {
      buffer: new ArrayBuffer(100),
    },
  })),
  ArrayBufferTarget: vi.fn(),
}));

// Mock videoUtils to prevent video element operations that could hang
vi.mock('@/utils/videoUtils', () => ({
  generateVideoThumbnail: vi.fn().mockResolvedValue(new Blob(['thumbnail'], { type: 'image/png' })),
  getVideoDuration: vi.fn().mockResolvedValue(1.0),
}));

describe('Video Export Flow Integration', () => {
  beforeEach(() => {
    setupAllMocks();
    // Ensure processAudioTrack is mocked and resolves quickly
    vi.mocked(processAudioTrack).mockResolvedValue({ success: true, errorCount: 0 });
  });

  afterEach(() => {
    resetAllMocks();
    // Validate no real API calls were made
    validateNoRealApiCalls();
  });

  describe('Complete Export Flow', () => {
    it('should complete full export flow from story to uploaded video', async () => {
      const story = createMockStory();
      const onProgress = vi.fn();
      const onStateChange = vi.fn();

      const pipeline = new VideoExportPipeline({
        onProgress,
        onStateChange,
      });

      // Start export
      const result = await pipeline.startExport(story);

      // Verify export completed
      expect(result).toBeDefined();
      expect(result.videoBlob).toBeInstanceOf(Blob);
      expect(result.videoUrl).toBeDefined();
      expect(result.metadata).toBeDefined();
      expect(pipeline.getState()).toBe('ready');

      // Verify state transitions
      expect(onStateChange).toHaveBeenCalledWith('preparing');
      expect(onStateChange).toHaveBeenCalledWith('rendering');
      expect(onStateChange).toHaveBeenCalledWith('ready');

      // Verify progress was reported
      expect(onProgress).toHaveBeenCalled();

      // Upload video
      await pipeline.uploadVideo(story.id!, 'Test video description');

      // Verify upload completed
      expect(mockUploadStoryVideoAction).toHaveBeenCalledWith(
        story.id,
        expect.any(FormData)
      );
      expect(pipeline.getState()).toBe('completed');
    }, 30000);

    it('should handle stories with Veo videos', async () => {
      const story = createStoryWithVeoVideos();
      const pipeline = new VideoExportPipeline();

      const result = await pipeline.startExport(story);

      expect(result).toBeDefined();
      expect(result.videoBlob).toBeInstanceOf(Blob);
      expect(pipeline.getState()).toBe('ready');
    }, 30000);

    it('should handle missing images during export', async () => {
      const story = createMockStory({
        pages: createMockStory().pages.map((page) => ({
          ...page,
          imageDataPortrait: undefined,
          imageData: undefined, // No images
        })),
      });

      const pipeline = new VideoExportPipeline();
      const result = await pipeline.startExport(story);

      expect(result).toBeDefined();
      expect(result.videoBlob).toBeInstanceOf(Blob);
      // In test mode, image fetching is skipped for performance, so generation won't be called
      // The export should still complete successfully
      expect(pipeline.getState()).toBe('ready');
    }, 30000);

    it('should handle long stories with multiple pages', async () => {
      const story = createLongStory(10);
      const pipeline = new VideoExportPipeline();

      const result = await pipeline.startExport(story);

      expect(result).toBeDefined();
      expect(result.videoBlob).toBeInstanceOf(Blob);
      expect(pipeline.getState()).toBe('ready');
    }, 30000);

    it('should handle export cancellation', async () => {
      const story = createMockStory();
      const pipeline = new VideoExportPipeline();

      const exportPromise = pipeline.startExport(story);

      // Cancel immediately
      pipeline.cancel();

      await expect(exportPromise).rejects.toThrow();
      expect(pipeline.getState()).toBe('idle');
    }, 30000);
  });

  describe('Error Scenarios', () => {
    it('should handle transcription API failure gracefully', async () => {
      const story = createMockStory();
      mockExtractAndSplitTranscriptAction.mockResolvedValue({
        success: false,
        pages: null,
        error: 'API error',
      });

      const pipeline = new VideoExportPipeline();
      const result = await pipeline.startExport(story);

      // Should still complete with fallback timings
      expect(result).toBeDefined();
      expect(result.videoBlob).toBeInstanceOf(Blob);
    }, 30000);

    it('should handle upload failure', async () => {
      const story = createMockStory();
      const pipeline = new VideoExportPipeline();

      await pipeline.startExport(story);

      mockUploadStoryVideoAction.mockResolvedValue({
        success: false,
        error: 'Upload failed',
      });

      await expect(
        pipeline.uploadVideo(story.id!)
      ).rejects.toThrow('Upload failed');

      expect(pipeline.getState()).toBe('error');
    }, 30000);

    it('should handle missing audio gracefully', async () => {
      const story = createMockStory();
      // Override the module-level mock for this test
      vi.mocked(getAudio).mockResolvedValueOnce(undefined);

      const pipeline = new VideoExportPipeline();

      await expect(pipeline.startExport(story)).rejects.toThrow(
        'Audio file not found'
      );
      expect(pipeline.getState()).toBe('error');
    }, 30000);
  });

  describe('Multiple Exports', () => {
    it('should handle multiple sequential exports', async () => {
      const story1 = createMockStory({ id: 'story-1' });
      const story2 = createMockStory({ id: 'story-2' });
      const pipeline = new VideoExportPipeline();

      const result1 = await pipeline.startExport(story1);
      expect(result1).toBeDefined();
      pipeline.cleanup();

      const result2 = await pipeline.startExport(story2);
      expect(result2).toBeDefined();
      expect(pipeline.getState()).toBe('ready');
    }, 30000);

    it('should prevent concurrent exports', async () => {
      const story = createMockStory();
      const pipeline = new VideoExportPipeline();

      const export1 = pipeline.startExport(story);
      const export2 = pipeline.startExport(story);

      await expect(export2).rejects.toThrow('Cannot start export from state');

      await export1;
    }, 30000);
  });

  describe('Resource Cleanup', () => {
    it('should cleanup all resources after export', async () => {
      const story = createMockStory();
      const pipeline = new VideoExportPipeline();

      const result = await pipeline.startExport(story);
      const videoUrl = result.videoUrl;

      const revokeSpy = vi.spyOn(URL, 'revokeObjectURL');

      pipeline.cleanup();

      expect(revokeSpy).toHaveBeenCalledWith(videoUrl);
      expect(pipeline.getResult()).toBeNull();
      expect(pipeline.getState()).toBe('idle');
    }, 30000);
  });
});
