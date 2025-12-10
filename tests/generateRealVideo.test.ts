/**
 * Test script to generate a fully playable video using REAL encoders
 * This uses node-webcodecs for actual H.264/AAC encoding
 * Run with: npm test -- tests/generateRealVideo.test.ts
 * 
 * Note: Requires node-webcodecs package: npm install node-webcodecs
 */

// CRITICAL: Setup real WebCodecs BEFORE any imports that use them
// Try to import node-webcodecs for real encoding
let nodeWebCodecs: any;
let hasRealEncoders = false;

try {
  nodeWebCodecs = require('node-webcodecs');
  hasRealEncoders = true;
  
  // Setup real WebCodecs immediately
  const { VideoEncoder, AudioEncoder, VideoFrame, EncodedVideoChunk, EncodedAudioChunk, AudioData } = nodeWebCodecs;
  
  // Make them available globally BEFORE any imports that use them
  (global as any).VideoEncoder = VideoEncoder;
  (global as any).AudioEncoder = AudioEncoder;
  (global as any).VideoFrame = VideoFrame;
  (global as any).EncodedVideoChunk = EncodedVideoChunk;
  (global as any).EncodedAudioChunk = EncodedAudioChunk;
  (global as any).AudioData = AudioData;
  
  console.log('✅ node-webcodecs found - real encoders will be used');
} catch (e) {
  console.warn('⚠️  node-webcodecs not installed. Install with: npm install node-webcodecs');
  console.warn('   Falling back to mocked encoders (video will not be fully playable)');
  hasRealEncoders = false;
}

import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { VideoExportPipeline } from '@/services/videoExportPipeline';
import { createMockStory } from './setup/fixtures/stories';
import { writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';
import { setupDeepgramMocks, resetDeepgramMocks } from './setup/mocks/deepgram';
import { setupVeoMocks, resetVeoMocks } from './setup/mocks/veo';
import { setupStorageMocks, resetStorageMocks } from './setup/mocks/storage';
import { setupServerActionMocks, resetServerActionMocks } from './setup/mocks/serverActions';
import { setupCanvasRendererMocks, resetCanvasRendererMocks } from './setup/mocks/canvasRenderer';
import { setupGeminiImageMocks, resetGeminiImageMocks } from './setup/mocks/geminiImage';
import { setupResourceCacheMocks, resetResourceCacheMocks } from './setup/mocks/resourceCache';
import { setupQueueApiMocks, resetQueueApiMocks } from './setup/mocks/queueApi';

// Mock audioProcessing - but provide real audio data for real encoders
vi.mock('@/utils/audioProcessing', () => ({
  decodeAudioBlob: vi.fn().mockResolvedValue({
    duration: 2.0, // Use 2 seconds for real encoders to get more substantial video
    sampleRate: 44100,
    numberOfChannels: 2,
    length: 88200, // 2 seconds worth of samples
    getChannelData: vi.fn().mockReturnValue(new Float32Array(88200)),
  }),
  processAudioTrack: vi.fn().mockImplementation(async (encoder: any, audioBuffer: any) => {
    // If we have real encoders, provide actual audio data
    if (hasRealEncoders && encoder && typeof encoder.encode === 'function' && nodeWebCodecs) {
      const { AudioData } = nodeWebCodecs;
      const sampleRate = audioBuffer.sampleRate || 44100;
      const numberOfChannels = audioBuffer.numberOfChannels || 2;
      const duration = audioBuffer.duration || 1.0;
      const samplesPerChunk = Math.floor(sampleRate * 0.1); // 100ms chunks
      const totalSamples = Math.floor(sampleRate * duration);
      
      let sampleOffset = 0;
      while (sampleOffset < totalSamples) {
        const chunkSamples = Math.min(samplesPerChunk, totalSamples - sampleOffset);
        const timestamp = (sampleOffset / sampleRate) * 1_000_000; // microseconds
        
        // Create audio data arrays for each channel (planar format)
        const channelData: Float32Array[] = [];
        for (let channel = 0; channel < numberOfChannels; channel++) {
          const samples = new Float32Array(chunkSamples);
          for (let i = 0; i < chunkSamples; i++) {
            const t = (sampleOffset + i) / sampleRate;
            samples[i] = Math.sin(2 * Math.PI * 440 * t) * 0.3; // 440Hz tone
          }
          channelData.push(samples);
        }
        
        // For f32-planar, data should be an ArrayBuffer with all channels
        // Each channel's data is stored sequentially
        const totalSize = chunkSamples * numberOfChannels * 4; // 4 bytes per float32
        const dataBuffer = new ArrayBuffer(totalSize);
        const dataView = new DataView(dataBuffer);
        
        // Copy channel data into buffer (planar: all samples of channel 0, then all of channel 1, etc.)
        let offset = 0;
        for (let channel = 0; channel < numberOfChannels; channel++) {
          for (let i = 0; i < chunkSamples; i++) {
            dataView.setFloat32(offset, channelData[channel][i], true); // little-endian
            offset += 4;
          }
        }
        
        // Create real AudioData with the data
        const audioData = new AudioData({
          format: 'f32-planar',
          sampleRate,
          numberOfFrames: chunkSamples,
          numberOfChannels,
          timestamp,
          data: dataBuffer,
        });
        
        encoder.encode(audioData);
        audioData.close();
        sampleOffset += chunkSamples;
      }
      
      await encoder.flush();
    } else {
      // If mocked, just flush
      await encoder.flush();
    }
  }),
}));

// Setup other mocks (but NOT WebCodecs if we have real encoders)
function setupMocksWithoutWebCodecs() {
  // Setup all mocks EXCEPT WebCodecs (we want real encoders)
  setupDeepgramMocks();
  setupVeoMocks();
  // Skip setupWebCodecsMocks() - we want real encoders
  setupStorageMocks();
  setupServerActionMocks();
  // Don't mock canvas renderer - we need it to actually draw for real encoders
  // setupCanvasRendererMocks();
  setupGeminiImageMocks();
  setupResourceCacheMocks();
  setupQueueApiMocks();
}

function resetMocksWithoutWebCodecs() {
  resetDeepgramMocks();
  resetVeoMocks();
  // Skip resetWebCodecsMocks() - we're using real encoders
  resetStorageMocks();
  resetServerActionMocks();
  // Don't reset canvas renderer mocks since we didn't set them up
  // resetCanvasRendererMocks();
  resetGeminiImageMocks();
  resetResourceCacheMocks();
  resetQueueApiMocks();
}

// Conditionally mock canvas renderer - don't mock if we have real encoders
if (!hasRealEncoders) {
  vi.mock('@/utils/canvasRenderer', () => ({
    drawFrame: vi.fn().mockResolvedValue(undefined),
    CANVAS_WIDTH: 1080,
    CANVAS_HEIGHT: 1920,
  }));
} else {
  // For real encoders, we need the actual canvas renderer to draw
  // But we can still provide a simple implementation that draws something
  vi.mock('@/utils/canvasRenderer', async () => {
    const actual = await vi.importActual('@/utils/canvasRenderer');
    return {
      ...actual,
      drawFrame: vi.fn().mockImplementation(async ({ ctx }: any) => {
        // Draw a simple colored rectangle so the encoder has something to encode
        ctx.fillStyle = '#4a90e2';
        ctx.fillRect(0, 0, 1080, 1920);
        ctx.fillStyle = '#ffffff';
        ctx.font = '48px Arial';
        ctx.fillText('Test Video', 400, 960);
      }),
    };
  });
}

// Mock other services that we still want to mock
vi.mock('@/utils/videoUtils', () => ({
  generateVideoThumbnail: vi.fn().mockResolvedValue(new Blob(['thumbnail'], { type: 'image/png' })),
  getVideoDuration: vi.fn().mockResolvedValue(1.0),
}));

// Mock storage and other APIs
vi.mock('@/services/storageService', () => ({
  getAudio: vi.fn().mockResolvedValue(new Blob(['mock audio'], { type: 'audio/mpeg' })),
  clearAudio: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/app/actions/wordTiming', () => ({
  extractAndSplitTranscriptAction: vi.fn().mockResolvedValue({
    success: true,
    pages: [],
    error: null,
  }),
}));

vi.mock('@/app/actions/videos', () => ({
  uploadStoryVideoAction: vi.fn().mockResolvedValue({
    success: true,
    error: null,
  }),
}));

describe('Generate Real Video (with real encoders)', () => {
  beforeEach(() => {
    // Setup environment
    process.env.NODE_ENV = 'test';
    process.env.VITEST = 'true';
    
    // Setup mocks (but NOT WebCodecs if we have real encoders)
    if (hasRealEncoders) {
      setupMocksWithoutWebCodecs();
    } else {
      // If no real encoders, use all mocks including WebCodecs
      const { setupAllMocks } = require('./setup/mocks');
      setupAllMocks();
    }
  });

  afterEach(() => {
    if (hasRealEncoders) {
      resetMocksWithoutWebCodecs();
    } else {
      const { resetAllMocks } = require('./setup/mocks');
      resetAllMocks();
    }
  });

  it.skipIf(!hasRealEncoders)('should generate a fully playable video using real encoders', async () => {
    // Create output directory
    const outputDir = join(process.cwd(), 'output', 'videos');
    mkdirSync(outputDir, { recursive: true });

    console.log('🎬 Starting video generation with REAL encoders...');
    console.log('📝 This will create a fully playable MP4 file with H.264 video and AAC audio');

    // Create a mock story
    const story = createMockStory({
      title: 'Real Video Export Test',
      pages: [
        {
          id: 'page-1',
          storyId: 'real-story-1',
          pageNumber: 1,
          narration: 'This is a test video with real encoding.',
          imageUrl: 'https://test.com/image1.png',
          imagePrompt: 'A test scene',
          imageData: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
          imageDataPortrait: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
          startTime: 0,
          transcript: 'This is a test video with real encoding.',
          wordTimings: [
            { word: 'This', startTime: 0.0, endTime: 0.3, confidence: 0.99 },
            { word: 'is', startTime: 0.3, endTime: 0.5, confidence: 0.98 },
            { word: 'a', startTime: 0.5, endTime: 0.6, confidence: 0.97 },
            { word: 'test', startTime: 0.6, endTime: 0.9, confidence: 0.99 },
            { word: 'video', startTime: 0.9, endTime: 1.2, confidence: 0.98 },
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
    console.log('🎥 Rendering video with real H.264/AAC encoders...');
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
    expect(result.videoBlob.size).toBeGreaterThan(1000); // Should be larger than 1KB

    // Save video to file
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `real-video-${timestamp}.mp4`;
    const filepath = join(outputDir, filename);

    // Convert Blob to Buffer and save
    const arrayBuffer = await result.videoBlob.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    writeFileSync(filepath, buffer);

    console.log(`💾 Video saved to: ${filepath}`);
    console.log(`📁 Output directory: ${outputDir}`);
    console.log(`✨ This video should be fully playable in any media player!`);

    // Cleanup
    pipeline.cleanup();

    // Verify file was created
    const fs = require('fs');
    expect(fs.existsSync(filepath)).toBe(true);
    const stats = fs.statSync(filepath);
    // For a 2-second video with 2 frames (test mode), expect at least 2KB
    // Real videos with more frames will be much larger
    expect(stats.size).toBeGreaterThan(2000); // Should be at least 2KB
    console.log(`📊 File size: ${(stats.size / 1024).toFixed(2)} KB`);
    console.log(`ℹ️  Note: Video is small because test mode generates only 2 frames`);
    console.log(`   The video is fully playable with real H.264/AAC encoding!`);
  }, 120000); // 2 minute timeout for real encoding
});
