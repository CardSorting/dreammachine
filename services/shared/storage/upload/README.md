# Upload System Architecture

## Overview

The upload system has been refactored to follow industry best practices with proper separation of concerns, dependency injection, and DRY principles. The system is modular, testable, and maintainable.

## Architecture Principles

### SOLID Principles

1. **Single Responsibility**: Each service has one clear purpose
   - `UploadManager`: Orchestrates upload workflow
   - `CacheManager`: Handles cache operations
   - `UploadValidator`: Validates inputs
   - `UploadRetryService`: Manages retry logic
   - `UploadProgressService`: Handles progress reporting

2. **Open/Closed**: Services are extensible through dependency injection
   - All services accept configuration and dependencies
   - Easy to extend without modifying existing code

3. **Liskov Substitution**: Interfaces allow substitution
   - Services implement interfaces that can be swapped
   - Easy to mock for testing

4. **Interface Segregation**: Small, focused interfaces
   - Each interface has a specific purpose
   - No client depends on methods it doesn't use

5. **Dependency Inversion**: Depend on abstractions
   - Services depend on interfaces, not concrete implementations
   - Easy to swap implementations

## Directory Structure

```
services/shared/storage/upload/
├── interfaces.ts          # Type definitions and interfaces
├── UploadManager.ts       # Main orchestrator
├── CacheManager.ts        # Cache operations
├── UploadValidator.ts     # Validation logic
├── UploadRetryService.ts  # Retry with exponential backoff
├── UploadProgressService.ts # Progress reporting
├── utils.ts              # Utility functions
├── index.ts              # Public exports
└── README.md             # This file
```

## Components

### UploadManager

The main orchestrator that coordinates all upload operations. It:
- Validates inputs
- Preserves cache entries
- Downloads and uploads images
- Updates cache with permanent URLs
- Handles errors gracefully

**Usage:**
```typescript
import { createUploadManager } from './upload';

const manager = createUploadManager();
const result = await manager.upload({
  storyId: '...',
  pageIndex: 0,
  userId: '...',
  imageUrl: 'https://replicate.delivery/...',
  format: 'square',
  imagePrompt: '...',
});
```

### CacheManager

Manages all cache operations during upload:
- Preserves cache entries during upload
- Updates cache with permanent URLs
- Ensures cache entries don't expire during upload
- Handles cache failures gracefully

**Features:**
- Automatic TTL extension during upload
- Cache preservation on upload failure
- Non-blocking cache operations

### UploadValidator

Centralized validation logic:
- Validates upload options
- Validates image URLs
- Checks if URL needs permanent storage
- Validates permanent URL format

### UploadRetryService

Handles retry logic with exponential backoff:
- Configurable retry attempts
- Exponential backoff with jitter
- Smart retry detection (only retries retryable errors)
- Timeout support

**Default Configuration:**
- Max retries: 3
- Base delay: 1 second
- Max delay: 30 seconds
- Backoff multiplier: 2

### UploadProgressService

Manages progress reporting:
- No-op reporter (default)
- Logging reporter (for debugging)
- Callback-based reporter (for custom handling)
- Error-safe reporting (doesn't break upload on reporting errors)

## Upload Flow

```
1. Validation
   ↓
2. Cache Preservation (extend TTL)
   ↓
3. Download from Source URL
   ↓
4. Upload to Permanent Storage
   ↓
5. Cache Update (with permanent URL)
   ↓
6. Complete
```

## Error Handling

The system handles errors at multiple levels:

1. **Validation Errors**: Returned immediately with clear error messages
2. **Download Errors**: Retried with exponential backoff
3. **Upload Errors**: Retried with exponential backoff
4. **Cache Errors**: Logged but don't fail the upload
5. **Final Failure**: Original URL preserved in cache for retry

## Cache Preservation

Critical feature to prevent image loss:

1. **Before Upload**: Cache entry TTL is extended to 7 days
2. **During Upload**: Cache entry remains valid
3. **After Success**: Cache updated with permanent URL (30 day TTL)
4. **After Failure**: Original URL preserved in cache (7 day TTL)

## Best Practices

### Dependency Injection

```typescript
// Custom configuration
const manager = createUploadManager({
  cacheManager: customCacheManager,
  validator: customValidator,
  retryService: customRetryService,
});
```

### Progress Reporting

```typescript
const progressReporter = UploadProgressService.createFromCallback(
  (stage, progress, message) => {
    console.log(`${stage}: ${progress}% - ${message}`);
  },
  (message) => {
    console.log(`Complete: ${message}`);
  },
  (error) => {
    console.error(`Error: ${error}`);
  }
);

await manager.upload({
  ...options,
  progressReporter,
});
```

### Custom Retry Configuration

```typescript
await manager.upload({
  ...options,
  retryConfig: {
    maxRetries: 5,
    baseDelay: 2000,
    maxDelay: 60000,
    backoffMultiplier: 3,
  },
});
```

## Testing

All services are designed for easy testing:

- Interfaces allow easy mocking
- Dependency injection enables test doubles
- Services are stateless (except configuration)
- Error handling is comprehensive

## Migration from Old Code

The old `ImageUploadService` has been refactored to use the new system:

**Before:**
```typescript
// 300+ lines of mixed concerns
await uploadImageToPermanentStorage(options);
```

**After:**
```typescript
// Clean delegation to UploadManager
await uploadImageToPermanentStorage(options);
// Internally uses UploadManager with proper separation
```

## Benefits

1. **Maintainability**: Clear separation of concerns
2. **Testability**: Easy to mock and test
3. **Extensibility**: Easy to add new features
4. **Reliability**: Comprehensive error handling
5. **Performance**: Optimized retry logic
6. **Observability**: Built-in progress reporting

## Future Enhancements

Potential improvements:
- Circuit breaker integration
- Metrics collection
- Batch upload optimization
- Upload queue management
- Rate limiting
- Upload prioritization
