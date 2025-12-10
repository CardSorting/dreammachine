/**
 * Shared test utilities and helpers
 */

import { vi, expect } from 'vitest';

/**
 * Wait for a promise to resolve or reject
 */
export function waitFor(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Create a mock AbortSignal
 */
export function createMockAbortSignal(aborted: boolean = false): AbortSignal {
  const controller = new AbortController();
  if (aborted) {
    controller.abort();
  }
  return controller.signal;
}

/**
 * Create a mock audio buffer
 */
export function createMockAudioBuffer(
  duration: number = 5.0,
  sampleRate: number = 44100,
  numberOfChannels: number = 2
): AudioBuffer {
  const length = Math.floor(duration * sampleRate);
  const buffer = new AudioBuffer({
    length,
    sampleRate,
    numberOfChannels,
  });

  // Fill with mock data
  for (let channel = 0; channel < numberOfChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < length; i++) {
      channelData[i] = Math.sin((2 * Math.PI * 440 * i) / sampleRate) * 0.1;
    }
  }

  return buffer;
}

/**
 * Create a mock video blob
 */
export function createMockVideoBlob(size: number = 1024): Blob {
  return new Blob(['mock video data'.repeat(size)], { type: 'video/mp4' });
}

/**
 * Create a mock image element
 */
export function createMockImageElement(
  src: string = 'https://test.com/image.png'
): HTMLImageElement {
  const img = document.createElement('img');
  img.src = src;
  img.width = 1920;
  img.height = 1080;
  return img;
}

/**
 * Mock canvas context
 */
export function createMockCanvasContext(): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  
  // Mock common canvas methods
  vi.spyOn(ctx, 'drawImage').mockImplementation(() => {});
  vi.spyOn(ctx, 'fillRect').mockImplementation(() => {});
  vi.spyOn(ctx, 'fillText').mockImplementation(() => {});
  vi.spyOn(ctx, 'clearRect').mockImplementation(() => {});
  vi.spyOn(ctx, 'save').mockImplementation(() => {});
  vi.spyOn(ctx, 'restore').mockImplementation(() => {});
  vi.spyOn(ctx, 'translate').mockImplementation(() => {});
  vi.spyOn(ctx, 'scale').mockImplementation(() => {});
  
  return ctx;
}

/**
 * Verify that a function was called with specific arguments
 */
export function expectCalledWith(mockFn: any, ...args: any[]) {
  expect(mockFn).toHaveBeenCalledWith(...args);
}

/**
 * Verify that a function was NOT called
 */
export function expectNotCalled(mockFn: any) {
  expect(mockFn).not.toHaveBeenCalled();
}
