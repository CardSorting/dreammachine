/**
 * Video Coordination Service
 * Central coordination layer for all video operations
 * NO singletons, NO factory functions - pure dependency injection
 */

import type { VideoDIContainer } from './VideoDIContainer';
import type { VideoResourceRegistry } from './VideoResourceRegistry';
import type { IAudioPreparationService } from './interfaces/IAudioPreparation';
import type { IAudioEncodingService } from './interfaces/IAudioEncoding';
import type { IVideoFrameService } from './interfaces/IVideoFrame';
import type { IMuxerService } from './interfaces/IMuxer';
import type { IResourceManager } from './interfaces/IResourceManager';
import type { IEncoderManager } from './interfaces/IEncoderManager';
import type { IFrameExtractor } from './interfaces/IFrameExtractor';
import type { IProgressManager } from './interfaces/IProgressManager';
import type { IConfigProvider } from './interfaces/IConfigProvider';
import type { IVideoCacheService } from './interfaces/IVideoCache';
import type { IVideoRepository, IVeoVideoRepository } from './interfaces/IVideoRepository';

import { VideoDIContainer } from './VideoDIContainer';
import { VideoResourceRegistry } from './VideoResourceRegistry';
import type { DIContainerOptions } from './VideoDIContainer';
import type { VideoResourceRegistryOptions } from './VideoResourceRegistry';

/**
 * Coordination service options
 */
export interface VideoCoordinationServiceOptions {
  diContainer?: VideoDIContainer;
  registry?: VideoResourceRegistry;
  isTestMode?: boolean;
}

/**
 * Video coordination service
 * Central hub for all video operations with clean, modern API
 */
export class VideoCoordinationService {
  private diContainer: VideoDIContainer;
  private registry: VideoResourceRegistry;

  constructor(options: VideoCoordinationServiceOptions = {}) {
    if (options.diContainer && options.registry) {
      this.diContainer = options.diContainer;
      this.registry = options.registry;
    } else {
      this.registry = options.registry ?? new VideoResourceRegistry();
      this.diContainer = options.diContainer ?? new VideoDIContainer({
        registry: this.registry,
        isTestMode: options.isTestMode,
      });
    }
  }

  /**
   * Get audio preparation service
   */
  getAudioPreparationService(): IAudioPreparationService {
    return this.diContainer.getAudioPreparationService();
  }

  /**
   * Get audio encoding service
   */
  getAudioEncodingService(): IAudioEncodingService {
    return this.diContainer.getAudioEncodingService();
  }

  /**
   * Get video frame service
   */
  getVideoFrameService(): IVideoFrameService {
    return this.diContainer.getVideoFrameService();
  }

  /**
   * Get muxer service
   */
  getMuxerService(): IMuxerService {
    return this.diContainer.getMuxerService();
  }

  /**
   * Get resource manager
   */
  getResourceManager(): IResourceManager {
    return this.diContainer.getResourceManager();
  }

  /**
   * Get encoder manager
   */
  getEncoderManager(options: {
    config: IEncoderManager['config'];
    muxer: { addVideoChunk: any; addAudioChunk: any };
    isTestMode?: boolean;
    onVideoError?: (error: Error) => void;
    onAudioError?: (error: Error) => void;
  }): IEncoderManager {
    return this.diContainer.getEncoderManager(options);
  }

  /**
   * Get frame extractor
   */
  async getFrameExtractor(videoUrl: string): Promise<IFrameExtractor> {
    return this.diContainer.getFrameExtractor(videoUrl);
  }

  /**
   * Get progress manager
   */
  getProgressManager(options?: { onProgress?: (progress: number) => void }): IProgressManager {
    return this.diContainer.getProgressManager(options);
  }

  /**
   * Get config provider
   */
  getConfigProvider(): IConfigProvider {
    return this.diContainer.getConfigProvider();
  }

  /**
   * Get video cache
   */
  getVideoCache(): IVideoCacheService {
    return this.registry.getVideoCache();
  }

  /**
   * Get video repository
   */
  getVideoRepository(): IVideoRepository {
    return this.registry.getVideoRepository();
  }

  /**
   * Get Veo video repository
   */
  getVeoVideoRepository(): IVeoVideoRepository {
    return this.registry.getVeoVideoRepository();
  }

  /**
   * Get Veo client
   */
  getVeoClient(): any {
    return this.registry.getVeoClient();
  }

  /**
   * Get Veo video client
   */
  getVeoVideoClient(): any {
    return this.registry.getVeoVideoClient();
  }

  /**
   * Get DI container (for advanced usage)
   */
  getDIContainer(): VideoDIContainer {
    return this.diContainer;
  }

  /**
   * Get registry (for advanced usage)
   */
  getRegistry(): VideoResourceRegistry {
    return this.registry;
  }
}

/**
 * Create a coordination service instance
 */
export function createVideoCoordinationService(
  options?: VideoCoordinationServiceOptions
): VideoCoordinationService {
  return new VideoCoordinationService(options);
}
