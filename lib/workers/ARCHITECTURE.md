# Worker Architecture

## Overview

The worker infrastructure has been refactored to follow industry best practices with clear separation of concerns, DRY principles, and comprehensive observability.

## Architecture Layers

### 1. Core Layer (`lib/workers/core/`)

**Purpose**: Foundation types and interfaces

- **`types.ts`**: Centralized type definitions
  - `WorkerLifecycleState`: Worker state machine
  - `WorkerMetadata`: Worker metadata structure
  - `WorkerStats`: Performance metrics
  - `BootstrapConfig`: Bootstrap configuration
  - `HealthCheckResult`: Health check structure

- **`interfaces.ts`**: Abstract interfaces
  - `IWorkerLifecycleManager`: Worker lifecycle operations
  - `IConnectionManager`: Connection management
  - `IWorkerRegistry`: Worker registration
  - `IHealthService`: Health monitoring
  - `IObservabilityService`: Observability tracking
  - `IBootstrapService`: Bootstrap operations

### 2. Services Layer (`lib/workers/services/`)

**Purpose**: Business logic and orchestration

- **`WorkerLifecycleService`**: Manages worker lifecycle
  - Create, start, stop, pause, resume workers
  - Event handler setup
  - Metadata management

- **`WorkerRegistry`**: Centralized worker registry
  - Register/unregister workers
  - Query workers by name
  - Get all workers

- **`ConnectionService`**: Redis connection management
  - Connection creation and validation
  - Health checks
  - Connection lifecycle

- **`ObservabilityService`**: Observability tracking
  - Job completion/failure tracking
  - Worker event tracking
  - Connection event tracking
  - Metrics and logging integration

- **`HealthService`**: Health monitoring
  - Overall health status
  - Worker health aggregation
  - Redis health checks
  - Periodic health logging

- **`BootstrapService`**: Worker bootstrapping
  - Bootstrap all workers
  - Graceful shutdown
  - Processor loading

### 3. Utilities Layer (`lib/workers/utils/`)

**Purpose**: Shared utilities and helpers

- **`validators.ts`**: Validation functions
  - Worker config validation
  - Connection config validation
  - Worker options validation
  - Redis URL validation

- **`transformers.ts`**: Data transformation
  - Metadata creation
  - Stats calculation
  - Options merging
  - URL masking

- **`errors.ts`**: Error handling
  - Custom error classes
  - Error formatting
  - Retryable error detection

### 4. Hooks Layer (`lib/workers/hooks/`)

**Purpose**: Composable worker management

- **`useWorkerLifecycle.ts`**: React-style hooks
  - `useWorkerLifecycle`: Worker lifecycle management
  - `useBootstrap`: Bootstrap functionality

### 5. Observability Integration

**Purpose**: Atomic observability with metrics, tracing, and logging

- Integrated with `services/shared/observability/facade`
- Metrics: Counter, histogram, gauge, timing
- Tracing: Span creation and management
- Logging: Structured logging with context

## Key Principles

### 1. Separation of Concerns

Each layer has a single, well-defined responsibility:
- **Core**: Types and contracts
- **Services**: Business logic
- **Utils**: Shared utilities
- **Hooks**: Composable patterns

### 2. DRY (Don't Repeat Yourself)

- Single source of truth for worker creation
- Centralized event handler setup
- Shared validation logic
- Unified connection management

### 3. Dependency Injection

Services are composed with explicit dependencies:
```typescript
const registry = new WorkerRegistry();
const observability = new ObservabilityService();
const lifecycle = new WorkerLifecycleService(registry, observability, connection);
```

### 4. Interface-Based Design

All services implement interfaces, enabling:
- Easy testing with mocks
- Swappable implementations
- Clear contracts

### 5. Atomic Observability

Every operation is tracked:
- Job lifecycle events
- Worker state changes
- Connection events
- Performance metrics

## Usage Examples

### Basic Bootstrap

```typescript
import { bootstrapWorkers } from './lib/workers';

const { shutdown } = await bootstrapWorkers({
  redisUrl: process.env.REDIS_URL!,
  processType: 'worker',
  healthLogIntervalMs: 60000,
});
```

### Using Services Directly

```typescript
import {
  WorkerRegistry,
  ConnectionService,
  ObservabilityService,
  WorkerLifecycleService,
} from './lib/workers/services';

const registry = new WorkerRegistry();
const connectionService = new ConnectionService();
const observability = new ObservabilityService();
const connection = await connectionService.getConnection({ redisUrl: '...' });
const lifecycle = new WorkerLifecycleService(registry, observability, connection);

const instance = await lifecycle.createWorker({
  queueName: 'my-queue',
  processor: myProcessor,
});
```

### Health Monitoring

```typescript
import { getHealthService } from './lib/workers';

const healthService = getHealthService();
const status = await healthService.getHealthStatus();
console.log('System healthy:', status.healthy);
```

## Migration Guide

### From Old to New Architecture

1. **Worker Creation**: Use `WorkerLifecycleService.createWorker()` instead of direct `new Worker()`
2. **Health Checks**: Use `HealthService` instead of `workerHealthService` (backward compatible)
3. **Bootstrap**: `bootstrapWorkers()` API remains the same
4. **Connection**: Use `ConnectionService` instead of direct Redis connection

### Backward Compatibility

- `workerHealthService` still works (wraps new `HealthService`)
- `bootstrapWorkers()` maintains same API
- Existing code continues to work

## Benefits

1. **Maintainability**: Clear structure, easy to navigate
2. **Testability**: Services can be mocked easily
3. **Extensibility**: New features can be added without breaking existing code
4. **Observability**: Comprehensive tracking of all operations
5. **Reliability**: Better error handling and recovery
6. **Performance**: Optimized connection management and resource usage

## Future Enhancements

- [ ] Worker scaling based on queue depth
- [ ] Circuit breaker for external services
- [ ] Distributed tracing integration
- [ ] Prometheus metrics export
- [ ] Worker pool management
- [ ] Job prioritization strategies
