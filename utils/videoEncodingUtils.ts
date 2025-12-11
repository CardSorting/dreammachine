/**
 * Video Encoding Utilities
 * Legacy utilities - most functionality has been moved to services/video-export/
 * 
 * @deprecated Most utilities have been moved to the new service layer:
 * - VideoEncodingConfig, DEFAULT_ENCODING_CONFIG → services/video-export/core/VideoExportConfig.ts
 * - ResourcePool, CanvasPool → services/video-export/resources/ResourcePool.ts
 * - createVideoFrame, createVideoFrameFromCanvas, validateCanvasContent → services/video-export/video/VideoFrameService.ts
 * 
 * Only BackpressureHandler remains here as it's used by EncoderManager.
 */

// Re-export from new location for backward compatibility
export type { VideoEncodingConfig } from '../services/video-export/core/VideoExportConfig';
export { DEFAULT_ENCODING_CONFIG } from '../services/video-export/core/VideoExportConfig';

/**
 * Adaptive backpressure handler for encoders
 * Dynamically adjusts wait time based on queue size to prevent memory buildup
 * 
 * This remains here as it's used by EncoderManager which is in utils/
 */
export class BackpressureHandler {
  private consecutiveBackpressure: number = 0;
  private readonly isTestMode: boolean;

  constructor(isTestMode: boolean = false) {
    this.isTestMode = isTestMode;
  }

  async handle(encoder: { encodeQueueSize?: number }): Promise<void> {
    if (this.isTestMode || !encoder.encodeQueueSize) {
      return;
    }

    const queueSize = encoder.encodeQueueSize;
    if (queueSize > 10) {
      // High backpressure - wait longer with exponential backoff
      this.consecutiveBackpressure++;
      const delay = Math.min(50, this.consecutiveBackpressure * 5);
      await new Promise((r) => setTimeout(r, delay));
    } else if (queueSize > 5) {
      // Moderate backpressure - short wait
      this.consecutiveBackpressure = Math.max(0, this.consecutiveBackpressure - 1);
      await new Promise((r) => setTimeout(r, 10));
    } else {
      // No backpressure - reset counter
      this.consecutiveBackpressure = 0;
    }
  }

  reset(): void {
    this.consecutiveBackpressure = 0;
  }
}
