/**
 * Video Coordination Layer
 * Modern central coordination layer for all video operations
 * NO legacy code, NO backward compatibility - only modern implementations
 */

// Core coordination service
export { VideoCoordinationService, createVideoCoordinationService } from './VideoCoordinationService';
export type { VideoCoordinationServiceOptions } from './VideoCoordinationService';

// Resource registry
export { VideoResourceRegistry } from './VideoResourceRegistry';
export type { VideoResourceRegistryOptions } from './VideoResourceRegistry';

// DI Container
export { VideoDIContainer } from './VideoDIContainer';
export type { DIContainerOptions } from './VideoDIContainer';

// Shared services
export { AudioPreparationService } from './shared/audio/AudioPreparationService';
export type { IAudioPreparationService } from './shared/audio/AudioPreparationService';

export { AudioEncodingService } from './shared/audio/AudioEncodingService';
export type { IAudioEncodingService } from './shared/audio/AudioEncodingService';

export { VideoFrameService } from './shared/video/VideoFrameService';
export type { IVideoFrameService } from './shared/video/VideoFrameService';

export { MuxerService } from './shared/muxing/MuxerService';
export type { IMuxerService } from './shared/muxing/MuxerService';

export { ResourceManager } from './shared/resources/ResourceManager';
export type { IResourceManager } from './shared/resources/ResourceManager';

export { EncoderManager } from './shared/encoding/EncoderManager';
export type { EncoderConfig, EncoderManagerOptions } from './shared/encoding/EncoderManager';

export { BackpressureHandler } from './shared/encoding/BackpressureHandler';

// Utilities
export * from './shared/audio/audioProcessing';
export * from './shared/video/videoUtils';
export * from './shared/rendering/renderUtils';
export * from './shared/rendering/canvasConstants';

// Progress
export { UnifiedProgressManager } from './progress/UnifiedProgressManager';
export type { UnifiedProgressManagerOptions } from './progress/UnifiedProgressManager';
export * from './progress/ProgressAdapter';

// Config
export { UnifiedConfigProvider } from './config/UnifiedConfigProvider';
export type { IConfigProvider } from './interfaces/IConfigProvider';
export type {
  VideoEncodingConfig,
  VeoVideoConfig,
  VeoVideoExtensionConfig,
  AudioReplacementConfig,
  FrameExtractionConfig,
} from './interfaces/IConfigProvider';

// Interfaces
export type { IAudioPreparationService } from './interfaces/IAudioPreparation';
export type { IAudioEncodingService } from './interfaces/IAudioEncoding';
export type { IVideoFrameService } from './interfaces/IVideoFrame';
export type { IMuxerService } from './interfaces/IMuxer';
export type { IResourceManager } from './interfaces/IResourceManager';
export type { IEncoderManager } from './interfaces/IEncoderManager';
export type { IFrameExtractor } from './interfaces/IFrameExtractor';
export type { IVideoExtensionService } from './interfaces/IVideoExtension';
export type { IVideoUploadService } from './interfaces/IVideoUpload';
export type { IVideoCacheService } from './interfaces/IVideoCache';
export type { IVideoRepository, IVeoVideoRepository } from './interfaces/IVideoRepository';
export type { IProgressManager } from './interfaces/IProgressManager';
