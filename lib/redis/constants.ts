/**
 * Redis connection constants
 */
export const REDIS_CONSTANTS = {
  /**
   * Default Redis port
   */
  DEFAULT_PORT: 6379,

  /**
   * Default Redis host
   */
  DEFAULT_HOST: 'localhost',

  /**
   * Default worker concurrency
   */
  DEFAULT_WORKER_CONCURRENCY: 5,

  /**
   * Health check interval in milliseconds
   * Increased from 30s to 10 minutes to further reduce Redis command usage
   * Health checks are for monitoring only and don't trigger reconnections
   * Can be overridden via REDIS_HEALTH_CHECK_INTERVAL_MS environment variable
   */
  HEALTH_CHECK_INTERVAL_MS: process.env.REDIS_HEALTH_CHECK_INTERVAL_MS
    ? parseInt(process.env.REDIS_HEALTH_CHECK_INTERVAL_MS, 10)
    : 600000, // 10 minutes (was 5 minutes, originally 30 seconds)

  /**
   * Default connection timeout in milliseconds
   */
  DEFAULT_CONNECT_TIMEOUT_MS: 10000,

  /**
   * Default command timeout in milliseconds
   */
  DEFAULT_COMMAND_TIMEOUT_MS: 5000,

  /**
   * Default wait for ready timeout in milliseconds
   */
  DEFAULT_WAIT_FOR_READY_TIMEOUT_MS: 10000,

  /**
   * Maximum retry delay in milliseconds
   */
  MAX_RETRY_DELAY_MS: 3000,

  /**
   * Retry delay multiplier
   */
  RETRY_DELAY_MULTIPLIER: 50,

  /**
   * Maximum retries per request
   */
  MAX_RETRIES_PER_REQUEST: 3,
} as const;

/**
 * Redis connection error codes that should trigger reconnection
 */
export const RECONNECTABLE_ERROR_CODES = [
  'econnrefused',
  'etimedout',
  'enotfound',
  'econnreset',
  'epipe',
  'ehostunreach',
  'enetunreach',
] as const;

/**
 * Redis protocol schemes
 */
export const REDIS_PROTOCOLS = {
  REDIS: 'redis://',
  REDIS_TLS: 'rediss://',
} as const;
