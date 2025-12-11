# Queue System Documentation

## Overview

The queue system provides a unified, type-safe interface for all BullMQ/Redis queue operations. It uses industry-standard design patterns (Repository, Strategy, Command) to eliminate code duplication and ensure consistency across all queue operations.

## Architecture

### Core Components

1. **QueueRepository** - Generic repository pattern for all queue operations
2. **QueueManager** - Central manager providing unified API
3. **QueueRegistry** - Central registry for queue metadata and health monitoring
4. **Queue Strategies** - Type-safe operations per queue type
5. **Queue Commands** - Encapsulated operations with unified error handling

### Design Patterns

- **Repository Pattern**: Single implementation for all queue operations (enqueue, status, cancel, stats)
- **Strategy Pattern**: Type-safe operations per queue type
- **Command Pattern**: Unified error handling and logging

## Usage

### Generic Queue Operations

```typescript
import { enqueue, getStatus, cancel, getStats } from '@/lib/queues/queueService';
import { QUEUE_NAMES } from '@/lib/queues/types';

// Enqueue a job (works for all queues)
const jobId = await enqueue(QUEUE_NAMES.IMAGE_GENERATION, {
  userId: 'user-123',
  storyId: 'story-456',
  pageIndex: 0,
  imagePrompt: 'A beautiful sunset',
  styleModifier: 'photorealistic',
  format: 'square',
  priority: 'high',
});

// Get job status
const status = await getStatus(QUEUE_NAMES.IMAGE_GENERATION, jobId);

// Cancel a job
const result = await cancel(QUEUE_NAMES.IMAGE_GENERATION, jobId);

// Get queue statistics
const stats = await getStats(QUEUE_NAMES.IMAGE_GENERATION);
```

### Type-Safe Convenience Methods

```typescript
import { enqueueStory, enqueueImage } from '@/lib/queues/queueService';

// Type-safe story generation
const storyJobId = await enqueueStory({
  userId: 'user-123',
  type: 'generate-story-text',
  input: {
    text: 'Once upon a time...',
  },
});

// Type-safe image generation
const imageJobId = await enqueueImage({
  userId: 'user-123',
  storyId: 'story-456',
  pageIndex: 0,
  imagePrompt: 'A beautiful sunset',
  styleModifier: 'photorealistic',
  format: 'square',
  priority: 'high',
});
```

### Using Queue Strategies

```typescript
import { getStoryQueueStrategy, getImageQueueStrategy } from '@/lib/queues/strategies';

// Story queue strategy
const storyStrategy = getStoryQueueStrategy();
const jobId = await storyStrategy.enqueue(storyData);
const status = await storyStrategy.getStatus(jobId);

// Image queue strategy
const imageStrategy = getImageQueueStrategy();
const jobId = await imageStrategy.enqueue(imageData);
```

### Polling for Job Completion

```typescript
import { waitForJobCompletion, pollJobStatus } from '@/lib/queues/helpers';
import { QUEUE_NAMES } from '@/lib/queues/types';

// Wait for job completion (simplified)
const result = await waitForJobCompletion<ImageGenerationJobResult>(
  QUEUE_NAMES.IMAGE_GENERATION,
  jobId,
  {
    interval: 2000, // Poll every 2 seconds
    timeout: 300000, // 5 minute timeout
  }
);

// Poll with callback
await pollJobStatusWithCallback(
  QUEUE_NAMES.IMAGE_GENERATION,
  jobId,
  (status) => {
    console.log(`Job progress: ${status.progress}%`);
  },
  { interval: 2000 }
);
```

### Error Handling

```typescript
import { handleQueueError, logQueueError } from '@/lib/queues/helpers';

try {
  await enqueue(QUEUE_NAMES.IMAGE_GENERATION, data);
} catch (error) {
  const queueError = handleQueueError(error, {
    operation: 'enqueue',
    queueName: QUEUE_NAMES.IMAGE_GENERATION,
  });
  logQueueError(error, { operation: 'enqueue' });
  throw queueError;
}
```

## API Routes

### Generic Queue Routes

All queues now use unified API routes:

- `GET /api/queues/[queueName]/jobs/[jobId]` - Get job status
- `DELETE /api/queues/[queueName]/jobs/[jobId]/cancel` - Cancel job
- `GET /api/queues/[queueName]/stats` - Get queue statistics

Example:
```typescript
// Get status for any queue
const response = await fetch(`/api/queues/${QUEUE_NAMES.IMAGE_GENERATION}/jobs/${jobId}`);
const status = await response.json();
```

## Migration Guide

### Migrating from Direct Queue Access

**Before:**
```typescript
import { getStoryQueue } from '@/lib/queues/storyQueue';

const queue = getStoryQueue();
const job = await queue.getJob(jobId);
const state = await job.getState();
```

**After:**
```typescript
import { getStatus } from '@/lib/queues/queueService';
import { QUEUE_NAMES } from '@/lib/queues/types';

const status = await getStatus(QUEUE_NAMES.STORY_GENERATION, jobId);
// status.state contains the mapped state
```

## Benefits

1. **DRY Compliance**: Eliminates ~370 lines of duplicate code
2. **Type Safety**: Generic operations with proper TypeScript constraints
3. **Maintainability**: Single source of truth for all queue operations
4. **Testability**: Repository pattern enables easy mocking
5. **Extensibility**: Strategy pattern makes adding new queues trivial
6. **Consistency**: Unified error handling, status checking, cancellation
7. **Scalability**: Centralized management enables better resource allocation
8. **Monitoring**: Unified metrics and health checking

## File Structure

```
lib/queues/
├── core/
│   ├── QueueManager.ts          # Central manager
│   ├── QueueRegistry.ts          # Central registry
│   ├── JobStatusHandler.ts       # Unified status handler
│   ├── JobCancelHandler.ts       # Unified cancel handler
│   └── JobStateMapper.ts         # Unified state mapping
├── repository/
│   ├── QueueRepository.ts        # Repository implementation
│   └── interfaces.ts            # Repository interfaces
├── strategies/
│   ├── QueueStrategy.ts         # Strategy interface
│   ├── StoryQueueStrategy.ts
│   └── ImageQueueStrategy.ts
├── commands/
│   ├── EnqueueCommand.ts
│   ├── GetStatusCommand.ts
│   └── CancelCommand.ts
├── helpers/
│   ├── statusHelpers.ts         # Status utilities
│   ├── errorHandlers.ts         # Error handling
│   └── pollingHelpers.ts       # Polling utilities
└── queueService.ts              # Unified service API
```

## Examples

See the implementation files for detailed examples of each component.
