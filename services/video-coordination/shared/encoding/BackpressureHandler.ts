/**
 * Adaptive backpressure handler for encoders
 * Dynamically adjusts wait time based on queue size to prevent memory buildup
 */

/**
 * Backpressure handler for video/audio encoders
 * Prevents memory buildup by managing encoder queue sizes
 */
export class BackpressureHandler {
  private consecutiveBackpressure: number = 0;
  private readonly isTestMode: boolean;

  constructor(isTestMode: boolean = false) {
    this.isTestMode = isTestMode;
  }

  /**
   * Handle backpressure for an encoder
   * @param encoder - Encoder with optional encodeQueueSize property
   */
  async handle(encoder: { encodeQueueSize?: number }): Promise<void> {
    if (this.isTestMode || !encoder.encodeQueueSize) {
      return;
    }

    const queueSize = encoder.encodeQueueSize;
    if (queueSize > 10) {
      // High backpressure - wait longer with exponential backoff
      this.consecutiveBackpressure++;
      const delay = Math.min(50, this.consecutiveBackpressure * 5);
      await new Promise((r) => setTimeout(r, delay));
    } else if (queueSize > 5) {
      // Moderate backpressure - short wait
      this.consecutiveBackpressure = Math.max(0, this.consecutiveBackpressure - 1);
      await new Promise((r) => setTimeout(r, 10));
    } else {
      // No backpressure - reset counter
      this.consecutiveBackpressure = 0;
    }
  }

  /**
   * Reset backpressure counter
   */
  reset(): void {
    this.consecutiveBackpressure = 0;
  }
}
