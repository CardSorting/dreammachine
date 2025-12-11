# Redis Module

A modern, production-ready Redis connection manager built with TypeScript, following industry best practices and SOLID principles.

## Features

- ✅ **Automatic Reconnection** - Handles connection failures gracefully
- ✅ **Health Monitoring** - Periodic health checks with latency tracking
- ✅ **Type-Safe Configuration** - Full TypeScript support with Zod validation
- ✅ **URL & Parameter Support** - Works with Redis URLs or individual parameters
- ✅ **TLS Support** - Secure connections with proper TLS handling
- ✅ **Error Handling** - Contextual error messages with troubleshooting tips
- ✅ **Performance Optimized** - Cached configuration and efficient parsing
- ✅ **Modern API** - Clean, focused API with no legacy code

## Quick Start

```typescript
import { getRedisConnection, waitForRedisReady, healthCheck } from './redis';

// Get connection (creates if needed)
const redis = getRedisConnection();

// Wait for connection to be ready
await waitForRedisReady();

// Check health
const health = await healthCheck();
if (health.healthy) {
  console.log('Redis is healthy!');
}
```

## Configuration

The module automatically reads configuration from environment variables:

### Using Redis URL (Recommended for Cloud Providers)

```bash
REDIS_URL=rediss://user:password@host:port
# or
REDIS_URL=redis://host:port
```

### Using Individual Parameters

```bash
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=your-password
REDIS_TLS_ENABLED=true
```

### Optional Configuration

```bash
QUEUE_WORKER_CONCURRENCY=5  # Default: 5
```

## API Reference

### Connection Management

#### `getRedisConnection(): Redis`
Get or create the singleton Redis connection instance.

```typescript
import { getRedisConnection } from './redis';

const redis = getRedisConnection();
await redis.set('key', 'value');
```

#### `waitForRedisReady(timeoutMs?: number): Promise<void>`
Wait for the connection to be ready. Useful for initialization.

```typescript
import { waitForRedisReady } from './redis';

await waitForRedisReady(5000); // Wait up to 5 seconds
```

#### `isRedisConnected(): Promise<boolean>`
Check if the connection is currently ready.

```typescript
import { isRedisConnected } from './redis';

const connected = await isRedisConnected();
```

#### `closeRedisConnection(): Promise<void>`
Close the connection gracefully. Call during application shutdown.

```typescript
import { closeRedisConnection } from './redis';

await closeRedisConnection();
```

### Health & Monitoring

#### `healthCheck(): Promise<{ healthy: boolean; error?: string }>`
Perform a health check (PING command).

```typescript
import { healthCheck } from './redis';

const health = await healthCheck();
if (!health.healthy) {
  console.error('Redis is unhealthy:', health.error);
}
```

#### `getConnectionState(): Readonly<RedisConnectionState>`
Get the current connection state.

```typescript
import { getConnectionState } from './redis';

const state = getConnectionState();
console.log('Status:', state.status);
console.log('Reconnect count:', state.reconnectCount);
```

### Configuration

#### `redisConfig: RedisConfig`
Access the validated Redis configuration.

```typescript
import { redisConfig } from './redis';

console.log('Host:', redisConfig.host);
console.log('Port:', redisConfig.port);
console.log('TLS:', redisConfig.tls);
```

### Utilities

#### `parseRedisUrl(url: string): ParsedRedisUrl`
Parse a Redis URL into components.

```typescript
import { parseRedisUrl } from './redis';

const parsed = parseRedisUrl('rediss://user:pass@host:6380');
// { host: 'host', port: 6380, password: 'pass', tls: true }
```

#### `shouldReconnectOnError(error: Error): boolean`
Determine if an error should trigger reconnection.

```typescript
import { shouldReconnectOnError } from './redis';

if (shouldReconnectOnError(error)) {
  // Handle reconnection
}
```

## Architecture

The module is organized into focused, single-responsibility modules:

- **`types.ts`** - TypeScript type definitions
- **`constants.ts`** - Constants and configuration values
- **`utils.ts`** - Pure utility functions
- **`errors.ts`** - Error handling utilities
- **`events.ts`** - Connection event handlers
- **`config.ts`** - Configuration management
- **`connection.ts`** - Connection manager
- **`index.ts`** - Public API exports

## Error Handling

The module provides comprehensive error handling:

- **Automatic Reconnection** - Handles common connection errors
- **Contextual Messages** - Error messages include troubleshooting tips
- **Error Context** - Structured error objects with codes and messages

```typescript
import { getTroubleshootingTip } from './redis';

const tip = getTroubleshootingTip(error, { host: 'localhost', port: 6379 });
if (tip) {
  console.error('Tip:', tip);
}
```

## Best Practices

1. **Import from index** - Use the main index for clean imports
2. **Wait for ready** - Use `waitForRedisReady()` during initialization
3. **Health checks** - Monitor connection health in production
4. **Graceful shutdown** - Call `closeRedisConnection()` on shutdown
5. **Error handling** - Handle connection errors appropriately

## Examples

### Basic Usage

```typescript
import { getRedisConnection } from './redis';

const redis = getRedisConnection();
await redis.set('key', 'value');
const value = await redis.get('key');
```

### With Health Check

```typescript
import { getRedisConnection, healthCheck } from './redis';

const redis = getRedisConnection();
const health = await healthCheck();

if (health.healthy) {
  // Use Redis
} else {
  // Handle unhealthy state
}
```

### Initialization Pattern

```typescript
import { waitForRedisReady, getRedisConnection } from './redis';

async function initializeRedis() {
  try {
    await waitForRedisReady(10000);
    const redis = getRedisConnection();
    console.log('Redis initialized');
  } catch (error) {
    console.error('Failed to initialize Redis:', error);
  }
}
```

## TypeScript Support

Full TypeScript support with comprehensive types:

```typescript
import type { 
  RedisConnectionState, 
  RedisConnectionStatus,
  ConnectionHealth,
  RedisConfig 
} from './redis';
```

## Performance

- **Cached Configuration** - Environment variables parsed once
- **Cached URL Parsing** - URLs parsed once and cached
- **Efficient Health Checks** - Minimal overhead monitoring
- **Lazy Connection** - Connection created only when needed

## License

Part of the storybook-weaver project.
