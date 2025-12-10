/**
 * WebCodecs API mocks
 * Mocks VideoEncoder, AudioEncoder, and VideoFrame to avoid actual encoding
 */

import { vi } from 'vitest';

// Mock VideoEncoder
export const mockVideoEncoder = {
  state: 'configured',
  encodeQueueSize: 0,
  configure: vi.fn(),
  encode: vi.fn(),
  flush: vi.fn().mockResolvedValue(undefined),
  close: vi.fn(),
  reset: vi.fn(),
};

// Mock AudioEncoder
export const mockAudioEncoder = {
  state: 'configured',
  encodeQueueSize: 0,
  configure: vi.fn(),
  encode: vi.fn(),
  flush: vi.fn().mockResolvedValue(undefined),
  close: vi.fn(),
  reset: vi.fn(),
};

// Mock VideoFrame
export const mockVideoFrame = {
  close: vi.fn(),
  timestamp: 0,
  codedWidth: 1920,
  codedHeight: 1080,
};

// Note: WebCodecs mocks must be set up in beforeEach since they're globals
export function setupWebCodecsMocks() {
  // Mock VideoEncoder global
  global.VideoEncoder = vi.fn().mockImplementation((config: any) => {
    // Store the output callback for later use
    const encoderInstance = {
      ...mockVideoEncoder,
      _outputCallback: config?.output,
    };
    
    // Override encode to call output callback synchronously
    encoderInstance.encode = vi.fn().mockImplementation((frame: any, options: any) => {
      if (config?.output) {
        // Call output callback synchronously to avoid timing issues
        const chunk = new (global as any).EncodedVideoChunk({
          type: options?.keyFrame ? 'key' : 'delta',
          timestamp: frame?.timestamp || 0,
          duration: 33333, // ~1 frame at 30fps
          data: new Uint8Array(100),
        });
        config.output(chunk, {
          decoderConfig: {
            codec: 'avc1.4d002a',
            codedWidth: 1920,
            codedHeight: 1080,
          },
        });
      }
    });
    
    return encoderInstance;
  }) as any;

  // Mock AudioEncoder global
  global.AudioEncoder = vi.fn().mockImplementation((config: any) => {
    // Store the output callback for later use
    const encoderInstance = {
      ...mockAudioEncoder,
      _outputCallback: config?.output,
    };
    
    // Override encode to call output callback synchronously
    encoderInstance.encode = vi.fn().mockImplementation((audioData: any) => {
      if (config?.output) {
        // Call output callback synchronously to avoid timing issues
        const chunk = new (global as any).EncodedAudioChunk({
          type: 'key',
          timestamp: audioData?.timestamp || 0,
          duration: 100000, // ~100ms of audio
          data: new Uint8Array(100),
        });
        config.output(chunk, {
          decoderConfig: {
            codec: 'mp4a.40.2',
            sampleRate: 44100,
            numberOfChannels: 2,
          },
        });
      }
    });
    
    return encoderInstance;
  }) as any;

  // Mock VideoFrame global
  global.VideoFrame = vi.fn().mockImplementation((source: any, init?: any) => {
    return {
      ...mockVideoFrame,
      timestamp: init?.timestamp || 0,
    };
  }) as any;

  // Mock AudioContext
  global.AudioContext = vi.fn().mockImplementation(() => ({
    decodeAudioData: vi.fn().mockResolvedValue({
      sampleRate: 44100,
      length: 44100,
      duration: 1.0,
      numberOfChannels: 2,
      getChannelData: vi.fn().mockReturnValue(new Float32Array(44100)),
    }),
    sampleRate: 44100,
    destination: {},
    createBuffer: vi.fn().mockReturnValue({
      sampleRate: 44100,
      length: 44100,
      duration: 1.0,
      numberOfChannels: 2,
      getChannelData: vi.fn().mockReturnValue(new Float32Array(44100)),
    }),
    close: vi.fn().mockResolvedValue(undefined),
  })) as any;

  // Mock AudioBuffer (static)
  global.AudioBuffer = class MockAudioBuffer {
    sampleRate = 44100;
    length = 44100;
    duration = 1.0;
    numberOfChannels = 2;
    getChannelData = vi.fn().mockReturnValue(new Float32Array(44100));
    copyFromChannel = vi.fn();
    copyToChannel = vi.fn();
  } as any;

  // Mock AudioData
  global.AudioData = vi.fn().mockImplementation((init: any) => ({
    format: init.format,
    sampleRate: init.sampleRate,
    numberOfFrames: init.numberOfFrames,
    numberOfChannels: init.numberOfChannels,
    timestamp: init.timestamp,
    close: vi.fn(),
  })) as any;

  // Mock EncodedVideoChunk
  global.EncodedVideoChunk = class MockEncodedVideoChunk {
    readonly type: 'key' | 'delta';
    readonly timestamp: number;
    readonly byteLength: number;
    readonly duration?: number;
    data: Uint8Array;

    constructor(init: { type: 'key' | 'delta'; timestamp: number; duration?: number; data: BufferSource }) {
      this.type = init.type;
      this.timestamp = init.timestamp;
      this.duration = init.duration;
      // Convert BufferSource to Uint8Array - handle both ArrayBuffer and ArrayBufferView
      const buffer = init.data instanceof ArrayBuffer 
        ? init.data 
        : init.data.buffer.slice(init.data.byteOffset, init.data.byteOffset + init.data.byteLength);
      this.data = new Uint8Array(buffer);
      this.byteLength = this.data.length;
    }

    copyTo(destination: BufferSource): void {
      const dest = new Uint8Array(destination as ArrayBuffer);
      dest.set(this.data);
    }
  } as any;

  // Mock EncodedAudioChunk
  global.EncodedAudioChunk = class MockEncodedAudioChunk {
    readonly type: 'key' | 'delta';
    readonly timestamp: number;
    readonly byteLength: number;
    readonly duration?: number;
    data: Uint8Array;

    constructor(init: { type: 'key' | 'delta'; timestamp: number; duration?: number; data: BufferSource }) {
      this.type = init.type;
      this.timestamp = init.timestamp;
      this.duration = init.duration;
      // Convert BufferSource to Uint8Array - handle both ArrayBuffer and ArrayBufferView
      const buffer = init.data instanceof ArrayBuffer 
        ? init.data 
        : init.data.buffer.slice(init.data.byteOffset, init.data.byteOffset + init.data.byteLength);
      this.data = new Uint8Array(buffer);
      this.byteLength = this.data.length;
    }

    copyTo(destination: BufferSource): void {
      const dest = new Uint8Array(destination as ArrayBuffer);
      dest.set(this.data);
    }
  } as any;
}

export function resetWebCodecsMocks() {
  mockVideoEncoder.configure.mockClear();
  mockVideoEncoder.encode.mockClear();
  mockVideoEncoder.flush.mockClear();
  mockVideoEncoder.close.mockClear();
  
  mockAudioEncoder.configure.mockClear();
  mockAudioEncoder.encode.mockClear();
  mockAudioEncoder.flush.mockClear();
  mockAudioEncoder.close.mockClear();
  
  mockVideoFrame.close.mockClear();
}
