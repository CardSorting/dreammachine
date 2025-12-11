/**
 * Unified job state mapper
 * Maps BullMQ states to our JobStatusResponse state type
 * Eliminates duplicate state mapping logic across the codebase
 * 
 * @module lib/queues/core/JobStateMapper
 */

import type { JobStatusResponse } from '../types';

/**
 * BullMQ job state type
 */
type BullMQJobState = 'waiting' | 'active' | 'completed' | 'failed' | 'delayed' | 'paused' | 'prioritized';

/**
 * Map BullMQ job state to our JobStatusResponse state
 * 
 * @param rawState - Raw BullMQ job state
 * @returns Mapped state for JobStatusResponse
 */
export function mapJobState(rawState: BullMQJobState): JobStatusResponse['state'] {
  // "prioritized" maps to "waiting" as it's essentially a waiting job with priority
  if (rawState === 'prioritized') {
    return 'waiting';
  }

  // Map other states directly (they match our type)
  return rawState as JobStatusResponse['state'];
}

/**
 * Check if a job state is terminal (completed or failed)
 * 
 * @param state - Job state
 * @returns True if state is terminal
 */
export function isTerminalState(state: JobStatusResponse['state']): boolean {
  return state === 'completed' || state === 'failed';
}

/**
 * Check if a job state is active (waiting or active)
 * 
 * @param state - Job state
 * @returns True if state is active
 */
export function isActiveState(state: JobStatusResponse['state']): boolean {
  return state === 'waiting' || state === 'active' || state === 'delayed';
}
