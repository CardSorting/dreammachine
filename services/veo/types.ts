/**
 * Consolidated Veo video generation types
 */

export interface VeoVideoConfig {
  aspectRatio?: "9:16" | "16:9";
  resolution?: "720p" | "1080p";
  durationSeconds?: "4" | "6" | "8";
  negativePrompt?: string;
  personGeneration?: "allow_all" | "allow_adult" | "dont_allow";
  numberOfVideos?: number; // For video extension
}

export interface VeoOperation {
  name: string;
  done: boolean;
  response?: {
    generatedVideos: Array<{
      video: {
        uri: string;
        videoBytes?: Uint8Array;
      };
    }>;
  };
  error?: {
    code: number;
    message: string;
  };
}

export interface VeoReferenceImage {
  imageData: string; // base64 encoded image
  referenceType: "character" | "asset" | "style";
}

export interface VeoVideoExtensionConfig {
  extensionSeconds: number; // 7 seconds per extension, up to 20 times (max 140 seconds)
  prompt?: string; // Optional prompt for extension
  maxExtensions?: number; // Maximum number of extensions (default: 20)
}

export interface VeoGenerationResult {
  videoBlob: Blob;
  operationName?: string;
  videoUri?: string;
}

export interface VeoGenerationOptions {
  onProgress?: (progress: number) => void;
  returnOperationOnly?: boolean; // Return operation name instead of waiting for completion
}
