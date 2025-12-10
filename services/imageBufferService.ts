
import { Story } from "../types";
import { generatePageImage, generatePageImagePortrait } from "./geminiService";
import { getCachedResource, writeResource } from "../utils/resourceCache";
import { getStylePromptModifier } from "../data/styles/registry";

/**
 * Manages lazy loading and caching of images for the video renderer.
 * Ensures we don't hold 200+ high-res images in memory at once.
 * Supports both 1:1 (square) and 9:16 (portrait) image formats.
 */
export class ImageBufferService {
  private cache = new Map<number, HTMLImageElement>();
  private pending = new Map<number, Promise<HTMLImageElement | null>>();
  private styleModifier: string;
  private readonly WINDOW_SIZE = 4; // Number of images to look ahead
  private usePortrait: boolean; // Whether to use portrait images for video export

  constructor(private story: Story, usePortrait: boolean = true) {
    this.styleModifier = getStylePromptModifier(story.styleId);
    this.usePortrait = usePortrait;
  }

  /**
   * Retrieves an image for a specific page index.
   * Automatically triggers prefetching for subsequent pages.
   */
  async getImage(index: number): Promise<HTMLImageElement | null> {
    // 1. Cleanup old images to free memory
    this.cleanup(index);

    // 2. Prefetch upcoming images
    this.prefetch(index);

    // 3. Get current image
    return this.load(index);
  }

  private async load(index: number): Promise<HTMLImageElement | null> {
    if (index < 0 || index >= this.story.pages.length) return null;

    // Check memory cache
    if (this.cache.has(index)) {
      return this.cache.get(index)!;
    }

    // Check pending requests
    if (this.pending.has(index)) {
      return this.pending.get(index)!;
    }

    // Start loading
    const promise = this.loadImageInternal(index);
    this.pending.set(index, promise);
    
    try {
      const result = await promise;
      if (result) {
        this.cache.set(index, result);
      }
      return result;
    } finally {
      this.pending.delete(index);
    }
  }

  private async loadImageInternal(index: number): Promise<HTMLImageElement | null> {
    const page = this.story.pages[index];
    
    // For video export, prefer portrait images (9:16), fallback to square (1:1)
    // For UI display, use square images (1:1)
    let imageData: string | undefined;
    let cacheKey: string;
    
    if (this.usePortrait) {
      // Prefer portrait image for video export
      imageData = page.imageDataPortrait;
      cacheKey = `img-portrait-${index}-${page.imagePrompt.substring(0, 32)}`;
      
      // If portrait not available, fallback to square
      if (!imageData) {
        imageData = page.imageData;
        cacheKey = `img-${index}-${page.imagePrompt.substring(0, 32)}`;
      }
    } else {
      // Use square image for UI
      imageData = page.imageData;
      cacheKey = `img-${index}-${page.imagePrompt.substring(0, 32)}`;
    }

    // If data is missing in the story object, check global cache or generate
    if (!imageData) {
      imageData = getCachedResource(cacheKey);

      if (!imageData) {
        try {
          // On-demand generation
          if (this.usePortrait && !page.imageDataPortrait) {
            // Generate portrait image for video export
            imageData = await generatePageImagePortrait(page.imagePrompt, this.styleModifier);
            writeResource(cacheKey, imageData);
            page.imageDataPortrait = imageData; // Update story ref
          } else {
            // Generate square image for UI
            imageData = await generatePageImage(page.imagePrompt, this.styleModifier);
            writeResource(cacheKey, imageData);
            page.imageData = imageData; // Update story ref
          }
        } catch (e) {
          console.error(`Failed to generate image for page ${index}`, e);
          return null;
        }
      }
    }

    if (!imageData) return null;

    // In test mode, return image instantly (Image mock already handles this, but we can optimize)
    const isTestMode = typeof process !== 'undefined' && 
      (process.env.NODE_ENV === 'test' || process.env.VITEST === 'true');
    
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        // For node-canvas, ensure image is fully loaded before resolving
        // Check if it's a real image with actual dimensions
        if (img.width > 0 && img.height > 0) {
          resolve(img);
        } else {
          // Wait a bit more for image to load
          setTimeout(() => {
            resolve(img);
          }, 10);
        }
      };
      img.onerror = () => resolve(null);
      img.src = `data:image/png;base64,${imageData}`;
      // In test mode, Image mock triggers onload immediately via Promise.resolve().then()
      // This is already optimized, but we rely on the mock to handle it
    });
  }

  private prefetch(currentIndex: number) {
    for (let i = 1; i <= this.WINDOW_SIZE; i++) {
      const nextIndex = currentIndex + i;
      if (nextIndex < this.story.pages.length) {
        // Trigger load but don't await
        if (!this.cache.has(nextIndex) && !this.pending.has(nextIndex)) {
            this.load(nextIndex).catch(() => {});
        }
      }
    }
  }

  private cleanup(currentIndex: number) {
    for (const key of this.cache.keys()) {
      // Keep a small buffer behind the current index (e.g., for crossfades or rapid reverses)
      // Remove anything older than index - 2 or further ahead than index + WINDOW + 2
      if (key < currentIndex - 2 || key > currentIndex + this.WINDOW_SIZE + 2) {
        this.cache.delete(key);
      }
    }
  }
}
