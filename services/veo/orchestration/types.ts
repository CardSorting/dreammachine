/**
 * Types for video generation orchestration
 * Centralized type definitions for the orchestration layer
 */

import type { VeoVideoConfig, VeoReferenceImage, VeoVideoExtensionConfig } from '../types';

/**
 * Generation request types
 */
export type GenerationType = 
  | 'text-to-video'
  | 'image-to-video'
  | 'reference-images'
  | 'transition'
  | 'extension'
  | 'key-moment';

/**
 * Base generation request
 */
export interface BaseGenerationRequest {
  type: GenerationType;
  prompt: string;
  config?: VeoVideoConfig;
  storyId?: string;
  pageNumber?: number;
  returnOperationOnly?: boolean;
}

/**
 * Text-to-video request
 */
export interface TextToVideoRequest extends BaseGenerationRequest {
  type: 'text-to-video';
}

/**
 * Image-to-video request
 */
export interface ImageToVideoRequest extends BaseGenerationRequest {
  type: 'image-to-video';
  imageData: string; // base64 encoded
}

/**
 * Reference images request
 */
export interface ReferenceImagesRequest extends BaseGenerationRequest {
  type: 'reference-images';
  referenceImages: VeoReferenceImage[];
}

/**
 * Transition request
 */
export interface TransitionRequest extends BaseGenerationRequest {
  type: 'transition';
  startImageData: string; // base64 encoded
  endImageData?: string; // base64 encoded, optional for interpolation
}

/**
 * Extension request
 */
export interface ExtensionRequest extends BaseGenerationRequest {
  type: 'extension';
  videoUri: string;
  extensionConfig: VeoVideoExtensionConfig;
  baseConfig?: VeoVideoConfig;
}

/**
 * Key moment request
 */
export interface KeyMomentRequest extends BaseGenerationRequest {
  type: 'key-moment';
  imageData?: string; // base64 encoded, optional
}

/**
 * Union type for all generation requests
 */
export type GenerationRequest =
  | TextToVideoRequest
  | ImageToVideoRequest
  | ReferenceImagesRequest
  | TransitionRequest
  | ExtensionRequest
  | KeyMomentRequest;

/**
 * Generation result
 */
export interface GenerationResult {
  success: boolean;
  videoUrl?: string;
  videoUri?: string;
  operationName?: string;
  error?: string;
  cacheHit?: boolean;
}

/**
 * Batch generation result
 */
export interface BatchGenerationResult {
  results: GenerationResult[];
  total: number;
  successful: number;
  failed: number;
  cached: number;
}

/**
 * Generation status
 */
export type GenerationStatus = 
  | 'pending'
  | 'in-progress'
  | 'completed'
  | 'failed'
  | 'cached';

/**
 * Operation tracking
 */
export interface OperationTracking {
  operationName: string;
  status: GenerationStatus;
  request: GenerationRequest;
  result?: GenerationResult;
  startedAt: number;
  completedAt?: number;
  error?: string;
}

/**
 * In-flight request tracking
 */
export interface InFlightRequest {
  promise: Promise<GenerationResult>;
  request: GenerationRequest;
  cacheKey: string;
  startedAt: number;
}

/**
 * Batch generation options
 */
export interface BatchGenerationOptions {
  concurrency?: number; // Max concurrent requests (default: 5)
  continueOnError?: boolean; // Continue processing on individual failures (default: true)
  onProgress?: (completed: number, total: number) => void;
  onItemProgress?: (index: number, result: GenerationResult) => void;
}

/**
 * Static orchestration options
 */
export interface StaticOrchestrationOptions extends BatchGenerationOptions {
  useInterpolation?: boolean; // Use interpolation for transitions (default: false)
  generateAllTransitions?: boolean; // Generate transitions for all pages (default: true)
  skipExisting?: boolean; // Skip pages that already have videos (default: true)
  config?: VeoVideoConfig; // Video generation configuration
}

/**
 * Story page with generation context
 */
export interface PageGenerationContext {
  pageIndex: number;
  pageNumber: number;
  startImageData?: string;
  endImageData?: string;
  prompt?: string;
  narration?: string;
  existingVideoUrl?: string;
}

/**
 * Coordinated generation result (includes lock and conflict metadata)
 */
export interface CoordinatedGenerationResult extends GenerationResult {
  lockId?: string;
  conflictResolved?: boolean;
}

/**
 * Coordinated batch result (includes lock and conflict metadata)
 */
export interface CoordinatedBatchResult extends BatchGenerationResult {
  lockId?: string;
  conflictsDetected?: number;
  error?: string;
}
