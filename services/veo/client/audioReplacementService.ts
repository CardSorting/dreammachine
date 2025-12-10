/**
 * Client-side audio replacement service
 * Uses WebCodecs and mp4-muxer to replace audio tracks in videos
 */

// @ts-ignore
import * as Mp4Muxer from 'mp4-muxer';
import { decodeAudioBlob, processAudioTrack } from '@/utils/audioProcessing';
import type { AudioReplacementProgressCallback } from '../shared/types';

// WebCodecs Type Declarations
declare class VideoDecoder {
  constructor(init: { output: (frame: VideoFrame) => void; error: (e: Error) => void });
  state: 'configured' | 'closed' | 'unconfigured';
  configure(config: { codec: string; hardwareAcceleration?: string; optimizeForLatency?: boolean }): void;
  decode(chunk: EncodedVideoChunk): void;
  flush(): Promise<void>;
  close(): void;
  reset(): void;
}

declare class AudioEncoder {
  constructor(init: { output: (chunk: any, meta: any) => void; error: (e: any) => void });
  state: 'configured' | 'closed' | 'unconfigured';
  encodeQueueSize: number;
  configure(config: { codec: string; numberOfChannels: number; sampleRate: number; bitrate: number }): void;
  encode(data: AudioData): void;
  flush(): Promise<void>;
  close(): void;
}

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
 */
async function decodeVideoTrack(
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
  
  // Read video as a stream and decode
  const arrayBuffer = await videoBlob.arrayBuffer();
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(arrayBuffer));
      controller.close();
    }
  });
  
  return new Promise((resolve, reject) => {
    const decoder = new VideoDecoder({
      output: (frame: VideoFrame) => {
        frames.push(frame);
        if (onProgress && frames.length % 30 === 0) {
          // Estimate progress based on frame count
          const estimatedProgress = Math.min(50, (frames.length / (videoDuration * 30)) * 50);
          onProgress(estimatedProgress);
        }
      },
      error: (e: Error) => {
        reject(new Error(`VideoDecoder error: ${e.message}`));
      }
    });
    
    try {
      decoder.configure({
        codec,
        hardwareAcceleration: 'prefer-hardware',
        optimizeForLatency: false
      });
      
      // For MP4, we need to use MediaSource or parse the MP4 container
      // This is a simplified approach - in production, you'd want to use
      // a library like mp4box.js to properly parse and extract chunks
      
      // For now, we'll use a workaround: create video frames from the video element
      // This is less efficient but works without MP4 parsing
      const videoEl = document.createElement('video');
      videoEl.src = URL.createObjectURL(videoBlob);
      videoEl.muted = true;
      videoEl.playsInline = true;
      
      videoEl.onloadedmetadata = async () => {
        const canvas = document.createElement('canvas');
        canvas.width = videoEl.videoWidth;
        canvas.height = videoEl.videoHeight;
        const ctx = canvas.getContext('2d');
        
        if (!ctx) {
          reject(new Error('Failed to get canvas context'));
          return;
        }
        
        const fps = 30;
        const frameCount = Math.ceil(videoEl.duration * fps);
        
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
                onProgress(progress);
              }
              
              resolveSeek();
            };
          });
        }
        
        URL.revokeObjectURL(videoEl.src);
        decoder.close();
        
        resolve({
          frames,
          width: videoWidth,
          height: videoHeight,
          duration: videoDuration
        });
      };
      
      videoEl.onerror = () => {
        URL.revokeObjectURL(videoEl.src);
        reject(new Error('Failed to load video'));
      };
      
      videoEl.load();
    } catch (error) {
      decoder.close();
      reject(error);
    }
  });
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
  
  try {
    // 1. Decode audio
    if (onProgress) onProgress(5);
    const audioBuffer = await decodeAudioBlob(audioBlob);
    
    // 2. Get video codec and decode video track
    if (onProgress) onProgress(10);
    const codec = await getVideoCodec(videoBlob);
    const { frames, width, height, duration } = await decodeVideoTrack(
      videoBlob,
      codec,
      (progress) => {
        if (onProgress) {
          // Map 0-50% to 10-60%
          onProgress(10 + progress);
        }
      }
    );
    
    if (frames.length === 0) {
      throw new Error('No video frames extracted');
    }
    
    // 3. Setup muxer
    if (onProgress) onProgress(60);
    const muxer = new Mp4Muxer.Muxer({
      target: new Mp4Muxer.ArrayBufferTarget(),
      video: {
        codec: 'avc',
        width,
        height
      },
      audio: {
        codec: 'aac',
        numberOfChannels: audioBuffer.numberOfChannels,
        sampleRate: audioBuffer.sampleRate
      },
      fastStart: 'in-memory'
    });
    
    // 4. Setup encoders
    const videoEncoder = new VideoEncoder({
      output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
      error: (e) => {
        console.error('VideoEncoder error:', e);
        throw new Error(`VideoEncoder error: ${e.message || 'Unknown error'}`);
      }
    });
    
    const audioEncoder = new AudioEncoder({
      output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
      error: (e) => {
        console.error('AudioEncoder error:', e);
        throw new Error(`AudioEncoder error: ${e.message || 'Unknown error'}`);
      }
    });
    
    // Configure encoders
    videoEncoder.configure({
      codec: 'avc1.4d002a', // Main Profile Level 4.2
      width,
      height,
      bitrate: 6_000_000, // 6 Mbps
      framerate: 30
    });
    
    audioEncoder.configure({
      codec: 'mp4a.40.2',
      numberOfChannels: audioBuffer.numberOfChannels,
      sampleRate: audioBuffer.sampleRate,
      bitrate: AUDIO_BITRATE
    });
    
    if (onProgress) onProgress(65);
    
    // 5. Encode audio track
    const signal = new AbortController().signal;
    processAudioTrack(audioEncoder, audioBuffer, signal);
    
    if (onProgress) onProgress(70);
    
    // 6. Re-encode video frames
    const fps = 30;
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
        videoEncoder.encode(newFrame, { keyFrame: i % (fps * 2) === 0 });
        newFrame.close();
      }
      
      frame.close();
      
      // Handle backpressure
      if (videoEncoder.encodeQueueSize > 5) {
        await new Promise(r => setTimeout(r, 10));
      }
      
      if (onProgress && i % 30 === 0) {
        // Map 70-95% for video encoding
        const progress = 70 + (i / frames.length) * 25;
        onProgress(progress);
      }
    }
    
    if (onProgress) onProgress(95);
    
    // 7. Flush encoders and finalize
    await audioEncoder.flush();
    await videoEncoder.flush();
    muxer.finalize();
    
    if (onProgress) onProgress(100);
    
    // 8. Return final blob
    const buffer = muxer.target.buffer;
    const result = new Blob([buffer], { type: 'video/mp4' });
    
    // Cleanup
    if (videoEncoder.state !== 'closed') videoEncoder.close();
    if (audioEncoder.state !== 'closed') audioEncoder.close();
    
    return result;
  } catch (error) {
    if (error instanceof Error) {
      throw error;
    }
    throw new Error(`Audio replacement failed: ${String(error)}`);
  }
}
