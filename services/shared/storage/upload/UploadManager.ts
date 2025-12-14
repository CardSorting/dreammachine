/**
 * Upload Manager Service
 * Centralized upload orchestration with dependency injection
 * Follows SOLID principles and industry best practices
 * 
 * @module services/shared/storage/upload/UploadManager
 */

import type {
  UploadOptions,
  UploadResult,
  ICacheManager,
  IUploadValidator,
  IUploadRetryService,
  IStorageRepository,
  ProgressReporter,
} from './interfaces';
import { UploadStage } from './interfaces';
import { UploadCacheManager } from './CacheManager';
import { UploadValidator } from './UploadValidator';
import { UploadRetryService } from './UploadRetryService';
import { UploadProgressService } from './UploadProgressService';
import { loggers } from '../../logging';

const logger = loggers.storage;

/**
 * Upload Manager Configuration
 */
export interface UploadManagerConfig {
  /** Cache manager instance */
  cacheManager?: ICacheManager;
  /** Validator instance */
  validator?: IUploadValidator;
  /** Retry service instance */
  retryService?: IUploadRetryService;
  /** Storage repository instance */
  storageRepository?: IStorageRepository;
  /** Default progress reporter */
  defaultProgressReporter?: ProgressReporter;
}

/**
 * Upload Manager
 * Orchestrates the complete upload workflow with proper separation of concerns
 */
export class UploadManager {
  private readonly cacheManager: ICacheManager;
  private readonly validator: IUploadValidator;
  private readonly retryService: IUploadRetryService;
  private readonly defaultProgressReporter: ProgressReporter;
  private readonly storageRepository: IStorageRepository | null;

  constructor(config: UploadManagerConfig = {}) {
    this.cacheManager = config.cacheManager ?? new UploadCacheManager();
    this.validator = config.validator ?? new UploadValidator();
    this.retryService = config.retryService ?? new UploadRetryService();
    this.defaultProgressReporter = config.defaultProgressReporter ?? UploadProgressService.createNoOp();
    this.storageRepository = config.storageRepository ?? null;
  }

  /**
   * Upload image to permanent storage
   * Main entry point for upload operations
   */
  async upload(options: UploadOptions): Promise<UploadResult> {
    const startTime = Date.now();
    const progressReporter = options.progressReporter ?? this.defaultProgressReporter;
    
    try {
      // Stage 1: Validation
      UploadProgressService.reportProgress(progressReporter, UploadStage.VALIDATION, 0, 'Validating upload options...');
      const validationResult = this.validator.validateOptions(options);
      
      if (!validationResult.isValid) {
        const error = validationResult.error || 'Validation failed';
        UploadProgressService.reportError(progressReporter, error);
        return this.createFailureResult(options.imageUrl, error, UploadStage.VALIDATION, startTime);
      }

      UploadProgressService.reportProgress(progressReporter, UploadStage.VALIDATION, 100, 'Validation complete');

      // Check if upload is needed
      if (options.skipIfPermanent !== false && !this.validator.needsPermanentStorage(options.imageUrl)) {
        logger.debug('Skipping upload: URL is already permanent', {
          storyId: options.storyId,
          pageIndex: options.pageIndex,
          imageUrl: options.imageUrl.substring(0, 100),
        });
        
        UploadProgressService.reportComplete(progressReporter, 'URL is already permanent');
        return {
          success: true,
          finalUrl: options.imageUrl,
          wasUploaded: false,
          cacheUpdated: false,
          duration: Date.now() - startTime,
          completedStage: UploadStage.COMPLETE,
        };
      }

      // Stage 2: Cache Preservation
      UploadProgressService.reportProgress(progressReporter, UploadStage.CACHE_PRESERVATION, 0, 'Preserving cache entry...');
      const promptHash = await this.getPromptHash(options.imagePrompt);
      const originalCacheUrl = promptHash
        ? await this.cacheManager.preserve(
            options.storyId,
            options.pageIndex,
            options.format || 'square',
            promptHash
          )
        : null;

      UploadProgressService.reportProgress(progressReporter, UploadStage.CACHE_PRESERVATION, 100, 'Cache preserved');

      // Stage 3: Download and Upload
      UploadProgressService.reportProgress(progressReporter, UploadStage.DOWNLOAD, 0, 'Downloading image...');
      
      const permanentUrl = await this.retryService.execute(
        async () => {
          const storageRepo = this.storageRepository ?? await this.getStorageRepository();
          const pageId = `page-${options.pageIndex}`;
          
          UploadProgressService.reportProgress(progressReporter, UploadStage.DOWNLOAD, 50, 'Downloading from source...');
          const result = await storageRepo.uploadFromUrl(
            options.imageUrl,
            options.storyId,
            pageId,
            options.userId
          );
          
          UploadProgressService.reportProgress(progressReporter, UploadStage.UPLOAD, 75, 'Uploading to storage...');
          
          // Validate permanent URL
          const urlValidation = this.validator.validatePermanentUrl(result.publicUrl);
          if (!urlValidation.isValid) {
            throw new Error(urlValidation.error || 'Invalid permanent URL format');
          }
          
          UploadProgressService.reportProgress(progressReporter, UploadStage.UPLOAD, 100, 'Upload complete');
          
          return result.publicUrl;
        },
        options.retryConfig
      );

      // Stage 4: Cache Update
      UploadProgressService.reportProgress(progressReporter, UploadStage.CACHE_UPDATE, 0, 'Updating cache...');
      let cacheUpdated = false;
      
      if (promptHash) {
        cacheUpdated = await this.cacheManager.updateWithPermanent(
          options.storyId,
          options.pageIndex,
          options.format || 'square',
          promptHash,
          permanentUrl
        );
      }

      UploadProgressService.reportProgress(progressReporter, UploadStage.CACHE_UPDATE, 100, 'Cache updated');

      // Stage 5: Complete
      UploadProgressService.reportProgress(progressReporter, UploadStage.COMPLETE, 100, 'Upload successful');
      UploadProgressService.reportComplete(progressReporter, 'Image uploaded successfully');

      const duration = Date.now() - startTime;
      logger.info('Image uploaded successfully', {
        storyId: options.storyId,
        pageIndex: options.pageIndex,
        duration,
        cacheUpdated,
        permanentUrl: permanentUrl.substring(0, 100),
      });

      return {
        success: true,
        finalUrl: permanentUrl,
        wasUploaded: true,
        cacheUpdated,
        duration,
        completedStage: UploadStage.COMPLETE,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown upload error';
      const duration = Date.now() - startTime;
      
      logger.warn('Upload failed', {
        storyId: options.storyId,
        pageIndex: options.pageIndex,
        error: errorMessage,
        duration,
      });

      // Preserve cache entry on failure
      await this.preserveCacheOnFailure(options, errorMessage);

      UploadProgressService.reportError(progressReporter, errorMessage);
      
      return {
        success: false,
        finalUrl: options.imageUrl, // Fall back to original URL
        wasUploaded: false,
        cacheUpdated: false,
        error: errorMessage,
        duration,
        completedStage: UploadStage.UPLOAD, // Failed during upload stage
      };
    }
  }

  /**
   * Get prompt hash for cache operations
   */
  private async getPromptHash(imagePrompt?: string): Promise<string | null> {
    if (!imagePrompt) {
      return null;
    }

    try {
      const { CacheKeyGenerator } = await import('../../../imageBufferService/CacheKeyGenerator');
      return CacheKeyGenerator.hashPrompt(imagePrompt);
    } catch (error) {
      logger.warn('Failed to generate prompt hash', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      return null;
    }
  }

  /**
   * Get storage repository instance
   */
  private async getStorageRepository(): Promise<IStorageRepository> {
    const { getImageRepository } = await import('../../../storage/repositories/ImageRepository');
    const repo = getImageRepository();
    
    return {
      uploadFromUrl: async (imageUrl, storyId, pageId, userId) => {
        const result = await repo.uploadFromUrl(imageUrl, storyId, pageId, userId);
        return { publicUrl: result.publicUrl };
      },
    };
  }

  /**
   * Preserve cache entry on upload failure
   */
  private async preserveCacheOnFailure(
    options: UploadOptions,
    errorMessage: string
  ): Promise<void> {
    try {
      const promptHash = await this.getPromptHash(options.imagePrompt);
      
      if (promptHash) {
        // Try to preserve original cache entry
        const originalUrl = await this.cacheManager.preserve(
          options.storyId,
          options.pageIndex,
          options.format || 'square',
          promptHash
        );

        // If no original entry, ensure current URL is cached
        if (!originalUrl) {
          await (this.cacheManager as UploadCacheManager).ensureCacheEntry(
            options.storyId,
            options.pageIndex,
            options.format || 'square',
            promptHash,
            options.imageUrl
          );
        }

        logger.debug('Cache preserved after upload failure', {
          storyId: options.storyId,
          pageIndex: options.pageIndex,
          error: errorMessage,
        });
      }
    } catch (cacheError) {
      // Non-critical - log but don't fail
      logger.warn('Failed to preserve cache after upload failure', {
        storyId: options.storyId,
        pageIndex: options.pageIndex,
        error: cacheError instanceof Error ? cacheError.message : 'Unknown error',
      });
    }
  }

  /**
   * Create failure result
   */
  private createFailureResult(
    imageUrl: string,
    error: string,
    stage: UploadStage,
    startTime: number
  ): UploadResult {
    return {
      success: false,
      finalUrl: imageUrl,
      wasUploaded: false,
      cacheUpdated: false,
      error,
      duration: Date.now() - startTime,
      completedStage: stage,
    };
  }
}

/**
 * Create default upload manager instance
 */
export function createUploadManager(config?: UploadManagerConfig): UploadManager {
  return new UploadManager(config);
}
