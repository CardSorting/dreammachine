# Image Generation Architecture

## Overview

This document describes the refactored image generation architecture, following world-class software engineering practices with DRY principles, clean architecture, and industry-standard patterns.

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                          CLIENT LAYER                                        │
├─────────────────────────────────────────────────────────────────────────────┤
│  React Components                                                            │
│       │                                                                      │
│       ▼                                                                      │
│  ImageSourceResolver ──▶ ImageGenerationOrchestrator (Client)                │
│       │                           │                                          │
│       ▼                           ▼                                          │
│  ClientImageService ──────▶ Queue API (/api/image-generation)               │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                          SERVER LAYER                                        │
├─────────────────────────────────────────────────────────────────────────────┤
│  API Route                                                                   │
│       │                                                                      │
│       ▼                                                                      │
│  QueueService.enqueueImage() ──▶ BullMQ (Redis)                             │
│                                       │                                      │
│                                       ▼                                      │
│                               Queue Worker                                   │
│                                       │                                      │
│                                       ▼                                      │
│                         imageGenerationProcessor()                           │
│                                       │                                      │
│                                       ▼                                      │
│                   ImageGenerationOrchestrator (Server)                       │
│                                       │                                      │
│                                       ▼                                      │
│                    UnifiedImageGenerationOrchestrator                        │
│                                       │                                      │
│                                       ▼                                      │
│                          ServerImageService                                  │
│                                       │                                      │
│                                       ▼                                      │
│                    generateImageWithReplicate() (Core)                       │
│                                       │                                      │
│                                       ▼                                      │
│                            Replicate API                                     │
│                                       │                                      │
│                                       ▼                                      │
│                    uploadImageToPermanentStorage()                           │
│                                       │                                      │
│                                       ▼                                      │
│                         Supabase Storage                                     │
└─────────────────────────────────────────────────────────────────────────────┘
```

## Key Components

### 1. Shared Utilities (`services/shared/`)

**Purpose:** Eliminate code duplication across the codebase.

```
services/shared/
├── errors/
│   └── VideoGenerationErrors.ts    # Unified error types and extractErrorMessage()
├── logging/
│   └── ImageGenerationLogger.ts    # Structured logging with consistent format
├── storage/
│   └── ImageUploadService.ts       # Consolidated image upload to Supabase
├── types/
│   └── ImageGenerationTypes.ts     # Unified type definitions
└── index.ts                        # Central export module
```

### 2. Story Generation Flow

**Location:** `lib/queues/processors/story/storyGenerationOrchestrator.ts`

**Flow:**
1. User submits text or audio
2. Gemini generates story structure with image prompts
3. Story is saved to database
4. Image generation jobs are enqueued for all pages (non-blocking)

### 3. Image Generation Flow

**Location:** `lib/queues/processors/image/`

**Components:**
- `imageGenerationProcessor.ts` - BullMQ processor entry point
- `imageGenerationOrchestrator.ts` - Server-side orchestrator

**Flow:**
1. Queue worker picks up job
2. Processor creates orchestrator with dependencies
3. Orchestrator delegates to UnifiedImageGenerationOrchestrator
4. ServerImageService calls generateImageWithReplicate()
5. Replicate API returns image URL
6. Image is uploaded to Supabase for permanent storage
7. Result returned to queue

### 4. Core Image Generation

**Location:** `services/imageBufferService/core/ReplicateImageGenerationCore.ts`

**Responsibilities:**
- Build prompts with style modifiers
- Call Replicate API with rate limiting
- Handle retries and errors
- Cache results in Redis
- Convert to base64 if needed

### 5. Client-Side Generation

**Location:** `services/imageBufferService/`

**Components:**
- `ImageSourceResolver.ts` - Resolves images from cache or generates on-demand
- `generation/ImageGenerationOrchestrator.ts` - Client-side facade
- `StoryImageGenerationCoordinator.ts` - Coordinates generation with prefetching

## Design Patterns Used

### 1. Orchestrator Pattern
Coordinates complex multi-step workflows with clear separation of concerns.

### 2. Strategy Pattern
Resolution pipeline uses strategies for different image sources (page data, cache, generation).

### 3. Factory Pattern
Services are created via factory functions for consistent initialization.

### 4. Dependency Injection
All orchestrators accept dependencies through constructor injection.

### 5. Facade Pattern
Client-side orchestrator provides simplified API over the unified orchestrator.

## Logging Strategy

All components use the shared `loggers` module:

```typescript
import { loggers } from '@/services/shared/logging';

const logger = loggers.imageGeneration;

logger.info('Starting generation', { storyId, pageIndex });
logger.error('Generation failed', error, { storyId, pageIndex });
```

**Log Levels:**
- `debug` - Development only, detailed internals
- `info` - Production, key milestones
- `warn` - Non-fatal issues
- `error` - Failures with stack traces

## Error Handling

All error extraction uses the shared utility:

```typescript
import { extractErrorMessage } from '@/services/shared';

try {
  await generateImage();
} catch (error) {
  const message = extractErrorMessage(error);
  logger.error('Failed', error, context);
}
```

## Storage Strategy

Images follow this storage flow:

1. **Replicate generates** → Temporary URL (expires)
2. **Upload to Supabase** → Permanent URL (public bucket)
3. **Return permanent URL** → Stored in database

```typescript
import { uploadImageToPermanentStorage, needsPermanentStorage } from '@/services/shared/storage';

if (needsPermanentStorage(imageUrl)) {
  const result = await uploadImageToPermanentStorage({
    storyId,
    pageIndex,
    userId,
    imageUrl,
  });
  finalUrl = result.finalUrl;
}
```

## Type Safety

All image generation uses unified types from:

```typescript
import type { 
  ImageFormat, 
  ImageGenerationResult,
  SingleImageResult,
} from '@/services/shared/types';
```

## Best Practices Followed

1. **DRY Principle** - All shared logic extracted to `services/shared/`
2. **Single Responsibility** - Each component has one clear purpose
3. **Open/Closed** - Extensible via strategies, closed to modification
4. **Dependency Inversion** - Depend on abstractions, not concretions
5. **Interface Segregation** - Small, focused interfaces
6. **Clean Architecture** - Clear separation of layers
7. **Fail Gracefully** - Non-critical failures don't break the flow

## Troubleshooting

### Jobs Not Being Processed
1. Check if queue workers are running
2. Verify Redis connection
3. Check `REPLICATE_API_TOKEN` is set

### Images Not Generating
1. Check logs for rate limit errors
2. Verify Replicate API quota
3. Check image prompt is not empty

### Images Not Persisting
1. Check Supabase storage bucket exists
2. Verify user has storage permissions
3. Check upload logs for errors

## Performance Optimizations

### 1. Service Pooling
Services are pooled for reuse across jobs, avoiding recreation overhead:

```typescript
import { getPooledServerImageService } from '@/services/image-generation/server';

const imageService = getPooledServerImageService();
```

### 2. Job Deduplication
Prevents processing duplicate jobs for the same image:

```typescript
import { getJobDeduplicator } from '@/services/shared/deduplication';

const deduplicator = getJobDeduplicator();
const result = await deduplicator.checkAndRegister(storyId, pageIndex, prompt, format, jobId);

if (!result.isNew) {
  // Skip - already being processed
  return;
}
```

### 3. Story-Level Completion Tracking
Track when all images for a story are complete:

```typescript
import { getStoryImageTracker } from '@/services/shared/tracking';

const tracker = getStoryImageTracker();

// Initialize when starting
await tracker.initializeTracking(storyId, pageCount);

// Mark pages as complete
await tracker.markPageCompleted(storyId, pageIndex, imageUrl);

// Wait for all to complete
const status = await tracker.waitForCompletion(storyId, 300000);
```

### 4. Permanent URL Caching
When images are uploaded to Supabase, the permanent URL is cached:

- Replicate URLs (temporary) → Supabase Storage (permanent)
- Redis cache is updated with permanent URL (30 day TTL)
- Future requests hit cache with permanent URL

### 5. Circuit Breaker Pattern
Prevents cascading failures when Replicate API is down:

```typescript
import { getReplicateCircuitBreaker, CircuitState } from '@/services/shared/resilience';

const circuitBreaker = getReplicateCircuitBreaker();

// Check before making request
if (!circuitBreaker.canExecute()) {
  throw new Error('Service temporarily unavailable');
}

// Track success/failure
try {
  const result = await replicateApi.generate();
  circuitBreaker.recordSuccess();
} catch (error) {
  circuitBreaker.recordFailure();
  throw error;
}
```

### 6. Cache Warming
Pre-checks which images need generation before creating jobs:

```typescript
import { warmCacheForStory } from '@/services/shared/cache';

const cacheStatus = await warmCacheForStory(storyId, pages, 'square');
// Only enqueue jobs for uncached pages
const uncachedPages = cacheStatus.uncachedPages;
```

### 7. Job Timeout Guarantees
Ensures jobs complete or fail within a specified time:

```typescript
import { withJobTimeout, JobDeadline } from '@/services/shared/resilience';

const result = await withJobTimeout(
  (signal) => generateImage(params, signal),
  { timeoutMs: 60000, jobId: job.id }
);
```

## Future Improvements

1. **Smart Caching** - Implement prompt similarity matching for cache reuse
2. **Fallback Models** - Add support for alternative image generation models
3. **Progress Streaming** - Real-time progress updates via WebSockets
4. **Batch Optimization** - Process related images with shared context
