/**
 * Video Generation Configuration
 * Centralized configuration for video generation flow
 * 
 * @module services/video-generation/config/VideoGenerationConfig
 */

/**
 * Video generation configuration
 */
export interface VideoGenerationConfig {
  /**
   * Image format for video generation (portrait for video)
   */
  imageFormat: 'portrait';
  
  /**
   * Batch size for image generation
   */
  imageBatchSize: number;
  
  /**
   * Progress stage percentages
   */
  progressStages: {
    audioAnalysis: number;
    imageGeneration: number;
    videoRendering: number;
  };
  
  /**
   * Timeout values (in milliseconds)
   */
  timeouts: {
    audioAnalysis: number;
    imageGeneration: number;
    videoRendering: number;
  };
  
  /**
   * Error retry policies
   */
  retry: {
    maxRetries: number;
    retryDelay: number;
  };
}

/**
 * Default video generation configuration
 */
const DEFAULT_CONFIG: VideoGenerationConfig = {
  imageFormat: 'portrait',
  imageBatchSize: 6,
  progressStages: {
    audioAnalysis: 10, // 0-10%
    imageGeneration: 50, // 10-50%
    videoRendering: 100, // 50-100%
  },
  timeouts: {
    audioAnalysis: 60000, // 60 seconds
    imageGeneration: 300000, // 5 minutes
    videoRendering: 300000, // 5 minutes
  },
  retry: {
    maxRetries: 3,
    retryDelay: 1000, // 1 second
  },
};

let config: VideoGenerationConfig = DEFAULT_CONFIG;

/**
 * Get video generation configuration
 * 
 * @returns Current video generation configuration
 */
export function getVideoGenerationConfig(): VideoGenerationConfig {
  return config;
}

/**
 * Set video generation configuration
 * Useful for testing or custom configurations
 * 
 * @param newConfig - New configuration to use
 */
export function setVideoGenerationConfig(newConfig: Partial<VideoGenerationConfig>): void {
  config = { ...config, ...newConfig };
}

/**
 * Reset configuration to defaults
 */
export function resetVideoGenerationConfig(): void {
  config = DEFAULT_CONFIG;
}
