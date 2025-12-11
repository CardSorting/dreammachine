/**
 * Video Export Service Layer
 * Unified barrel export for all video export functionality
 * Centralized entry point for video processing and export
 */

// Pipeline - Main export pipeline
export * from './pipeline/VideoExportPipeline';
export type { PipelineState, PipelineResult, PipelineCallbacks, ProgressCallback } from './pipeline/VideoExportPipeline';

// Orchestration
export * from './orchestration/VideoExportOrchestrator';

// Upload
export * from './upload/videoUploadPreparation';
export type { UploadMetadata } from './upload/videoUploadPreparation';

// Core
export * from './core/VideoExportConfig';
export * from './core/VideoExportContext';
export * from './core/interfaces';
export * from './core/constants';
export * from './core/timing';
export * from './core/validation';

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
