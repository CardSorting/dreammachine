/**
 * Client-side audio replacement service
 * Uses WebCodecs and mp4-muxer to replace audio tracks in videos
 */

import { decodeAudioBlob, processAudioTrack } from '@/utils/audioProcessing';
import type { AudioReplacementProgressCallback } from '../shared/types';
import { VideoFrameExtractor } from './videoFrameExtractor';
import { EncoderManager } from '@/utils/encoderManager';
import { MuxerService } from '../../video-export/muxing/MuxerService';
import { VideoFrameService } from '../../video-export/video/VideoFrameService';
import { AudioPreparationService } from '../../video-export/audio/AudioPreparationService';
import { AudioEncodingService } from '../../video-export/audio/AudioEncodingService';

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

// Muxer creation now uses MuxerService - removed duplicate code

// Encoder creation now uses EncoderManager factory methods - removed duplicate code

/**
 * Encode video frames using shared VideoFrameService
 */
async function encodeVideoFrames(
  frames: VideoFrame[],
  encoderManager: EncoderManager,
  frameService: VideoFrameService,
  onProgress?: (progress: number) => void
): Promise<void> {
  const fps = DEFAULT_FPS;
  
  for (let i = 0; i < frames.length; i++) {
    const frame = frames[i];
    const timestamp = (i / fps) * 1_000_000;
    
    // Create a new VideoFrame with correct timestamp using shared service
    const canvas = document.createElement('canvas');
    canvas.width = frame.displayWidth;
    canvas.height = frame.displayHeight;
    const ctx = canvas.getContext('2d');
    
    if (ctx) {
      ctx.drawImage(frame, 0, 0);
      const newFrame = await frameService.createFrameFromCanvas(canvas, timestamp);
      
      // Use encoder manager for consistent encoding
      await encoderManager.encodeVideoFrame(newFrame, { 
        keyFrame: i % (fps * 2) === 0 
      });
      newFrame.close();
    }
    
    frame.close();
    
    if (onProgress && i % 30 === 0) {
      // Map 70-95% for video encoding
      const progress = 70 + (i / frames.length) * 25;
      onProgress(progress);
    }
  }
}

// Cleanup now handled by EncoderManager.dispose() - removed duplicate code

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
  
  // Initialize shared services
  const audioPrepService = new AudioPreparationService();
  const audioEncodingService = new AudioEncodingService();
  const frameService = new VideoFrameService();
  const muxerService = new MuxerService();
  
  let encoderManager: EncoderManager | null = null;
  let frames: VideoFrame[] = [];
  
  try {
    // 1. Prepare audio using shared service
    if (onProgress) onProgress(5);
    const audioBuffer = await audioPrepService.prepareAudio(audioBlob);
    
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
    
    // 3. Setup muxer using shared service
    if (onProgress) onProgress(60);
    muxerService.initialize(
      { width, height },
      {
        numberOfChannels: audioBuffer.numberOfChannels,
        sampleRate: audioBuffer.sampleRate,
      }
    );
    
    // 4. Create EncoderManager using factory method
    encoderManager = EncoderManager.createForVideoAndAudio(
      muxerService.getMuxer(),
      {
        codec: 'avc1.4d002a',
        width,
        height,
        bitrate: VIDEO_BITRATE,
        framerate: DEFAULT_FPS,
      },
      {
        codec: 'mp4a.40.2',
        numberOfChannels: audioBuffer.numberOfChannels,
        sampleRate: audioBuffer.sampleRate,
        bitrate: AUDIO_BITRATE,
      },
      {
        onVideoError: (error) => console.error('VideoEncoder error:', error),
        onAudioError: (error) => console.error('AudioEncoder error:', error),
      }
    );
    
    await encoderManager.initialize();
    
    if (onProgress) onProgress(65);
    
    // 5. Encode audio track using shared service
    const signal = new AbortController().signal;
    await audioEncodingService.encodeAudio(
      audioBuffer,
      encoderManager,
      signal,
      (progress) => {
        if (onProgress) {
          // Map 0-1 to 65-70%
          onProgress(65 + progress * 5);
        }
      }
    );
    
    if (onProgress) onProgress(70);
    
    // 6. Encode video frames using shared services
    await encodeVideoFrames(frames, encoderManager, frameService, (progress) => {
      if (onProgress) {
        // Map 0-1 to 70-95%
        onProgress(70 + progress * 25);
      }
    });
    
    if (onProgress) onProgress(95);
    
    // 7. Flush encoders and finalize
    const flushResults = await encoderManager.flush();
    if (!flushResults.audio) {
      console.warn('Audio encoder flush failed, continuing with video only');
    }
    if (!flushResults.video) {
      throw new Error('Video encoder flush failed');
    }
    
    const finalVideoBlob = muxerService.finalize();
    
    if (onProgress) onProgress(100);
    
    return finalVideoBlob;
  } catch (error) {
    // Cleanup on error
    if (encoderManager) encoderManager.dispose();
    frames.forEach(frame => frame.close());
    muxerService.dispose();
    
    if (error instanceof Error) {
      throw error;
    }
    throw new Error(`Audio replacement failed: ${String(error)}`);
  } finally {
    // Final cleanup
    if (encoderManager) {
      encoderManager.dispose();
    }
    muxerService.dispose();
  }
}
