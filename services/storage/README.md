# Storage Module

World-class storage architecture with separation of concerns, observability, and resilience.

## Architecture

```
services/storage/
├── core/                    # Low-level utilities
│   ├── config.ts           # Configuration constants
│   ├── types.ts            # TypeScript interfaces
│   ├── errors.ts           # Typed error classes
│   ├── validation.ts       # Input validation
│   ├── auth.ts             # Authentication helpers
│   ├── paths.ts            # Path building utilities
│   ├── resilience.ts       # Retry, circuit breaker
│   ├── operations.ts       # Core storage operations
│   └── index.ts            # Barrel exports
│
├── repositories/            # High-level business logic
│   ├── AudioRepository.ts  # Audio file operations
│   ├── ImageRepository.ts  # Image file operations
│   ├── StoryStorageRepository.ts  # Story file management
│   ├── videoRepository.ts  # Video file operations
│   └── index.ts            # Barrel exports
│
├── storyStorage.ts          # Backward-compatible API
├── videoStorage.ts          # Video storage operations
├── avatarStorage.ts         # Avatar storage operations
└── index.ts                 # Module entry point
```

## Design Principles

### 1. Separation of Concerns

- **Core Layer**: Low-level utilities that are highly reusable
- **Repository Layer**: Business logic for specific file types
- **API Layer**: Backward-compatible functions for existing code

### 2. DRY (Don't Repeat Yourself)

- Path building is centralized in `paths.ts`
- Validation is consolidated in `validation.ts`
- Error handling is unified in `errors.ts`
- Retry logic is abstracted in `resilience.ts`

### 3. Observability

- Structured logging throughout all operations
- Timing metrics for performance monitoring
- Error tracking with context

### 4. Resilience

- Exponential backoff retry for transient failures
- Circuit breaker pattern for external service failures
- Graceful degradation with fallback behavior

### 5. Type Safety

- Full TypeScript with strict types
- Interface-based design for testability
- Discriminated unions for error handling

## Usage

### New Code (Recommended)

Use the repository pattern for new code:

```typescript
import { getImageRepository } from '@/services/storage';

const imageRepo = getImageRepository();

// Upload from URL (e.g., Replicate)
const result = await imageRepo.uploadFromUrl(
  'https://replicate.delivery/...',
  storyId,
  pageId,
  userId
);

console.log(result.publicUrl);
```

### Existing Code (Backward Compatible)

The original function signatures are still supported:

```typescript
import { uploadImageFromUrl } from '@/services/storage';

const publicUrl = await uploadImageFromUrl(
  'https://replicate.delivery/...',
  storyId,
  pageId,
  userId
);
```

## Key Improvements

### Fixed: Storage Path Bug

The original code had a bug where the bucket name was included in the storage path:

```typescript
// BEFORE (broken):
const filePath = `${supabaseConfig.storage.images}/${fileName}`;
// Result: "story-images/story-images/userId/storyId/page.png"

// AFTER (fixed):
const filePath = fileName;
// Result: "story-images/userId/storyId/page.png"
```

### Improved: Error Handling

Typed errors with context:

```typescript
import { StorageOperationError, UploadError, FileSizeExceededError } from '@/services/storage/core';

try {
  await imageRepo.uploadFromUrl(...);
} catch (error) {
  if (error instanceof FileSizeExceededError) {
    console.log(`Max: ${error.maxSize}, Actual: ${error.actualSize}`);
  }
  if (error instanceof UploadError && error.isRetryable) {
    // Retry the operation
  }
}
```

### Improved: Retry with Backoff

Built-in retry for transient failures:

```typescript
import { withRetry } from '@/services/storage/core';

const result = await withRetry(
  () => uploadOperation(),
  {
    maxRetries: 3,
    baseDelay: 1000,
    backoffMultiplier: 2,
  }
);
```

### Improved: Circuit Breaker

Protection against cascading failures:

```typescript
import { CircuitBreaker } from '@/services/storage/core';

const breaker = new CircuitBreaker(5, 30000);

try {
  await breaker.execute(() => externalService.call());
} catch (error) {
  if (error.message.includes('Circuit breaker is open')) {
    // Service is temporarily unavailable
  }
}
```

## Testing

Each layer can be tested independently:

```typescript
// Test validation
import { validateImageFile } from '@/services/storage/core';
expect(() => validateImageFile(100 * 1024 * 1024, 'image/png')).toThrow();

// Test repositories with mocks
const mockClient = createMockSupabaseClient();
const repo = new ImageRepository();
// Inject mock client for testing
```

## Configuration

All constants are centralized in `core/config.ts`:

```typescript
import { FILE_SIZE_LIMITS, CACHE_CONTROL, RETRY_CONFIG } from '@/services/storage/core';

// File size limits
FILE_SIZE_LIMITS.IMAGE  // 10MB
FILE_SIZE_LIMITS.AUDIO  // 50MB
FILE_SIZE_LIMITS.VIDEO  // 500MB

// Cache control headers
CACHE_CONTROL.IMMUTABLE // 1 year
CACHE_CONTROL.STANDARD  // 1 hour
```
