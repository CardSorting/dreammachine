/**
 * Client-side Veo video operations
 * Provides a clean interface for client-side Veo video management
 */

import {
  generateVeoVideoAction,
  generateVeoVideoFromImageAction,
  extendVeoVideoAction,
  generateVeoVideoWithReferencesAction,
  generateVeoTransitionAction,
  generateKeyMomentClipAction,
  pollVeoOperationAction,
} from '@/app/actions/veo';
import type { VeoVideoConfig, VeoReferenceImage, VeoVideoExtensionConfig } from '@/services/veo/types';

export interface VeoVideoGenerationResult {
  success: boolean;
  videoUrl?: string;
  error?: string;
  operationName?: string;
}

export interface VeoVideoPollResult {
  success: boolean;
  done?: boolean;
  videoUrl?: string;
  error?: string;
}

/**
 * Client-side Veo video service
 */
export class VeoVideoClient {
  /**
   * Generate video from text prompt
   */
  async generateFromPrompt(
    prompt: string,
    config?: VeoVideoConfig,
    storyId?: string,
    pageNumber?: number,
    returnOperationOnly?: boolean
  ): Promise<VeoVideoGenerationResult> {
    return generateVeoVideoAction(prompt, config, storyId, pageNumber, returnOperationOnly);
  }

  /**
   * Generate video from image
   */
  async generateFromImage(
    prompt: string,
    imageData: string,
    config?: VeoVideoConfig,
    storyId?: string,
    pageNumber?: number,
    returnOperationOnly?: boolean
  ): Promise<VeoVideoGenerationResult> {
    return generateVeoVideoFromImageAction(prompt, imageData, config, storyId, pageNumber, returnOperationOnly);
  }

  /**
   * Extend a Veo video
   */
  async extendVideo(
    videoUrl: string,
    prompt: string,
    extensionConfig: VeoVideoExtensionConfig,
    baseConfig?: VeoVideoConfig,
    storyId?: string,
    pageNumber?: number
  ): Promise<{
    success: boolean;
    videoUrl?: string;
    extendedVideoUrl?: string;
    error?: string;
    operationName?: string;
  }> {
    return extendVeoVideoAction(videoUrl, prompt, extensionConfig, baseConfig, storyId, pageNumber);
  }

  /**
   * Generate video with reference images
   */
  async generateWithReferences(
    prompt: string,
    referenceImages: VeoReferenceImage[],
    config?: VeoVideoConfig,
    storyId?: string,
    pageNumber?: number
  ): Promise<VeoVideoGenerationResult> {
    return generateVeoVideoWithReferencesAction(prompt, referenceImages, config, storyId, pageNumber);
  }

  /**
   * Generate transition video
   */
  async generateTransition(
    prompt: string,
    startImageData: string,
    endImageData?: string,
    config?: VeoVideoConfig,
    storyId?: string,
    pageNumber?: number
  ): Promise<VeoVideoGenerationResult> {
    return generateVeoTransitionAction(prompt, startImageData, endImageData, config, storyId, pageNumber);
  }

  /**
   * Generate key moment clip
   */
  async generateKeyMoment(
    prompt: string,
    imageData?: string,
    config?: VeoVideoConfig,
    storyId?: string,
    pageNumber?: number
  ): Promise<VeoVideoGenerationResult> {
    return generateKeyMomentClipAction(prompt, imageData, config, storyId, pageNumber);
  }

  /**
   * Poll operation status
   */
  async pollOperation(operationName: string): Promise<VeoVideoPollResult> {
    return pollVeoOperationAction(operationName);
  }
}

/**
 * Singleton client instance
 */
let veoVideoClientInstance: VeoVideoClient | null = null;

export function getVeoVideoClient(): VeoVideoClient {
  if (!veoVideoClientInstance) {
    veoVideoClientInstance = new VeoVideoClient();
  }
  return veoVideoClientInstance;
}
