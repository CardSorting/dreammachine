# Memory Management Architecture

This document describes the comprehensive memory management and backpressure system implemented to prevent Out of Memory (OOM) issues during image generation and video export.

## Table of Contents

1. [Overview](#overview)
2. [Architecture](#architecture)
3. [Core Components](#core-components)
4. [Backpressure System](#backpressure-system)
5. [Throttling Utilities](#throttling-utilities)
6. [Integration Points](#integration-points)
7. [Configuration](#configuration)
8. [Observability](#observability)
9. [Best Practices](#best-practices)

---

## Overview

### Problem Statement

When generating and exporting videos with many images, the browser would run out of memory (OOM) and crash. This was caused by:

1. **Unbounded caches** - Image caches grew without limits
2. **Eager loading** - All images loaded upfront instead of on-demand
3. **No backpressure** - Operations continued at full speed regardless of memory pressure
4. **Missing cleanup** - Resources not properly disposed after use

### Solution

A unified memory management infrastructure with:

- **Bounded caches** with intelligent eviction strategies
- **Streaming/lazy loading** with sliding window approach
- **Adaptive backpressure** based on real-time memory monitoring
- **Comprehensive throttling** throughout the pipeline
- **Proper resource disposal** with GC hints

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    Memory Management Layer                       │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────────┐  ┌──────────────────┐  ┌───────────────┐  │
│  │ MemoryPressure   │  │ Backpressure     │  │ Throttle      │  │
│  │ Monitor          │──│ Controller       │──│ Utilities     │  │
│  └──────────────────┘  └──────────────────┘  └───────────────┘  │
│           │                     │                    │           │
│           ▼                     ▼                    ▼           │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │              Cache Infrastructure                         │   │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐       │   │
│  │  │ LRU         │  │ Distance    │  │ Composite   │       │   │
│  │  │ Strategy    │  │ Strategy    │  │ Strategy    │       │   │
│  │  └─────────────┘  └─────────────┘  └─────────────┘       │   │
│  │                         │                                 │   │
│  │  ┌─────────────────────────────────────────────────────┐ │   │
│  │  │           BaseCacheManager (Template)               │ │   │
│  │  └─────────────────────────────────────────────────────┘ │   │
│  │       │              │                │                   │   │
│  │  ┌────▼────┐   ┌─────▼─────┐   ┌─────▼──────┐            │   │
│  │  │ Simple  │   │ Indexed   │   │ String     │            │   │
│  │  │ Cache   │   │ Cache     │   │ Keyed      │            │   │
│  │  └─────────┘   └───────────┘   └────────────┘            │   │
│  └──────────────────────────────────────────────────────────┘   │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                    Application Layer                             │
├─────────────────────────────────────────────────────────────────┤
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐  │
│  │ ImageBuffer     │  │ VideoResource   │  │ VideoEncoding   │  │
│  │ Service         │  │ Coordinator     │  │ Service         │  │
│  └─────────────────┘  └─────────────────┘  └─────────────────┘  │
│           │                    │                    │            │
│           └────────────────────┴────────────────────┘            │
│                              │                                   │
│                              ▼                                   │
│                   ┌─────────────────┐                           │
│                   │ VideoExport     │                           │
│                   │ Orchestrator    │                           │
│                   └─────────────────┘                           │
└─────────────────────────────────────────────────────────────────┘
```

---

## Core Components

### Location

All memory management components are in `services/shared/memory/`.

### Components

| Component | File | Purpose |
|-----------|------|---------|
| `MemoryPressureMonitor` | `MemoryPressureMonitor.ts` | Real-time memory pressure detection |
| `BackpressureController` | `BackpressureController.ts` | Adaptive concurrency and throttling |
| `ThrottleUtils` | `ThrottleUtils.ts` | Low-level throttling primitives |
| `BaseCacheManager` | `BaseCacheManager.ts` | Abstract cache with eviction |
| `ImageElementCache` | `ImageElementCache.ts` | HTMLImageElement cache |
| `ResourceCache` | `ResourceCache.ts` | React Suspense resource cache |
| `EvictionStrategies` | `EvictionStrategies.ts` | LRU, LFU, Distance, TTL strategies |
| `CacheMetrics` | `CacheMetrics.ts` | Metrics collection and logging |

---

## Backpressure System

### Memory Pressure Levels

| Level | Heap Usage | Behavior |
|-------|------------|----------|
| `normal` | < 70% | Full speed, prefetching enabled |
| `warning` | 70-85% | Reduced concurrency, no prefetching |
| `critical` | > 85% | Minimum concurrency, aggressive cleanup |

### MemoryPressureMonitor

Monitors actual memory usage using the `performance.memory` API (Chrome) with fallbacks for other browsers.

```typescript
import { getMemoryPressureMonitor } from './services/shared/memory';

const monitor = getMemoryPressureMonitor();

// Get current level
const level = monitor.getCurrentLevel(); // 'normal' | 'warning' | 'critical'

// Get detailed snapshot
const snapshot = monitor.getSnapshot();
console.log(`Usage: ${(snapshot.usageRatio * 100).toFixed(1)}%`);

// Listen for pressure changes
monitor.addListener((level, snapshot) => {
  if (level === 'critical') {
    // Trigger emergency cleanup
  }
});

// Report external pressure (e.g., from OOM errors)
monitor.reportPressure('critical');
```

### BackpressureController

Controls concurrency and adds delays based on memory pressure.

```typescript
import { getImageLoadingBackpressure } from './services/shared/memory';

const backpressure = getImageLoadingBackpressure();

// Execute with automatic throttling
const image = await backpressure.execute(async () => {
  return loadImage(index);
});

// Batch processing with backpressure
await backpressure.executeBatch(items, async (item) => {
  await processItem(item);
});

// Check if we should pause
if (backpressure.shouldPause()) {
  await waitForMemoryRelief();
}

// Get statistics
const stats = backpressure.getStats();
console.log(`Throttled ${stats.delayedOperations} operations`);
```

### Pre-configured Controllers

| Controller | Normal | Warning | Critical | Use Case |
|------------|--------|---------|----------|----------|
| `ImageLoading` | 3 concurrent | 2 | 1 | Loading HTMLImageElement |
| `VideoRendering` | 2 concurrent | 1 | 1 | Rendering video frames |
| `ImageGeneration` | 4 concurrent | 2 | 1 | Generating images via API |

---

## Throttling Utilities

### Main Thread Yielding

```typescript
import { yieldToMain, yieldEvery, yieldUnderPressure } from './services/shared/memory';

// Simple yield
await yieldToMain();

// Yield every N iterations in a loop
for (let i = 0; i < 1000; i++) {
  await yieldEvery(i, 10); // Yield every 10 iterations
  processItem(i);
}

// Yield with adaptive delay under pressure
await yieldUnderPressure(10); // 10ms base delay
```

### Adaptive Delays

```typescript
import { adaptiveDelay, getAdaptiveDelay, sleep } from './services/shared/memory';

// Simple sleep
await sleep(100);

// Delay that scales with memory pressure
await adaptiveDelay(20, {
  warningMultiplier: 2,   // 40ms under warning
  criticalMultiplier: 5,  // 100ms under critical
  maxDelay: 500,
});

// Get delay value without applying
const delay = getAdaptiveDelay(20);
```

### Rate Limiting

```typescript
import { RateLimiter, AdaptiveRateLimiter } from './services/shared/memory';

// Fixed rate limiter
const rateLimiter = new RateLimiter(100); // 100ms between operations
await rateLimiter.execute(async () => {
  return doWork();
});

// Adaptive rate limiter (scales with pressure)
const adaptiveRateLimiter = new AdaptiveRateLimiter({
  baseIntervalMs: 20,
  warningMultiplier: 3,   // 60ms under warning
  criticalMultiplier: 6,  // 120ms under critical
});
await adaptiveRateLimiter.throttle();
```

### Batch Processing

```typescript
import { processBatchWithThrottle } from './services/shared/memory';

const results = await processBatchWithThrottle(
  items,
  async (item, index) => {
    return processItem(item);
  },
  {
    batchSize: 5,
    delayBetweenBatches: 50,
    yieldEveryItem: 3,
    onProgress: (completed, total) => {
      console.log(`${completed}/${total}`);
    },
    signal: abortController.signal,
  }
);
```

### GC Hints

```typescript
import { hintGC } from './services/shared/memory';

// After memory-intensive operation
heavyOperation();
hintGC();
await yieldToMain(); // Let browser process
```

---

## Integration Points

### ImageBufferService

```typescript
// services/imageBufferService/ImageBufferService.ts

async getImage(index: number, abortSignal?: AbortSignal) {
  // Check memory pressure
  const pressureLevel = this.memoryMonitor.getCurrentLevel();
  
  if (pressureLevel === 'critical') {
    // Aggressive cleanup
    this.cacheManager.clear();
  } else {
    this.cacheManager.cleanup(index);
  }

  // Skip prefetch under pressure
  if (pressureLevel === 'normal') {
    this.prefetcher.prefetch(index, totalPages);
  }

  // Load with backpressure control
  return this.backpressure.execute(async () => {
    return this.loadImage(index, abortSignal);
  });
}
```

### VideoRenderingService

```typescript
// services/video-export/video/VideoRenderingService.ts

async getFrameImages(timeInSeconds: number) {
  // Yield periodically
  if (this.frameCount % YIELD_INTERVAL === 0) {
    await yieldUnderPressure(5);
  }

  // Rate limit under pressure
  if (pressureLevel !== 'normal') {
    await this.rateLimiter.throttle();
  }

  // Hint GC on page transitions
  if (pageIndex % GC_HINT_INTERVAL === 0) {
    hintGC();
    await yieldToMain();
  }

  return { currentImage, nextImage };
}
```

### VideoEncodingService

```typescript
// services/video-export/video/VideoEncodingService.ts

async encodeFrames(...) {
  for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
    // Yield every 3 frames
    await yieldEvery(frameIdx, 3);

    // Apply backpressure
    await this.applyBackpressure(encoderManager, frameIdx);

    // Render and encode...
    
    // Close frame immediately
    frame.close();

    // Hint GC every ~60 frames
    if (frameIdx % 60 === 0) {
      hintGC();
      await yieldToMain();
    }
  }
}
```

### VideoResourceCoordinator

```typescript
// services/videoResourceCoordinator.ts

async initializeForStory(story, imageBuffer, signal) {
  for (let i = 0; i < initialLoadCount; i++) {
    // Yield before each load
    await yieldToMain();

    // Load with throttling
    await this.loadWithThrottle(i, signal);

    // Delay between loads
    await adaptiveDelay(30);

    // Hint GC periodically
    if (i % 5 === 0) {
      hintGC();
    }
  }
}
```

---

## Configuration

### Memory Thresholds

```typescript
// services/shared/memory/config.ts

export const MemoryPressureConfig = {
  warningThreshold: 0.7,    // 70% heap usage
  criticalThreshold: 0.85,  // 85% heap usage
  checkIntervalMs: 5000,    // Check every 5 seconds
  enabled: true,
};
```

### Cache Sizes

```typescript
export const MemoryConfig = {
  resourceCache: {
    maxSize: 30,              // React Suspense cache
    cleanupThreshold: 0.8,
  },
  imageElementCache: {
    maxSize: 15,              // HTMLImageElement cache
    cleanupThreshold: 0.7,
  },
  videoResourceCache: {
    maxSize: 10,              // Video renderers
    cleanupThreshold: 0.6,
  },
};
```

### Buffer Configuration

```typescript
export const BufferConfig = {
  lookbackBuffer: 1,        // Images behind current position
  lookaheadBuffer: 2,       // Images ahead for prefetch
  windowSize: 2,            // Total sliding window
  maxInitialPrefetch: 3,    // Initial load limit
};
```

---

## Observability

### Metrics

```typescript
// Get cache metrics
const metrics = cache.getMetrics();
console.log({
  hits: metrics.hits,
  misses: metrics.misses,
  hitRate: metrics.hitRate,
  evictions: metrics.evictions,
  size: metrics.size,
});

// Get backpressure stats
const stats = backpressure.getStats();
console.log({
  totalOperations: stats.totalOperations,
  delayedOperations: stats.delayedOperations,
  averageDelayMs: stats.averageDelayMs,
  throttleEvents: stats.throttleEvents,
});

// Get memory snapshot
const snapshot = monitor.getSnapshot();
console.log({
  usageRatio: snapshot.usageRatio,
  pressureLevel: snapshot.pressureLevel,
  usedHeapSize: snapshot.usedHeapSize,
});
```

### Logging

All components use structured logging via `createLogger()`:

```typescript
import { createLogger } from './services/shared/logging';

const logger = createLogger('MyComponent');

logger.info('Operation completed', {
  duration: 123,
  pressureLevel: 'warning',
});
```

---

## Best Practices

### 1. Always Use Backpressure for Heavy Operations

```typescript
// ❌ Don't do this
for (const item of items) {
  await heavyOperation(item);
}

// ✅ Do this
const backpressure = getImageLoadingBackpressure();
for (const item of items) {
  await backpressure.execute(async () => {
    return heavyOperation(item);
  });
}
```

### 2. Yield in Tight Loops

```typescript
// ❌ Don't do this
for (let i = 0; i < 1000; i++) {
  processFrame(i);
}

// ✅ Do this
for (let i = 0; i < 1000; i++) {
  await yieldEvery(i, 5);
  processFrame(i);
}
```

### 3. Check Pressure Before Prefetching

```typescript
// ❌ Don't do this
prefetchNextImages();

// ✅ Do this
if (memoryMonitor.getCurrentLevel() === 'normal') {
  prefetchNextImages();
}
```

### 4. Dispose Resources Promptly

```typescript
// ❌ Don't do this
const frame = new VideoFrame(data);
encoder.encode(frame);
// frame still in memory!

// ✅ Do this
const frame = new VideoFrame(data);
encoder.encode(frame);
frame.close(); // Free immediately
```

### 5. Hint GC After Heavy Cleanup

```typescript
// ❌ Don't do this
cache.clear();

// ✅ Do this
cache.clear();
hintGC();
await yieldToMain();
```

### 6. Clean Up on Export Completion

```typescript
// In VideoExportOrchestrator.finally:
try {
  clearAllResources();
  resetImageElementCache();
  resetBackpressureControllers();
  hintGC();
} catch (e) {
  logger.warn('Cleanup error', { error: e });
}
```

---

## Summary

The memory management architecture provides:

| Feature | Benefit |
|---------|---------|
| Real-time pressure monitoring | Early detection of memory issues |
| Adaptive concurrency control | Automatic throttling under pressure |
| Intelligent cache eviction | Prevents unbounded memory growth |
| Main thread yielding | Keeps UI responsive |
| GC hints | Helps browser reclaim memory faster |
| Comprehensive metrics | Visibility into system behavior |

This system enables reliable video export even for stories with hundreds of images by dynamically adjusting behavior based on actual memory conditions.
