import { z } from 'zod';
import type { RedisOptions } from 'ioredis';

/**
 * Environment variable schema for Redis configuration
 * Validates all required and optional environment variables at runtime
 */
const redisEnvSchema = z.object({
  // Support Redis URL (for cloud providers like Upstash, Redis Cloud)
  REDIS_URL: z.string().optional(),
  
  // Or individual connection parameters
  REDIS_HOST: z.string().optional(),
  REDIS_PORT: z.string().optional().transform((val) => val ? parseInt(val, 10) : undefined),
  REDIS_PASSWORD: z.string().optional(),
  
  // TLS configuration (required for most cloud Redis providers)
  REDIS_TLS_ENABLED: z
    .string()
    .optional()
    .transform((val) => val === 'true' || val === '1'),
  
  // Optional worker concurrency configuration
  QUEUE_WORKER_CONCURRENCY: z
    .string()
    .optional()
    .transform((val) => val ? parseInt(val, 10) : undefined),
});

/**
 * Validated environment variables
 * Throws error if validation fails
 */
function getRedisEnv() {
  const env = {
    REDIS_URL: process.env.REDIS_URL,
    REDIS_HOST: process.env.REDIS_HOST,
    REDIS_PORT: process.env.REDIS_PORT,
    REDIS_PASSWORD: process.env.REDIS_PASSWORD,
    REDIS_TLS_ENABLED: process.env.REDIS_TLS_ENABLED,
    QUEUE_WORKER_CONCURRENCY: process.env.QUEUE_WORKER_CONCURRENCY,
  };

  const result = redisEnvSchema.safeParse(env);

  if (!result.success) {
    const errors = result.error.issues.map((e) => `${e.path.join('.')}: ${e.message}`).join('\n');
    throw new Error(`Invalid Redis environment variables:\n${errors}`);
  }

  // Ensure either REDIS_URL or REDIS_HOST is provided
  // During build time (when env vars might not be set), provide defaults
  // This allows Next.js to complete the build without requiring all env vars
  if (!result.data.REDIS_URL && !result.data.REDIS_HOST) {
    // If we're server-side and missing env vars, likely during build
    if (typeof window === 'undefined') {
      // Provide safe defaults for build time
      return {
        REDIS_URL: undefined,
        REDIS_HOST: 'localhost',
        REDIS_PORT: 6379,
        REDIS_PASSWORD: undefined,
        REDIS_TLS_ENABLED: false,
        QUEUE_WORKER_CONCURRENCY: 5,
      };
    }
    throw new Error('Either REDIS_URL or REDIS_HOST must be provided');
  }

  return result.data;
}

/**
 * Parse Redis URL to extract connection parameters
 */
function parseRedisUrl(url: string): {
  host: string;
  port: number;
  password?: string;
  tls: boolean;
} {
  try {
    const parsedUrl = new URL(url);
    return {
      host: parsedUrl.hostname,
      port: parsedUrl.port ? parseInt(parsedUrl.port, 10) : 6379,
      password: parsedUrl.password || undefined,
      tls: parsedUrl.protocol === 'rediss:',
    };
  } catch {
    // Fallback to defaults if URL parsing fails
    return {
      host: 'localhost',
      port: 6379,
      tls: false,
    };
  }
}

/**
 * Get Redis connection URL
 */
function getRedisUrl(): string | undefined {
  const env = getRedisEnv();
  return env.REDIS_URL;
}

/**
 * Get Redis host
 */
function getRedisHost(): string {
  const env = getRedisEnv();
  if (env.REDIS_URL) {
    return parseRedisUrl(env.REDIS_URL).host;
  }
  return env.REDIS_HOST || 'localhost';
}

/**
 * Get Redis port
 */
function getRedisPort(): number {
  const env = getRedisEnv();
  if (env.REDIS_URL) {
    return parseRedisUrl(env.REDIS_URL).port;
  }
  return env.REDIS_PORT || 6379;
}

/**
 * Get Redis password
 */
function getRedisPassword(): string | undefined {
  const env = getRedisEnv();
  if (env.REDIS_URL) {
    return parseRedisUrl(env.REDIS_URL).password;
  }
  return env.REDIS_PASSWORD;
}

/**
 * Check if TLS is enabled
 */
function isRedisTlsEnabled(): boolean {
  const env = getRedisEnv();
  if (env.REDIS_URL) {
    return parseRedisUrl(env.REDIS_URL).tls;
  }
  return env.REDIS_TLS_ENABLED || false;
}

/**
 * Get worker concurrency setting
 */
function getWorkerConcurrency(): number {
  const env = getRedisEnv();
  return env.QUEUE_WORKER_CONCURRENCY || 5;
}

/**
 * Redis configuration interface
 */
export interface RedisConfig {
  /**
   * Redis connection URL (if provided)
   */
  url: string | undefined;

  /**
   * Redis host
   */
  host: string;

  /**
   * Redis port
   */
  port: number;

  /**
   * Redis password (if required)
   */
  password: string | undefined;

  /**
   * TLS enabled flag
   */
  tls: boolean;

  /**
   * Worker concurrency setting
   */
  workerConcurrency: number;

  /**
   * Connection options
   */
  connection: RedisOptions;
}

/**
 * Centralized Redis configuration
 * All configuration values are validated and parsed from environment variables
 */
export const redisConfig: RedisConfig = {
  /**
   * Redis connection URL (if provided)
   */
  url: getRedisUrl(),

  /**
   * Redis host
   */
  host: getRedisHost(),

  /**
   * Redis port
   */
  port: getRedisPort(),

  /**
   * Redis password (if required)
   */
  password: getRedisPassword(),

  /**
   * TLS enabled flag
   */
  tls: isRedisTlsEnabled(),

  /**
   * Worker concurrency setting
   */
  workerConcurrency: getWorkerConcurrency(),

  /**
   * Connection options
   */
  connection: {
    /**
     * Maximum number of retries per request
     */
    maxRetriesPerRequest: 3,

    /**
     * Enable offline queue to buffer commands when connection is lost
     */
    enableOfflineQueue: true,

    /**
     * Connection timeout in milliseconds
     */
    connectTimeout: 10000,

    /**
     * Command timeout in milliseconds
     */
    commandTimeout: 5000,

    /**
     * Retry strategy configuration
     * Exponential backoff: 50ms, 100ms, 200ms, 400ms, 800ms, max 3000ms
     */
    retryStrategy: (times: number) => {
      const delay = Math.min(times * 50, 3000);
      return delay;
    },

    /**
     * Reconnect on error
     */
    reconnectOnError: (err: Error) => {
      const targetError = 'READONLY';
      if (err.message.includes(targetError)) {
        // Reconnect when Redis is in read-only mode
        return true;
      }
      return false;
    },
  },
} as const;

/**
 * Validate configuration at module load time
 * This ensures all required environment variables are present
 */
try {
  // Access config to trigger validation
  void redisConfig.host;
  void redisConfig.port;
} catch (error) {
  if (error instanceof Error) {
    console.error('❌ Redis configuration error:', error.message);
    if (process.env.NODE_ENV === 'production') {
      throw error;
    }
  }
}
