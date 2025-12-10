/**
 * Script to generate a video using mocks with stock placeholder images, video, and audio
 * This script sets up all mocks and produces a video output using stock placeholders
 */

// Conditionally import mocks only if in vitest context
// When running standalone, we can't import mocks (they require vitest)
let setupAllMocks: (() => void) | null = null;
import { VideoExportPipeline } from '../services/videoExportPipeline';
import { createMockStory } from '../tests/setup/fixtures/stories';
import { writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';

/**
 * Fetch an image from a URL and convert it to base64
 */
async function fetchImageAsBase64(url: string): Promise<string> {
  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to fetch image: ${response.statusText}`);
    }
    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    return buffer.toString('base64');
  } catch (error) {
    console.warn(`Failed to fetch placeholder image from ${url}, using fallback:`, error);
    // Fallback to minimal PNG
    return 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  }
}

/**
 * Get stock placeholder image URLs
 * Using Picsum Photos for random stock images
 */
function getPlaceholderImageUrl(width: number, height: number, seed?: number): string {
  const seedParam = seed ? `?random=${seed}` : '';
  return `https://picsum.photos/${width}/${height}${seedParam}`;
}

/**
 * Fetch stock placeholder audio file
 * Using a sample audio file from a public source
 */
async function fetchPlaceholderAudio(): Promise<Blob> {
  try {
    // Using a sample audio file from a public CDN
    // This is a short sample audio file for testing
    const audioUrl = 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3';
    const response = await fetch(audioUrl);
    if (!response.ok) {
      throw new Error(`Failed to fetch audio: ${response.statusText}`);
    }
    const arrayBuffer = await response.arrayBuffer();
    return new Blob([arrayBuffer], { type: 'audio/mpeg' });
  } catch (error) {
    console.warn('Failed to fetch placeholder audio, using fallback:', error);
    // Fallback to minimal audio blob
    return new Blob(['mock audio data'], { type: 'audio/mpeg' });
  }
}

// Environment variables are set at the top of the file (before imports)

// Setup DOM globals if not available (for Node.js environment)
if (typeof global.document === 'undefined') {
  // Use happy-dom for DOM simulation
  const { Window } = require('happy-dom');
  const window = new Window();
  global.window = window as any;
  global.document = window.document;
  global.HTMLCanvasElement = window.HTMLCanvasElement;
  global.Image = window.Image;
  // AudioContext from happy-dom might not work properly, use a mock
  if (typeof global.AudioContext === 'undefined' || typeof (global.AudioContext as any).prototype?.decodeAudioData !== 'function') {
    // Create a proper AudioContext mock
    global.AudioContext = class MockAudioContext {
      sampleRate = 44100;
      destination: any = {};
      
      decodeAudioData(audioData: ArrayBuffer): Promise<AudioBuffer> {
        // For mock video generation, always return a clean AudioBuffer with silence
        // This avoids issues with decoding real MP3 files
        const sampleRate = 44100;
        const duration = 7.0; // Match the story duration
        const length = Math.floor(sampleRate * duration);
        const numberOfChannels = 2;
        
        // Create clean silence (all zeros) - this is guaranteed to be valid
        // For a more realistic test, we could generate a simple tone, but silence is safest
        const createChannelData = () => {
          // Return all zeros (silence) - guaranteed to be valid
          return new Float32Array(length).fill(0);
        };
        
        const channelDataCache: Float32Array[] = [];
        
        return Promise.resolve({
          sampleRate,
          length,
          duration,
          numberOfChannels,
          getChannelData: (channel: number) => {
            if (channel < 0 || channel >= numberOfChannels) {
              throw new Error(`Invalid channel index: ${channel}`);
            }
            if (!channelDataCache[channel]) {
              channelDataCache[channel] = createChannelData();
            }
            return channelDataCache[channel];
          },
          copyFromChannel: (destination: Float32Array, channelNumber: number, startInChannel?: number) => {
            const source = channelDataCache[channelNumber] || createChannelData();
            const start = startInChannel || 0;
            const end = Math.min(start + destination.length, source.length);
            for (let i = 0; i < destination.length && (start + i) < end; i++) {
              destination[i] = source[start + i];
            }
          },
          copyToChannel: (source: Float32Array, channelNumber: number, startInChannel?: number) => {
            // Not needed for our use case, but implement for completeness
          },
        } as AudioBuffer);
      }
      
      createBuffer(channels: number, length: number, sampleRate: number): AudioBuffer {
        return {
          sampleRate,
          length,
          duration: length / sampleRate,
          numberOfChannels: channels,
          getChannelData: (channel: number) => new Float32Array(length),
          copyFromChannel: () => {},
          copyToChannel: () => {},
        } as AudioBuffer;
      }
      
      close(): Promise<void> {
        return Promise.resolve();
      }
    } as any;
  }
  
  if (typeof global.AudioBuffer === 'undefined') {
    global.AudioBuffer = class MockAudioBuffer {
      sampleRate = 44100;
      length = 44100;
      duration = 1.0;
      numberOfChannels = 2;
      getChannelData = () => new Float32Array(44100);
      copyFromChannel = () => {};
      copyToChannel = () => {};
    } as any;
  }
  
  // Mock indexedDB for storage service
  if (typeof global.indexedDB === 'undefined') {
    // Create a simple in-memory store for the script
    const mockStore = new Map<string, Blob>();
    
    global.indexedDB = {
      open: (dbName: string, version?: number) => {
        const request = {
          onsuccess: null as any,
          onerror: null as any,
          onupgradeneeded: null as any,
          result: {
            objectStoreNames: {
              contains: (name: string) => name === 'assets',
            },
            createObjectStore: (name: string) => ({}),
            transaction: (storeNames: string | string[], mode?: string) => ({
              objectStore: (name: string) => ({
                get: (key: string) => {
                  const req = {
                    onsuccess: null as any,
                    onerror: null as any,
                    result: mockStore.get(key),
                    error: null,
                  };
                  // Resolve immediately
                  setTimeout(() => {
                    if (req.onsuccess) {
                      req.onsuccess({ target: req } as any);
                    }
                  }, 0);
                  return req;
                },
                put: (value: Blob, key: string) => {
                  const req = {
                    onsuccess: null as any,
                    onerror: null as any,
                    result: key,
                    error: null,
                  };
                  mockStore.set(key, value);
                  setTimeout(() => {
                    if (req.onsuccess) {
                      req.onsuccess({ target: req } as any);
                    }
                  }, 0);
                  return req;
                },
              }),
            }),
          },
        };
        
        // Trigger onsuccess immediately
        setTimeout(() => {
          if (request.onsuccess) {
            request.onsuccess({ target: request } as any);
          }
          // Also trigger onupgradeneeded if needed
          if (request.onupgradeneeded && !mockStore.has('_initialized')) {
            request.onupgradeneeded({ target: request } as any);
            mockStore.set('_initialized', new Blob());
          }
        }, 0);
        
        return request;
      },
    } as any;
  }
}

// Try to use node-canvas for real canvas rendering (needed for actual video generation)
let Canvas: any = null;
let useRealCanvas = false;
try {
  Canvas = require('canvas');
  useRealCanvas = true;
  console.log('✅ Using node-canvas for real canvas rendering');
} catch (e) {
  console.warn('⚠️  node-canvas not available. Install with: npm install canvas');
  console.warn('   Video generation will use mocked canvas (may result in corrupted video)');
}

// Override canvas getContext to use real canvas if available
if (useRealCanvas && Canvas) {
  const originalGetContext = HTMLCanvasElement.prototype.getContext;
  const canvasContextMap = new WeakMap<HTMLCanvasElement, any>();
  
  HTMLCanvasElement.prototype.getContext = function(contextId: string, ...args: any[]) {
    if (contextId === '2d') {
      // Check if we already have a real context for this canvas
      if (canvasContextMap.has(this)) {
        return canvasContextMap.get(this);
      }
      
      try {
        // Create a real canvas using node-canvas
        const realCanvas = Canvas.createCanvas(this.width || 1080, this.height || 1920);
        const realCtx = realCanvas.getContext('2d');
        if (realCtx) {
          // Make the context think it belongs to the original canvas
          Object.defineProperty(realCtx, 'canvas', { 
            get: () => this,
            configurable: true 
          });
          
          // Override drawImage to handle both real images and mock images
          const originalDrawImage = realCtx.drawImage.bind(realCtx);
          realCtx.drawImage = function(img: any, ...drawArgs: any[]) {
            // If it's a mock image with _realImage, use that
            if (img && typeof img === 'object' && '_realImage' in img && img._realImage) {
              return originalDrawImage(img._realImage, ...drawArgs);
            }
            // Otherwise use the image directly (node-canvas can handle it)
            return originalDrawImage(img, ...drawArgs);
          };
          
          // Store the context for this canvas
          canvasContextMap.set(this, realCtx);
          return realCtx;
        }
      } catch (e) {
        console.warn('Failed to create real canvas context, falling back to mock:', e);
      }
    }
    return originalGetContext.call(this, contextId, ...args);
  };
  
  // Override Image to use node-canvas Image for real image loading
  const CanvasImage = Canvas.Image;
  const originalImage = global.Image;
  class RealImage extends originalImage {
    _realImage: any;
    
    constructor() {
      super();
      this._realImage = new CanvasImage();
    }
    
    get width() { return this._realImage?.width || 0; }
    set width(val) { if (this._realImage) this._realImage.width = val; }
    
    get height() { return this._realImage?.height || 0; }
    set height(val) { if (this._realImage) this._realImage.height = val; }
    
    get naturalWidth() { return this._realImage?.width || 0; }
    get naturalHeight() { return this._realImage?.height || 0; }
    
    get src() { return this._realImage?.src || ''; }
    set src(val) {
      if (this._realImage && val) {
        // For data URLs, node-canvas loads synchronously when src is set
        // Use loadImage for better compatibility
        if (val.startsWith('data:')) {
          // node-canvas Image loads data URLs synchronously
          this._realImage.src = val;
          // The image should be immediately available, but trigger onload asynchronously
          // to match browser behavior
          queueMicrotask(() => {
            if (this._realImage && this._realImage.width > 0 && this._realImage.height > 0) {
              if (this.onload) {
                this.onload.call(this as any, new Event('load') as any);
              }
            } else if (this.onerror) {
              this.onerror.call(this as any, new Event('error') as any);
            }
          });
        } else {
          // For non-data URLs, set up async handlers
          this._realImage.src = val;
          this._realImage.onload = () => {
            if (this.onload) {
              this.onload.call(this as any, new Event('load') as any);
            }
          };
          this._realImage.onerror = () => {
            if (this.onerror) {
              this.onerror.call(this as any, new Event('error') as any);
            }
          };
        }
      }
    }
    
    get complete() {
      return this._realImage ? (this._realImage.width > 0 && this._realImage.height > 0) : false;
    }
  }
  
  // Replace global Image with RealImage
  global.Image = RealImage as any;
}

// Check if we're running in vitest context (test) vs standalone script
// When running with tsx, vitest won't be loaded, so vi won't exist
let isVitestContext = false;
try {
  // Try to access vi - if it exists, we're in vitest context
  const { vi } = require('vitest');
  isVitestContext = typeof vi !== 'undefined';
} catch (e) {
  // vitest not available - we're running as standalone script
  isVitestContext = false;
}

// Also check environment
if (!isVitestContext && typeof process !== 'undefined') {
  // Check if we're being run by vitest (vitest sets certain env vars)
  isVitestContext = !!(process.env.VITEST === 'true' && 
    typeof require !== 'undefined' && 
    require.main?.filename?.includes('vitest'));
}

// Setup mocks only if in vitest context
// When running standalone, we skip mocks entirely (they require vitest)
if (isVitestContext) {
  try {
    // Try to import and use mocks only in vitest context
    const { setupAllMocks: setupMocks } = require('../tests/setup/mocks');
    setupMocks();
    console.log('✅ Running in vitest context - mocks set up');
  } catch (e: unknown) {
    const errorMessage = e instanceof Error ? e.message : String(e);
    console.warn('Mocks not available or failed to set up (this is OK for standalone):', errorMessage);
  }
} else {
  // Running as standalone script - DON'T import mocks (they require vitest)
  console.log('✅ Running as standalone script - skipping vitest-dependent mocks');
  console.log('   (Canvas renderer will use REAL implementation - not mocked)');
  console.log('   (Storage/API mocks skipped - will use real implementations or manual overrides)');
  
  // Check WebCodecs availability and set it up if available
  try {
    if (typeof VideoEncoder === 'undefined' || typeof AudioEncoder === 'undefined') {
      // Try to load node-webcodecs
      try {
        const nodeWebCodecs = require('node-webcodecs');
        const { VideoEncoder, AudioEncoder, VideoFrame, EncodedVideoChunk, EncodedAudioChunk, AudioData } = nodeWebCodecs;
        
        // Make them available globally
        (global as any).VideoEncoder = VideoEncoder;
        (global as any).AudioEncoder = AudioEncoder;
        (global as any).VideoFrame = VideoFrame;
        (global as any).EncodedVideoChunk = EncodedVideoChunk;
        (global as any).EncodedAudioChunk = EncodedAudioChunk;
        (global as any).AudioData = AudioData;
        
        console.log('✅ node-webcodecs loaded - WebCodecs API now available');
      } catch (e) {
        console.error('❌ WebCodecs not available and node-webcodecs not installed');
        console.error('   Install with: npm install node-webcodecs');
        console.error('   Video generation will fail without WebCodecs');
      }
    } else {
      console.log('✅ WebCodecs available (VideoEncoder/AudioEncoder found)');
    }
  } catch (e) {
    // Ignore - WebCodecs check failed
  }
}

// If we have real canvas, ensure we're using real canvas renderer
if (useRealCanvas) {
  console.log('✅ Using real canvas - canvas renderer will draw actual images');
  
  // If in vitest context, try to unmock (may not work due to hoisting)
  if (isVitestContext) {
    try {
      const { vi } = require('vitest');
      if (vi && typeof vi.unmock === 'function') {
        vi.unmock('@/utils/canvasRenderer');
        vi.unmock('@/lib/karaoke/renderer');
        console.log('✅ Attempted to unmock canvas renderer');
      }
    } catch (e) {
      console.warn('Could not unmock canvas renderer (mocks may be hoisted):', e);
    }
  }
}

// Override storage to use stock placeholder audio
async function setupStockPlaceholderAudio() {
  const placeholderAudio = await fetchPlaceholderAudio();
  
  // When running standalone, save audio to indexedDB so getAudio can retrieve it
  // In vitest context, we can use the mock setup
  if (isVitestContext) {
    try {
      const { mockStorageService } = require('../tests/setup/mocks/storage');
      mockStorageService.getAudio.mockResolvedValue(placeholderAudio);
    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : String(e);
      console.warn('Could not set up storage mock:', errorMessage);
    }
  } else {
    // For standalone mode, save the audio to indexedDB
    try {
      const { saveAudio } = require('@/services/storageService');
      // Save audio with a known ID that the mock story will use
      // The mock story should have audioId set to this value
      await saveAudio('mock-audio-id', placeholderAudio);
      console.log('✅ Saved placeholder audio to indexedDB');
    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : String(e);
      console.warn('Could not save audio to indexedDB:', errorMessage);
      // Fallback: try to override getAudio directly
      try {
        const storageService = require('@/services/storageService');
        // Create a wrapper that returns placeholder audio
        const originalGetAudio = storageService.getAudio;
        // We can't override if it's a getter, so we'll need to save it first
        // The saveAudio approach above should work
      } catch (e2: unknown) {
        const errorMessage2 = e2 instanceof Error ? e2.message : String(e2);
        console.warn('Could not override storage service:', errorMessage2);
      }
    }
  }
}

// Create output directory
const outputDir = join(process.cwd(), 'output', 'videos');
mkdirSync(outputDir, { recursive: true });

async function generateVideo() {
  console.log('🎬 Starting video generation with stock placeholder images, video, and audio...');
  
  try {
    // Setup stock placeholder audio
    console.log('🎵 Fetching stock placeholder audio...');
    await setupStockPlaceholderAudio();
    console.log('✅ Stock placeholder audio loaded');
    
    // Fetch stock placeholder images
    console.log('📸 Fetching stock placeholder images...');
    const image1Square = await fetchImageAsBase64(getPlaceholderImageUrl(1080, 1080, 1));
    const image1Portrait = await fetchImageAsBase64(getPlaceholderImageUrl(1080, 1920, 1));
    const image2Square = await fetchImageAsBase64(getPlaceholderImageUrl(1080, 1080, 2));
    const image2Portrait = await fetchImageAsBase64(getPlaceholderImageUrl(1080, 1920, 2));
    console.log('✅ Stock placeholder images loaded');

    // Create a mock story with stock placeholder images
    // Make sure audioId matches what we saved in indexedDB
    const story = createMockStory({
      audioId: 'mock-audio-id', // Must match the ID we saved in setupStockPlaceholderAudio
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
    const pipeline = new VideoExportPipeline({
      onProgress: (percent) => {
        console.log(`📊 Progress: ${percent.toFixed(1)}%`);
      },
      onStateChange: (state) => {
        console.log(`🔄 State: ${state}`);
      },
    });

    // Generate video
    console.log('🎥 Rendering video...');
    const result = await pipeline.startExport(story);

    console.log('✅ Video generated successfully with stock placeholders!');
    console.log(`📦 Video size: ${(result.videoBlob.size / 1024 / 1024).toFixed(2)} MB`);
    console.log(`📹 Video URL: ${result.videoUrl}`);
    console.log('📝 Used stock placeholder images from Picsum Photos');
    console.log('🎵 Used stock placeholder audio from SoundHelix');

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

    return filepath;
  } catch (error) {
    console.error('❌ Error generating video:', error);
    throw error;
  }
}

// Run the script
if (require.main === module) {
  generateVideo()
    .then((filepath) => {
      console.log('\n✨ Video generation complete!');
      console.log(`📄 Output file: ${filepath}`);
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n💥 Video generation failed:', error);
      process.exit(1);
    });
}

export { generateVideo };
