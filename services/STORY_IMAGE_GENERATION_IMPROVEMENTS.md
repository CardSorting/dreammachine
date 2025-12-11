# Story Image Generation Improvements

## Overview

Improved story image generation for UI viewing with the same rate limiting strategy used for video export, plus priority-based queuing and prefetching.

## Problem Statement

**Previous Issues:**
- Multiple pages could generate images simultaneously when scrolling
- No coordination between concurrent requests
- No priority system (all pages treated equally)
- No prefetching for smooth navigation
- Poor error handling and user feedback

## Solution Architecture

### Components

1. **StoryImageGenerationCoordinator** (`services/imageBufferService/StoryImageGenerationCoordinator.ts`)
   - Priority-based request queuing
   - Rate limit integration
   - Prefetching support
   - Request deduplication

2. **Enhanced AsyncPageIllustration** (`components/AsyncPageIllustration.tsx`)
   - Uses coordinator for generation
   - Error state display
   - Retry functionality
   - Loading indicators

3. **BookViewer Integration** (`components/BookViewer.tsx`)
   - Automatic prefetching around current page
   - Coordinator initialization

## Key Features

### 1. Priority-Based Generation

**Priority Levels:**
- **High**: Currently visible page (immediate generation)
- **Medium**: Adjacent pages (±1 page)
- **Low**: Further pages (±2 pages)

**Queue Management:**
- Requests sorted by priority
- High priority always processed first
- Lower priority requests wait in queue

### 2. Rate Limiting Integration

**Shared Rate Limiter:**
- Uses same `RateLimiter` instance as video export
- Consistent rate limiting across all image generation
- Automatic backoff on rate limit errors

**Configuration:**
- Max concurrent: 2 requests (conservative for UI)
- Same token bucket as video export
- Automatic recovery

### 3. Prefetching

**Strategy:**
- Prefetches 2 pages ahead and behind current page
- Lower priority than visible page
- Skips pages that already have images
- Deduplicates requests

**Benefits:**
- Smooth navigation experience
- Images ready when user navigates
- Reduces perceived loading time

### 4. Error Handling

**Error States:**
- Rate limit errors: Special message with retry button
- Other errors: Generic error message
- Visual feedback with icons and messages

**Retry Mechanism:**
- One-click retry for rate limit errors
- Clears error state and re-queues request
- Maintains priority on retry

### 5. User Feedback

**Loading States:**
- Spinner overlay during generation
- "Generating..." message
- Non-blocking (page still visible)

**Error States:**
- Clear error messages
- Retry button for rate limits
- Visual error indicators

## Implementation Details

### Coordinator Flow

```
1. Request arrives → Check if already processing
2. If processing → Wait for existing request
3. If not → Insert into priority queue
4. Process queue → Acquire rate limiter token
5. Generate image → Release token
6. On rate limit → Re-queue with lower priority
7. On success → Resolve promise
8. On failure → Reject promise
```

### Prefetching Flow

```
1. User navigates to page N
2. Coordinator prefetches:
   - Page N-2 (low priority)
   - Page N-1 (medium priority)
   - Page N+1 (medium priority)
   - Page N+2 (low priority)
3. Skip pages with existing images
4. Skip pages already in queue
```

## Performance Impact

### Before
- Uncoordinated concurrent requests
- Risk of rate limiting
- No prefetching
- Poor error handling

### After
- Coordinated requests (max 2 concurrent)
- Rate limit protection
- Smart prefetching
- Better UX with feedback

### Metrics
- **Concurrent requests**: Limited to 2 (vs unlimited before)
- **Rate limit protection**: Same as video export
- **Prefetch window**: 2 pages ahead/behind
- **Queue management**: Priority-based

## Usage

### Automatic (Default)
The coordinator is automatically used when viewing stories:
- `AsyncPageIllustration` uses coordinator
- `BookViewer` triggers prefetching
- No code changes needed

### Manual (Advanced)
```typescript
import { getStoryImageGenerationCoordinator } from './services/imageBufferService/StoryImageGenerationCoordinator';

const coordinator = getStoryImageGenerationCoordinator();

// Request generation with priority
const imageData = await coordinator.requestGeneration(
  pageIndex,
  imagePrompt,
  styleModifier,
  'high' // or 'medium', 'low'
);

// Prefetch around page
coordinator.prefetchAroundPage(story, currentPageIndex, styleModifier);

// Get queue status
const status = coordinator.getQueueStatus();
console.log('Queue:', status.queueLength, 'Active:', status.activeRequests);
```

## Benefits

✅ **Rate Limit Protection**: Prevents 429 errors during viewing
✅ **Priority System**: Visible pages generate first
✅ **Prefetching**: Smooth navigation experience
✅ **Error Handling**: Clear feedback and retry options
✅ **User Experience**: Loading states and error messages
✅ **Consistency**: Same rate limiting as video export

## Configuration

### Adjusting Concurrency

```typescript
// In StoryImageGenerationCoordinator.ts
private readonly maxConcurrent = 2; // Increase for faster generation
```

### Adjusting Prefetch Window

```typescript
// In StoryImageGenerationCoordinator.ts
private readonly prefetchWindow = 2; // Increase for more aggressive prefetching
```

## Monitoring

### Queue Status
```typescript
const status = coordinator.getQueueStatus();
// Returns: { queueLength, activeRequests, highPriority, mediumPriority, lowPriority }
```

### Rate Limiter Stats
```typescript
const stats = coordinator.getStats();
// Returns: { requestsInLastMinute, concurrentRequests, rateLimitHits, ... }
```

## Future Enhancements

Potential improvements:

1. **Adaptive Prefetching**: Adjust window based on scroll speed
2. **Progressive Loading**: Show low-res placeholder first
3. **Batch Prefetching**: Generate multiple pages in one batch
4. **User Preferences**: Allow users to disable prefetching
5. **Analytics**: Track generation success rates

## Conclusion

The improved story image generation system provides:

- **Better UX**: Priority-based generation, prefetching, clear feedback
- **Rate Limit Safety**: Same protection as video export
- **Smooth Navigation**: Prefetched images ready when needed
- **Error Recovery**: Retry functionality and clear messages

This ensures a consistent, reliable experience when viewing stories while respecting API rate limits.
