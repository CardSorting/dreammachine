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
  p50ResponseTime: number;
  p95ResponseTime: number;
  successRate: number;
}

const DEFAULT_CONFIG: RateLimitConfig = {
  requestsPerMinute: 200, // Increased from 50: 600/min limit, we use 200/min = ~3.3/sec for better performance
  maxConcurrent: 6, // Increased from 3: allows more parallel requests for better throughput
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
  private successCount = 0;
  private failureCount = 0;
  private readonly ADAPTIVE_WINDOW_SIZE = 50; // Number of recent requests to consider for adaptation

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
  releaseToken(responseTime?: number, success: boolean = true): void {
    this.concurrentRequests = Math.max(0, this.concurrentRequests - 1);
    
    if (responseTime !== undefined) {
      this.responseTimes.push(responseTime);
      // Keep only recent response times for adaptive adjustment
      if (this.responseTimes.length > this.ADAPTIVE_WINDOW_SIZE) {
        this.responseTimes.shift();
      }
    }

    // Track success/failure for adaptive rate limiting
    if (success) {
      this.successCount++;
    } else {
      this.failureCount++;
    }
    
    // Keep success/failure counts within window
    const totalRequests = this.successCount + this.failureCount;
    if (totalRequests > this.ADAPTIVE_WINDOW_SIZE) {
      // Remove oldest entries proportionally
      const excess = totalRequests - this.ADAPTIVE_WINDOW_SIZE;
      const successRatio = this.successCount / totalRequests;
      this.successCount = Math.max(0, this.successCount - Math.floor(excess * successRatio));
      this.failureCount = Math.max(0, this.failureCount - Math.floor(excess * (1 - successRatio)));
    }
    
    // Adaptive rate adjustment based on performance
    this.adaptRateLimits();
    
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
    this.failureCount++;
    
    // Reduce max concurrent requests temporarily (more aggressive reduction)
    this.config.maxConcurrent = Math.max(1, this.config.maxConcurrent - 2);
    
    // Reduce rate limit temporarily (more conservative)
    const originalRate = DEFAULT_CONFIG.requestsPerMinute;
    this.config.requestsPerMinute = Math.max(
      originalRate * 0.5, // Reduce to 50% of original
      this.config.requestsPerMinute * 0.7 // Or 70% of current, whichever is higher
    );
    
    // Reduce tokens temporarily (more conservative)
    this.tokens = Math.max(0, this.tokens - 10);
    
    console.warn(
      `⚠️  Rate limit hit (${this.rateLimitHits} total). ` +
      `Reduced concurrency to ${this.config.maxConcurrent}, ` +
      `rate to ${this.config.requestsPerMinute.toFixed(0)}/min. ` +
      `Will recover gradually.`
    );
  }

  /**
   * Adapt rate limits based on performance metrics
   */
  private adaptRateLimits(): void {
    if (this.responseTimes.length < 10) {
      return; // Need enough data points
    }

    const sortedTimes = [...this.responseTimes].sort((a, b) => a - b);
    const p50 = sortedTimes[Math.floor(sortedTimes.length * 0.5)];
    const p95 = sortedTimes[Math.floor(sortedTimes.length * 0.95)];
    const avg = this.responseTimes.reduce((a, b) => a + b, 0) / this.responseTimes.length;
    
    const totalRequests = this.successCount + this.failureCount;
    const successRate = totalRequests > 0 ? this.successCount / totalRequests : 1.0;

    // If performance is good (fast response times, high success rate), increase limits
    if (p95 < 2000 && successRate > 0.95 && this.config.maxConcurrent < DEFAULT_CONFIG.maxConcurrent) {
      // Gradually increase concurrency
      this.config.maxConcurrent = Math.min(
        DEFAULT_CONFIG.maxConcurrent,
        this.config.maxConcurrent + 1
      );
    }
    
    // If performance is poor (slow response times, low success rate), decrease limits
    if ((p95 > 5000 || successRate < 0.8) && this.config.maxConcurrent > 1) {
      this.config.maxConcurrent = Math.max(1, this.config.maxConcurrent - 1);
    }

    // Adjust rate limit based on response times
    if (avg < 1500 && this.config.requestsPerMinute < DEFAULT_CONFIG.requestsPerMinute) {
      // Fast responses - can increase rate
      this.config.requestsPerMinute = Math.min(
        DEFAULT_CONFIG.requestsPerMinute,
        this.config.requestsPerMinute + 10
      );
    } else if (avg > 3000 && this.config.requestsPerMinute > DEFAULT_CONFIG.requestsPerMinute * 0.5) {
      // Slow responses - decrease rate
      this.config.requestsPerMinute = Math.max(
        DEFAULT_CONFIG.requestsPerMinute * 0.5,
        this.config.requestsPerMinute - 10
      );
    }
  }

  /**
   * Gradually recover from rate limit
   */
  recoverFromRateLimit(): void {
    if (this.lastRateLimitTime === null) return;
    
    const timeSinceLastRateLimit = Date.now() - this.lastRateLimitTime;
    const recoveryTime = 30000; // 30 second recovery period (faster than before)
    
    if (timeSinceLastRateLimit > recoveryTime) {
      // Gradually increase concurrency back up (faster recovery)
      if (this.config.maxConcurrent < DEFAULT_CONFIG.maxConcurrent) {
        this.config.maxConcurrent = Math.min(
          DEFAULT_CONFIG.maxConcurrent,
          this.config.maxConcurrent + 2 // Increase by 2 for faster recovery
        );
        console.log(`📈 Rate limit recovery: increased concurrency to ${this.config.maxConcurrent}`);
      }
      
      // Gradually increase rate limit back up
      if (this.config.requestsPerMinute < DEFAULT_CONFIG.requestsPerMinute) {
        this.config.requestsPerMinute = Math.min(
          DEFAULT_CONFIG.requestsPerMinute,
          this.config.requestsPerMinute + 20 // Increase by 20/min for faster recovery
        );
      }
      
      // Reset rate limit tracking if fully recovered
      if (this.config.maxConcurrent >= DEFAULT_CONFIG.maxConcurrent && 
          this.config.requestsPerMinute >= DEFAULT_CONFIG.requestsPerMinute) {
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

    // Calculate percentiles
    let p50ResponseTime = 0;
    let p95ResponseTime = 0;
    if (this.responseTimes.length > 0) {
      const sortedTimes = [...this.responseTimes].sort((a, b) => a - b);
      p50ResponseTime = sortedTimes[Math.floor(sortedTimes.length * 0.5)] || 0;
      p95ResponseTime = sortedTimes[Math.floor(sortedTimes.length * 0.95)] || 0;
    }

    // Calculate success rate
    const totalRequests = this.successCount + this.failureCount;
    const successRate = totalRequests > 0 ? this.successCount / totalRequests : 1.0;
    
    return {
      requestsInLastMinute,
      concurrentRequests: this.concurrentRequests,
      rateLimitHits: this.rateLimitHits,
      lastRateLimitTime: this.lastRateLimitTime,
      averageResponseTime,
      p50ResponseTime,
      p95ResponseTime,
      successRate,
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
