/**
 * Video Frame Extractor Factory
 * Creates VideoFrameExtractor instances with all dependencies configured
 */

import { VideoFrameExtractor } from '../videoFrameExtractor';
import type { VideoFrameExtractorDependencies } from '../videoFrameExtractor';
import { MP4ParserService } from '../services/MP4ParserService';
import { VideoTrackService } from '../services/VideoTrackService';
import { VideoCodecService } from '../services/VideoCodecService';
import { VideoDecoderManager } from '../services/VideoDecoderManager';
import { FrameExtractionProgressReporter } from '../services/FrameExtractionProgressReporter';
import type { AudioReplacementProgressCallback } from '../../shared/types';
import {
  getFrameExtractionConfig,
  type FrameExtractionConfig,
} from '../config/frameExtractionConfig';

/**
 * Options for creating a VideoFrameExtractor
 */
export interface VideoFrameExtractorFactoryOptions {
  /**
   * Frame extraction configuration
   * If not provided, default configuration will be used
   */
  config?: Partial<FrameExtractionConfig>;

  /**
   * Optional progress callback
   * This will be passed to the progress reporter
   */
  onProgress?: AudioReplacementProgressCallback;
}

/**
 * Create a VideoFrameExtractor instance with all dependencies
 */
export function createVideoFrameExtractor(
  options: VideoFrameExtractorFactoryOptions = {}
): VideoFrameExtractor {
  const config = getFrameExtractionConfig(options.config);

  // Create service instances
  const mp4Parser = new MP4ParserService();
  const videoTrackService = new VideoTrackService();
  const codecService = new VideoCodecService();
  const decoderManager = new VideoDecoderManager(config);
  const progressReporter = new FrameExtractionProgressReporter(
    config,
    options.onProgress
  );

  // Create dependencies object
  const dependencies: VideoFrameExtractorDependencies = {
    mp4Parser,
    videoTrackService,
    codecService,
    decoderManager,
    progressReporter,
  };

  // Create and return VideoFrameExtractor
  return new VideoFrameExtractor(dependencies);
}

/**
 * Create a VideoFrameExtractor with default configuration
 */
export function createDefaultVideoFrameExtractor(): VideoFrameExtractor {
  return createVideoFrameExtractor();
}
