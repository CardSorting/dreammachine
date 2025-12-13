import { NextResponse } from 'next/server';
import { healthCheck } from '@/lib/redis/connection';
import { checkQueueHealth } from '@/lib/queues/monitoring';

/**
 * Health check endpoint for Cloud Run
 * Returns 200 if the service is healthy, 503 if unhealthy
 * Used by Cloud Run for readiness and liveness probes
 */
export async function GET() {
  const startTime = Date.now();
  const health: {
    status: 'healthy' | 'unhealthy';
    timestamp: string;
    uptime: number;
    checks: {
      api: { healthy: boolean };
      redis: { healthy: boolean; error?: string };
      queues: { healthy: boolean; error?: string };
    };
  } = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    checks: {
      api: { healthy: true },
      redis: { healthy: false },
      queues: { healthy: false },
    },
  };

  // Check Redis connection
  try {
    const redisHealth = await healthCheck();
    health.checks.redis = {
      healthy: redisHealth.healthy,
      error: redisHealth.error,
    };
    if (!redisHealth.healthy) {
      health.status = 'unhealthy';
    }
  } catch (error) {
    health.checks.redis = {
      healthy: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
    health.status = 'unhealthy';
  }

  // Check queue system (non-blocking - don't fail if queues are down)
  try {
    const queueHealth = await checkQueueHealth();
    health.checks.queues = {
      healthy: queueHealth.healthy,
      error: queueHealth.redis?.error || undefined,
    };
    // Don't mark as unhealthy if only queues fail - Redis is more critical
  } catch (error) {
    health.checks.queues = {
      healthy: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
    // Don't mark as unhealthy - queues are optional for basic functionality
  }

  const responseTime = Date.now() - startTime;
  const statusCode = health.status === 'healthy' ? 200 : 503;

  return NextResponse.json(
    {
      ...health,
      responseTime: `${responseTime}ms`,
    },
    { status: statusCode }
  );
}

