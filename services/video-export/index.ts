/**
 * Video Export Service Layer
 * Barrel export for all video export services
 */

// Core
export * from './core/VideoExportConfig';
export * from './core/VideoExportContext';
export * from './core/interfaces';

// Audio Services
export * from './audio/AudioPreparationService';
export * from './audio/AudioEncodingService';

// Video Services
export * from './video/VideoFrameService';
export * from './video/VideoRenderingService';
export * from './video/VideoEncodingService';

// Muxing
export * from './muxing/MuxerService';

// Resources
export { ResourceManager } from './resources/ResourceManager';
export type { IResourceManager } from './resources/ResourceManager';
export * from './resources/ResourcePool';

// Orchestration
export * from './orchestration/VideoExportOrchestrator';
