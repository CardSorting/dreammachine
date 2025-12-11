/**
 * Client-Side Image Generation Service
 * Implements IClientImageService using API routes
 * No server dependencies - all operations go through HTTP API
 * 
 * @module services/imageBufferService/client/ClientImageService
 */

import type {
  IClientImageService,
  ImageGenerationParams,
  ImageGenerationOptions,
  JobStatus,
  ImageGenerationResult,
} from '../interfaces/IClientImageService';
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
  validateImagePrompt,
  validateImageFormat,
} from '../core/ImageGenerationUtils';

/**
 * Client-side image generation service
 * Uses API routes to communicate with server
 */
export class ClientImageService implements IClientImageService {
  private readonly config = getImageGenerationConfig();

  /**
   * Generate an image by submitting a job and optionally waiting for completion
   */
  async generateImage(
    params: ImageGenerationParams,
    options: ImageGenerationOptions = {}
  ): Promise<ImageGenerationResult> {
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

    const waitForCompletion = options.waitForCompletion ?? true;

    try {
      // Submit job
      const jobId = await this.submitGenerationJobInternal(params, options);

      // If not waiting for completion, return immediately with jobId
      if (!waitForCompletion) {
        return {
          imageUrl: '',
          jobId,
        };
      }

      // Wait for job completion
      const result = await this.waitForJobInternal(jobId, options);

      return {
        imageUrl: result.imageUrl,
        imageBase64: result.imageBase64,
        jobId,
      };
    } catch (error) {
      if (isAborted(options.abortSignal)) {
        throw new Error('Operation aborted');
      }
      throw error;
    }
  }

  /**
   * Submit an image generation job to the queue (internal)
   */
  private async submitGenerationJobInternal(
    params: ImageGenerationParams,
    options: ImageGenerationOptions = {}
  ): Promise<string> {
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
   * Submit a job without waiting for completion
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

    return await this.submitGenerationJobInternal(params, options);
  }

  /**
   * Wait for a job to complete
   */
  async waitForJob(
    jobId: string,
    options: ImageGenerationOptions = {}
  ): Promise<ImageGenerationResult> {
    return await this.waitForJobInternal(jobId, options);
  }

  /**
   * Get job status
   */
  async getJobStatus(jobId: string): Promise<JobStatus> {
    try {
      // Use unified queue API route
      const response = await fetch(`${this.config.apiBaseUrl}/api/queues/image-generation/jobs/${jobId}`);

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
   * Wait for job completion (internal)
   */
  private async waitForJobInternal(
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

      if (!finalStatus.result?.imageUrl) {
        throw new JobFailedError('Job completed but no image URL in result', jobId);
      }

      return {
        imageUrl: finalStatus.result.imageUrl,
        imageBase64: finalStatus.result.imageBase64,
        jobId,
      };
    } catch (error) {
      if (isAborted(options.abortSignal)) {
        throw new Error('Operation aborted');
      }

      if (error instanceof JobFailedError) {
        throw error;
      }

      if (error instanceof GenerationTimeoutError) {
        throw error;
      }

      throw new Error(`Failed to wait for job: ${extractErrorMessage(error)}`);
    }
  }

  /**
   * Cancel a running job
   */
  async cancelJob(jobId: string): Promise<void> {
    try {
      // Use unified queue API route
      const response = await fetch(`${this.config.apiBaseUrl}/api/queues/image-generation/jobs/${jobId}/cancel`, {
        method: 'DELETE',
      });

      if (response.status === 404) {
        throw new JobNotFoundError(jobId);
      }

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Failed to cancel job: ${response.statusText}`);
      }
    } catch (error) {
      if (error instanceof JobNotFoundError) {
        throw error;
      }

      throw new NetworkError(
        `Failed to cancel job: ${extractErrorMessage(error)}`,
        error instanceof Error ? error : undefined
      );
    }
  }
}
