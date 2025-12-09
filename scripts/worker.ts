#!/usr/bin/env node

/**
 * Standalone worker script for processing BullMQ jobs
 * 
 * Run this script separately from your Next.js app to process queue jobs.
 * 
 * Usage:
 *   npm run worker
 * 
 * Or with tsx:
 *   tsx scripts/worker.ts
 */

import { startStoryWorker } from '../lib/queues/workers';
import { startLifecycle, registerShutdownHandler } from '../lib/queues/lifecycle';

console.log('🚀 Starting BullMQ workers...');

// Start lifecycle manager (sets up signal handlers)
startLifecycle();

// Start the story generation worker
const worker = startStoryWorker();

// Register shutdown handler for the worker
registerShutdownHandler(async () => {
  console.log('Closing worker...');
  await worker.close();
});

console.log('✅ Worker started. Press Ctrl+C to stop.');

// Keep the process alive
// The lifecycle manager will handle graceful shutdown on SIGTERM/SIGINT
