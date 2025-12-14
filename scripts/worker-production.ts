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
 *   REDIS_URL     - Redis connection URL (required)
 *   NODE_ENV      - Should be 'production'
 *   LOG_LEVEL     - Log level: debug, info, warn, error (default: info)
 *   HEALTH_PORT   - Port for health HTTP server (default: 8080)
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
  workerHealthService,
  createHealthServer,
  stopHealthServer,
} from '../lib/workers';

const logger = createLogger('main');

/**
 * Validate required environment variables
 */
function validateEnvironment(): void {
  const required = ['REDIS_URL'];
  const missing = required.filter((key) => !process.env[key]);

  if (missing.length > 0) {
    logger.error('Missing required environment variables', { missing });
    process.exit(1);
  }
}

/**
 * Print startup banner
 */
function printBanner(): void {
  console.log(`
╔═══════════════════════════════════════════════════════════╗
║           BullMQ Production Worker                        ║
║           Storybook Weaver                                ║
╚═══════════════════════════════════════════════════════════╝
`);
  logger.info('Starting worker process', {
    nodeVersion: process.version,
    pid: process.pid,
    env: process.env.NODE_ENV || 'development',
  });
}

/**
 * Main entry point
 */
async function main(): Promise<void> {
  printBanner();
  validateEnvironment();

  let healthServer: Server | null = null;

  try {
    // Bootstrap workers using shared module
    const { shutdown } = await bootstrapWorkers({
      redisUrl: process.env.REDIS_URL!,
      processType: 'worker',
      healthLogIntervalMs: 60000, // Log health every minute
    });

    // Start HTTP health server for Fly.io health checks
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
    const health = await workerHealthService.getHealthStatus();
    logger.info('Worker process ready', {
      workers: health.workers.map((w) => w.name),
      redis: health.redis.connected ? 'connected' : 'disconnected',
      healthPort,
    });

    console.log(`\n📋 Listening for jobs on port ${healthPort}. Press Ctrl+C to stop.\n`);
    console.log(`   Health endpoint: http://localhost:${healthPort}/health`);
    console.log(`   Metrics endpoint: http://localhost:${healthPort}/metrics\n`);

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
