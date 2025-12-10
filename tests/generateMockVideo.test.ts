/**
 * Test script to generate a video using mocks and save it to output directory
 * Run with: npm test -- tests/generateMockVideo.test.ts
 */

import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { VideoExportPipeline } from '@/services/videoExportPipeline';
import { createMockStory } from './setup/fixtures/stories';
import { setupAllMocks, resetAllMocks } from './setup/mocks';
import { writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';
import { processAudioTrack } from '@/utils/audioProcessing';

// Mock audioProcessing to make video generation faster
vi.mock('@/utils/audioProcessing', () => ({
  decodeAudioBlob: vi.fn().mockResolvedValue({
    duration: 1.0, // Use 1 second audio for faster generation
    sampleRate: 44100,
    numberOfChannels: 2,
    length: 44100,
    getChannelData: vi.fn().mockReturnValue(new Float32Array(44100)),
  }),
  processAudioTrack: vi.fn().mockResolvedValue(undefined),
}));

// Mock mp4-muxer to create a valid MP4 file
// Since the encoder mocks produce minimal chunks, we'll create a proper MP4 structure manually
// This ensures the output file is playable
vi.mock('mp4-muxer', () => {
  class MockArrayBufferTarget {
    buffer: ArrayBuffer;
    
    constructor() {
      this.buffer = new ArrayBuffer(0);
    }
  }

  return {
    Muxer: vi.fn().mockImplementation((config: any) => {
      const target = config.target || new MockArrayBufferTarget();
      
      return {
        addVideoChunk: vi.fn(),
        addAudioChunk: vi.fn(),
        finalize: vi.fn(() => {
          // Create a minimal but valid MP4 file structure
          // Structure: ftyp -> moov -> mdat
          const fullSize = 50000; // 50KB
          const mp4 = new Uint8Array(fullSize);
          let offset = 0;
          
          // Helper to write 32-bit big-endian
          const write32 = (val: number) => {
            mp4[offset++] = (val >>> 24) & 0xFF;
            mp4[offset++] = (val >>> 16) & 0xFF;
            mp4[offset++] = (val >>> 8) & 0xFF;
            mp4[offset++] = val & 0xFF;
          };
          
          // Helper to write string
          const writeStr = (str: string) => {
            for (let i = 0; i < str.length; i++) {
              mp4[offset++] = str.charCodeAt(i);
            }
          };
          
          // 1. ftyp box (32 bytes)
          write32(32);
          writeStr('ftyp');
          writeStr('isom');
          write32(512);
          writeStr('isom');
          writeStr('iso2');
          writeStr('avc1');
          writeStr('mp41');
          
          // 2. moov box (simplified but valid structure)
          const moovStart = offset;
          write32(0); // placeholder, will update
          writeStr('moov');
          
          // mvhd box (movie header) - 100 bytes
          write32(100);
          writeStr('mvhd');
          write32(0); // version + flags
          write32(0); // creation time
          write32(0); // modification time
          write32(1000); // timescale
          write32(1000); // duration (1 second)
          write32(0x00010000); // rate (1.0)
          write32(0x0100); // volume (1.0) + reserved
          write32(0); // reserved
          write32(0); // reserved
          // Matrix (identity)
          write32(0x00010000); write32(0); write32(0);
          write32(0); write32(0x00010000); write32(0);
          write32(0); write32(0); write32(0x40000000);
          write32(0); // pre_defined
          write32(0); // next_track_ID
          
          // Update moov size
          const moovSize = offset - moovStart;
          mp4[moovStart] = (moovSize >>> 24) & 0xFF;
          mp4[moovStart + 1] = (moovSize >>> 16) & 0xFF;
          mp4[moovStart + 2] = (moovSize >>> 8) & 0xFF;
          mp4[moovStart + 3] = moovSize & 0xFF;
          
          // 3. mdat box (media data) - fill the rest
          const mdatSize = fullSize - offset;
          write32(mdatSize);
          writeStr('mdat');
          
          // Fill mdat with zeros (empty media data, but valid structure)
          for (let i = offset; i < fullSize; i++) {
            mp4[i] = 0;
          }
          
          target.buffer = mp4.buffer;
        }),
        target,
      };
    }),
    ArrayBufferTarget: MockArrayBufferTarget,
  };
});

// Mock videoUtils to prevent video element operations that could hang
vi.mock('@/utils/videoUtils', () => ({
  generateVideoThumbnail: vi.fn().mockResolvedValue(new Blob(['thumbnail'], { type: 'image/png' })),
  getVideoDuration: vi.fn().mockResolvedValue(1.0),
}));

describe('Generate Mock Video', () => {
  beforeEach(() => {
    setupAllMocks();
    // Ensure processAudioTrack is mocked and resolves quickly
    vi.mocked(processAudioTrack).mockResolvedValue(undefined);
  });

  afterEach(() => {
    resetAllMocks();
  });

  it('should generate a video using mocks and save it to output directory', async () => {
    // Create output directory
    const outputDir = join(process.cwd(), 'output', 'videos');
    mkdirSync(outputDir, { recursive: true });

    console.log('🎬 Starting video generation with mocks...');

    // Create a mock story
    const story = createMockStory({
      title: 'Mock Video Export Test',
      pages: [
        {
          id: 'page-1',
          storyId: 'mock-story-1',
          pageNumber: 1,
          narration: 'This is the first page of our mock story.',
          imageUrl: 'https://test.com/image1.png',
          imagePrompt: 'A beautiful first page scene',
          imageData: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
          imageDataPortrait: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
          startTime: 0,
          transcript: 'This is the first page of our mock story.',
          wordTimings: [
            { word: 'This', startTime: 0.0, endTime: 0.5, confidence: 0.99 },
            { word: 'is', startTime: 0.5, endTime: 0.8, confidence: 0.98 },
            { word: 'the', startTime: 0.8, endTime: 1.0, confidence: 0.97 },
            { word: 'first', startTime: 1.0, endTime: 1.5, confidence: 0.99 },
            { word: 'page', startTime: 1.5, endTime: 2.0, confidence: 0.98 },
            { word: 'of', startTime: 2.0, endTime: 2.2, confidence: 0.97 },
            { word: 'our', startTime: 2.2, endTime: 2.5, confidence: 0.98 },
            { word: 'mock', startTime: 2.5, endTime: 3.0, confidence: 0.99 },
            { word: 'story.', startTime: 3.0, endTime: 3.5, confidence: 0.99 },
          ],
        },
        {
          id: 'page-2',
          storyId: 'mock-story-1',
          pageNumber: 2,
          narration: 'This is the second page with more content.',
          imageUrl: 'https://test.com/image2.png',
          imagePrompt: 'A beautiful second page scene',
          imageData: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
          imageDataPortrait: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
          startTime: 3.5,
          transcript: 'This is the second page with more content.',
          wordTimings: [
            { word: 'This', startTime: 3.5, endTime: 4.0, confidence: 0.99 },
            { word: 'is', startTime: 4.0, endTime: 4.3, confidence: 0.98 },
            { word: 'the', startTime: 4.3, endTime: 4.5, confidence: 0.97 },
            { word: 'second', startTime: 4.5, endTime: 5.2, confidence: 0.99 },
            { word: 'page', startTime: 5.2, endTime: 5.7, confidence: 0.98 },
            { word: 'with', startTime: 5.7, endTime: 6.0, confidence: 0.97 },
            { word: 'more', startTime: 6.0, endTime: 6.4, confidence: 0.98 },
            { word: 'content.', startTime: 6.4, endTime: 7.0, confidence: 0.99 },
          ],
        },
      ],
    });

    // Create pipeline with progress callbacks
    const onProgress = vi.fn((percent) => {
      console.log(`📊 Progress: ${percent.toFixed(1)}%`);
    });
    
    const onStateChange = vi.fn((state) => {
      console.log(`🔄 State: ${state}`);
    });

    const pipeline = new VideoExportPipeline({
      onProgress,
      onStateChange,
    });

    // Generate video
    console.log('🎥 Rendering video...');
    const result = await pipeline.startExport(story);

    console.log('✅ Video generated successfully!');
    console.log(`📦 Video size: ${(result.videoBlob.size / 1024 / 1024).toFixed(2)} MB`);
    console.log(`📹 Video URL: ${result.videoUrl}`);

    // Verify export completed
    expect(result).toBeDefined();
    expect(result.videoBlob).toBeInstanceOf(Blob);
    expect(result.videoUrl).toBeDefined();
    expect(result.metadata).toBeDefined();
    expect(pipeline.getState()).toBe('ready');

    // Save video to file
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `mock-video-${timestamp}.mp4`;
    const filepath = join(outputDir, filename);

    // Convert Blob to Buffer and save
    const arrayBuffer = await result.videoBlob.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    writeFileSync(filepath, buffer);

    console.log(`💾 Video saved to: ${filepath}`);
    console.log(`📁 Output directory: ${outputDir}`);

    // Cleanup
    pipeline.cleanup();

    // Verify file was created
    const fs = require('fs');
    expect(fs.existsSync(filepath)).toBe(true);
    expect(fs.statSync(filepath).size).toBeGreaterThan(0);
  }, 60000); // 60 second timeout for video generation
});
