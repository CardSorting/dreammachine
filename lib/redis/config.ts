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
  // Upstash-specific credentials (REST API)
  UPSTASH_REDIS_REST_URL: z.string().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().optional(),
});

/**
 * Cached environment variables (computed once)
 */
let cachedEnv: RedisEnv | null = null;
let cachedParsedUrl: ParsedRedisUrl | null = null;

/**
 * Check if we're in build phase (should skip Redis initialization)
 * During build, NEXT_PHASE is set to 'phase-production-build'
 * We also check for CI=true to skip during CI builds
 */
function isBuildPhase(): boolean {
  return (
    process.env.NEXT_PHASE === 'phase-production-build' ||
    (process.env.CI === 'true' && process.env.NEXT_RUNTIME === undefined)
  );
}

/**
 * Get and validate Redis environment variables
 * Results are cached to avoid repeated parsing
 */
function getRedisEnv(): RedisEnv {
  if (cachedEnv) {
    return cachedEnv;
  }

  // Skip Redis initialization during build phase
  if (isBuildPhase()) {
    cachedEnv = {
      REDIS_URL: undefined,
      REDIS_HOST: REDIS_CONSTANTS.DEFAULT_HOST,
      REDIS_PORT: REDIS_CONSTANTS.DEFAULT_PORT,
      REDIS_PASSWORD: undefined,
      REDIS_TLS_ENABLED: false,
      QUEUE_WORKER_CONCURRENCY: REDIS_CONSTANTS.DEFAULT_WORKER_CONCURRENCY,
      UPSTASH_REDIS_REST_URL: undefined,
      UPSTASH_REDIS_REST_TOKEN: undefined,
    };
    return cachedEnv;
  }

  const env = {
    REDIS_URL: process.env.REDIS_URL,
    REDIS_HOST: process.env.REDIS_HOST,
    REDIS_PORT: process.env.REDIS_PORT,
    REDIS_PASSWORD: process.env.REDIS_PASSWORD,
    REDIS_TLS_ENABLED: process.env.REDIS_TLS_ENABLED,
    QUEUE_WORKER_CONCURRENCY: process.env.QUEUE_WORKER_CONCURRENCY,
    UPSTASH_REDIS_REST_URL: process.env.UPSTASH_REDIS_REST_URL,
    UPSTASH_REDIS_REST_TOKEN: process.env.UPSTASH_REDIS_REST_TOKEN,
  };
  
  // Debug logging (only log presence, not values for security)
  // Skip logging during build phase
  if (!isBuildPhase()) {
    if (env.UPSTASH_REDIS_REST_URL) {
      console.log(`🔍 [Redis] Detected UPSTASH_REDIS_REST_URL environment variable`);
    }
    if (env.UPSTASH_REDIS_REST_TOKEN) {
      console.log(`🔍 [Redis] Detected UPSTASH_REDIS_REST_TOKEN environment variable`);
    }
  }

  const result = redisEnvSchema.safeParse(env);

  if (!result.success) {
    const errors = result.error.issues
      .map((e) => `${e.path.join('.')}: ${e.message}`)
      .join('\n');
    throw new Error(`Invalid Redis environment variables:\n${errors}`);
  }

  // Ensure either REDIS_URL, REDIS_HOST, or Upstash credentials are provided
  // During build time (when env vars might not be set), provide defaults
  if (!result.data.REDIS_URL && !result.data.REDIS_HOST && !result.data.UPSTASH_REDIS_REST_URL) {
    if (typeof window === 'undefined') {
      // Provide safe defaults for build time
      cachedEnv = {
        REDIS_URL: undefined,
        REDIS_HOST: REDIS_CONSTANTS.DEFAULT_HOST,
        REDIS_PORT: REDIS_CONSTANTS.DEFAULT_PORT,
        REDIS_PASSWORD: undefined,
        REDIS_TLS_ENABLED: false,
        QUEUE_WORKER_CONCURRENCY: REDIS_CONSTANTS.DEFAULT_WORKER_CONCURRENCY,
        UPSTASH_REDIS_REST_URL: undefined,
        UPSTASH_REDIS_REST_TOKEN: undefined,
      };
      return cachedEnv;
    }
    throw new Error('Either REDIS_URL, REDIS_HOST, or UPSTASH_REDIS_REST_URL must be provided');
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
/**
 * Construct Redis connection URL from Upstash REST credentials
 * Note: The REST token might not be the same as the Redis password.
 * If this doesn't work, get the Redis connection URL directly from Upstash dashboard.
 */
function constructUpstashRedisUrl(restUrl: string, restToken: string): string | null {
  try {
    // Extract hostname from REST URL (e.g., https://modern-phoenix-11807.upstash.io)
    const urlObj = new URL(restUrl);
    const hostname = urlObj.hostname;
    
    // Upstash Redis uses rediss:// (TLS) on port 6379 by default
    // Format: rediss://default:<PASSWORD>@<HOSTNAME>:<PORT>
    // The REST token IS the Redis password, and Upstash uses "default" as the username
    const redisUrl = `rediss://default:${restToken}@${hostname}:6379`;
    
    // Skip logging during build phase
    if (!isBuildPhase()) {
      console.log(`🔧 [Redis] Constructed Upstash Redis URL from REST credentials`);
      console.log(`   Format: rediss://default:***@${hostname}:6379`);
    }
    
    return redisUrl;
  } catch (error) {
    if (!isBuildPhase()) {
      console.error('❌ [Redis] Failed to construct Upstash Redis URL:', error);
    }
    return null;
  }
}

function buildRedisConfig(): RedisConfig {
  const env = getRedisEnv();
  let url = env.REDIS_URL;
  
  // Skip Redis URL construction during build phase
  const skipLogging = isBuildPhase();
  
  // If REDIS_URL is not provided but Upstash credentials are, construct the URL
  if (!url && env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN) {
    if (!skipLogging) {
      console.log(`🔧 [Redis] Detected Upstash REST credentials, constructing Redis connection URL...`);
    }
    const constructedUrl = constructUpstashRedisUrl(env.UPSTASH_REDIS_REST_URL, env.UPSTASH_REDIS_REST_TOKEN);
    if (constructedUrl) {
      url = constructedUrl;
      if (!skipLogging) {
        console.log(`✅ [Redis] Using Upstash Redis connection (constructed from REST credentials)`);
      }
    } else {
      if (!skipLogging) {
        console.error(`❌ [Redis] Failed to construct Upstash Redis URL. Please use REDIS_URL directly.`);
      }
    }
  } else if (!url && !env.UPSTASH_REDIS_REST_URL && !skipLogging) {
    console.log(`ℹ️ [Redis] No REDIS_URL or Upstash credentials found, using default localhost connection`);
  }
  
  // Auto-fix: Some Redis Labs instances on standard ports (like 11499) don't support TLS
  // even if the URL uses rediss://. If we detect rediss:// for a Redis Labs instance
  // on a standard port, automatically convert to redis://
  if (url && url.startsWith('rediss://')) {
    // Parse temporarily to check the host and port
    const tempParsed = parseRedisUrl(url);
    const tempHost = tempParsed.host;
    const tempPort = tempParsed.port;
    
    // Check if it's a Redis Labs instance on a port that typically doesn't support TLS
    if (tempHost.includes('redislabs.com') && (tempPort === 11499 || (tempPort >= 10000 && tempPort < 20000))) {
      if (!skipLogging) {
        console.warn(`⚠️ [Redis] Auto-converting rediss:// to redis:// for Redis Labs instance on port ${tempPort}`);
        console.warn(`   This port typically doesn't support TLS. If you need TLS, use a different port.`);
      }
      url = url.replace(/^rediss:\/\//, 'redis://');
      // Clear the cached parsed URL so it gets re-parsed with the corrected URL
      cachedParsedUrl = null;
    }
  }
  
  // Now get the parsed URL (will use cache if available, or parse the corrected URL)
  const parsedUrl = url ? parseRedisUrl(url) : getParsedRedisUrl();
  
  // Determine connection parameters
  const host = parsedUrl?.host ?? env.REDIS_HOST ?? REDIS_CONSTANTS.DEFAULT_HOST;
  const port = parsedUrl?.port ?? env.REDIS_PORT ?? REDIS_CONSTANTS.DEFAULT_PORT;
  const password = parsedUrl?.password ?? env.REDIS_PASSWORD;
  
  // Re-parse URL if it was modified (use the corrected URL)
  const finalParsedUrl = parsedUrl;
  
  // Determine TLS: prioritize URL scheme (rediss://) over env var
  // If URL has rediss://, use TLS. If URL has redis://, don't use TLS.
  // Only use env var if no URL is provided or URL doesn't specify TLS
  const tlsFromUrl = finalParsedUrl?.tls ?? false;
  const tlsFromEnv = env.REDIS_TLS_ENABLED ?? false;
  // If URL is provided, use TLS from URL. Otherwise, use env var.
  // Trust the URL scheme - if user provides redis://, respect it
  let tls = url ? tlsFromUrl : tlsFromEnv;
  
  // Safety check: localhost Redis typically doesn't use SSL
  // If someone accidentally enabled TLS for localhost, disable it
  const isLocalhost = host === 'localhost' || host === '127.0.0.1' || host === '::1';
  if (isLocalhost && tls && !url && !skipLogging) {
    // Only override if not using URL (URL scheme takes precedence)
    console.warn(`⚠️ TLS disabled for localhost Redis connection. Local Redis typically doesn't use SSL.`);
    tls = false;
  } else if (isLocalhost && tls && !url) {
    tls = false;
  }

  const workerConcurrency = env.QUEUE_WORKER_CONCURRENCY ?? REDIS_CONSTANTS.DEFAULT_WORKER_CONCURRENCY;

  // Build connection options
  // For cloud providers like Upstash, use longer timeouts
  const isCloudProvider = host.includes('upstash.io') || host.includes('upstash.com') || 
                          host.includes('redislabs.com') || host.includes('redis.cloud');
  const connectTimeout = isCloudProvider ? 30000 : REDIS_CONSTANTS.DEFAULT_CONNECT_TIMEOUT_MS; // 30s for cloud
  const commandTimeout = isCloudProvider ? 15000 : REDIS_CONSTANTS.DEFAULT_COMMAND_TIMEOUT_MS; // 15s for cloud
  
  const connection: RedisOptions = {
    maxRetriesPerRequest: REDIS_CONSTANTS.MAX_RETRIES_PER_REQUEST,
    enableOfflineQueue: true,
    connectTimeout,
    commandTimeout,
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
  // URL scheme is the source of truth - redis:// means no TLS, rediss:// means TLS
  if (redisConfig.url) {
    const urlHasTls = isTlsUrl(redisConfig.url);
    const parsedUrl = new URL(redisConfig.url);
    const hostname = parsedUrl.hostname;
    
    // Skip logging during build phase
    const skipLogging = isBuildPhase();
    
    // Log the detected URL scheme for debugging
    if (!skipLogging) {
      const urlScheme = urlHasTls ? 'rediss://' : 'redis://';
      console.log(`🔍 [Redis] Detected URL scheme: ${urlScheme} for host: ${hostname}`);
    }
    
    // Special handling: Some Redis Labs instances on standard ports don't support TLS
    // even if the URL uses rediss://. If we detect rediss:// but the user's redis-cli
    // works with redis://, we should warn and suggest using redis:// instead.
    // For now, we'll respect the URL scheme but log a warning if it's rediss://
    // and it's a Redis Labs instance that might not support TLS.
    if (urlHasTls && hostname.includes('redislabs.com') && !skipLogging) {
      console.warn(`⚠️ [Redis] URL uses rediss:// but this Redis Labs instance may not support TLS on this port.`);
      console.warn(`   If you get TLS errors, change REDIS_URL to use redis:// instead of rediss://`);
    }
    
    // Only add TLS config if URL explicitly uses TLS (rediss://)
    // Don't check redisConfig.tls when using URL - the URL scheme is authoritative
    if (urlHasTls) {
      options.tls = createTlsConfig();
      if (!skipLogging) {
        console.log(`🔒 [Redis] Using TLS (URL uses rediss://)`);
      }
    } else {
      // Explicitly ensure TLS is not used when URL uses redis://
      // Don't set options.tls at all - let ioredis respect the URL scheme
      if (!skipLogging) {
        console.log(`🔓 [Redis] Not using TLS (URL uses redis://)`);
      }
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
