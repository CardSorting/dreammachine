/**
 * Client-Side Image Generation Service Interface
 * Defines the contract for client-side image generation operations
 * All operations use API routes to communicate with the server
 * 
 * @module services/imageBufferService/interfaces/IClientImageService
 */

import type { ImageFormat, JobPriority } from '../types';

/**
 * Parameters for image generation
 */
export interface ImageGenerationParams {
  storyId: string;
  pageIndex: number;
  imagePrompt: string;
  styleModifier: string;
  format: ImageFormat;
  priority?: JobPriority;
}

/**
 * Options for image generation
 */
export interface ImageGenerationOptions {
  /** Abort signal to cancel the operation */
  abortSignal?: AbortSignal;
  
  /** Whether to wait for job completion (default: true) */
  waitForCompletion?: boolean;
  
  /** Timeout for the entire operation */
  timeout?: number;
  
  /** Custom polling interval */
  pollingInterval?: number;
}

/**
 * Job status response
 */
export interface JobStatus {
  id: string;
  state: 'waiting' | 'active' | 'completed' | 'failed' | 'delayed' | 'paused';
  progress?: {
    stage: string;
    progress: number;
    message?: string;
  };
  result?: {
    success: boolean;
    imageUrl?: string;
    imageBase64?: string;
    error?: string;
    pageIndex: number;
  };
  error?: string;
}

/**
 * Result of image generation
 */
export interface ImageGenerationResult {
  imageUrl: string;
  imageBase64?: string;
  jobId: string;
}

/**
 * Client-side image generation service interface
 * All operations communicate with server via API routes
 */
export interface IClientImageService {
  /**
   * Generate an image by submitting a job and optionally waiting for completion
   * 
   * @param params - Image generation parameters
   * @param options - Generation options
   * @returns Image generation result with URL and optional base64
   */
  generateImage(
    params: ImageGenerationParams,
    options?: ImageGenerationOptions
  ): Promise<ImageGenerationResult>;

  /**
   * Submit a job without waiting for completion
   * 
   * @param params - Image generation parameters
   * @param options - Generation options
   * @returns Job ID
   */
  submitGenerationJob(
    params: ImageGenerationParams,
    options?: ImageGenerationOptions
  ): Promise<string>;

  /**
   * Wait for a job to complete
   * 
   * @param jobId - Job ID
   * @param options - Options for waiting
   * @returns Job result
   */
  waitForJob(
    jobId: string,
    options?: ImageGenerationOptions
  ): Promise<ImageGenerationResult>;

  /**
   * Get the status of a job
   * 
   * @param jobId - Job ID
   * @returns Job status
   */
  getJobStatus(jobId: string): Promise<JobStatus>;

  /**
   * Cancel a running job
   * 
   * @param jobId - Job ID to cancel
   * @returns Promise that resolves when cancellation is complete
   */
  cancelJob(jobId: string): Promise<void>;
}
