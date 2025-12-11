/**
 * Audio Replacement Factory
 * Creates audio replacement orchestrators with dependency injection
 */

import { AudioPreparationService } from '../../../video-export/audio/AudioPreparationService';
import { AudioEncodingService } from '../../../video-export/audio/AudioEncodingService';
import { VideoFrameService } from '../../../video-export/video/VideoFrameService';
import { MuxerService } from '../../../video-export/muxing/MuxerService';
import { VideoCodecDetectionService } from '../services/VideoCodecDetectionService';
import { VideoDecodingOrchestrator } from '../services/VideoDecodingOrchestrator';
import { VideoEncodingService } from '../services/VideoEncodingService';
import { AudioReplacementOrchestrator } from '../services/AudioReplacementOrchestrator';
import { ResourceManager } from '../services/ResourceManager';
import { getConfig } from '../config/audioReplacementConfig';
import type { AudioReplacementDependencies } from '../interfaces';

/**
 * Create default dependencies for audio replacement
 * Uses dependency injection pattern for testability
 */
export function createDefaultDependencies(): AudioReplacementDependencies {
  const config = getConfig();

  return {
    audioPrepService: new AudioPreparationService(),
    audioEncodingService: new AudioEncodingService(),
    videoFrameService: new VideoFrameService(),
    muxerService: new MuxerService(),
    codecDetectionService: new VideoCodecDetectionService(),
    videoDecodingOrchestrator: new VideoDecodingOrchestrator(config),
    videoEncodingService: new VideoEncodingService(),
    resourceManager: new ResourceManager(),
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
