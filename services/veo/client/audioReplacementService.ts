/**
 * Client-side audio replacement service
 * Uses WebCodecs and mp4-muxer to replace audio tracks in videos
 */

import * as Mp4Muxer from 'mp4-muxer';
import { decodeAudioBlob, processAudioTrack } from '@/utils/audioProcessing';
import type { AudioReplacementProgressCallback } from '../shared/types';
import { VideoFrameExtractor } from './videoFrameExtractor';
import { EncoderManager } from '@/utils/encoderManager';

declare class AudioData {
  constructor(init: {
    format: string;
    sampleRate: number;
    numberOfFrames: number;
    numberOfChannels: number;
    timestamp: number;
    data: Float32Array;
  });
  close(): void;
}

const AUDIO_BITRATE = 128_000;
const VIDEO_BITRATE = 6_000_000; // 6 Mbps
const DEFAULT_FPS = 30;

/**
 * Video encoder configuration
 */
interface VideoEncoderConfig {
  codec: string;
  width: number;
  height: number;
  bitrate: number;
  framerate: number;
}

/**
 * Audio encoder configuration
 */
interface AudioEncoderConfig {
  codec: string;
  numberOfChannels: number;
  sampleRate: number;
  bitrate: number;
}

/**
 * Check if WebCodecs API is available
 */
function checkWebCodecsSupport(): void {
  if (typeof VideoDecoder === 'undefined' || typeof AudioEncoder === 'undefined') {
    throw new Error(
      'WebCodecs API is not supported in this browser. ' +
      'Please use a modern browser that supports WebCodecs (Chrome 94+, Edge 94+, etc.)'
    );
  }
}

/**
 * Extract video codec information from video blob
 */
async function getVideoCodec(videoBlob: Blob): Promise<string> {
  // Create a video element to probe the codec
  const video = document.createElement('video');
  const url = URL.createObjectURL(videoBlob);
  
  return new Promise((resolve, reject) => {
    video.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      // Most MP4 videos use H.264/AVC
      // We'll default to avc1.42E01E (Baseline Profile Level 3.0)
      // which is widely compatible
      resolve('avc1.42E01E');
    };
    
    video.onerror = () => {
      URL.revokeObjectURL(url);
      // Default to a common codec if we can't detect
      resolve('avc1.42E01E');
    };
    
    video.src = url;
    video.load();
  });
}

/**
 * Decode video track and collect frames
 * Uses MP4Box for proper frame extraction, with fallback to video element method
 */
async function decodeVideoTrack(
  videoBlob: Blob,
  codec: string,
  onProgress?: AudioReplacementProgressCallback
): Promise<{ frames: VideoFrame[]; width: number; height: number; duration: number }> {
  // Try using MP4Box for efficient frame extraction
  try {
    const extractor = new VideoFrameExtractor();
    const result = await extractor.extractFrames(videoBlob, (progress) => {
      if (onProgress) {
        // Map 0-80% to 10-60% (accounting for progress already reported)
        onProgress(10 + (progress * 0.625)); // 0.625 = 50/80
      }
    });
    extractor.cleanup();
    return result;
  } catch (error) {
    console.warn('MP4Box extraction failed, falling back to video element method:', error);
    // Fallback to video element method if MP4Box fails
    return decodeVideoTrackFallback(videoBlob, codec, onProgress);
  }
}

/**
 * Fallback method using video element seeking (less efficient but more compatible)
 */
async function decodeVideoTrackFallback(
  videoBlob: Blob,
  codec: string,
  onProgress?: AudioReplacementProgressCallback
): Promise<{ frames: VideoFrame[]; width: number; height: number; duration: number }> {
  const frames: VideoFrame[] = [];
  let videoWidth = 0;
  let videoHeight = 0;
  let videoDuration = 0;
  
  // Create a video element to get metadata
  const video = document.createElement('video');
  const url = URL.createObjectURL(videoBlob);
  
  await new Promise<void>((resolve, reject) => {
    video.onloadedmetadata = () => {
      videoWidth = video.videoWidth;
      videoHeight = video.videoHeight;
      videoDuration = video.duration;
      URL.revokeObjectURL(url);
      resolve();
    };
    
    video.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to load video metadata'));
    };
    
    video.src = url;
    video.load();
  });
  
  // Use video element seeking method
  const videoEl = document.createElement('video');
  videoEl.src = URL.createObjectURL(videoBlob);
  videoEl.muted = true;
  videoEl.playsInline = true;
  
  return new Promise((resolve, reject) => {
    videoEl.onloadedmetadata = async () => {
      const canvas = document.createElement('canvas');
      canvas.width = videoEl.videoWidth;
      canvas.height = videoEl.videoHeight;
      const ctx = canvas.getContext('2d');
      
      if (!ctx) {
        URL.revokeObjectURL(videoEl.src);
        reject(new Error('Failed to get canvas context'));
        return;
      }
      
      const fps = 30;
      const frameCount = Math.ceil(videoEl.duration * fps);
      
      try {
        for (let i = 0; i < frameCount; i++) {
          const time = i / fps;
          videoEl.currentTime = time;
          
          await new Promise<void>((resolveSeek) => {
            videoEl.onseeked = () => {
              ctx.drawImage(videoEl, 0, 0);
              const frame = new VideoFrame(canvas, { timestamp: time * 1_000_000 });
              frames.push(frame);
              
              if (onProgress) {
                const progress = 50 * (i / frameCount);
                onProgress(10 + progress); // Map to 10-60%
              }
              
              resolveSeek();
            };
          });
        }
        
        URL.revokeObjectURL(videoEl.src);
        
        resolve({
          frames,
          width: videoWidth,
          height: videoHeight,
          duration: videoDuration
        });
      } catch (error) {
        URL.revokeObjectURL(videoEl.src);
        reject(error);
      }
    };
    
    videoEl.onerror = () => {
      URL.revokeObjectURL(videoEl.src);
      reject(new Error('Failed to load video'));
    };
    
    videoEl.load();
  });
}

/**
 * Setup MP4 muxer with video and audio tracks
 */
function createMuxer(
  videoConfig: { width: number; height: number },
  audioConfig: { numberOfChannels: number; sampleRate: number }
): Mp4Muxer.Muxer<Mp4Muxer.ArrayBufferTarget> {
  return new Mp4Muxer.Muxer({
    target: new Mp4Muxer.ArrayBufferTarget(),
    video: {
      codec: 'avc',
      width: videoConfig.width,
      height: videoConfig.height,
    },
    audio: {
      codec: 'aac',
      numberOfChannels: audioConfig.numberOfChannels,
      sampleRate: audioConfig.sampleRate,
    },
    fastStart: 'in-memory',
  });
}

/**
 * Setup video encoder
 */
function createVideoEncoder(
  config: VideoEncoderConfig,
  muxer: Mp4Muxer.Muxer<Mp4Muxer.ArrayBufferTarget>
): VideoEncoder {
  const encoder = new VideoEncoder({
    output: (chunk: EncodedVideoChunk) => {
      muxer.addVideoChunk(chunk, {
        decoderConfig: {
          codec: config.codec,
          codedWidth: config.width,
          codedHeight: config.height,
        },
      });
    },
    error: (e: Error) => {
      console.error('VideoEncoder error:', e);
      throw new Error(`VideoEncoder error: ${e.message || 'Unknown error'}`);
    },
  });

  encoder.configure({
    codec: config.codec,
    width: config.width,
    height: config.height,
    bitrate: config.bitrate,
    framerate: config.framerate,
  });

  return encoder;
}

/**
 * Setup audio encoder
 */
function createAudioEncoder(
  config: AudioEncoderConfig,
  muxer: Mp4Muxer.Muxer<Mp4Muxer.ArrayBufferTarget>
): AudioEncoder {
  const encoder = new AudioEncoder({
    output: (chunk: EncodedAudioChunk) => {
      muxer.addAudioChunk(chunk, {
        decoderConfig: {
          codec: config.codec,
          sampleRate: config.sampleRate,
          numberOfChannels: config.numberOfChannels,
        },
      });
    },
    error: (e: Error) => {
      console.error('AudioEncoder error:', e);
      throw new Error(`AudioEncoder error: ${e.message || 'Unknown error'}`);
    },
  });

  encoder.configure({
    codec: config.codec,
    numberOfChannels: config.numberOfChannels,
    sampleRate: config.sampleRate,
    bitrate: config.bitrate,
  });

  return encoder;
}

/**
 * Encode video frames
 */
async function encodeVideoFrames(
  frames: VideoFrame[],
  encoder: VideoEncoder,
  onProgress?: (progress: number) => void
): Promise<void> {
  const fps = DEFAULT_FPS;
  
  for (let i = 0; i < frames.length; i++) {
    const frame = frames[i];
    const timestamp = (i / fps) * 1_000_000;
    
    // Create a new VideoFrame with correct timestamp
    const canvas = document.createElement('canvas');
    canvas.width = frame.displayWidth;
    canvas.height = frame.displayHeight;
    const ctx = canvas.getContext('2d');
    
    if (ctx) {
      ctx.drawImage(frame, 0, 0);
      const newFrame = new VideoFrame(canvas, { timestamp });
      encoder.encode(newFrame, { keyFrame: i % (fps * 2) === 0 });
      newFrame.close();
    }
    
    frame.close();
    
    // Handle backpressure
    if (encoder.encodeQueueSize > 5) {
      await new Promise(r => setTimeout(r, 10));
    }
    
    if (onProgress && i % 30 === 0) {
      // Map 70-95% for video encoding
      const progress = 70 + (i / frames.length) * 25;
      onProgress(progress);
    }
  }
}

/**
 * Cleanup encoders
 */
function cleanupEncoders(...encoders: Array<{ state: string; close(): void }>): void {
  for (const encoder of encoders) {
    if (encoder.state !== 'closed') {
      encoder.close();
    }
  }
}

/**
 * Replace audio track in video blob with new audio
 * 
 * @param videoBlob - Original video blob
 * @param audioBlob - New audio blob to replace with
 * @param onProgress - Optional progress callback (0-100)
 * @returns New video blob with replaced audio track
 */
export async function replaceAudioTrack(
  videoBlob: Blob,
  audioBlob: Blob,
  onProgress?: AudioReplacementProgressCallback
): Promise<Blob> {
  // Check WebCodecs support
  checkWebCodecsSupport();
  
  if (onProgress) onProgress(0);
  
  let videoEncoder: VideoEncoder | null = null;
  let encoderManager: EncoderManager | null = null;
  let frames: VideoFrame[] = [];
  
  try {
    // 1. Decode audio
    if (onProgress) onProgress(5);
    const audioBuffer = await decodeAudioBlob(audioBlob);
    
    // 2. Extract video frames
    if (onProgress) onProgress(10);
    const codec = await getVideoCodec(videoBlob);
    const extractionResult = await decodeVideoTrack(
      videoBlob,
      codec,
      (progress) => {
        if (onProgress) {
          // Map 0-50% to 10-60%
          onProgress(10 + progress);
        }
      }
    );
    
    frames = extractionResult.frames;
    const { width, height } = extractionResult;
    
    if (frames.length === 0) {
      throw new Error('No video frames extracted');
    }
    
    // 3. Setup muxer and encoders
    if (onProgress) onProgress(60);
    const muxer = createMuxer(
      { width, height },
      {
        numberOfChannels: audioBuffer.numberOfChannels,
        sampleRate: audioBuffer.sampleRate,
      }
    );
    
    // Create video encoder (still using direct encoder for video frames)
    videoEncoder = createVideoEncoder(
      {
        codec: 'avc1.4d002a', // Main Profile Level 4.2
        width,
        height,
        bitrate: VIDEO_BITRATE,
        framerate: DEFAULT_FPS,
      },
      muxer
    );
    
    // Create EncoderManager for audio encoding (to use processAudioTrack)
    encoderManager = new EncoderManager({
      config: {
        video: {
          codec: 'avc1.4d002a',
          width,
          height,
          bitrate: VIDEO_BITRATE,
          framerate: DEFAULT_FPS,
        },
        audio: {
          codec: 'mp4a.40.2',
          numberOfChannels: audioBuffer.numberOfChannels,
          sampleRate: audioBuffer.sampleRate,
          bitrate: AUDIO_BITRATE,
        },
      },
      muxer,
      onVideoError: (error) => console.error('VideoEncoder error:', error),
      onAudioError: (error) => console.error('AudioEncoder error:', error),
    });
    
    await encoderManager.initialize();
    
    if (onProgress) onProgress(65);
    
    // 4. Encode audio track using EncoderManager
    // Phase 3.2 (Audio Encoding Optimization) — Implemented
    // Uses Web Worker for non-blocking audio processing
    const signal = new AbortController().signal;
    await processAudioTrack(encoderManager, audioBuffer, signal);
    
    if (onProgress) onProgress(70);
    
    // 5. Encode video frames
    await encodeVideoFrames(frames, videoEncoder, onProgress);
    
    if (onProgress) onProgress(95);
    
    // 6. Flush encoders and finalize
    const flushResults = await encoderManager.flush();
    if (!flushResults.audio) {
      console.warn('Audio encoder flush failed, continuing with video only');
    }
    await videoEncoder.flush();
    muxer.finalize();
    
    if (onProgress) onProgress(100);
    
    // 7. Return final blob
    const buffer = muxer.target.buffer;
    return new Blob([buffer], { type: 'video/mp4' });
  } catch (error) {
    // Cleanup on error
    if (videoEncoder) videoEncoder.close();
    if (encoderManager) encoderManager.dispose();
    frames.forEach(frame => frame.close());
    
    if (error instanceof Error) {
      throw error;
    }
    throw new Error(`Audio replacement failed: ${String(error)}`);
  } finally {
    // Final cleanup
    if (videoEncoder && videoEncoder.state !== 'closed') {
      videoEncoder.close();
    }
    if (encoderManager) {
      encoderManager.dispose();
    }
  }
}
