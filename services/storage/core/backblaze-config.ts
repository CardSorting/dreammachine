/**
 * Backblaze B2 Storage Configuration
 * Configuration for Backblaze B2 storage (S3-compatible)
 * 
 * @module services/storage/core/backblaze-config
 */

/**
 * Get Backblaze B2 endpoint from environment
 */
function getB2Endpoint(): string {
  const endpoint = process.env.B2_ENDPOINT;
  if (!endpoint) {
    throw new Error('B2_ENDPOINT environment variable is required');
  }
  return endpoint;
}

/**
 * Get Backblaze B2 region from environment
 */
function getB2Region(): string {
  const region = process.env.B2_REGION || 'us-east-005';
  return region;
}

/**
 * Get Backblaze B2 bucket name from environment
 */
function getB2Bucket(): string {
  const bucket = process.env.B2_BUCKET;
  if (!bucket) {
    throw new Error('B2_BUCKET environment variable is required');
  }
  return bucket;
}

/**
 * Get Backblaze B2 public URL from environment
 */
function getB2PublicUrl(): string {
  const publicUrl = process.env.B2_PUBLIC_URL;
  if (!publicUrl) {
    throw new Error('B2_PUBLIC_URL environment variable is required');
  }
  return publicUrl;
}

/**
 * Get Backblaze B2 key ID from environment
 */
function getB2KeyId(): string {
  const keyId = process.env.B2_KEY_ID;
  if (!keyId) {
    throw new Error('B2_KEY_ID environment variable is required');
  }
  return keyId;
}

/**
 * Get Backblaze B2 application key from environment
 */
function getB2AppKey(): string {
  const appKey = process.env.B2_APP_KEY;
  if (!appKey) {
    throw new Error('B2_APP_KEY environment variable is required');
  }
  return appKey;
}

/**
 * Backblaze B2 configuration
 * Uses lazy evaluation to prevent build-time errors
 */
export const backblazeConfig = {
  /**
   * B2 endpoint URL
   */
  get endpoint() {
    return getB2Endpoint();
  },

  /**
   * B2 region
   */
  get region() {
    return getB2Region();
  },

  /**
   * B2 bucket name
   */
  get bucket() {
    return getB2Bucket();
  },

  /**
   * B2 public URL base
   */
  get publicUrl() {
    return getB2PublicUrl();
  },

  /**
   * B2 access key ID
   */
  get keyId() {
    return getB2KeyId();
  },

  /**
   * B2 application key
   */
  get appKey() {
    return getB2AppKey();
  },

  /**
   * Storage bucket folder structure mapping
   * Maps file types to folder prefixes within the single B2 bucket
   */
  storage: {
    audio: 'story-audio',
    images: 'story-images',
    videos: 'story-videos',
    avatars: 'avatars',
  },
} as const;

/**
 * Generate public URL for a file in Backblaze B2
 * 
 * @param path - File path within the bucket
 * @returns Public URL
 */
export function getB2PublicFileUrl(path: string): string {
  const baseUrl = backblazeConfig.publicUrl.replace(/\/$/, ''); // Remove trailing slash
  const cleanPath = path.startsWith('/') ? path.slice(1) : path;
  return `${baseUrl}/${cleanPath}`;
}
