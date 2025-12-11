/**
 * Video Decoding Orchestrator
 * Coordinates video decoding with fallback strategies
 */

import type { IVideoDecodingOrchestrator } from '../interfaces';
import type { AudioReplacementProgressCallback } from '../../shared/types';
import { createVideoFrameExtractor } from '../factories/videoFrameExtractorFactory';
import { VideoDecodingError, NoFramesExtractedError } from '../errors/audioReplacementErrors';
import { ProgressMapper } from '../utils/progressMapper';
import type { AudioReplacementConfig } from '../config/audioReplacementConfig';

/**
 * Video decoding orchestrator implementation
 */
export class VideoDecodingOrchestrator implements IVideoDecodingOrchestrator {
  private progressMapper: ProgressMapper;

  constructor(config: AudioReplacementConfig) {
    this.progressMapper = new ProgressMapper(config);
  }

  /**
   * Decode video track and extract frames
   * Uses MP4Box for efficient frame extraction, with fallback to video element method
   */
  async decodeVideoTrack(
    videoBlob: Blob,
    codec: string,
    onProgress?: AudioReplacementProgressCallback
  ): Promise<{
    frames: VideoFrame[];
    width: number;
    height: number;
    duration: number;
  }> {
    // Try using MP4Box for efficient frame extraction
    try {
      const extractor = createVideoFrameExtractor({
        onProgress: (progress) => {
          // Map progress from extractor (0-100) to video decode phase
          this.progressMapper.mapPhaseProgress(
            'videoDecode',
            progress / 100,
            onProgress
          );
        },
      });
      const result = await extractor.extractFrames(videoBlob);
      extractor.cleanup();

      if (result.frames.length === 0) {
        throw new NoFramesExtractedError();
      }

      return {
        frames: result.frames,
        width: result.width,
        height: result.height,
        duration: result.duration,
      };
    } catch (error) {
      if (error instanceof NoFramesExtractedError) {
        throw error;
      }
      console.warn(
        'MP4Box extraction failed, falling back to video element method:',
        error
      );
      // Fallback to video element method if MP4Box fails
      return this.decodeVideoTrackFallback(videoBlob, codec, onProgress);
    }
  }

  /**
   * Fallback method using video element seeking (less efficient but more compatible)
   */
  private async decodeVideoTrackFallback(
    videoBlob: Blob,
    codec: string,
    onProgress?: AudioReplacementProgressCallback
  ): Promise<{
    frames: VideoFrame[];
    width: number;
    height: number;
    duration: number;
  }> {
    const frames: VideoFrame[] = [];
    let videoWidth = 0;
    let videoHeight = 0;
    let videoDuration = 0;

    // Create a video element to get metadata
    const video = document.createElement('video');
    const url = URL.createObjectURL(videoBlob);

    try {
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
          reject(new VideoDecodingError('Failed to load video metadata'));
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
            reject(new VideoDecodingError('Failed to get canvas context'));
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
                  const frame = new VideoFrame(canvas, {
                    timestamp: time * 1_000_000,
                  });
                  frames.push(frame);

                  // Map progress within video decode phase
                  if (onProgress) {
                    const phaseProgress = i / frameCount;
                    this.progressMapper.mapPhaseProgress(
                      'videoDecode',
                      phaseProgress,
                      onProgress
                    );
                  }

                  resolveSeek();
                };
              });
            }

            URL.revokeObjectURL(videoEl.src);

            if (frames.length === 0) {
              throw new NoFramesExtractedError();
            }

            resolve({
              frames,
              width: videoWidth,
              height: videoHeight,
              duration: videoDuration,
            });
          } catch (error) {
            URL.revokeObjectURL(videoEl.src);
            reject(
              error instanceof Error
                ? error
                : new VideoDecodingError(String(error))
            );
          }
        };

        videoEl.onerror = () => {
          URL.revokeObjectURL(videoEl.src);
          reject(new VideoDecodingError('Failed to load video'));
        };

        videoEl.load();
      });
    } catch (error) {
      URL.revokeObjectURL(url);
      throw error instanceof Error
        ? error
        : new VideoDecodingError(String(error));
    }
  }
}
