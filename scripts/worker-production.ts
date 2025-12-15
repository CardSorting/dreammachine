#!/usr/bin/env node

/**
 * Production Worker Script for BullMQ
 * 
 * This script runs BullMQ workers as a separate process from the Next.js app.
 * It's designed to run on Fly.io as a dedicated worker process.
 * 
 * Features:
 * - Uses shared bootstrap module (DRY principle)
 * - Structured logging
 * - Health monitoring with HTTP endpoint
 * - Prometheus-compatible metrics
 * - Graceful shutdown
 * 
 * Usage:
 *   npm run worker:prod
 *   node_modules/.bin/tsx scripts/worker-production.ts
 * 
 * Environment Variables:
 *   REDIS_URL                    - Redis connection URL (preferred)
 *   UPSTASH_REDIS_REST_URL       - Upstash REST API URL (alternative)
 *   UPSTASH_REDIS_REST_TOKEN     - Upstash REST API token (alternative)
 *   NODE_ENV                     - Should be 'production'
 *   LOG_LEVEL                    - Log level: debug, info, warn, error (default: info)
 *   HEALTH_PORT                  - Port for health HTTP server (default: 8080)
 */

// IMPORTANT: Mock 'server-only' before any imports
// The 'server-only' package throws errors when imported outside Next.js
// We need to mock it since we're running as a standalone Node.js script
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const serverOnlyPath = require.resolve('server-only');
require.cache[serverOnlyPath] = {
  id: serverOnlyPath,
  filename: serverOnlyPath,
  loaded: true,
  exports: {},
  children: [],
  isPreloading: false,
  parent: null,
  path: serverOnlyPath.substring(0, serverOnlyPath.lastIndexOf('/')),
  paths: [],
  require: require,
} as NodeJS.Module;

import type { Server } from 'http';
import {
  bootstrapWorkers,
  setupShutdownHandlers,
  createLogger,
  getHealthService,
  createHealthServer,
  stopHealthServer,
} from '../lib/workers';
import { redisConfig } from '../lib/redis/config';

const logger = createLogger('main');

/**
 * Get Redis URL from config (handles Upstash REST credentials)
 */
function getRedisUrl(): string {
  // Use the Redis config module which handles Upstash REST credentials
  // It will construct REDIS_URL from UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN if needed
  if (redisConfig.url) {
    return redisConfig.url;
  }

  // Fallback: check environment variables directly
  if (process.env.REDIS_URL) {
    return process.env.REDIS_URL;
  }

  // Check if Upstash credentials are available
  if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
    throw new Error(
      'Upstash REST credentials detected but Redis URL could not be constructed. ' +
      'Please check your UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN values.'
    );
  }

  throw new Error(
    'Redis connection not configured. ' +
    'Please provide either REDIS_URL or UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN'
  );
}

/**
 * Validate required environment variables
 */
function validateEnvironment(): void {
  try {
    getRedisUrl();
  } catch (error) {
    logger.error('Redis configuration error', {
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    process.exit(1);
  }
}

/**
 * Detect if running on Fly.io
 */
function isFlyIO(): boolean {
  return !!(
    process.env.FLY_APP_NAME ||
    process.env.FLY_REGION ||
    process.env.FLY_MACHINE_ID
  );
}

/**
 * Detect if running on Cloud Run
 */
function isCloudRun(): boolean {
  return !!(
    process.env.K_SERVICE ||
    process.env.K_REVISION ||
    process.env.K_CONFIGURATION
  );
}

/**
 * Get Fly.io environment information
 */
function getFlyIOInfo(): Record<string, string | undefined> {
  return {
    appName: process.env.FLY_APP_NAME,
    region: process.env.FLY_REGION,
    machineId: process.env.FLY_MACHINE_ID,
    allocId: process.env.FLY_ALLOC_ID,
  };
}

/**
 * Get Cloud Run environment information
 */
function getCloudRunInfo(): Record<string, string | undefined> {
  return {
    service: process.env.K_SERVICE,
    revision: process.env.K_REVISION,
    configuration: process.env.K_CONFIGURATION,
    port: process.env.PORT,
  };
}

/**
 * Print startup banner
 */
function printBanner(): void {
  const isFly = isFlyIO();
  const isCloud = isCloudRun();
  const flyInfo = isFly ? getFlyIOInfo() : null;
  const cloudInfo = isCloud ? getCloudRunInfo() : null;
  
  const platformLabel = isFly ? 'Fly.io' : isCloud ? 'Cloud Run' : '';
  
  console.log(`
╔═══════════════════════════════════════════════════════════╗
║           BullMQ Production Worker                        ║
║           Storybook Weaver                                ║
${platformLabel ? `║           Running on ${platformLabel.padEnd(43)}║` : ''}
╚═══════════════════════════════════════════════════════════╝
`);
  
  const startupInfo: Record<string, any> = {
    nodeVersion: process.version,
    pid: process.pid,
    env: process.env.NODE_ENV || 'development',
    platform: isFly ? 'fly.io' : isCloud ? 'cloud-run' : 'local',
  };
  
  if (flyInfo) {
    Object.assign(startupInfo, {
      flyApp: flyInfo.appName,
      flyRegion: flyInfo.region,
      flyMachineId: flyInfo.machineId,
    });
  }
  
  if (cloudInfo) {
    Object.assign(startupInfo, {
      cloudRunService: cloudInfo.service,
      cloudRunRevision: cloudInfo.revision,
    });
  }
  
  logger.info('Starting worker process', startupInfo);
}

/**
 * Main entry point
 */
async function main(): Promise<void> {
  printBanner();
  validateEnvironment();

  let healthServer: Server | null = null;

  try {
    // Get Redis URL from config (handles Upstash REST credentials)
    const redisUrl = getRedisUrl();
    
    // Bootstrap workers using shared module
    const { shutdown } = await bootstrapWorkers({
      redisUrl,
      processType: 'worker',
      healthLogIntervalMs: 60000, // Log health every minute
    });

    // Start HTTP health server for platform health checks (Fly.io, Cloud Run, etc.)
    const healthPort = parseInt(process.env.HEALTH_PORT ?? '8080', 10);
    healthServer = createHealthServer({ port: healthPort });

    // Create enhanced shutdown that also stops health server
    const enhancedShutdown = async () => {
      if (healthServer) {
        await stopHealthServer(healthServer);
      }
      await shutdown();
    };

    // Set up graceful shutdown handlers
    setupShutdownHandlers(enhancedShutdown, true);

    // Log successful startup
    const healthService = getHealthService();
    const health = await healthService.getHealthStatus();
    const isFly = isFlyIO();
    const isCloud = isCloudRun();
    const flyInfo = isFly ? getFlyIOInfo() : null;
    const cloudInfo = isCloud ? getCloudRunInfo() : null;
    
    logger.info('Worker process ready', {
      workers: health.workers.map((w) => w.name),
      redis: health.redis.connected ? 'connected' : 'disconnected',
      healthPort,
      platform: isFly ? 'fly.io' : isCloud ? 'cloud-run' : 'local',
      ...(flyInfo || {}),
      ...(cloudInfo || {}),
    });

    if (isFly) {
      console.log(`\n📋 Worker ready on Fly.io (${flyInfo?.region || 'unknown region'})\n`);
      console.log(`   Health endpoint: http://localhost:${healthPort}/health (monitored by Fly.io)`);
      console.log(`   Metrics endpoint: http://localhost:${healthPort}/metrics\n`);
      console.log(`   Machine ID: ${flyInfo?.machineId || 'unknown'}\n`);
    } else if (isCloud) {
      console.log(`\n📋 Worker ready on Cloud Run (${cloudInfo?.service || 'unknown service'})\n`);
      console.log(`   Health endpoint: http://localhost:${healthPort}/health (monitored by Cloud Run)`);
      console.log(`   Metrics endpoint: http://localhost:${healthPort}/metrics\n`);
      console.log(`   Revision: ${cloudInfo?.revision || 'unknown'}\n`);
    } else {
      console.log(`\n📋 Listening for jobs on port ${healthPort}. Press Ctrl+C to stop.\n`);
      console.log(`   Health endpoint: http://localhost:${healthPort}/health`);
      console.log(`   Metrics endpoint: http://localhost:${healthPort}/metrics\n`);
    }

    // Keep process alive - workers will process jobs in the background
    // The event loop stays active due to the BullMQ workers, Redis connection, and HTTP server
  } catch (error) {
    logger.error('Failed to start worker process', {
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
    });
    
    // Clean up health server if it was started
    if (healthServer) {
      await stopHealthServer(healthServer);
    }
    
    process.exit(1);
  }
}

// Start the worker
main();
