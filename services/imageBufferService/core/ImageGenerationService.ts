/**
 * Client-Side Image Generation Service
 * Submits jobs to queue, polls for status, and retrieves results
 * Handles job submission, status polling, and result retrieval
 * 
 * @module services/imageBufferService/core/ImageGenerationService
 */

import { getImageGenerationConfig } from '../config/ImageGenerationConfig';
import {
  JobSubmissionFailedError,
  JobNotFoundError,
  JobFailedError,
  GenerationTimeoutError,
  NetworkError,
  ValidationError,
  extractErrorMessage,
} from '../errors/ImageGenerationErrors';
import {
  withTimeout,
  isAborted,
  pollUntil,
  sleep,
  validateImagePrompt,
  validateImageFormat,
} from './ImageGenerationUtils';
import type { ImageFormat } from '../types';

/**
 * Parameters for image generation
 */
export interface ImageGenerationParams {
  storyId: string;
  pageIndex: number;
  imagePrompt: string;
  styleModifier: string;
  format: ImageFormat;
  priority?: 'high' | 'medium' | 'low';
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
interface JobStatus {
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
 * Client-side image generation service
 * Submits jobs to queue and manages polling
 */
export class ImageGenerationService {
  private readonly config = getImageGenerationConfig();

  /**
   * Submit an image generation job to the queue
   * 
   * @param params - Image generation parameters
   * @param options - Generation options
   * @returns Job ID
   */
  async submitGenerationJob(
    params: ImageGenerationParams,
    options: ImageGenerationOptions = {}
  ): Promise<string> {
    // Validate input
    const promptValidation = validateImagePrompt(params.imagePrompt);
    if (!promptValidation.valid) {
      throw new ValidationError(promptValidation.error || 'Invalid prompt');
    }

    if (!validateImageFormat(params.format)) {
      throw new ValidationError(`Invalid format: ${params.format}. Must be "square" or "portrait"`);
    }

    // Check abort signal
    if (isAborted(options.abortSignal)) {
      throw new Error('Operation aborted');
    }

    try {
      const response = await fetch(`${this.config.apiBaseUrl}/api/image-generation/jobs`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          storyId: params.storyId,
          pageIndex: params.pageIndex,
          imagePrompt: params.imagePrompt,
          styleModifier: params.styleModifier,
          format: params.format,
          priority: params.priority || 'medium',
        }),
        signal: options.abortSignal,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new JobSubmissionFailedError(
          errorData.error || `Failed to submit job: ${response.statusText}`,
        );
      }

      const data = await response.json();
      return data.jobId;
    } catch (error) {
      if (isAborted(options.abortSignal)) {
        throw new Error('Operation aborted');
      }

      if (error instanceof JobSubmissionFailedError) {
        throw error;
      }

      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error('Request aborted');
      }

      throw new NetworkError(
        `Failed to submit job: ${extractErrorMessage(error)}`,
        error instanceof Error ? error : undefined
      );
    }
  }

  /**
   * Get job status
   * 
   * @param jobId - Job ID
   * @returns Job status
   */
  async getJobStatus(jobId: string): Promise<JobStatus> {
    try {
      const response = await fetch(`${this.config.apiBaseUrl}/api/image-generation/jobs/${jobId}`);

      if (response.status === 404) {
        throw new JobNotFoundError(jobId);
      }

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Failed to get job status: ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      if (error instanceof JobNotFoundError) {
        throw error;
      }

      throw new NetworkError(
        `Failed to get job status: ${extractErrorMessage(error)}`,
        error instanceof Error ? error : undefined
      );
    }
  }

  /**
   * Wait for job completion
   * 
   * @param jobId - Job ID
   * @param options - Options for waiting
   * @returns Job result
   */
  async waitForJob(
    jobId: string,
    options: ImageGenerationOptions = {}
  ): Promise<ImageGenerationResult> {
    const timeout = options.timeout || this.config.maxPollingDuration;
    const pollingInterval = options.pollingInterval || this.config.pollingInterval;

    const pollFn = async (): Promise<JobStatus> => {
      if (isAborted(options.abortSignal)) {
        throw new Error('Operation aborted');
      }
      return await this.getJobStatus(jobId);
    };

    const condition = (status: JobStatus): boolean => {
      return status.state === 'completed' || status.state === 'failed';
    };

    try {
      const finalStatus = await withTimeout(
        pollUntil(pollFn, condition, {
          interval: pollingInterval,
          timeout,
          abortSignal: options.abortSignal,
        }),
        timeout,
        options.abortSignal
      );

      if (finalStatus.state === 'failed') {
        const errorMessage = finalStatus.error || finalStatus.result?.error || 'Job failed';
        throw new JobFailedError(errorMessage, jobId);
      }

      if (finalStatus.state !== 'completed' || !finalStatus.result) {
        throw new JobFailedError('Job completed but no result available', jobId);
      }

      if (!finalStatus.result.success || !finalStatus.result.imageUrl) {
        throw new JobFailedError(
          finalStatus.result.error || 'Image generation failed',
          jobId
        );
      }

      return {
        imageUrl: finalStatus.result.imageUrl,
        imageBase64: finalStatus.result.imageBase64,
        jobId,
      };
    } catch (error) {
      if (error instanceof JobFailedError || error instanceof JobNotFoundError) {
        throw error;
      }

      if (isAborted(options.abortSignal)) {
        throw new Error('Operation aborted');
      }

      if (error instanceof GenerationTimeoutError) {
        throw error;
      }

      throw new Error(`Failed to wait for job: ${extractErrorMessage(error)}`);
    }
  }

  /**
   * Generate image synchronously (submit + wait)
   * 
   * @param params - Image generation parameters
   * @param options - Generation options
   * @returns Generated image result
   */
  async generateImageSync(
    params: ImageGenerationParams,
    options: ImageGenerationOptions = {}
  ): Promise<ImageGenerationResult> {
    const waitForCompletion = options.waitForCompletion !== false;

    // Submit job
    const jobId = await this.submitGenerationJob(params, options);

    // If not waiting for completion, return early with job ID
    if (!waitForCompletion) {
      // Still need to return a result, so get status once
      const status = await this.getJobStatus(jobId);
      if (status.state === 'completed' && status.result?.imageUrl) {
        return {
          imageUrl: status.result.imageUrl,
          imageBase64: status.result.imageBase64,
          jobId,
        };
      }
      // If not completed, throw error (can't return without result)
      throw new Error('Job not completed yet. Use waitForJob() to poll for completion.');
    }

    // Wait for completion
    return await this.waitForJob(jobId, options);
  }

  /**
   * Cancel a job
   * 
   * @param jobId - Job ID to cancel
   * @returns Success status
   */
  async cancelJob(jobId: string): Promise<boolean> {
    try {
      const response = await fetch(`${this.config.apiBaseUrl}/api/image-generation/jobs/${jobId}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Failed to cancel job: ${response.statusText}`);
      }

      const data = await response.json();
      return data.success === true;
    } catch (error) {
      throw new Error(`Failed to cancel job: ${extractErrorMessage(error)}`);
    }
  }

  /**
   * Submit multiple jobs in batch
   * 
   * @param storyId - Story ID
   * @param jobs - Array of job parameters
   * @returns Array of job IDs
   */
  async submitBatch(
    storyId: string,
    jobs: Array<{
      pageIndex: number;
      imagePrompt: string;
      styleModifier: string;
      format: ImageFormat;
      priority?: 'high' | 'medium' | 'low';
    }>
  ): Promise<string[]> {
    try {
      const response = await fetch(`${this.config.apiBaseUrl}/api/image-generation/batch`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          storyId,
          jobs,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new JobSubmissionFailedError(
          errorData.error || `Failed to submit batch: ${response.statusText}`,
        );
      }

      const data = await response.json();
      return data.jobIds || [];
    } catch (error) {
      if (error instanceof JobSubmissionFailedError) {
        throw error;
      }

      throw new NetworkError(
        `Failed to submit batch: ${extractErrorMessage(error)}`,
        error instanceof Error ? error : undefined
      );
    }
  }
}
