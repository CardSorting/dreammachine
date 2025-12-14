/**
 * Upload System Interfaces
 * Defines contracts for upload-related services following SOLID principles
 * 
 * @module services/shared/storage/upload/interfaces
 */

/**
 * Upload stage enumeration
 */
export enum UploadStage {
  VALIDATION = 'validation',
  CACHE_PRESERVATION = 'cache_preservation',
  DOWNLOAD = 'download',
  UPLOAD = 'upload',
  CACHE_UPDATE = 'cache_update',
  COMPLETE = 'complete',
}

/**
 * Upload result with comprehensive metadata
 */
export interface UploadResult {
  /** Whether the upload was successful */
  readonly success: boolean;
  /** The final URL (permanent or original) */
  readonly finalUrl: string;
  /** Whether the URL was uploaded to permanent storage */
  readonly wasUploaded: boolean;
  /** Whether the cache was updated */
  readonly cacheUpdated: boolean;
  /** Error message if upload failed */
  readonly error?: string;
  /** Upload duration in milliseconds */
  readonly duration?: number;
  /** Number of retry attempts */
  readonly retryAttempts?: number;
  /** Stage where upload completed or failed */
  readonly completedStage?: UploadStage;
}

/**
 * Upload options
 */
export interface UploadOptions {
  /** Story ID */
  readonly storyId: string;
  /** Page index */
  readonly pageIndex: number;
  /** User ID */
  readonly userId: string;
  /** Image URL to upload */
  readonly imageUrl: string;
  /** Image format */
  readonly format?: 'square' | 'portrait';
  /** Original image prompt for cache key generation */
  readonly imagePrompt?: string;
  /** Whether to skip upload if URL is already permanent */
  readonly skipIfPermanent?: boolean;
  /** Custom retry configuration */
  readonly retryConfig?: RetryConfig;
  /** Progress reporter */
  readonly progressReporter?: ProgressReporter;
}

/**
 * Retry configuration
 */
export interface RetryConfig {
  /** Maximum number of retries */
  readonly maxRetries?: number;
  /** Base delay in milliseconds */
  readonly baseDelay?: number;
  /** Maximum delay in milliseconds */
  readonly maxDelay?: number;
  /** Backoff multiplier */
  readonly backoffMultiplier?: number;
}

/**
 * Progress reporter interface
 */
export interface ProgressReporter {
  /** Update progress for a stage */
  update(stage: UploadStage, progress: number, message?: string): void;
  /** Mark upload as complete */
  complete(message?: string): void;
  /** Report an error */
  error(error: Error | string): void;
}

/**
 * Cache manager interface
 */
export interface ICacheManager {
  /** Get cached URL */
  get(storyId: string, pageIndex: number, format: string, promptHash: string): Promise<string | null>;
  /** Set cached URL with TTL */
  set(storyId: string, pageIndex: number, format: string, promptHash: string, url: string, ttlSeconds: number): Promise<void>;
  /** Preserve cache entry during upload */
  preserve(storyId: string, pageIndex: number, format: string, promptHash: string, ttlSeconds?: number): Promise<string | null>;
  /** Update cache with permanent URL */
  updateWithPermanent(storyId: string, pageIndex: number, format: string, promptHash: string, permanentUrl: string): Promise<boolean>;
}

/**
 * Upload validator interface
 */
export interface IUploadValidator {
  /** Validate upload options */
  validateOptions(options: UploadOptions): ValidationResult;
  /** Validate image URL */
  validateUrl(url: string): ValidationResult;
  /** Check if URL needs permanent storage */
  needsPermanentStorage(url: string): boolean;
  /** Validate permanent URL format */
  validatePermanentUrl(url: string): ValidationResult;
}

/**
 * Validation result
 */
export interface ValidationResult {
  /** Whether validation passed */
  readonly isValid: boolean;
  /** Error message if validation failed */
  readonly error?: string;
}

/**
 * Upload retry service interface
 */
export interface IUploadRetryService {
  /** Execute operation with retry logic */
  execute<T>(operation: () => Promise<T>, config?: RetryConfig): Promise<T>;
  /** Check if error is retryable */
  isRetryable(error: unknown): boolean;
}

/**
 * Storage repository interface
 */
export interface IStorageRepository {
  /** Upload image from URL */
  uploadFromUrl(imageUrl: string, storyId: string, pageId: string, userId: string): Promise<{ publicUrl: string }>;
}
