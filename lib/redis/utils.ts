import type { ParsedRedisUrl } from './types';
import { REDIS_CONSTANTS, REDIS_PROTOCOLS } from './constants';

/**
 * Parse Redis URL to extract connection parameters
 * 
 * @param url - Redis connection URL
 * @returns Parsed URL components
 */
export function parseRedisUrl(url: string): ParsedRedisUrl {
  try {
    const parsedUrl = new URL(url);
    return {
      host: parsedUrl.hostname,
      port: parsedUrl.port ? parseInt(parsedUrl.port, 10) : REDIS_CONSTANTS.DEFAULT_PORT,
      password: parsedUrl.password || undefined,
      tls: parsedUrl.protocol === REDIS_PROTOCOLS.REDIS_TLS,
    };
  } catch {
    // Fallback to defaults if URL parsing fails
    return {
      host: REDIS_CONSTANTS.DEFAULT_HOST,
      port: REDIS_CONSTANTS.DEFAULT_PORT,
      tls: false,
    };
  }
}

/**
 * Check if URL uses TLS (rediss://)
 * 
 * @param url - Redis connection URL
 * @returns True if URL uses TLS
 */
export function isTlsUrl(url: string): boolean {
  return url.startsWith(REDIS_PROTOCOLS.REDIS_TLS);
}

/**
 * Check if the host is a known cloud Redis provider that requires TLS
 * These providers typically require TLS even if the URL uses redis://
 * 
 * @param host - Redis hostname
 * @returns True if host is a known cloud provider requiring TLS
 */
export function isCloudProviderRequiringTls(host: string): boolean {
  if (!host) return false;
  
  const cloudProviders = [
    'redislabs.com',
    'cloud.redislabs.com',
    'redis.cloud',
    'upstash.io',
    'upstash.com',
    'aws.amazon.com',
    'azure.com',
    'cache.amazonaws.com',
    'cache.windows.net',
    'gcp.cloud',
    'googleapis.com',
  ];
  
  return cloudProviders.some(provider => host.includes(provider));
}

/**
 * Create TLS configuration object
 * 
 * @param rejectUnauthorized - Whether to reject unauthorized certificates (default: false)
 * @returns TLS configuration
 */
export function createTlsConfig(rejectUnauthorized: boolean = false) {
  return {
    rejectUnauthorized,
  };
}

/**
 * Extract error code from error object
 * 
 * @param error - Error object
 * @returns Error code in lowercase or undefined
 */
export function getErrorCode(error: Error | unknown): string | undefined {
  if (error && typeof error === 'object' && 'code' in error) {
    const code = (error as { code?: unknown }).code;
    return typeof code === 'string' ? code.toLowerCase() : undefined;
  }
  return undefined;
}

/**
 * Extract error message from error object
 * 
 * @param error - Error object
 * @returns Error message in lowercase
 */
export function getErrorMessage(error: Error | unknown): string {
  if (error instanceof Error) {
    return error.message.toLowerCase();
  }
  return String(error).toLowerCase();
}
