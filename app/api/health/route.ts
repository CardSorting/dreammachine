import { NextResponse } from 'next/server';
import { healthCheck } from '@/lib/redis/connection';
import { checkQueueHealth } from '@/lib/queues/monitoring';

/**
 * Health check endpoint for Fly.io
 * Returns 200 if the API is running (Redis/queues are optional)
 * Used by Fly.io for health checks and readiness probes
 * 
 * The health check is lenient - it returns 200 as long as the API server
 * is responding. Redis and queue health are reported but don't fail the check.
 * This prevents startup issues when Redis takes time to connect.
 */
export async function GET() {
  const startTime = Date.now();
  const health: {
    status: 'healthy' | 'degraded';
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

  // Check Redis connection (non-blocking - report but don't fail)
  try {
    const redisHealth = await healthCheck();
    health.checks.redis = {
      healthy: redisHealth.healthy,
      error: redisHealth.error,
    };
    if (!redisHealth.healthy) {
      health.status = 'degraded';
    }
  } catch (error) {
    health.checks.redis = {
      healthy: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
    health.status = 'degraded';
  }

  // Check queue system (non-blocking - don't fail if queues are down)
  try {
    const queueHealth = await checkQueueHealth();
    health.checks.queues = {
      healthy: queueHealth.healthy,
      error: queueHealth.redis?.error || undefined,
    };
  } catch (error) {
    health.checks.queues = {
      healthy: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }

  const responseTime = Date.now() - startTime;
  
  // Always return 200 as long as the API server itself is running
  // Redis/queues being down results in 'degraded' status but still 200
  // This prevents Fly.io from killing machines during Redis connection delays
  return NextResponse.json(
    {
      ...health,
      responseTime: `${responseTime}ms`,
    },
    { status: 200 }
  );
}
