/**
 * Progress Adapter
 * Adapters for converting between different progress callback types
 */

import type { UnifiedProgressCallback } from '../interfaces/IProgressManager';
import type { UnifiedProgressManager } from './UnifiedProgressManager';

/**
 * Adapter for ProgressManager-style callbacks (0-100)
 */
export function createProgressAdapter(
  manager: UnifiedProgressManager,
  startPercent: number = 0,
  endPercent: number = 100
): UnifiedProgressCallback {
  return (progress: number) => {
    // Normalize 0-100 to 0-1
    const normalized = progress / 100;
    manager.update(normalized);
  };
}

/**
 * Adapter for batch progress (completed/total)
 */
export function createBatchProgressAdapter(
  manager: UnifiedProgressManager,
  total: number
): (completed: number) => void {
  return (completed: number) => {
    const progress = completed / total;
    manager.update(progress);
  };
}

/**
 * Adapter for item-based progress
 */
export function createItemProgressAdapter<T>(
  manager: UnifiedProgressManager,
  total: number,
  onItemComplete?: (index: number, result: T) => void
): (index: number, result: T) => void {
  return (index: number, result: T) => {
    onItemComplete?.(index, result);
    const progress = (index + 1) / total;
    manager.update(progress);
  };
}
