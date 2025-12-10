/**
 * Vitest global setup file
 * Configures mocks and test environment before tests run
 */

import { vi } from 'vitest';
import { setupAllMocks } from './mocks';
import { setupFetchMock, validateTestEnvironment } from './mockValidation';

// Disable Web Workers immediately to prevent hangs in audio processing
// This must be done before any modules that use Workers are imported
if (typeof global.Worker !== 'undefined') {
  delete (global as any).Worker;
}

// Mock environment variables to prevent real API calls
process.env.NEXT_PUBLIC_GEMINI_API_KEY = 'test-gemini-key';
process.env.GEMINI_API_KEY = 'test-gemini-key';
process.env.DEEPGRAM_API_KEY = 'test-deepgram-key';

// Mock Supabase environment variables
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://test.supabase.co';
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key';
process.env.NEXT_PUBLIC_SITE_URL = 'http://localhost:3000';

// Set test environment flag for optimizations
(process.env as any).NODE_ENV = 'test';
process.env.VITEST = 'true';

// Validate test environment
validateTestEnvironment();

// Setup fetch mock to prevent real network calls
setupFetchMock();

// Setup all mocks
setupAllMocks();

// Suppress console warnings/errors in tests unless needed
global.console = {
  ...console,
  warn: vi.fn(),
  error: vi.fn(),
};

// Mock document.fonts.ready
Object.defineProperty(document, 'fonts', {
  value: {
    ready: Promise.resolve(),
  },
  writable: true,
});

// Mock HTMLCanvasElement.getContext
const originalGetContext = HTMLCanvasElement.prototype.getContext;
HTMLCanvasElement.prototype.getContext = function(contextId: string, ...args: any[]) {
  if (contextId === '2d') {
    return {
      canvas: this,
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      font: '',
      textAlign: 'start' as CanvasTextAlign,
      textBaseline: 'alphabetic' as CanvasTextBaseline,
      globalAlpha: 1,
      globalCompositeOperation: 'source-over' as GlobalCompositeOperation,
      save: vi.fn(),
      restore: vi.fn(),
      clearRect: vi.fn(),
      fillRect: vi.fn(),
      strokeRect: vi.fn(),
      beginPath: vi.fn(),
      closePath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      drawImage: vi.fn(),
      fillText: vi.fn(),
      strokeText: vi.fn(),
      measureText: vi.fn().mockReturnValue({ width: 100 }),
      getImageData: vi.fn().mockReturnValue({
        data: new Uint8ClampedArray(4),
        width: 1,
        height: 1,
      }),
      putImageData: vi.fn(),
      setTransform: vi.fn(),
      transform: vi.fn(),
      translate: vi.fn(),
      rotate: vi.fn(),
      scale: vi.fn(),
    } as any;
  }
  return originalGetContext.call(this, contextId, ...args);
};

// Mock Image loading to automatically trigger onload
// In test mode, trigger synchronously for faster execution
const originalImage = global.Image;
class MockImage {
  src: string = '';
  crossOrigin: string | null = null;
  onload: ((this: GlobalEventHandlers, ev: Event) => any) | null = null;
  onerror: ((this: GlobalEventHandlers, ev: Event) => any) | null = null;
  width: number = 1920;
  height: number = 1080;
  complete: boolean = false;
  naturalWidth: number = 1920;
  naturalHeight: number = 1080;

  constructor() {
    // In test mode, trigger onload immediately for fastest execution
    // This ensures image loading is instant in tests
    if (process.env.NODE_ENV === 'test' || process.env.VITEST === 'true') {
      // Mark as complete immediately
      this.complete = true;
      // Trigger onload in next tick but as fast as possible
      // Use queueMicrotask to ensure it happens before any setTimeout
      queueMicrotask(() => {
        if (this.onload) {
          this.onload.call(this as any, new Event('load') as any);
        }
      });
    } else {
      // For non-test environments, use microtask (slower but more realistic)
      Promise.resolve().then(() => {
        this.complete = true;
        if (this.onload) {
          this.onload.call(this as any, new Event('load') as any);
        }
      });
    }
  }
}

// Make MockImage instances appear as HTMLImageElement instances
Object.setPrototypeOf(MockImage.prototype, HTMLImageElement.prototype);
global.Image = MockImage as any;
