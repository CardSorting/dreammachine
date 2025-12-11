/**
 * Video Export Timing Utilities
 * Utilities for timestamp and timing calculations
 */

/**
 * Calculate timestamp in microseconds from frame index and FPS
 */
export function calculateTimestamp(frameIndex: number, fps: number): number {
  const timeInSeconds = frameIndex / fps;
  return timeInSeconds * 1_000_000; // Convert to microseconds
}

/**
 * Calculate frame index from time in seconds and FPS
 */
export function calculateFrameIndex(timeInSeconds: number, fps: number): number {
  return Math.floor(timeInSeconds * fps);
}

/**
 * Calculate total frames from duration and FPS
 */
export function calculateTotalFrames(duration: number, fps: number, maxFrames?: number): number {
  const totalFrames = Math.ceil(duration * fps);
  return maxFrames ? Math.min(totalFrames, maxFrames) : totalFrames;
}

/**
 * Convert microseconds to seconds
 */
export function microsecondsToSeconds(microseconds: number): number {
  return microseconds / 1_000_000;
}

/**
 * Convert seconds to microseconds
 */
export function secondsToMicroseconds(seconds: number): number {
  return seconds * 1_000_000;
}
