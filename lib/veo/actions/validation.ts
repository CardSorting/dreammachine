/**
 * Common validation utilities for Veo actions
 */

/**
 * Validate prompt string
 */
export function validatePrompt(prompt: string | null | undefined): void {
  if (!prompt || prompt.trim().length === 0) {
    throw new Error('Prompt is required');
  }
}

/**
 * Validate image data string
 */
export function validateImageData(imageData: string | null | undefined): void {
  if (!imageData || imageData.trim().length === 0) {
    throw new Error('Image data is required');
  }
}

/**
 * Validate video URI
 */
export function validateVideoUri(videoUri: string | null | undefined): void {
  if (!videoUri || videoUri.trim().length === 0) {
    throw new Error('Video URI is required');
  }
}

/**
 * Validate audio ID
 */
export function validateAudioId(audioId: string | null | undefined): void {
  if (!audioId || audioId.trim().length === 0) {
    throw new Error('Audio ID is required');
  }
}

/**
 * Validate story ID
 */
export function validateStoryId(storyId: string | null | undefined): void {
  if (!storyId || storyId.trim().length === 0) {
    throw new Error('Story ID is required');
  }
}

/**
 * Validate reference images
 */
export function validateReferenceImages(
  referenceImages: Array<unknown> | null | undefined
): void {
  if (!referenceImages || referenceImages.length === 0) {
    throw new Error('At least one reference image is required');
  }
  
  if (referenceImages.length > 3) {
    throw new Error('Maximum 3 reference images allowed');
  }
}
