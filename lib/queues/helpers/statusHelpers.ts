/**
 * Status Helpers
 * Consolidated state mapping and status checking utilities
 * Eliminates duplicate state mapping logic
 * 
 * @module lib/queues/helpers/statusHelpers
 */

import type { JobStatusResponse } from '../types';
import { mapJobState, isTerminalState, isActiveState } from '../core/JobStateMapper';

/**
 * Check if a job is completed
 * 
 * @param status - Job status
 * @returns True if job is completed
 */
export function isJobCompleted(status: JobStatusResponse | null): boolean {
  return status?.state === 'completed' ?? false;
}

/**
 * Check if a job has failed
 * 
 * @param status - Job status
 * @returns True if job has failed
 */
export function isJobFailed(status: JobStatusResponse | null): boolean {
  return status?.state === 'failed' ?? false;
}

/**
 * Check if a job is in progress (waiting or active)
 * 
 * @param status - Job status
 * @returns True if job is in progress
 */
export function isJobInProgress(status: JobStatusResponse | null): boolean {
  if (!status) return false;
  return isActiveState(status.state);
}

/**
 * Check if a job is terminal (completed or failed)
 * 
 * @param status - Job status
 * @returns True if job is terminal
 */
export function isJobTerminal(status: JobStatusResponse | null): boolean {
  if (!status) return false;
  return isTerminalState(status.state);
}

/**
 * Get job progress percentage
 * 
 * @param status - Job status
 * @returns Progress percentage (0-100) or null if not available
 */
export function getJobProgress(status: JobStatusResponse | null): number | null {
  if (!status || !status.progress) return null;
  
  if (typeof status.progress === 'number') {
    return status.progress;
  }
  
  if (typeof status.progress === 'object' && 'progress' in status.progress) {
    return (status.progress as any).progress ?? null;
  }
  
  return null;
}

/**
 * Get job stage/message
 * 
 * @param status - Job status
 * @returns Job stage message or null if not available
 */
export function getJobStage(status: JobStatusResponse | null): string | null {
  if (!status || !status.progress) return null;
  
  if (typeof status.progress === 'object' && 'stage' in status.progress) {
    return (status.progress as any).stage ?? null;
  }
  
  if (typeof status.progress === 'object' && 'message' in status.progress) {
    return (status.progress as any).message ?? null;
  }
  
  return null;
}

/**
 * Format job status for display
 * 
 * @param status - Job status
 * @returns Formatted status string
 */
export function formatJobStatus(status: JobStatusResponse | null): string {
  if (!status) return 'Unknown';
  
  const state = status.state;
  const progress = getJobProgress(status);
  const stage = getJobStage(status);
  
  if (progress !== null) {
    return `${state} (${progress}%)${stage ? ` - ${stage}` : ''}`;
  }
  
  return state;
}
