/**
 * Unit tests for videoUploadPreparation
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  prepareUploadMetadata,
  createUploadFormData,
} from '@/services/videoUploadPreparation';
import { generateVideoThumbnail, getVideoDuration } from '@/utils/videoUtils';

// Mock videoUtils
vi.mock('@/utils/videoUtils', () => ({
  generateVideoThumbnail: vi.fn(),
  getVideoDuration: vi.fn(),
}));

describe('videoUploadPreparation', () => {
  let mockVideoBlob: Blob;
  let mockThumbnailBlob: Blob;

  beforeEach(() => {
    mockVideoBlob = new Blob(['video data'], { type: 'video/mp4' });
    mockThumbnailBlob = new Blob(['thumbnail data'], { type: 'image/png' });

    vi.mocked(generateVideoThumbnail).mockResolvedValue(mockThumbnailBlob);
    vi.mocked(getVideoDuration).mockResolvedValue(5.5);
  });

  describe('prepareUploadMetadata', () => {
    it('should generate thumbnail and duration in parallel', async () => {
      const metadata = await prepareUploadMetadata(mockVideoBlob);

      expect(metadata).toEqual({
        thumbnail: mockThumbnailBlob,
        duration: 5.5,
      });

      expect(generateVideoThumbnail).toHaveBeenCalledWith(mockVideoBlob);
      expect(getVideoDuration).toHaveBeenCalledWith(mockVideoBlob);
    });

    it('should handle thumbnail generation errors', async () => {
      vi.mocked(generateVideoThumbnail).mockRejectedValue(
        new Error('Thumbnail generation failed')
      );

      await expect(prepareUploadMetadata(mockVideoBlob)).rejects.toThrow(
        'Thumbnail generation failed'
      );
    });

    it('should handle duration extraction errors', async () => {
      vi.mocked(getVideoDuration).mockRejectedValue(
        new Error('Duration extraction failed')
      );

      await expect(prepareUploadMetadata(mockVideoBlob)).rejects.toThrow(
        'Duration extraction failed'
      );
    });
  });

  describe('createUploadFormData', () => {
    it('should create FormData with all required fields', () => {
      const metadata = {
        thumbnail: mockThumbnailBlob,
        duration: 5.5,
      };

      const formData = createUploadFormData(mockVideoBlob, metadata);

      expect(formData.get('video')).toBe(mockVideoBlob);
      expect(formData.get('thumbnail')).toBe(mockThumbnailBlob);
      expect(formData.get('duration')).toBe('5.5');
    });

    it('should include description when provided', () => {
      const metadata = {
        thumbnail: mockThumbnailBlob,
        duration: 5.5,
      };

      const formData = createUploadFormData(
        mockVideoBlob,
        metadata,
        'Test video description'
      );

      expect(formData.get('description')).toBe('Test video description');
    });

    it('should not include description when not provided', () => {
      const metadata = {
        thumbnail: mockThumbnailBlob,
        duration: 5.5,
      };

      const formData = createUploadFormData(mockVideoBlob, metadata);

      expect(formData.get('description')).toBeNull();
    });
  });
});
