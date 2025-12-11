/**
 * Client-side audio replacement service
 * Uses WebCodecs and mp4-muxer to replace audio tracks in videos
 * 
 * Modern implementation with dependency injection and service-oriented architecture
 */

export { AudioReplacementOrchestrator } from './services/AudioReplacementOrchestrator';
export { createAudioReplacementOrchestrator } from './factories/audioReplacementFactory';
export type { AudioReplacementDependencies } from './interfaces';
export type { AudioReplacementProgressCallback } from '../shared/types';
