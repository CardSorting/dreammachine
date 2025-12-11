/**
 * Video Export Service
 * Modern video export API - exports the orchestrator and related types
 */

export { VideoExportOrchestrator } from './video-export/orchestration/VideoExportOrchestrator';
export type { ProgressCallback } from './video-export/core/VideoExportContext';
export { DEFAULT_ENCODING_CONFIG } from './video-export/core/VideoExportConfig';
export type { VideoEncodingConfig } from './video-export/core/VideoExportConfig';
