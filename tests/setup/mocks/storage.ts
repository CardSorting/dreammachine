/**
 * Storage service mocks
 * Mocks IndexedDB and Supabase storage operations
 */

import { vi } from 'vitest';

// Mock IndexedDB for getAudio
export const mockAudioBlob = new Blob(['mock audio data'], { type: 'audio/mpeg' });

export const mockStorageService = {
  getAudio: vi.fn().mockResolvedValue(mockAudioBlob),
  clearAudio: vi.fn().mockResolvedValue(undefined),
};

// Mock Supabase storage
export const mockSupabaseStorage = {
  uploadVideo: vi.fn().mockResolvedValue('https://test.com/video.mp4'),
  uploadVideoThumbnail: vi.fn().mockResolvedValue('https://test.com/thumbnail.png'),
  getAudioUrl: vi.fn().mockResolvedValue('https://test.com/audio.mp3'),
};

// Mock at module level (Vitest hoisting)
vi.mock('@/services/storageService', () => ({
  getAudio: vi.fn().mockResolvedValue(mockAudioBlob),
  clearAudio: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/services/storage/videoStorage', () => ({
  uploadVideo: vi.fn().mockResolvedValue('https://test.com/video.mp4'),
  uploadVideoThumbnail: vi.fn().mockResolvedValue('https://test.com/thumbnail.png'),
}));

vi.mock('@/services/storage/storyStorage', () => ({
  getAudioUrl: vi.fn().mockResolvedValue('https://test.com/audio.mp3'),
  getImageUrl: vi.fn().mockResolvedValue('https://test.com/image.png'),
}));

export function setupStorageMocks() {
  // Mocks are already set up at module level
  // This function can be used to reset or configure mocks if needed
}

export function resetStorageMocks() {
  mockStorageService.getAudio.mockClear();
  mockSupabaseStorage.uploadVideo.mockClear();
  mockSupabaseStorage.uploadVideoThumbnail.mockClear();
}
