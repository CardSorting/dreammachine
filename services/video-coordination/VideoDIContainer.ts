/**
 * Video Dependency Injection Container
 * Manages service dependencies with explicit injection
 * NO singletons, NO factory functions - pure DI
 */

import type { IAudioPreparationService } from './interfaces/IAudioPreparation';
import type { IAudioEncodingService } from './interfaces/IAudioEncoding';
import type { IVideoFrameService } from './interfaces/IVideoFrame';
import type { IMuxerService } from './interfaces/IMuxer';
import type { IResourceManager } from './interfaces/IResourceManager';
import type { IEncoderManager, EncoderConfig } from './interfaces/IEncoderManager';
import type { IFrameExtractor } from './interfaces/IFrameExtractor';
import type { IProgressManager } from './interfaces/IProgressManager';
import type { IConfigProvider } from './interfaces/IConfigProvider';

import { AudioPreparationService } from './shared/audio/AudioPreparationService';
import { AudioEncodingService } from './shared/audio/AudioEncodingService';
import { VideoFrameService } from './shared/video/VideoFrameService';
import { MuxerService } from './shared/muxing/MuxerService';
import { ResourceManager } from './shared/resources/ResourceManager';
import { EncoderManager } from './shared/encoding/EncoderManager';
import { UnifiedProgressManager } from './progress/UnifiedProgressManager';
import { UnifiedConfigProvider } from './config/UnifiedConfigProvider';
import type { VideoResourceRegistry } from './VideoResourceRegistry';

/**
 * DI Container options
 */
export interface DIContainerOptions {
  registry?: VideoResourceRegistry;
  isTestMode?: boolean;
}

/**
 * Dependency injection container
 * Creates and manages service instances with explicit dependencies
 */
export class VideoDIContainer {
  private audioPrepService: IAudioPreparationService | null = null;
  private audioEncodingService: IAudioEncodingService | null = null;
  private videoFrameService: IVideoFrameService | null = null;
  private muxerService: IMuxerService | null = null;
  private resourceManager: IResourceManager | null = null;
  private configProvider: IConfigProvider | null = null;
  private registry: VideoResourceRegistry;

  constructor(private options: DIContainerOptions = {}) {
    if (options.registry) {
      this.registry = options.registry;
    } else {
      const { VideoResourceRegistry } = require('./VideoResourceRegistry');
      this.registry = new VideoResourceRegistry();
    }
  }

  /**
   * Get audio preparation service
   */
  getAudioPreparationService(): IAudioPreparationService {
    if (!this.audioPrepService) {
      this.audioPrepService = new AudioPreparationService();
    }
    return this.audioPrepService;
  }

  /**
   * Get audio encoding service
   */
  getAudioEncodingService(): IAudioEncodingService {
    if (!this.audioEncodingService) {
      this.audioEncodingService = new AudioEncodingService();
    }
    return this.audioEncodingService;
  }

  /**
   * Get video frame service
   */
  getVideoFrameService(): IVideoFrameService {
    if (!this.videoFrameService) {
      this.videoFrameService = new VideoFrameService();
    }
    return this.videoFrameService;
  }

  /**
   * Get muxer service
   */
  getMuxerService(): IMuxerService {
    if (!this.muxerService) {
      this.muxerService = new MuxerService();
    }
    return this.muxerService;
  }

  /**
   * Get resource manager
   */
  getResourceManager(): IResourceManager {
    if (!this.resourceManager) {
      this.resourceManager = new ResourceManager();
    }
    return this.resourceManager;
  }

  /**
   * Get config provider
   */
  getConfigProvider(): IConfigProvider {
    if (!this.configProvider) {
      this.configProvider = new UnifiedConfigProvider();
    }
    return this.configProvider;
  }

  /**
   * Get progress manager
   */
  getProgressManager(options?: { onProgress?: (progress: number) => void }): IProgressManager {
    return new UnifiedProgressManager({
      onProgress: options?.onProgress,
    });
  }

  /**
   * Get encoder manager
   */
  getEncoderManager(options: {
    config: EncoderConfig;
    muxer: { addVideoChunk: any; addAudioChunk: any };
    isTestMode?: boolean;
    onVideoError?: (error: Error) => void;
    onAudioError?: (error: Error) => void;
  }): IEncoderManager {
    return new EncoderManager({
      config: options.config,
      muxer: options.muxer,
      isTestMode: options.isTestMode ?? this.options.isTestMode ?? false,
      onVideoError: options.onVideoError,
      onAudioError: options.onAudioError,
    });
  }

  /**
   * Get frame extractor (factory method - creates new instance each time)
   */
  async getFrameExtractor(videoUrl: string): Promise<IFrameExtractor> {
    // Lazy import to avoid circular dependencies
    const { VeoVideoFrameExtractor } = require('../../lib/veo/client/veoVideoFrameExtractor');
    const extractor = new VeoVideoFrameExtractor(videoUrl);
    await extractor.initialize();
    return extractor;
  }

  /**
   * Get registry
   */
  getRegistry(): VideoResourceRegistry {
    return this.registry;
  }

  /**
   * Set services (for testing or custom implementations)
   */
  setAudioPreparationService(service: IAudioPreparationService): void {
    this.audioPrepService = service;
  }

  setAudioEncodingService(service: IAudioEncodingService): void {
    this.audioEncodingService = service;
  }

  setVideoFrameService(service: IVideoFrameService): void {
    this.videoFrameService = service;
  }

  setMuxerService(service: IMuxerService): void {
    this.muxerService = service;
  }

  setResourceManager(manager: IResourceManager): void {
    this.resourceManager = manager;
  }

  setConfigProvider(provider: IConfigProvider): void {
    this.configProvider = provider;
  }
}
