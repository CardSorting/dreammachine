# Queue Debugging Guide

## Issue Analysis from Redis Logs

Based on the Redis command logs, here's what we can see:

### What's Working ✅
1. **Queue exists**: `bull:image-generation:*` keys are present in Redis
2. **Worker is running**: `BZPOPMIN` commands on `bull:image-generation:marker` every ~5 seconds
3. **Queue is processing**: `EVALSHA` commands are checking for jobs

### What's NOT Working ❌
1. **No jobs in wait queue**: `RPOPLPUSH` commands are returning empty (no jobs to move from `wait` → `active`)
2. **No prioritized jobs**: `ZPOPMIN` on `prioritized` returns empty
3. **No delayed jobs**: `ZRANGEBYSCORE` on `delayed` returns empty

### Root Cause Hypothesis

The queue exists and the worker is polling, but **no jobs are being added to the queue**. This suggests:

1. Jobs might be failing to enqueue (errors during `queue.add()`)
2. Jobs might be enqueued but immediately fail/complete before worker picks them up
3. There might be a queue name mismatch between enqueue and worker

## Diagnostic Tools

### 1. Check Queue State

Use the diagnostics API to inspect queue state:

```bash
# Get diagnostics for image-generation queue
curl http://localhost:3000/api/queues/image-generation/diagnostics

# List all queues
curl http://localhost:3000/api/queues/diagnostics/list
```

### 2. Check Queue in Code

```typescript
import { QueueDiagnostics } from '@/lib/queues/diagnostics';

// Get comprehensive diagnostics
const diagnostics = await QueueDiagnostics.diagnose('image-generation');
console.log('Queue exists:', diagnostics.exists);
console.log('Waiting jobs:', diagnostics.counts.waiting);
console.log('Active jobs:', diagnostics.counts.active);
console.log('Recent job IDs:', diagnostics.recentJobIds);

// Verify queue is initialized
const isInitialized = await QueueDiagnostics.isQueueInitialized('image-generation');

// List all queues
const allQueues = await QueueDiagnostics.listAllQueues();
```

### 3. Monitor Queue Activity

```typescript
// Monitor queue for 10 seconds
const snapshots = await QueueDiagnostics.monitorQueue('image-generation', 10000);
console.log('Queue activity:', snapshots);
```

### 4. Check Individual Job

```typescript
// Get details about a specific job
const jobDetails = await QueueDiagnostics.getJobDetails('image-generation', 'job-id-here');
console.log('Job state:', jobDetails.state);
console.log('Job data:', jobDetails.data);
```

## Debugging Steps

### Step 1: Verify Queue Exists

```bash
# Check if queue exists in Redis
curl http://localhost:3000/api/queues/image-generation/diagnostics | jq '.exists'
```

If `exists: false`, the queue hasn't been created yet. Check:
- Is the queue being created on application startup?
- Is there an error during queue initialization?

### Step 2: Check Job Counts

```bash
# Check current job counts
curl http://localhost:3000/api/queues/image-generation/diagnostics | jq '.counts'
```

Look for:
- `waiting: 0` - No jobs waiting (expected if none enqueued)
- `active: 0` - No jobs currently processing
- `failed: > 0` - Jobs might be failing immediately

### Step 3: Test Job Enqueue

Try enqueueing a test job:

```bash
curl -X POST http://localhost:3000/api/image-generation/jobs \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "storyId": "test-story-id",
    "pageIndex": 0,
    "imagePrompt": "test prompt",
    "styleModifier": "test style",
    "format": "square"
  }'
```

Then immediately check diagnostics:

```bash
curl http://localhost:3000/api/queues/image-generation/diagnostics | jq '.counts'
```

If `waiting` stays 0, the job isn't being enqueued properly.

### Step 4: Check Logs

Look for log messages from `QueueRepository.enqueue()`:
- `Job enqueued successfully` - Job was added
- `Failed to enqueue job` - Job failed to add

### Step 5: Verify Worker is Listening

Check that a worker is registered for the queue:

```typescript
import { getWorkerNames } from '@/lib/queues/workerFactory';

const workers = getWorkerNames();
console.log('Registered workers:', workers);
// Should include 'image-generation'
```

## Common Issues

### Issue 1: Queue Not Created

**Symptom**: `diagnostics.exists === false`

**Solution**: Ensure queue is created before use:
```typescript
import { getOrCreateQueueAsync } from '@/lib/queues/factory';

// This creates the queue if it doesn't exist
const queue = await getOrCreateQueueAsync('image-generation');
```

### Issue 2: Jobs Enqueue But Disappear

**Symptom**: Job IDs returned but `waiting` count stays 0

**Possible causes**:
- Jobs immediately processed (check `active` or `completed`)
- Jobs immediately failed (check `failed`)
- Worker consuming too fast (check worker concurrency)

**Check**:
```typescript
const diagnostics = await QueueDiagnostics.diagnose('image-generation');
console.log('Failed jobs:', diagnostics.counts.failed);
console.log('Completed jobs:', diagnostics.counts.completed);
console.log('Recent failed:', diagnostics.recentJobIds.failed);
```

### Issue 3: Queue Name Mismatch

**Symptom**: Jobs enqueued but worker doesn't pick them up

**Solution**: Verify queue names match exactly:
- Queue name in enqueue: Check `QUEUE_NAMES.IMAGE_GENERATION`
- Queue name in worker: Check worker registration
- Queue name in diagnostics: Should match both

### Issue 4: Redis Connection Issues

**Symptom**: Errors during enqueue or diagnostics fail

**Check**:
```typescript
import { healthCheck } from '@/lib/redis/server';

const health = await healthCheck();
console.log('Redis healthy:', health.healthy);
console.log('Redis error:', health.error);
```

## Enhanced Logging

The refactored `QueueRepository` now includes detailed logging:

- **Success**: Logs job ID, duration, queue name
- **Failure**: Logs error details, stack trace, context

Check application logs for:
```
[INFO] Job enqueued successfully { queueName: 'image-generation', jobId: '...', duration: 123 }
[ERROR] Failed to enqueue job { queueName: 'image-generation', error: '...' }
```

## Next Steps

1. Use diagnostics API to check current queue state
2. Test enqueueing a job and verify it appears in diagnostics
3. Check logs for enqueue success/failure
4. Verify worker is registered and listening
5. Check Redis connection health

If issues persist, the diagnostics tool will help identify exactly where the problem is in the queue pipeline.
