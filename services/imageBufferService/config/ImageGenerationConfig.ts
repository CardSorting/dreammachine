/**
 * Image Generation Configuration
 * Centralized configuration management for image generation
 * Environment-based settings with type-safe defaults
 * 
 * @module services/imageBufferService/config/ImageGenerationConfig
 */

/**
 * Configuration for image generation
 */
export interface ImageGenerationConfig {
  /** Timeout for image generation in milliseconds */
  readonly generationTimeout: number;
  
  /** Maximum number of retries for failed generations */
  readonly maxRetries: number;
  
  /** Delay between retries in milliseconds */
  readonly retryDelay: number;
  
  /** Polling interval for job status in milliseconds */
  readonly pollingInterval: number;
  
  /** Maximum polling duration in milliseconds */
  readonly maxPollingDuration: number;
  
  /** Batch size for submitting multiple jobs */
  readonly batchSize: number;
  
  /** Whether to use queue-based generation (vs client-side) */
  readonly useQueue: boolean;
  
  /** API endpoint base URL for queue operations */
  readonly apiBaseUrl: string;
  
  /** Whether test mode is enabled */
  readonly isTestMode: boolean;
  
  /** Redis cache TTL for images in seconds (default: 7 days) */
  readonly redisCacheTtlSeconds: number;
  
  /** Image format dimensions */
  readonly formatDimensions: {
    square: { width: number; height: number };
    portrait: { width: number; height: number };
  };
}

/**
 * Default configuration values
 */
const DEFAULT_CONFIG: Readonly<ImageGenerationConfig> = {
  generationTimeout: 5 * 60 * 1000, // 5 minutes
  maxRetries: 3,
  retryDelay: 2000, // 2 seconds
  pollingInterval: 1000, // 1 second
  maxPollingDuration: 10 * 60 * 1000, // 10 minutes
  batchSize: 10,
  useQueue: true, // Use queue by default
  apiBaseUrl: typeof window !== 'undefined' ? window.location.origin : '',
  isTestMode: false,
  redisCacheTtlSeconds: 7 * 24 * 60 * 60, // 7 days
  formatDimensions: {
    square: { width: 1024, height: 1024 },
    portrait: { width: 576, height: 1024 },
  },
} as const;

/**
 * Get image generation configuration
 * Merges environment variables with defaults
 */
export function getImageGenerationConfig(
  overrides?: Partial<ImageGenerationConfig>
): ImageGenerationConfig {
  const envConfig: Partial<ImageGenerationConfig> = {
    generationTimeout: process.env.NEXT_PUBLIC_IMAGE_GENERATION_TIMEOUT
      ? parseInt(process.env.NEXT_PUBLIC_IMAGE_GENERATION_TIMEOUT, 10)
      : undefined,
    maxRetries: process.env.NEXT_PUBLIC_IMAGE_GENERATION_MAX_RETRIES
      ? parseInt(process.env.NEXT_PUBLIC_IMAGE_GENERATION_MAX_RETRIES, 10)
      : undefined,
    retryDelay: process.env.NEXT_PUBLIC_IMAGE_GENERATION_RETRY_DELAY
      ? parseInt(process.env.NEXT_PUBLIC_IMAGE_GENERATION_RETRY_DELAY, 10)
      : undefined,
    pollingInterval: process.env.NEXT_PUBLIC_IMAGE_GENERATION_POLLING_INTERVAL
      ? parseInt(process.env.NEXT_PUBLIC_IMAGE_GENERATION_POLLING_INTERVAL, 10)
      : undefined,
    maxPollingDuration: process.env.NEXT_PUBLIC_IMAGE_GENERATION_MAX_POLLING_DURATION
      ? parseInt(process.env.NEXT_PUBLIC_IMAGE_GENERATION_MAX_POLLING_DURATION, 10)
      : undefined,
    batchSize: process.env.NEXT_PUBLIC_IMAGE_GENERATION_BATCH_SIZE
      ? parseInt(process.env.NEXT_PUBLIC_IMAGE_GENERATION_BATCH_SIZE, 10)
      : undefined,
    useQueue: process.env.NEXT_PUBLIC_IMAGE_GENERATION_USE_QUEUE !== 'false',
    isTestMode: process.env.NODE_ENV === 'test' || process.env.VITEST === 'true',
  };

  // Remove undefined values
  const cleanEnvConfig = Object.fromEntries(
    Object.entries(envConfig).filter(([_, value]) => value !== undefined)
  ) as Partial<ImageGenerationConfig>;

  return {
    ...DEFAULT_CONFIG,
    ...cleanEnvConfig,
    ...overrides,
  };
}

/**
 * Validate configuration values
 */
export function validateImageGenerationConfig(
  config: ImageGenerationConfig
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (config.generationTimeout <= 0) {
    errors.push('generationTimeout must be greater than 0');
  }

  if (config.maxRetries < 0) {
    errors.push('maxRetries must be non-negative');
  }

  if (config.retryDelay < 0) {
    errors.push('retryDelay must be non-negative');
  }

  if (config.pollingInterval <= 0) {
    errors.push('pollingInterval must be greater than 0');
  }

  if (config.maxPollingDuration <= 0) {
    errors.push('maxPollingDuration must be greater than 0');
  }

  if (config.batchSize <= 0) {
    errors.push('batchSize must be greater than 0');
  }

  if (config.batchSize > 100) {
    errors.push('batchSize should not exceed 100');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
