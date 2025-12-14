/**
 * Rendering State Tracker
 * Tracks active rendering state to protect images during video export
 * 
 * @module services/imageBufferService/RenderingStateTracker
 */

import { createLogger } from '../shared/logging';

const logger = createLogger('RenderingStateTracker');

/**
 * Tracks the current rendering state and active rendering window
 */
export class RenderingStateTracker {
  private isRendering = false;
  private currentPageIndex: number = -1;
  private maxPageIndex: number = -1;
  private renderingStartTime: number = 0;
  private readonly protectedWindow: Set<number> = new Set();

  /**
   * Start tracking rendering state
   */
  startRendering(totalPages: number): void {
    this.isRendering = true;
    this.maxPageIndex = totalPages - 1;
    this.currentPageIndex = -1;
    this.renderingStartTime = performance.now();
    this.protectedWindow.clear();
    logger.debug('Rendering started', { totalPages });
  }

  /**
   * Update current page being rendered
   */
  updateCurrentPage(pageIndex: number): void {
    if (!this.isRendering) return;
    
    this.currentPageIndex = pageIndex;
    
    // Update protected window: keep current page and nearby pages
    this.protectedWindow.clear();
    const lookback = 2;
    const lookahead = 3;
    
    for (let i = Math.max(0, pageIndex - lookback); 
         i <= Math.min(this.maxPageIndex, pageIndex + lookahead); 
         i++) {
      this.protectedWindow.add(i);
    }
  }

  /**
   * Check if a page index is in the protected rendering window
   */
  isProtected(pageIndex: number): boolean {
    if (!this.isRendering) return false;
    return this.protectedWindow.has(pageIndex);
  }

  /**
   * Get the current rendering window (pages that should be protected)
   */
  getProtectedWindow(): ReadonlySet<number> {
    return this.protectedWindow;
  }

  /**
   * Check if we're actively rendering
   */
  getIsRendering(): boolean {
    return this.isRendering;
  }

  /**
   * Get current page index
   */
  getCurrentPageIndex(): number {
    return this.currentPageIndex;
  }

  /**
   * Get rendering progress (0-1)
   */
  getProgress(): number {
    if (!this.isRendering || this.maxPageIndex < 0) return 0;
    if (this.currentPageIndex < 0) return 0;
    return Math.min(1, (this.currentPageIndex + 1) / (this.maxPageIndex + 1));
  }

  /**
   * Stop tracking rendering state
   */
  stopRendering(): void {
    const duration = this.isRendering 
      ? performance.now() - this.renderingStartTime 
      : 0;
    
    this.isRendering = false;
    this.currentPageIndex = -1;
    this.maxPageIndex = -1;
    this.protectedWindow.clear();
    
    logger.debug('Rendering stopped', { duration: Math.round(duration) });
  }

  /**
   * Reset tracker state
   */
  reset(): void {
    this.stopRendering();
  }
}

/**
 * Global rendering state tracker instance
 */
let globalTracker: RenderingStateTracker | null = null;

/**
 * Get the global rendering state tracker
 */
export function getRenderingStateTracker(): RenderingStateTracker {
  if (!globalTracker) {
    globalTracker = new RenderingStateTracker();
  }
  return globalTracker;
}

/**
 * Reset the global tracker (for testing/cleanup)
 */
export function resetRenderingStateTracker(): void {
  if (globalTracker) {
    globalTracker.reset();
  }
  globalTracker = null;
}
