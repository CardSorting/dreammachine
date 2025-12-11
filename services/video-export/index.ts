/**
 * Video Export Service Layer
 * Unified barrel export for all video export functionality
 * Centralized entry point for video processing and export
 * 
 * PRIMARY ENTRY POINT: VideoExportService
 * Use VideoExportService for all video export operations
 */

// ============================================================================
// PRIMARY ENTRY POINT - Use this for all video export operations
// ============================================================================
export { VideoExportService, createVideoExportService, exportStoryToVideo } from './VideoExportService';
export type { VideoExportServiceOptions, VideoExportResult } from './VideoExportService';

// ============================================================================
// PIPELINE - High-level state management and workflow
// ============================================================================
export { VideoExportPipeline } from './pipeline/VideoExportPipeline';
export type { PipelineState, PipelineResult, PipelineCallbacks } from './pipeline/VideoExportPipeline';

// ============================================================================
// ORCHESTRATION - Video rendering orchestration
// ============================================================================
export { VideoExportOrchestrator } from './orchestration/VideoExportOrchestrator';

// ============================================================================
// UPLOAD - Upload preparation utilities
// ============================================================================
export { prepareUploadMetadata, createUploadFormData } from './upload/videoUploadPreparation';
export type { UploadMetadata } from './upload/videoUploadPreparation';

// ============================================================================
// CORE - Configuration, context, utilities
// ============================================================================
export { VideoExportConfig, DEFAULT_ENCODING_CONFIG, createConfig, validateConfig } from './core/VideoExportConfig';
export type { VideoEncodingConfig } from './core/VideoExportConfig';
export { VideoExportContext } from './core/VideoExportContext';
export type { ProgressCallback } from './core/VideoExportContext';
export * from './core/interfaces';
export * from './core/constants';
export * from './core/timing';
export * from './core/validation';

// ============================================================================
// VIDEO SERVICES - Frame rendering and encoding
// ============================================================================
export { VideoFrameService } from './video/VideoFrameService';
export { VideoRenderingService } from './video/VideoRenderingService';
export { VideoEncodingService } from './video/VideoEncodingService';

// ============================================================================
// AUDIO SERVICES - Re-export from video-coordination
// ============================================================================
export { AudioPreparationService } from '../video-coordination/shared/audio/AudioPreparationService';
export type { IAudioPreparationService } from '../video-coordination/shared/audio/AudioPreparationService';
export { AudioEncodingService } from '../video-coordination/shared/audio/AudioEncodingService';
export type { IAudioEncodingService } from '../video-coordination/shared/audio/AudioEncodingService';

// ============================================================================
// MUXING - Re-export from video-coordination
// ============================================================================
export { MuxerService } from '../video-coordination/shared/muxing/MuxerService';
export type { IMuxerService } from '../video-coordination/shared/muxing/MuxerService';

// ============================================================================
// RESOURCES - Resource management
// ============================================================================
export { ResourceManager } from '../video-coordination/shared/resources/ResourceManager';
export type { IResourceManager } from '../video-coordination/shared/resources/ResourceManager';
export { ResourcePool, CanvasPool } from './resources/ResourcePool';
