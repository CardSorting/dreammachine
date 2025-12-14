# Redis Connection Refactoring - Complete

## Summary

This refactoring consolidates all Redis connection management into a unified, thread-safe architecture that eliminates race conditions, prevents circular restart loops, and follows industry best practices.

## Key Changes

### 1. Unified Connection Manager (`lib/redis/core/UnifiedConnectionManager.ts`)

A single, thread-safe connection manager that handles all Redis connections:

- **Mutex-based synchronization** - Prevents race conditions during initialization
- **Connection pooling** - Separate connections for general use and BullMQ
- **Automatic health monitoring** - Periodic health checks with configurable intervals
- **Graceful shutdown** - Proper cleanup on process termination
- **Event callbacks** - Subscribe to connection state changes

```typescript
// Recommended usage
import { getBullMQConnectionAsync, getRedisConnectionAsync } from '@/lib/redis/core';

// Async (recommended)
const connection = await getBullMQConnectionAsync();

// Sync (requires prior initialization)
const connection = getConnectionSync('bullmq');
```

### 2. Mutex Implementation (`lib/redis/core/Mutex.ts`)

A simple async mutex for thread-safe operations:

```typescript
import { Mutex } from '@/lib/redis/core';

const mutex = new Mutex();

// Acquire and release manually
await mutex.acquire();
try {
  // Critical section
} finally {
  mutex.release();
}

// Or use withLock for automatic handling
await mutex.withLock(async () => {
  // Critical section
});
```

### 3. Connection State Management (`lib/redis/core/ConnectionState.ts`)

Immutable state container with type-safe transitions:

```typescript
import { ConnectionState } from '@/lib/redis/core';

const state = ConnectionState.initial()
  .withStatus('connecting')
  .withStatus('ready');

console.log(state.isUsable()); // true
console.log(state.getUptime()); // milliseconds since connection
```

### 4. Security Hardening (`lib/redis/utils.ts`)

Enhanced security features:

- **URL validation** - Validates Redis URL format and components
- **Credential masking** - Masks passwords in logs
- **TLS configuration** - Secure defaults with proper TLS settings
- **Error sanitization** - Removes sensitive info from error messages in production

```typescript
import { 
  maskCredentials, 
  createTlsConfig, 
  validateRedisUrl 
} from '@/lib/redis/utils';

// Mask credentials for logging
const maskedUrl = maskCredentials('redis://user:password@host:6379');
// Output: redis://user:****@host:6379

// Validate URL format
const { valid, error } = validateRedisUrl(url);

// Create secure TLS config
const tlsConfig = createTlsConfig({ minVersion: 'TLSv1.2' });
```

### 5. Lifecycle Manager Improvements (`lib/queues/lifecycle.ts`)

Prevents circular restart loops:

- **State machine** - Valid state transitions enforced
- **Single shutdown promise** - Prevents concurrent shutdown attempts
- **Ignorable errors** - Connection reset errors don't trigger crashes
- **Event system** - Subscribe to lifecycle events

```typescript
import { 
  startLifecycle, 
  shutdownLifecycle, 
  addLifecycleEventListener 
} from '@/lib/queues/lifecycle';

// Subscribe to events
const unsubscribe = addLifecycleEventListener((event) => {
  console.log('Lifecycle event:', event);
});

// Start lifecycle
startLifecycle();

// Graceful shutdown
await shutdownLifecycle();
```

## Architecture

```
lib/redis/
├── core/
│   ├── index.ts                    # Core exports
│   ├── Mutex.ts                    # Thread-safe mutex
│   ├── ConnectionState.ts          # Immutable state
│   └── UnifiedConnectionManager.ts # Main connection manager
├── connection.ts                   # Backward-compatible general connection
├── bullmq-connection.ts           # Backward-compatible BullMQ connection
├── config.ts                      # Configuration from env
├── constants.ts                   # Constants
├── errors.ts                      # Error handling
├── events.ts                      # Event handlers
├── types.ts                       # Type definitions
├── utils.ts                       # Utilities (enhanced)
├── client/                        # Client-safe exports (types only)
└── server/                        # Server-only exports
    └── index.ts                   # All server exports
```

## Migration Guide

### From Old Connection APIs

**Before:**
```typescript
import { getRedisConnectionForBullMQ } from '@/lib/redis/connection';
const connection = getRedisConnectionForBullMQ();
```

**After (recommended):**
```typescript
import { getBullMQConnectionAsync } from '@/lib/redis/core';
const connection = await getBullMQConnectionAsync();
```

**Legacy code still works:** The old APIs are preserved for backward compatibility but now delegate to the unified manager.

### From Direct BullMQ Connection

**Before:**
```typescript
import { getBullMQConnectionAsync } from '@/lib/redis/bullmq-connection';
```

**After (same, but now uses unified manager):**
```typescript
import { getBullMQConnectionAsync } from '@/lib/redis/bullmq-connection';
// Or directly from core:
import { getBullMQConnectionAsync } from '@/lib/redis/core';
```

## Race Condition Prevention

### Problem (Before)
```typescript
// Multiple concurrent calls could create multiple connections
async function getConnection() {
  if (this.isInitializing) {
    // Busy-wait loop - inefficient and error-prone
    while (this.isInitializing) {
      await new Promise(r => setTimeout(r, 10));
    }
  }
}
```

### Solution (After)
```typescript
// Mutex prevents concurrent initialization
async function getConnection() {
  return this.initMutex.withLock(async () => {
    // Only one caller executes this at a time
    if (this.connection) return this.connection;
    return await this.initializeConnection();
  });
}
```

## Circular Restart Prevention

### Problem (Before)
- Multiple shutdown handlers registered
- No state tracking
- Concurrent shutdowns could conflict

### Solution (After)
- Single shutdown promise
- State machine with valid transitions
- Lifecycle events for coordination

```typescript
// Shutdown is idempotent
async shutdown(): Promise<void> {
  // Return existing promise if already shutting down
  if (this.shutdownPromise) {
    return this.shutdownPromise;
  }
  
  this.shutdownPromise = this.performShutdown();
  return this.shutdownPromise;
}
```

## Best Practices Implemented

1. **Singleton Pattern** - Single instance of connection manager
2. **Mutex Locking** - Thread-safe initialization
3. **Immutable State** - ConnectionState is immutable
4. **State Machine** - Valid state transitions enforced
5. **DRY Principle** - Common code extracted to utilities
6. **Fail-Safe** - Graceful degradation on errors
7. **Security** - Credential masking, TLS defaults
8. **Observability** - Health checks, event callbacks
9. **Backward Compatibility** - Old APIs still work

## Configuration

Environment variables:

```bash
# Primary connection
REDIS_URL=rediss://default:password@host:6379

# Or individual params
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=secret
REDIS_TLS_ENABLED=true

# Worker configuration
QUEUE_WORKER_CONCURRENCY=5
```

## Testing

For testing, use the reset functions:

```typescript
import { resetConnectionManager } from '@/lib/redis/core';

beforeEach(async () => {
  await resetConnectionManager();
});
```

## Monitoring

### Health Checks

```typescript
import { getConnectionHealth } from '@/lib/redis/core';

const health = await getConnectionHealth('bullmq');
console.log(health);
// { healthy: true, latency: 5, state: ConnectionState }
```

### Connection State

```typescript
import { getConnectionState, isConnectionReady } from '@/lib/redis/core';

const state = getConnectionState('bullmq');
console.log(state.toJSON());

const ready = isConnectionReady('bullmq');
```

### Event Callbacks

```typescript
import { setConnectionEventCallbacks } from '@/lib/redis/core';

setConnectionEventCallbacks({
  onReady: (type) => console.log(`${type} connection ready`),
  onError: (type, error) => console.error(`${type} error:`, error),
  onReconnecting: (type, attempt) => console.log(`${type} reconnecting #${attempt}`),
});
```

