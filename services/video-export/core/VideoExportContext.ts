/**
 * Video Export Context
 * Execution context with dependency management, abort signal, and progress tracking
 */

export type ProgressCallback = (percent: number) => void;

/**
 * Execution context for video export
 */
export class VideoExportContext {
  private resources: Array<{ dispose?: () => void; close?: () => void }> = [];
  private abortController: AbortController;
  public readonly signal: AbortSignal;
  public readonly onProgress: ProgressCallback;
  public readonly isTestMode: boolean;

  constructor(onProgress: ProgressCallback, signal?: AbortSignal) {
    this.onProgress = onProgress;
    this.abortController = new AbortController();
    this.signal = signal || this.abortController.signal;
    this.isTestMode = typeof process !== 'undefined' && 
      (process.env.NODE_ENV === 'test' || process.env.VITEST === 'true');
  }

  /**
   * Register a resource for automatic cleanup
   */
  register<T extends { dispose?: () => void; close?: () => void }>(resource: T): T {
    this.resources.push(resource);
    return resource;
  }

  /**
   * Check if operation is aborted
   */
  isAborted(): boolean {
    return this.signal.aborted;
  }

  /**
   * Abort the operation
   */
  abort(): void {
    if (!this.signal.aborted) {
      this.abortController.abort();
    }
  }

  /**
   * Dispose all registered resources
   */
  dispose(): void {
    for (const resource of this.resources) {
      try {
        if (resource.dispose) {
          resource.dispose();
        } else if (resource.close) {
          resource.close();
        }
      } catch (error) {
        console.warn('Error disposing resource:', error);
      }
    }
    this.resources = [];
  }
}
