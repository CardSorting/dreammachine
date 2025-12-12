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

import { startImageGenerationWorker, startStoryGenerationWorker, startWordTimingWorker } from '../lib/queues/workers';
import { startLifecycle, registerShutdownHandler } from '../lib/queues/lifecycle';

console.log('🚀 Starting BullMQ workers...');

// Start lifecycle manager (sets up signal handlers)
startLifecycle();

// Start the image generation worker
const imageWorker = startImageGenerationWorker();

// Start the story generation worker
const storyWorker = startStoryGenerationWorker();

// Start the word timing worker
const wordTimingWorker = startWordTimingWorker();

// Register shutdown handlers for the workers
registerShutdownHandler(async () => {
  console.log('Closing workers...');
  await Promise.all([
    imageWorker.close(),
    storyWorker.close(),
    wordTimingWorker.close(),
  ]);
});

console.log('✅ Workers started. Press Ctrl+C to stop.');

// Keep the process alive
// The lifecycle manager will handle graceful shutdown on SIGTERM/SIGINT
