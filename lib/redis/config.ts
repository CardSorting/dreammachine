import { z } from 'zod';
import type { RedisOptions } from 'ioredis';
import type { RedisConfig, RedisEnv, ParsedRedisUrl } from './types';
import { REDIS_CONSTANTS } from './constants';
import { parseRedisUrl, isTlsUrl, createTlsConfig, isCloudProviderRequiringTls } from './utils';
import { shouldReconnectOnError } from './errors';

/**
 * Environment variable schema for Redis configuration
 */
const redisEnvSchema = z.object({
  REDIS_URL: z.string().optional(),
  REDIS_HOST: z.string().optional(),
  REDIS_PORT: z.string().optional().transform((val) => val ? parseInt(val, 10) : undefined),
  REDIS_PASSWORD: z.string().optional(),
  REDIS_TLS_ENABLED: z
    .string()
    .optional()
    .transform((val) => val === 'true' || val === '1'),
  QUEUE_WORKER_CONCURRENCY: z
    .string()
    .optional()
    .transform((val) => val ? parseInt(val, 10) : undefined),
});

/**
 * Cached environment variables (computed once)
 */
let cachedEnv: RedisEnv | null = null;
let cachedParsedUrl: ParsedRedisUrl | null = null;

/**
 * Get and validate Redis environment variables
 * Results are cached to avoid repeated parsing
 */
function getRedisEnv(): RedisEnv {
  if (cachedEnv) {
    return cachedEnv;
  }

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
    const errors = result.error.issues
      .map((e) => `${e.path.join('.')}: ${e.message}`)
      .join('\n');
    throw new Error(`Invalid Redis environment variables:\n${errors}`);
  }

  // Ensure either REDIS_URL or REDIS_HOST is provided
  // During build time (when env vars might not be set), provide defaults
  if (!result.data.REDIS_URL && !result.data.REDIS_HOST) {
    if (typeof window === 'undefined') {
      // Provide safe defaults for build time
      cachedEnv = {
        REDIS_URL: undefined,
        REDIS_HOST: REDIS_CONSTANTS.DEFAULT_HOST,
        REDIS_PORT: REDIS_CONSTANTS.DEFAULT_PORT,
        REDIS_PASSWORD: undefined,
        REDIS_TLS_ENABLED: false,
        QUEUE_WORKER_CONCURRENCY: REDIS_CONSTANTS.DEFAULT_WORKER_CONCURRENCY,
      };
      return cachedEnv;
    }
    throw new Error('Either REDIS_URL or REDIS_HOST must be provided');
  }

  cachedEnv = result.data;
  return cachedEnv;
}

/**
 * Get parsed Redis URL (cached)
 */
function getParsedRedisUrl(): ParsedRedisUrl | null {
  const env = getRedisEnv();
  if (!env.REDIS_URL) {
    return null;
  }

  if (cachedParsedUrl) {
    return cachedParsedUrl;
  }

  cachedParsedUrl = parseRedisUrl(env.REDIS_URL);
  return cachedParsedUrl;
}

/**
 * Build Redis configuration from environment variables
 */
function buildRedisConfig(): RedisConfig {
  const env = getRedisEnv();
  const parsedUrl = getParsedRedisUrl();

  // Determine connection parameters
  const url = env.REDIS_URL;
  const host = parsedUrl?.host ?? env.REDIS_HOST ?? REDIS_CONSTANTS.DEFAULT_HOST;
  const port = parsedUrl?.port ?? env.REDIS_PORT ?? REDIS_CONSTANTS.DEFAULT_PORT;
  const password = parsedUrl?.password ?? env.REDIS_PASSWORD;
  
  // Determine TLS: prioritize URL scheme (rediss://) over env var
  // If URL has rediss://, use TLS. If URL has redis://, don't use TLS.
  // Only use env var if no URL is provided or URL doesn't specify TLS
  const tlsFromUrl = parsedUrl?.tls ?? false;
  const tlsFromEnv = env.REDIS_TLS_ENABLED ?? false;
  // If URL is provided, use TLS from URL. Otherwise, use env var.
  let tls = url ? tlsFromUrl : tlsFromEnv;
  
  // Special handling for cloud providers: they often require TLS even with redis:// URLs
  // Check if this is a known cloud provider that requires TLS
  if (url && !tlsFromUrl && isCloudProviderRequiringTls(host)) {
    console.log(`🔒 Detected cloud Redis provider (${host}), enabling TLS even though URL uses redis://`);
    tls = true;
  }
  
  // Safety check: localhost Redis typically doesn't use SSL
  // If someone accidentally enabled TLS for localhost, disable it
  const isLocalhost = host === 'localhost' || host === '127.0.0.1' || host === '::1';
  if (isLocalhost && tls && !url) {
    // Only override if not using URL (URL scheme takes precedence)
    console.warn(`⚠️ TLS disabled for localhost Redis connection. Local Redis typically doesn't use SSL.`);
    tls = false;
  }

  const workerConcurrency = env.QUEUE_WORKER_CONCURRENCY ?? REDIS_CONSTANTS.DEFAULT_WORKER_CONCURRENCY;

  // Build connection options
  const connection: RedisOptions = {
    maxRetriesPerRequest: REDIS_CONSTANTS.MAX_RETRIES_PER_REQUEST,
    enableOfflineQueue: true,
    connectTimeout: REDIS_CONSTANTS.DEFAULT_CONNECT_TIMEOUT_MS,
    commandTimeout: REDIS_CONSTANTS.DEFAULT_COMMAND_TIMEOUT_MS,
    retryStrategy: (times: number) => {
      const delay = Math.min(
        times * REDIS_CONSTANTS.RETRY_DELAY_MULTIPLIER,
        REDIS_CONSTANTS.MAX_RETRY_DELAY_MS
      );
      return delay;
    },
    reconnectOnError: shouldReconnectOnError,
  };

  return {
    url,
    host,
    port,
    password,
    tls,
    workerConcurrency,
    connection,
  };
}

/**
 * Centralized Redis configuration
 * All configuration values are validated and parsed from environment variables
 */
export const redisConfig: RedisConfig = buildRedisConfig();

/**
 * Create Redis connection options from config
 * Handles URL-based and parameter-based connections with proper TLS handling
 */
export function createRedisOptions(): RedisOptions {
  // Start with connection options (timeouts, retry strategy, etc.)
  // These are the base RedisOptions that don't conflict with URL parsing
  const options: RedisOptions = {
    maxRetriesPerRequest: redisConfig.connection.maxRetriesPerRequest,
    enableOfflineQueue: redisConfig.connection.enableOfflineQueue,
    connectTimeout: redisConfig.connection.connectTimeout,
    commandTimeout: redisConfig.connection.commandTimeout,
    retryStrategy: redisConfig.connection.retryStrategy,
    reconnectOnError: redisConfig.connection.reconnectOnError,
  };

  // If using URL, handle TLS from URL
  // When using a URL, don't pass host/port/password in options - they're in the URL
  if (redisConfig.url) {
    const urlHasTls = isTlsUrl(redisConfig.url);
    
    // Add TLS config if:
    // 1. URL explicitly uses TLS (rediss://)
    // 2. OR redisConfig.tls is true (which may be set for cloud providers that require TLS)
    if (urlHasTls || redisConfig.tls) {
      options.tls = createTlsConfig();
    }
    // Explicitly don't set host/port/password when using URL - let ioredis parse from URL

    return options;
  }

  // If using individual parameters, add TLS if enabled
  if (redisConfig.tls) {
    options.tls = createTlsConfig();
  }

  // Add connection parameters (only when not using URL)
  options.host = redisConfig.host;
  options.port = redisConfig.port;
  if (redisConfig.password) {
    options.password = redisConfig.password;
  }

  return options;
}

/**
 * Create Redis connection options for BullMQ
 * BullMQ requires maxRetriesPerRequest to be null
 * This creates a separate connection configuration for BullMQ use
 */
export function createRedisOptionsForBullMQ(): RedisOptions {
  // Get base options from createRedisOptions
  const baseOptions = createRedisOptions();
  
  // BullMQ requires maxRetriesPerRequest to be null
  return {
    ...baseOptions,
    maxRetriesPerRequest: null,
  };
}

/**
 * Validate configuration at module load time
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
