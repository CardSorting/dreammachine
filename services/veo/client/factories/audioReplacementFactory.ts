/**
 * Audio Replacement Factory
 * Creates audio replacement orchestrators using coordination service
 */

import { createVideoCoordinationService } from '../../../video-coordination';
import { VideoCodecDetectionService } from '../services/VideoCodecDetectionService';
import { VideoDecodingOrchestrator } from '../services/VideoDecodingOrchestrator';
import { VideoEncodingService } from '../services/VideoEncodingService';
import { AudioReplacementOrchestrator } from '../services/AudioReplacementOrchestrator';
import { getConfig } from '../config/audioReplacementConfig';
import type { AudioReplacementDependencies } from '../interfaces';

/**
 * Create default dependencies for audio replacement
 * Uses coordination service for shared dependencies
 */
export function createDefaultDependencies(): AudioReplacementDependencies {
  const config = getConfig();
  const coordination = createVideoCoordinationService();

  return {
    audioPrepService: coordination.getAudioPreparationService(),
    audioEncodingService: coordination.getAudioEncodingService(),
    videoFrameService: coordination.getVideoFrameService(),
    muxerService: coordination.getMuxerService(),
    codecDetectionService: new VideoCodecDetectionService(),
    videoDecodingOrchestrator: new VideoDecodingOrchestrator(config),
    videoEncodingService: new VideoEncodingService(),
    resourceManager: coordination.getResourceManager(),
    config,
  };
}

/**
 * Create an audio replacement orchestrator with default dependencies
 * 
 * @returns Audio replacement orchestrator instance with default configuration
 */
export function createAudioReplacementOrchestrator(): AudioReplacementOrchestrator {
  const dependencies = createDefaultDependencies();
  return new AudioReplacementOrchestrator(dependencies);
}

/**
 * Create a custom audio replacement orchestrator with custom dependencies
 * Useful for testing or custom configurations
 * 
 * @param dependencies - Custom dependencies (partial - will merge with defaults)
 * @returns Audio replacement orchestrator instance
 */
export function createCustomAudioReplacementOrchestrator(
  dependencies: Partial<AudioReplacementDependencies>
): AudioReplacementOrchestrator {
  const defaultDeps = createDefaultDependencies();
  const mergedDeps: AudioReplacementDependencies = {
    ...defaultDeps,
    ...dependencies,
  };
  return new AudioReplacementOrchestrator(mergedDeps);
}
