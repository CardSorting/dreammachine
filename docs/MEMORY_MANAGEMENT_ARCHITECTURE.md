# Memory Management Architecture

This document describes the comprehensive memory management and backpressure system implemented to prevent Out of Memory (OOM) issues during image generation and video export.

## Table of Contents

1. [Design Principles](#design-principles)
2. [Overview](#overview)
3. [Architecture](#architecture)
4. [Core Components](#core-components)
5. [Backpressure System](#backpressure-system)
6. [Frame Budget Management](#frame-budget-management)
7. [Emergency Cleanup](#emergency-cleanup)
8. [Throttling Utilities](#throttling-utilities)
9. [Integration Points](#integration-points)
10. [Configuration](#configuration)
11. [Observability](#observability)
12. [Best Practices](#best-practices)

---

## Design Principles

The memory management system is built on five core principles derived from root cause analysis:

### 1. Never Cache High-Entropy Frames
> High-resolution images and video frames contain large amounts of data that consume opaque GPU memory. Caching them leads to uncontrollable memory growth.

**Implementation:**
- Strict cache limits (8 HTMLImageElements, 5 video resources)
- Aggressive cleanup thresholds (40-60% capacity)
- Immediate frame disposal after encoding

### 2. Prefer Dropping Frames Over Accumulating Them
> When the system can't keep up, it's better to drop non-essential frames than to queue them and eventually crash.

**Implementation:**
- `FrameBudgetManager` implements pressure-responsive frame dropping
- Under warning pressure: drop every 4th frame
- Under critical pressure: drop every 2nd frame
- Never drop keyframes, first frame, or last frame

### 3. Bound Concurrency Aggressively
> Unbounded parallelism leads to memory spikes. Limiting concurrent operations provides natural backpressure.

**Implementation:**
- Maximum 2 concurrent image loads
- Maximum 3 queued frames before dropping
- Adaptive concurrency reduction under pressure (3→2→1)

### 4. Release Resources Immediately After Use
> Don't hold references to resources any longer than necessary. Release them the moment they're no longer needed.

**Implementation:**
- `frame.close()` called immediately after encoding
- `disposeImage()` clears `src` and removes event listeners
- `hintGC()` called periodically and after cleanup

### 5. Treat Memory as Unknowable; Respond to Pressure Instead
> Don't try to predict memory usage. Instead, monitor actual pressure and respond dynamically.

**Implementation:**
- `MemoryPressureMonitor` tracks real heap usage
- Adaptive delays and concurrency based on current pressure
- Emergency cleanup triggers at critical thresholds

---

## Overview

### Problem Statement

When generating and exporting videos with many images, the browser would run out of memory (OOM) and crash. Root cause analysis identified:

> **The browser crashed due to unbounded image throughput overwhelming opaque memory domains (JS heap, image cache, GPU memory) with no backpressure or lifetime control.**

Valid image blobs were produced faster than the browser could release them, creating a self-DoS condition.

### Solution

A unified memory management infrastructure implementing pressure-based throttling and bounded concurrency so image production slows or drops frames before memory exhaustion occurs:

- **Bounded caches** with aggressive eviction (40-60% thresholds)
- **Frame dropping** under memory pressure
- **Emergency cleanup** at critical pressure levels
- **Adaptive backpressure** based on real-time monitoring
- **Immediate resource disposal** with GC hints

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

## Frame Budget Management

Implements "prefer dropping frames over accumulating them" - the core defense against memory exhaustion.

### FrameBudgetManager

Controls frame throughput and decides which frames to drop under pressure.

```typescript
import { createVideoFrameBudget } from './services/shared/memory';

const frameBudget = createVideoFrameBudget(30); // 30 FPS

for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
  const decision = frameBudget.shouldProcessFrame(frameIdx, totalFrames);
  
  if (!decision.shouldProcess) {
    // Drop this frame
    console.log(`Dropping frame ${frameIdx}: ${decision.dropReason}`);
    await sleep(decision.recommendedDelayMs);
    continue;
  }

  // Process the frame
  await renderAndEncodeFrame(frameIdx);
  
  // Report frame released
  frameBudget.frameReleased(processingTimeMs);
}

// Check final stats
const stats = frameBudget.getStats();
console.log(`Dropped ${stats.droppedFrames}/${stats.totalFrames} frames`);
```

### Frame Drop Behavior

| Pressure Level | Drop Rate | Protected Frames |
|----------------|-----------|------------------|
| Normal | None | - |
| Warning | Every 4th frame | Keyframes, first/last |
| Critical | Every 2nd frame | Keyframes, first/last |

### Configuration

```typescript
const frameBudget = new FrameBudgetManager({
  targetFps: 30,
  maxQueuedFrames: 3,        // Drop if queue exceeds
  warningDropRate: 4,         // Drop every 4th frame
  criticalDropRate: 2,        // Drop every 2nd frame
  enableAdaptiveDropping: true,
});
```

---

## Emergency Cleanup

Implements automatic aggressive cleanup when critical pressure is sustained.

### EmergencyCleanupManager

Coordinates cleanup across all registered caches when pressure becomes critical.

```typescript
import { 
  registerCleanupHandler, 
  triggerEmergencyCleanup,
  getEmergencyCleanupManager,
} from './services/shared/memory';

// Register cleanup handlers
registerCleanupHandler('imageCache', () => {
  imageCache.clear();
}, 1); // Priority 1 (highest)

registerCleanupHandler('resourceCache', () => {
  resourceCache.clear();
}, 2); // Priority 2

// Manual trigger (if needed)
await triggerEmergencyCleanup();

// Automatic trigger: happens when 2+ consecutive critical readings occur
```

### Auto-Cleanup Behavior

The emergency cleanup manager:
1. Listens for memory pressure events
2. Counts consecutive critical readings
3. After 2 consecutive critical readings, waits 1 second
4. Executes all registered cleanup handlers in priority order
5. Hints GC twice after cleanup
6. Resets critical counter

### Registration Priorities

| Priority | Cleanup Target | Rationale |
|----------|---------------|-----------|
| 1 | Image element cache | Highest memory impact |
| 2 | Video resource cache | Second highest |
| 3 | Resource cache | Lower priority |
| 10+ | Application caches | Clean last |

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

All values are intentionally aggressive to prevent OOM conditions.

### Memory Thresholds (Early Warning)

```typescript
// services/shared/memory/config.ts

export const MemoryPressureConfig = {
  warningThreshold: 0.6,    // 60% heap usage (react early)
  criticalThreshold: 0.75,  // 75% heap usage (act early)
  checkIntervalMs: 2000,    // Check every 2 seconds (more frequent)
  enabled: true,
};
```

### Cache Sizes (Strict Limits)

```typescript
export const MemoryConfig = {
  resourceCache: {
    maxSize: 20,              // React Suspense cache (reduced)
    cleanupThreshold: 0.6,    // Cleanup at 60%
  },
  imageElementCache: {
    maxSize: 8,               // HTMLImageElement cache (very strict)
    cleanupThreshold: 0.5,    // Cleanup at 50%
  },
  videoResourceCache: {
    maxSize: 5,               // Video renderers (minimal)
    cleanupThreshold: 0.4,    // Cleanup at 40%
  },
};
```

### Buffer Configuration (Minimal Footprint)

```typescript
export const BufferConfig = {
  lookbackBuffer: 0,        // Don't look back
  lookaheadBuffer: 1,       // Minimal lookahead
  windowSize: 1,            // Current frame only
  maxInitialPrefetch: 2,    // Start fast
};
```

### Concurrency Limits

```typescript
export const ConcurrencyConfig = {
  maxConcurrentImageLoads: 2,
  maxConcurrentGenerations: 2,
  maxQueuedFrames: 3,
  maxPrefetchOperations: 1,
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
