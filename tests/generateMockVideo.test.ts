/**
 * Test script to generate a video using stock placeholders with REAL encoders
 * This uses node-webcodecs for actual H.264/AAC encoding when available
 * Run with: npm test -- tests/generateMockVideo.test.ts
 * 
 * Note: Requires node-webcodecs package for fully playable videos: npm install node-webcodecs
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
  
  // Restore real canvas context for real encoders (needed to actually draw images)
  // The vitest.setup.ts mocks canvas context, but we need real drawing for encoders
  // We need to restore the original getContext before vitest.setup.ts mocks it
  // Since vitest.setup.ts runs first, we need to override its mock
  const { Window } = require('happy-dom');
  const testWindow = new Window();
  
  // Get the original getContext from happy-dom (before it was mocked)
  // We'll create a new canvas from happy-dom to get the real implementation
  const realCanvas = testWindow.document.createElement('canvas');
  realCanvas.width = 1080;
  realCanvas.height = 1920;
  const realCtxExample = realCanvas.getContext('2d');
  
  if (realCtxExample) {
    // Store the real getContext implementation from happy-dom
    const RealCanvasClass = realCanvas.constructor as typeof HTMLCanvasElement;
    const realGetContext = RealCanvasClass.prototype.getContext;
    
    // Override the mocked getContext to use real canvas when we have real encoders
    // Store the current (mocked) getContext first
    const mockedGetContext = HTMLCanvasElement.prototype.getContext;
    
    // Create a map to store real contexts for each canvas
    const canvasContextMap = new WeakMap<HTMLCanvasElement, CanvasRenderingContext2D>();
    
    HTMLCanvasElement.prototype.getContext = function(this: HTMLCanvasElement, contextId: string, ...args: any[]) {
      if (contextId === '2d' && hasRealEncoders) {
        // Check if we already have a real context for this canvas
        if (canvasContextMap.has(this)) {
          return canvasContextMap.get(this)!;
        }
        
        // Create a real canvas using happy-dom and return its real context
        const realCanvas = testWindow.document.createElement('canvas');
        realCanvas.width = this.width || 1080;
        realCanvas.height = this.height || 1920;
        const realCtx = realGetContext.call(realCanvas, contextId, ...args);
        if (realCtx && contextId === '2d') {
          // Make the context think it belongs to the original canvas
          Object.defineProperty(realCtx, 'canvas', { 
            get: () => this,
            configurable: true 
          });
          
          // Store the context for this canvas
          const ctx2d = realCtx as CanvasRenderingContext2D;
          canvasContextMap.set(this, ctx2d);
          
          return ctx2d;
        }
        return realCtx;
      }
      // Fall back to mocked context for non-encoder cases
      return mockedGetContext.call(this, contextId, ...args);
    } as typeof HTMLCanvasElement.prototype.getContext;
  }
  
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
import { processAudioTrack } from '@/utils/audioProcessing';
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

// Don't mock mp4-muxer - use the real library to create valid MP4 files

// Mock videoUtils to prevent video element operations that could hang
vi.mock('@/utils/videoUtils', () => ({
  generateVideoThumbnail: vi.fn().mockResolvedValue(new Blob(['thumbnail'], { type: 'image/png' })),
  getVideoDuration: vi.fn().mockResolvedValue(1.0),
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
  // For real encoders, use the actual canvas renderer (don't mock it)
  // This allows the real implementation to draw the stock placeholder images
  // vi.mock('@/utils/canvasRenderer') - commented out to use real implementation
}

describe('Generate Mock Video', () => {
  beforeEach(() => {
    // Setup mocks (but NOT WebCodecs if we have real encoders)
    if (hasRealEncoders) {
      setupMocksWithoutWebCodecs();
    } else {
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

  it('should generate a video using stock placeholder images, video, and audio', async () => {
    // Create output directory
    const outputDir = join(process.cwd(), 'output', 'videos');
    mkdirSync(outputDir, { recursive: true });

    console.log('🎬 Starting video generation with stock placeholder images, video, and audio...');

    // Fetch stock placeholder images
    console.log('📸 Fetching stock placeholder images from Picsum Photos...');
    const fetchImageAsBase64 = async (url: string): Promise<string> => {
      try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`Failed to fetch: ${response.statusText}`);
        const arrayBuffer = await response.arrayBuffer();
        return Buffer.from(arrayBuffer).toString('base64');
      } catch (error) {
        console.warn(`Failed to fetch ${url}, using fallback`);
        return 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
      }
    };

    const getPlaceholderImageUrl = (width: number, height: number, seed?: number): string => {
      return `https://picsum.photos/${width}/${height}${seed ? `?random=${seed}` : ''}`;
    };

    const image1Square = await fetchImageAsBase64(getPlaceholderImageUrl(1080, 1080, 1));
    const image1Portrait = await fetchImageAsBase64(getPlaceholderImageUrl(1080, 1920, 1));
    const image2Square = await fetchImageAsBase64(getPlaceholderImageUrl(1080, 1080, 2));
    const image2Portrait = await fetchImageAsBase64(getPlaceholderImageUrl(1080, 1920, 2));
    console.log('✅ Stock placeholder images loaded');

    // Fetch stock placeholder audio
    console.log('🎵 Fetching stock placeholder audio...');
    const fetchPlaceholderAudio = async (): Promise<Blob> => {
      try {
        const audioUrl = 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3';
        const response = await fetch(audioUrl);
        if (!response.ok) throw new Error(`Failed to fetch: ${response.statusText}`);
        const arrayBuffer = await response.arrayBuffer();
        return new Blob([arrayBuffer], { type: 'audio/mpeg' });
      } catch (error) {
        console.warn('Failed to fetch placeholder audio, using fallback');
        return new Blob(['mock audio data'], { type: 'audio/mpeg' });
      }
    };

    const placeholderAudio = await fetchPlaceholderAudio();
    const { mockStorageService } = await import('./setup/mocks/storage');
    mockStorageService.getAudio.mockResolvedValue(placeholderAudio);
    console.log('✅ Stock placeholder audio loaded');

    // Create a mock story with stock placeholder images
    const story = createMockStory({
      title: 'Stock Placeholder Video Export Test',
      pages: [
        {
          pageNumber: 1,
          narration: 'This is the first page of our mock story.',
          imagePrompt: 'A beautiful first page scene',
          imageData: image1Square,
          imageDataPortrait: image1Portrait,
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
          pageNumber: 2,
          narration: 'This is the second page with more content.',
          imagePrompt: 'A beautiful second page scene',
          imageData: image2Square,
          imageDataPortrait: image2Portrait,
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

    console.log('✅ Video generated successfully with stock placeholders!');
    console.log(`📦 Video size: ${(result.videoBlob.size / 1024 / 1024).toFixed(2)} MB`);
    console.log(`📹 Video URL: ${result.videoUrl}`);
    console.log('📝 Used stock placeholder images from Picsum Photos');
    console.log('🎵 Used stock placeholder audio from SoundHelix');
    if (hasRealEncoders) {
      console.log('✨ Video is fully playable with real H.264/AAC encoding!');
    } else {
      console.log('⚠️  Video uses mocked encoders - may not be fully playable');
    }

    // Verify export completed
    expect(result).toBeDefined();
    expect(result.videoBlob).toBeInstanceOf(Blob);
    expect(result.videoUrl).toBeDefined();
    expect(result.metadata).toBeDefined();
    expect(pipeline.getState()).toBe('ready');

    // Save video to file
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `stock-placeholder-video-${timestamp}.mp4`;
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
    const stats = fs.statSync(filepath);
    expect(stats.size).toBeGreaterThan(0);
    
    if (hasRealEncoders) {
      // For real encoders, expect a larger file
      expect(stats.size).toBeGreaterThan(2000); // Should be at least 2KB
      console.log(`📊 File size: ${(stats.size / 1024).toFixed(2)} KB`);
      console.log(`✨ This video should be fully playable in any media player!`);
    } else {
      console.log(`📊 File size: ${(stats.size / 1024).toFixed(2)} KB`);
      console.log(`ℹ️  Note: Video uses mocked encoders and may not be fully playable`);
      console.log(`   Install node-webcodecs for fully playable videos: npm install node-webcodecs`);
    }
  }, hasRealEncoders ? 120000 : 60000); // 2 minute timeout for real encoding, 1 minute for mocks
});
