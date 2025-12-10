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
    
    // Track if this is the first keyframe (needs description)
    let isFirstKeyframe = true;
    
    // Override encode to call output callback synchronously
    encoderInstance.encode = vi.fn().mockImplementation((frame: any, options: any) => {
      if (config?.output) {
        const isKeyFrame = options?.keyFrame ?? true;
        
        // Create a more realistic chunk with minimal H.264-like data
        // mp4-muxer needs some actual data to work with
        const chunkData = new Uint8Array(1000); // Larger chunk
        // Add some minimal structure that looks like encoded data
        chunkData[0] = 0x00; // NAL unit start
        chunkData[1] = 0x00;
        chunkData[2] = 0x00;
        chunkData[3] = 0x01;
        chunkData[4] = isKeyFrame ? 0x67 : 0x65; // SPS for keyframe, IDR for delta
        // Fill rest with pattern data
        for (let i = 5; i < chunkData.length; i++) {
          chunkData[i] = (i % 256);
        }
        
        const chunk = new (global as any).EncodedVideoChunk({
          type: isKeyFrame ? 'key' : 'delta',
          timestamp: frame?.timestamp || 0,
          duration: 33333, // ~1 frame at 30fps
          data: chunkData,
        });
        
        // Build decoder config with description for first keyframe
        const decoderConfig: any = {
          codec: 'avc1.4d002a',
          codedWidth: 1920,
          codedHeight: 1080,
        };
        
        // Add description (SPS/PPS) for first keyframe - mp4-muxer needs this
        if (isKeyFrame && isFirstKeyframe) {
          // Minimal AVC configuration record (simplified)
          // Real SPS/PPS would be longer, but this gives the muxer something to work with
          decoderConfig.description = new Uint8Array([
            0x01, 0x4D, 0x00, 0x1F, // configurationVersion, profile, profile_compat, level
            0xFF, 0xE1, // lengthSizeMinusOne = 3, numOfSequenceParameterSets = 1
            0x00, 0x08, // SPS length
            0x67, 0x4D, 0x00, 0x1F, 0x9A, 0x66, 0x02, 0x80, // SPS data
            0x01, // numOfPictureParameterSets = 1
            0x00, 0x04, // PPS length
            0x68, 0xCE, 0x38, 0x80, // PPS data
          ]);
          isFirstKeyframe = false;
        }
        
        config.output(chunk, { decoderConfig });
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
    
    // Track if this is the first chunk (needs description)
    let isFirstChunk = true;
    
    // Override encode to call output callback synchronously
    encoderInstance.encode = vi.fn().mockImplementation((audioData: any) => {
      if (config?.output) {
        // Create a more realistic audio chunk with minimal AAC-like data
        // mp4-muxer needs some actual data to work with
        const chunkData = new Uint8Array(500); // Larger chunk
        // Add ADTS header-like structure (simulated)
        chunkData[0] = 0xFF; // Sync word
        chunkData[1] = 0xF1; // Sync word + MPEG-2 + Layer 3
        // Fill rest with pattern data
        for (let i = 2; i < chunkData.length; i++) {
          chunkData[i] = (i % 256);
        }
        
        const chunk = new (global as any).EncodedAudioChunk({
          type: 'key',
          timestamp: audioData?.timestamp || 0,
          duration: 100000, // ~100ms of audio
          data: chunkData,
        });
        
        // Build decoder config with description for first chunk
        const decoderConfig: any = {
          codec: 'mp4a.40.2',
          sampleRate: 44100,
          numberOfChannels: 2,
        };
        
        // Add description (AudioSpecificConfig) for first chunk - mp4-muxer needs this
        if (isFirstChunk) {
          // Minimal AAC AudioSpecificConfig (simplified)
          // Real config would be more complex, but this gives the muxer something to work with
          decoderConfig.description = new Uint8Array([
            0x12, 0x10, // AudioObjectType=2 (AAC-LC), samplingFrequencyIndex=4 (44100Hz), channelConfiguration=2
          ]);
          isFirstChunk = false;
        }
        
        config.output(chunk, { decoderConfig });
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
