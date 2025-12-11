/**
 * Rate Limiter for Replicate API
 * Implements token bucket algorithm with adaptive rate limiting
 * Prevents rate limit errors (429) by throttling requests
 * 
 * Replicate API Limits:
 * - 600 requests per minute for predictions
 * - ~10 requests per second (with burst allowance)
 */

export interface RateLimitConfig {
  /** Maximum requests per minute */
  requestsPerMinute: number;
  /** Maximum concurrent requests */
  maxConcurrent: number;
  /** Initial retry delay in milliseconds */
  initialRetryDelay: number;
  /** Maximum retry delay in milliseconds */
  maxRetryDelay: number;
  /** Backoff multiplier */
  backoffMultiplier: number;
}

export interface RateLimitStats {
  requestsInLastMinute: number;
  concurrentRequests: number;
  rateLimitHits: number;
  lastRateLimitTime: number | null;
  averageResponseTime: number;
}

const DEFAULT_CONFIG: RateLimitConfig = {
  requestsPerMinute: 50, // Conservative: 600/min = 10/sec, we use 50/min = ~0.83/sec for safety
  maxConcurrent: 3, // Start conservative, will adapt
  initialRetryDelay: 1000, // 1 second
  maxRetryDelay: 30000, // 30 seconds
  backoffMultiplier: 2,
};

/**
 * Rate limiter using token bucket algorithm
 */
export class RateLimiter {
  private config: RateLimitConfig;
  private tokens: number;
  private lastRefill: number;
  private requestQueue: Array<{
    resolve: () => void;
    reject: (error: Error) => void;
    timestamp: number;
  }> = [];
  private processingQueue = false;
  private concurrentRequests = 0;
  private rateLimitHits = 0;
  private lastRateLimitTime: number | null = null;
  private responseTimes: number[] = [];
  private requestTimestamps: number[] = [];

  constructor(config: Partial<RateLimitConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.tokens = this.config.requestsPerMinute;
    this.lastRefill = Date.now();
  }

  /**
   * Refill tokens based on time elapsed
   */
  private refillTokens(): void {
    const now = Date.now();
    const elapsed = (now - this.lastRefill) / 1000 / 60; // Convert to minutes
    const tokensToAdd = elapsed * this.config.requestsPerMinute;
    
    this.tokens = Math.min(
      this.config.requestsPerMinute,
      this.tokens + tokensToAdd
    );
    
    this.lastRefill = now;
    
    // Clean up old request timestamps (keep only last minute)
    const oneMinuteAgo = now - 60000;
    this.requestTimestamps = this.requestTimestamps.filter(ts => ts > oneMinuteAgo);
  }

  /**
   * Wait for a token to become available
   */
  async acquireToken(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.refillTokens();
      
      // If we have tokens and under concurrent limit, proceed immediately
      if (this.tokens >= 1 && this.concurrentRequests < this.config.maxConcurrent) {
        this.tokens--;
        this.concurrentRequests++;
        this.requestTimestamps.push(Date.now());
        resolve();
        return;
      }
      
      // Otherwise, queue the request
      this.requestQueue.push({
        resolve,
        reject,
        timestamp: Date.now(),
      });
      
      // Start processing queue if not already processing
      if (!this.processingQueue) {
        this.processQueue();
      }
    });
  }

  /**
   * Process queued requests
   */
  private async processQueue(): Promise<void> {
    this.processingQueue = true;
    
    while (this.requestQueue.length > 0) {
      this.refillTokens();
      
      // Check if we can process more requests
      if (this.tokens >= 1 && this.concurrentRequests < this.config.maxConcurrent) {
        const request = this.requestQueue.shift();
        if (request) {
          // Check if request hasn't timed out (5 minute max wait)
          if (Date.now() - request.timestamp < 300000) {
            this.tokens--;
            this.concurrentRequests++;
            this.requestTimestamps.push(Date.now());
            request.resolve();
          } else {
            request.reject(new Error('Rate limit queue timeout'));
          }
        }
      } else {
        // Wait a bit before checking again
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }
    
    this.processingQueue = false;
  }

  /**
   * Release a token after request completes
   */
  releaseToken(responseTime?: number): void {
    this.concurrentRequests = Math.max(0, this.concurrentRequests - 1);
    
    if (responseTime !== undefined) {
      this.responseTimes.push(responseTime);
      // Keep only last 100 response times
      if (this.responseTimes.length > 100) {
        this.responseTimes.shift();
      }
    }
    
    // Continue processing queue
    if (this.requestQueue.length > 0 && !this.processingQueue) {
      this.processQueue();
    }
  }

  /**
   * Handle rate limit error - increase backoff and reduce concurrency
   */
  handleRateLimitError(): void {
    this.rateLimitHits++;
    this.lastRateLimitTime = Date.now();
    
    // Reduce max concurrent requests temporarily
    this.config.maxConcurrent = Math.max(1, this.config.maxConcurrent - 1);
    
    // Reduce tokens temporarily (more conservative)
    this.tokens = Math.max(0, this.tokens - 5);
    
    console.warn(
      `⚠️  Rate limit hit (${this.rateLimitHits} total). ` +
      `Reduced concurrency to ${this.config.maxConcurrent}. ` +
      `Will recover gradually.`
    );
  }

  /**
   * Gradually recover from rate limit
   */
  recoverFromRateLimit(): void {
    if (this.lastRateLimitTime === null) return;
    
    const timeSinceLastRateLimit = Date.now() - this.lastRateLimitTime;
    const recoveryTime = 60000; // 1 minute recovery period
    
    if (timeSinceLastRateLimit > recoveryTime) {
      // Gradually increase concurrency back up
      if (this.config.maxConcurrent < DEFAULT_CONFIG.maxConcurrent) {
        this.config.maxConcurrent = Math.min(
          DEFAULT_CONFIG.maxConcurrent,
          this.config.maxConcurrent + 1
        );
        console.log(`📈 Rate limit recovery: increased concurrency to ${this.config.maxConcurrent}`);
      }
      
      // Reset rate limit tracking if fully recovered
      if (this.config.maxConcurrent >= DEFAULT_CONFIG.maxConcurrent) {
        this.lastRateLimitTime = null;
      }
    }
  }

  /**
   * Calculate exponential backoff delay
   */
  calculateBackoffDelay(retryCount: number): number {
    const delay = Math.min(
      this.config.maxRetryDelay,
      this.config.initialRetryDelay * Math.pow(this.config.backoffMultiplier, retryCount)
    );
    return delay;
  }

  /**
   * Get current statistics
   */
  getStats(): RateLimitStats {
    const now = Date.now();
    const oneMinuteAgo = now - 60000;
    const requestsInLastMinute = this.requestTimestamps.filter(
      ts => ts > oneMinuteAgo
    ).length;
    
    const averageResponseTime = this.responseTimes.length > 0
      ? this.responseTimes.reduce((a, b) => a + b, 0) / this.responseTimes.length
      : 0;
    
    return {
      requestsInLastMinute,
      concurrentRequests: this.concurrentRequests,
      rateLimitHits: this.rateLimitHits,
      lastRateLimitTime: this.lastRateLimitTime,
      averageResponseTime,
    };
  }

  /**
   * Reset rate limiter state
   */
  reset(): void {
    this.tokens = this.config.requestsPerMinute;
    this.lastRefill = Date.now();
    this.requestQueue = [];
    this.concurrentRequests = 0;
    this.requestTimestamps = [];
    this.responseTimes = [];
  }

  /**
   * Update configuration (for adaptive rate limiting)
   */
  updateConfig(updates: Partial<RateLimitConfig>): void {
    this.config = { ...this.config, ...updates };
  }
}
