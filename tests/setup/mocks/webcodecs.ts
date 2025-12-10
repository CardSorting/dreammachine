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
    if (config?.output) {
      // Simulate encoding by calling output callback
      setTimeout(() => {
        config.output?.(
          {
            timestamp: 0,
            duration: 1000000,
            type: 'key',
            data: new Uint8Array(100),
          },
          {
            decoderConfig: {
              codec: 'avc1.4d002a',
              codedWidth: 1920,
              codedHeight: 1080,
            },
          }
        );
      }, 0);
    }
    return mockVideoEncoder;
  }) as any;

  // Mock AudioEncoder global
  global.AudioEncoder = vi.fn().mockImplementation((config: any) => {
    if (config?.output) {
      // Simulate encoding by calling output callback
      setTimeout(() => {
        config.output?.(
          {
            timestamp: 0,
            duration: 1000000,
            type: 'key',
            data: new Uint8Array(100),
          },
          {
            decoderConfig: {
              codec: 'mp4a.40.2',
              sampleRate: 44100,
              numberOfChannels: 2,
            },
          }
        );
      }, 0);
    }
    return mockAudioEncoder;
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
