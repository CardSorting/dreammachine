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
// Check if we're using real encoders (node-webcodecs) - if so, try to use real canvas
let useRealCanvas = false;
let Canvas: any = null;
try {
  require('node-webcodecs');
  // Try to use node-canvas if available for real canvas support
  try {
    Canvas = require('canvas');
    useRealCanvas = true;
  } catch (e) {
    // node-canvas not available, will use mocks
  }
} catch (e) {
  // node-webcodecs not available, use mocks
}

const originalGetContext = HTMLCanvasElement.prototype.getContext;
HTMLCanvasElement.prototype.getContext = function(contextId: string, ...args: any[]) {
  if (contextId === '2d') {
    // If using real canvas (node-canvas), try to get real context
    if (useRealCanvas && Canvas) {
      try {
        const realCanvas = Canvas.createCanvas(this.width || 1080, this.height || 1920);
        const realCtx = realCanvas.getContext('2d');
        if (realCtx) {
          // Override drawImage to handle MockImage objects
          const originalDrawImage = realCtx.drawImage.bind(realCtx);
          realCtx.drawImage = function(img: any, ...args: any[]) {
            // If it's a MockImage with a real image, use that
            if (img && typeof img === 'object' && '_realImage' in img && img._realImage) {
              // Use the real node-canvas Image
              const realImg = img._realImage;
              // node-canvas Image should be loaded synchronously for data URLs
              if (realImg && (realImg.width > 0 || realImg.src)) {
                return originalDrawImage(realImg, ...args);
              }
            }
            // If it's a regular node-canvas Image or other drawable, use it directly
            if (img && (img.width > 0 || img.src)) {
              return originalDrawImage(img, ...args);
            }
            // Fallback: try to draw anyway (node-canvas might handle it)
            return originalDrawImage(img, ...args);
          };
          
          // Make the context think it belongs to the original canvas
          Object.defineProperty(realCtx, 'canvas', { 
            get: () => this,
            configurable: true 
          });
          return realCtx;
        }
      } catch (e) {
        // Fall through to mock
      }
    }
    
    // Default: return mocked context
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
      createLinearGradient: vi.fn().mockReturnValue({
        addColorStop: vi.fn(),
      }),
      createRadialGradient: vi.fn().mockReturnValue({
        addColorStop: vi.fn(),
      }),
    } as any;
  }
  return originalGetContext.call(this, contextId, ...args);
};

// Mock Image loading to automatically trigger onload
// In test mode, trigger synchronously for faster execution
// For real encoders with node-canvas, we need real Image objects
const originalImage = global.Image;
let CanvasImage: any = null;
try {
  if (useRealCanvas) {
    CanvasImage = Canvas?.Image;
  }
} catch (e) {
  // node-canvas not available
}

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
  _realImage: any = null; // For node-canvas (public so drawImage can access it)
  private _loadPromise: Promise<void> | null = null;

  constructor() {
    // If using real canvas, create a real Image from node-canvas
    if (useRealCanvas && CanvasImage) {
      this._realImage = new CanvasImage();
      // Proxy properties to real image
      Object.defineProperty(this, 'width', {
        get: () => this._realImage?.width || 1920,
        set: (val) => { if (this._realImage) this._realImage.width = val; },
      });
      Object.defineProperty(this, 'height', {
        get: () => this._realImage?.height || 1080,
        set: (val) => { if (this._realImage) this._realImage.height = val; },
      });
      Object.defineProperty(this, 'naturalWidth', {
        get: () => this._realImage?.width || 1920,
      });
      Object.defineProperty(this, 'naturalHeight', {
        get: () => this._realImage?.height || 1080,
      });
      Object.defineProperty(this, 'src', {
        get: () => this._realImage?.src || '',
        set: (val) => {
          if (!this._realImage) {
            this._realImage = new CanvasImage();
          }
          
          // For data URLs, node-canvas loads synchronously
          if (val && val.startsWith('data:')) {
            // Set src - node-canvas Image loads data URLs synchronously when src is set
            this._realImage.src = val;
            // The image should be immediately available after setting src
            // Wait a tiny bit to ensure it's loaded
            if (this._realImage.width > 0 && this._realImage.height > 0) {
              this.complete = true;
              // Trigger onload in next tick to match browser behavior
              queueMicrotask(() => {
                if (this.onload) {
                  this.onload.call(this as any, new Event('load') as any);
                }
              });
            } else {
              // If not loaded immediately, wait a bit (shouldn't happen for data URLs)
              setTimeout(() => {
                if (this._realImage.width > 0) {
                  this.complete = true;
                  if (this.onload) {
                    this.onload.call(this as any, new Event('load') as any);
                  }
                }
              }, 1);
            }
          } else {
            // Set src for non-data URLs
            this._realImage.src = val;
            // For non-data URLs, set up handlers
            this._realImage.onload = () => {
              this.complete = true;
              if (this.onload) {
                this.onload.call(this as any, new Event('load') as any);
              }
            };
            this._realImage.onerror = () => {
              if (this.onerror) {
                this.onerror.call(this as any, new Event('error') as any);
              }
            };
          }
        },
      });
    } else {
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

  // For node-canvas, return the real image when drawImage is called
  get realImage() {
    return this._realImage || this;
  }
  
  // Load image using node-canvas's loadImage if available
  async loadImage(src: string): Promise<void> {
    if (useRealCanvas && Canvas?.loadImage && src.startsWith('data:')) {
      try {
        this._loadPromise = Canvas.loadImage(src).then((img: any) => {
          this._realImage = img;
          this.complete = true;
          this.width = img.width;
          this.height = img.height;
          if (this.onload) {
            this.onload.call(this as any, new Event('load') as any);
          }
        }).catch((err: any) => {
          if (this.onerror) {
            this.onerror.call(this as any, new Event('error') as any);
          }
        });
        await this._loadPromise;
      } catch (e) {
        // Fallback to regular Image
        if (CanvasImage) {
          this._realImage = new CanvasImage();
          this._realImage.src = src;
        }
      }
    }
  }
}

// Make MockImage instances appear as HTMLImageElement instances
Object.setPrototypeOf(MockImage.prototype, HTMLImageElement.prototype);
global.Image = MockImage as any;
