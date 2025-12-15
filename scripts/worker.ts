#!/usr/bin/env node

/**
 * Development Worker Script for BullMQ
 * 
 * Run this script separately from your Next.js app to process queue jobs.
 * Uses the same shared bootstrap module as production for consistency.
 * 
 * Usage:
 *   npm run worker
 * 
 * Or with tsx:
 *   tsx scripts/worker.ts
 * 
 * Environment Variables:
 *   REDIS_URL   - Redis connection URL (required)
 *   LOG_LEVEL   - Log level: debug, info, warn, error (default: debug in dev)
 *   HEALTH_PORT - Port for health HTTP server (default: 8080)
 */

// IMPORTANT: Mock 'server-only' before any imports
// The 'server-only' package throws errors when imported outside Next.js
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

import { bootstrapWorkers, getHealthService } from '../lib/workers/bootstrap';
import { setupShutdownHandlers } from '../lib/workers/shutdown';
import { createLogger } from '../lib/workers/logger';
import { createHealthServer, stopHealthServer } from '../lib/workers/http-health';

const logger = createLogger('dev-worker');

async function main(): Promise<void> {
  console.log('🚀 Starting BullMQ development workers...\n');

  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) {
    logger.error('REDIS_URL environment variable is required');
    console.log('\nPlease set REDIS_URL in your .env.local file.');
    process.exit(1);
  }

  try {
    // Bootstrap workers
    const { shutdown } = await bootstrapWorkers({
      redisUrl,
      processType: 'worker',
      healthLogIntervalMs: 0, // Disable periodic logging in dev
    });

    // Start health server (optional in dev)
    const healthPort = parseInt(process.env.HEALTH_PORT ?? '8080', 10);
    const healthServer = createHealthServer({ port: healthPort });

    // Enhanced shutdown
    const enhancedShutdown = async () => {
      await stopHealthServer(healthServer);
      await shutdown();
    };

    // Set up shutdown handlers
    setupShutdownHandlers(enhancedShutdown, true);

    // Log status
    const healthService = getHealthService();
    const health = await healthService.getHealthStatus();
    console.log(`\n✅ Workers started: ${health.workers.map(w => w.name).join(', ')}`);
    console.log(`📋 Health server: http://localhost:${healthPort}/health`);
    console.log('\nPress Ctrl+C to stop.\n');
  } catch (error) {
    logger.error('Failed to start workers', {
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    process.exit(1);
  }
}

main();
