/**
 * Veo API response types
 * Type definitions for Google GenAI Veo API responses
 */

export interface VeoVideoResponse {
  generatedVideos: Array<{
    video: {
      uri: string;
      videoBytes?: Uint8Array;
      duration?: number;
    };
  }>;
}

export interface VeoOperationResponse {
  name: string;
  done: boolean;
  response?: VeoVideoResponse;
  error?: {
    code: number;
    message: string;
    details?: unknown;
  };
  metadata?: {
    progress?: number;
    [key: string]: unknown;
  };
}

export interface VeoGenerateVideosParams {
  prompt: string;
  image?: { imageBytes: Uint8Array; mimeType: string };
  video?: { uri: string; videoBytes?: Uint8Array };
  lastFrame?: { imageBytes: Uint8Array; mimeType: string };
  referenceImages?: Array<{
    image: { imageBytes: Uint8Array; mimeType: string };
    referenceType: string;
  }>;
  config: {
    aspectRatio?: string;
    resolution?: string;
    durationSeconds?: string;
    negativePrompt?: string;
    personGeneration?: string;
    numberOfVideos?: number;
  };
}
