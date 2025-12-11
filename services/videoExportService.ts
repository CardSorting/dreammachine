/**
 * Video Export Service
 * Main entry point for video export - delegates to VideoExportOrchestrator
 * Maintains backward compatibility with existing API
 */

import { Story } from '../types';
import { VideoEncodingConfig, DEFAULT_ENCODING_CONFIG } from '../utils/videoEncodingUtils';
import { VideoExportOrchestrator } from './video-export/orchestration/VideoExportOrchestrator';

export type ProgressCallback = (percent: number) => void;

// Create singleton orchestrator instance
const orchestrator = new VideoExportOrchestrator();

/**
 * Main entry point to render a story into an MP4 Blob.
 * Optimized for long stories using buffered image loading, resource pooling, and optimized encoding.
 * 
 * Used by VideoExportPipeline for the video export flow.
 * 
 * This function now delegates to VideoExportOrchestrator for better separation of concerns.
 * 
 * Performance optimizations:
 * - Resource pooling for canvas reuse
 * - Optimized VideoFrame creation with intelligent fallback
 * - Adaptive backpressure handling
 * - Efficient page index caching
 * - Consolidated rendering utilities (DRY)
 */
export const renderStoryToVideo = async (
  story: Story, 
  signal: AbortSignal,
  onProgress: ProgressCallback,
  config: VideoEncodingConfig = DEFAULT_ENCODING_CONFIG
): Promise<Blob> => {
  return orchestrator.renderStoryToVideo(story, signal, onProgress, config);
};
