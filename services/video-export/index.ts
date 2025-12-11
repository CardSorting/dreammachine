/**
 * Video Export Service Layer
 * Barrel export for all video export services
 * Re-exports from video-coordination layer for unified access
 */

// Core
export * from './core/VideoExportConfig';
export * from './core/VideoExportContext';
export * from './core/interfaces';

// Audio Services - Re-export from video-coordination
export { AudioPreparationService } from '../video-coordination/shared/audio/AudioPreparationService';
export type { IAudioPreparationService } from '../video-coordination/shared/audio/AudioPreparationService';
export { AudioEncodingService } from '../video-coordination/shared/audio/AudioEncodingService';
export type { IAudioEncodingService } from '../video-coordination/shared/audio/AudioEncodingService';

// Video Services
export * from './video/VideoFrameService';
export * from './video/VideoRenderingService';
export * from './video/VideoEncodingService';

// Muxing - Re-export from video-coordination
export { MuxerService } from '../video-coordination/shared/muxing/MuxerService';
export type { IMuxerService } from '../video-coordination/shared/muxing/MuxerService';

// Resources - Re-export from video-coordination
export { ResourceManager } from '../video-coordination/shared/resources/ResourceManager';
export type { IResourceManager } from '../video-coordination/shared/resources/ResourceManager';
export * from './resources/ResourcePool';

// Orchestration
export * from './orchestration/VideoExportOrchestrator';
