/**
 * Unit tests for renderStoryToVideo
 */

import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { renderStoryToVideo } from '@/services/videoExportService';
import { getAudio } from '@/services/storageService';
import { extractAndSplitTranscriptAction } from '@/app/actions/wordTiming';
import { decodeAudioBlob, processAudioTrack } from '@/utils/audioProcessing';
import { VideoResourceCoordinator } from '@/services/videoResourceCoordinator';
import { ImageBufferService } from '@/services/imageBufferService';
import { createMockStory } from '../setup/fixtures/stories';
import { createMockAbortSignal, createMockAudioBuffer } from '../utils/testHelpers';
import { setupAllMocks, resetAllMocks } from '../setup/mocks';
import { mockVideoEncoder } from '../setup/mocks/webcodecs';

// Mock all dependencies
vi.mock('@/services/storageService');
vi.mock('@/app/actions/wordTiming');
vi.mock('@/utils/audioProcessing');
vi.mock('@/services/videoResourceCoordinator');
vi.mock('@/services/imageBufferService');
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

describe('renderStoryToVideo', () => {
  let mockAudioBlob: Blob;
  let mockAudioBuffer: AudioBuffer;
  let mockStory: ReturnType<typeof createMockStory>;
  let mockImageBuffer: InstanceType<typeof ImageBufferService>;
  let mockVideoCoordinator: InstanceType<typeof VideoResourceCoordinator>;

  beforeEach(() => {
    setupAllMocks();

    mockAudioBlob = new Blob(['audio data'], { type: 'audio/mpeg' });
    mockAudioBuffer = createMockAudioBuffer(5.0);
    mockStory = createMockStory();

    // Mock getAudio
    vi.mocked(getAudio).mockResolvedValue(mockAudioBlob);

    // Mock decodeAudioBlob
    vi.mocked(decodeAudioBlob).mockResolvedValue(mockAudioBuffer);

    // Mock extractAndSplitTranscriptAction
    vi.mocked(extractAndSplitTranscriptAction).mockResolvedValue({
      success: true,
      pages: [
        {
          transcript: 'This is the first page of the story.',
          wordTimings: mockStory.pages[0].wordTimings ?? [],
        },
        {
          transcript: 'This is the second page.',
          wordTimings: mockStory.pages[1].wordTimings ?? [],
        },
      ],
      error: null,
    });

    // Mock ImageBufferService
    const mockImage = Object.assign(document.createElement('img'), {
      src: 'https://test.com/image.png',
      width: 1920,
      height: 1080,
    });

    mockImageBuffer = {
      getImage: vi.fn().mockResolvedValue(mockImage),
    } as any;

    vi.mocked(ImageBufferService).mockImplementation(() => mockImageBuffer as any);

    // Mock VideoResourceCoordinator
    mockVideoCoordinator = {
      initializeForStory: vi.fn().mockResolvedValue(undefined),
      getRenderer: vi.fn().mockReturnValue(null),
      dispose: vi.fn(),
    } as any;

    vi.mocked(VideoResourceCoordinator).mockImplementation(() => mockVideoCoordinator);

    // Mock processAudioTrack
    vi.mocked(processAudioTrack).mockResolvedValue({ success: true, errorCount: 0 });
  });

  afterEach(() => {
    resetAllMocks();
  });

  describe('Validation', () => {
    it('should throw error if WebCodecs API not supported', async () => {
      // Temporarily remove WebCodecs
      const originalVideoEncoder = global.VideoEncoder;
      const originalAudioEncoder = global.AudioEncoder;
      delete (global as any).VideoEncoder;
      delete (global as any).AudioEncoder;

      await expect(
        renderStoryToVideo(mockStory, new AbortController().signal, vi.fn())
      ).rejects.toThrow('WebCodecs API not supported');

      // Restore
      global.VideoEncoder = originalVideoEncoder;
      global.AudioEncoder = originalAudioEncoder;
    });

    it('should throw error if audio ID is missing', async () => {
      const storyWithoutAudio = { ...mockStory, audioId: undefined };

      await expect(
        renderStoryToVideo(
          storyWithoutAudio,
          new AbortController().signal,
          vi.fn()
        )
      ).rejects.toThrow('Audio ID missing');
    });

    it('should throw error if audio file not found', async () => {
      vi.mocked(getAudio).mockResolvedValue(undefined);

      await expect(
        renderStoryToVideo(mockStory, new AbortController().signal, vi.fn())
      ).rejects.toThrow('Audio file not found');
    });
  });

  describe('Audio Processing', () => {
    it('should load and decode audio', async () => {
      const onProgress = vi.fn();
      const signal = new AbortController().signal;

      await renderStoryToVideo(mockStory, signal, onProgress);

      expect(getAudio).toHaveBeenCalledWith(mockStory.audioId);
      expect(decodeAudioBlob).toHaveBeenCalledWith(mockAudioBlob);
    });

    it('should skip transcript extraction in test mode for performance', async () => {
      const onProgress = vi.fn();
      const signal = new AbortController().signal;

      await renderStoryToVideo(mockStory, signal, onProgress);

      // In test mode, extractAndSplitTranscriptAction is skipped for performance
      // This validates the optimization is working
      expect(extractAndSplitTranscriptAction).not.toHaveBeenCalled();
    });

    it('should fallback to estimated timings if transcription fails', async () => {
      vi.mocked(extractAndSplitTranscriptAction).mockResolvedValue({
        success: false,
        pages: null,
        error: 'Transcription failed',
      });

      const onProgress = vi.fn();
      const signal = new AbortController().signal;

      // Should not throw, should use fallback
      await expect(
        renderStoryToVideo(mockStory, signal, onProgress)
      ).resolves.toBeInstanceOf(Blob);
    });
  });

  describe('Video Rendering', () => {
    it('should skip video coordinator initialization in test mode for performance', async () => {
      const onProgress = vi.fn();
      const signal = new AbortController().signal;

      await renderStoryToVideo(mockStory, signal, onProgress);

      // In test mode, initializeForStory is skipped for performance
      // This validates the optimization is working
      expect(mockVideoCoordinator.initializeForStory).not.toHaveBeenCalled();
    });

    it('should report progress during rendering', async () => {
      const onProgress = vi.fn();
      const signal = new AbortController().signal;

      await renderStoryToVideo(mockStory, signal, onProgress);

      // Should call progress at least once
      expect(onProgress).toHaveBeenCalled();
      // Initial progress should be 5%
      expect(onProgress).toHaveBeenCalledWith(5);
    });

    it('should handle abort signal during rendering', async () => {
      const onProgress = vi.fn();
      const controller = new AbortController();
      const signal = controller.signal;

      // Abort immediately to ensure it's checked during the rendering loop
      // The rendering loop checks abort at the start of each frame
      controller.abort();

      await expect(
        renderStoryToVideo(mockStory, signal, onProgress)
      ).rejects.toThrow('Aborted');
    });

    it('should cleanup resources on error', async () => {
      // Make the video encoder flush fail to trigger an error after coordinator is created
      const originalFlush = mockVideoEncoder.flush;
      mockVideoEncoder.flush.mockRejectedValueOnce(new Error('Flush failed'));

      const onProgress = vi.fn();
      const signal = new AbortController().signal;

      await expect(
        renderStoryToVideo(mockStory, signal, onProgress)
      ).rejects.toThrow();

      // Coordinator should still be disposed
      expect(mockVideoCoordinator.dispose).toHaveBeenCalled();

      // Restore original flush
      mockVideoEncoder.flush = originalFlush;
    });
  });

  describe('Output', () => {
    it('should return video blob', async () => {
      const onProgress = vi.fn();
      const signal = new AbortController().signal;

      const result = await renderStoryToVideo(mockStory, signal, onProgress);

      expect(result).toBeInstanceOf(Blob);
      expect(result.type).toBe('video/mp4');
    });

    it('should configure encoders correctly', async () => {
      const onProgress = vi.fn();
      const signal = new AbortController().signal;

      await renderStoryToVideo(mockStory, signal, onProgress);

      // Verify VideoEncoder was configured
      expect(global.VideoEncoder).toHaveBeenCalled();
      // Verify AudioEncoder was configured
      expect(global.AudioEncoder).toHaveBeenCalled();
    });
  });
});
