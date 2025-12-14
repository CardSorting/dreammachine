/**
 * Redis Utilities
 * 
 * Provides utility functions for Redis connection management,
 * URL parsing, TLS configuration, and error handling.
 * 
 * @module lib/redis/utils
 */

import type { ParsedRedisUrl } from './types';
import { REDIS_CONSTANTS, REDIS_PROTOCOLS } from './constants';

/**
 * TLS configuration for Redis (ioredis compatible)
 */
export interface RedisTlsConfig {
  rejectUnauthorized?: boolean;
  minVersion?: 'TLSv1.2' | 'TLSv1.3';
  servername?: string;
}

// ============================================================================
// URL Parsing
// ============================================================================

/**
 * Parse Redis URL to extract connection parameters
 * Validates and sanitizes URL components for security
 * 
 * @param url - Redis connection URL
 * @returns Parsed URL components
 */
export function parseRedisUrl(url: string): ParsedRedisUrl {
  // Input validation
  if (!url || typeof url !== 'string') {
    return {
      host: REDIS_CONSTANTS.DEFAULT_HOST,
      port: REDIS_CONSTANTS.DEFAULT_PORT,
      tls: false,
    };
  }

  try {
    const parsedUrl = new URL(url);
    
    // Validate protocol
    const protocol = parsedUrl.protocol;
    if (protocol !== 'redis:' && protocol !== 'rediss:') {
      console.warn(`[Redis] Invalid protocol: ${protocol}, expected redis:// or rediss://`);
      return {
        host: REDIS_CONSTANTS.DEFAULT_HOST,
        port: REDIS_CONSTANTS.DEFAULT_PORT,
        tls: false,
      };
    }

    // Validate hostname
    const hostname = parsedUrl.hostname;
    if (!hostname || !isValidHostname(hostname)) {
      console.warn('[Redis] Invalid hostname in URL');
      return {
        host: REDIS_CONSTANTS.DEFAULT_HOST,
        port: REDIS_CONSTANTS.DEFAULT_PORT,
        tls: false,
      };
    }

    // Parse and validate port
    const port = parsedUrl.port 
      ? parseInt(parsedUrl.port, 10) 
      : REDIS_CONSTANTS.DEFAULT_PORT;
    
    if (!isValidPort(port)) {
      console.warn(`[Redis] Invalid port: ${port}`);
      return {
        host: hostname,
        port: REDIS_CONSTANTS.DEFAULT_PORT,
        tls: protocol === 'rediss:',
      };
    }

    return {
      host: hostname,
      port,
      password: parsedUrl.password || undefined,
      username: parsedUrl.username || undefined,
      tls: protocol === 'rediss:',
    };
  } catch (error) {
    console.warn('[Redis] Failed to parse URL:', error instanceof Error ? error.message : 'Unknown error');
    return {
      host: REDIS_CONSTANTS.DEFAULT_HOST,
      port: REDIS_CONSTANTS.DEFAULT_PORT,
      tls: false,
    };
  }
}

/**
 * Validate hostname format
 */
function isValidHostname(hostname: string): boolean {
  if (!hostname || hostname.length > 255) return false;
  
  // Allow localhost, IPv4, IPv6, and domain names
  const hostnameRegex = /^(localhost|(\d{1,3}\.){3}\d{1,3}|\[?[a-fA-F0-9:]+\]?|([a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?\.)*[a-zA-Z]{2,})$/;
  return hostnameRegex.test(hostname);
}

/**
 * Validate port number
 */
function isValidPort(port: number): boolean {
  return Number.isInteger(port) && port > 0 && port <= 65535;
}

// ============================================================================
// TLS Configuration
// ============================================================================

/**
 * Check if URL uses TLS (rediss://)
 * 
 * @param url - Redis connection URL
 * @returns True if URL uses TLS
 */
export function isTlsUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  return url.startsWith(REDIS_PROTOCOLS.REDIS_TLS);
}

/**
 * Known cloud providers and their TLS requirements
 */
const CLOUD_PROVIDERS: Record<string, { requiresTls: boolean; tlsConfig?: Partial<RedisTlsConfig> }> = {
  'upstash.io': { requiresTls: true },
  'upstash.com': { requiresTls: true },
  'redislabs.com': { requiresTls: false }, // Some ports don't support TLS
  'redis.cloud': { requiresTls: true },
  'cache.amazonaws.com': { requiresTls: true },
  'cache.windows.net': { requiresTls: true },
  'memorystore.goog': { requiresTls: true },
};

/**
 * Check if the host is a known cloud Redis provider
 * 
 * @param host - Redis hostname
 * @returns Cloud provider info or null
 */
export function getCloudProviderInfo(host: string): { provider: string; requiresTls: boolean } | null {
  if (!host) return null;
  
  for (const [domain, config] of Object.entries(CLOUD_PROVIDERS)) {
    if (host.includes(domain)) {
      return { provider: domain, requiresTls: config.requiresTls };
    }
  }
  
  return null;
}

/**
 * Check if the host is a known cloud Redis provider that requires TLS
 * 
 * @param host - Redis hostname
 * @returns True if host is a known cloud provider requiring TLS
 */
export function isCloudProviderRequiringTls(host: string): boolean {
  const info = getCloudProviderInfo(host);
  return info?.requiresTls ?? false;
}

/**
 * TLS configuration options
 */
export interface TlsConfigOptions {
  /**
   * Whether to reject unauthorized certificates
   * Set to true in production for security
   * Default: true in production, false in development
   */
  rejectUnauthorized?: boolean;
  
  /**
   * Minimum TLS version
   * Default: TLSv1.2
   */
  minVersion?: 'TLSv1.2' | 'TLSv1.3';
  
  /**
   * Server name for SNI (Server Name Indication)
   */
  servername?: string;
}

/**
 * Create secure TLS configuration object
 * 
 * @param options - TLS configuration options
 * @returns TLS configuration for ioredis
 */
export function createTlsConfig(options: TlsConfigOptions = {}): RedisTlsConfig {
  const isProduction = process.env.NODE_ENV === 'production';
  
  // Default to rejecting unauthorized in production
  // This is a security best practice
  const rejectUnauthorized = options.rejectUnauthorized ?? isProduction;
  
  const config: RedisTlsConfig = {
    rejectUnauthorized,
    minVersion: options.minVersion ?? 'TLSv1.2',
  };
  
  if (options.servername) {
    config.servername = options.servername;
  }
  
  return config;
}

/**
 * Create TLS configuration for a specific host
 * Handles cloud provider-specific requirements
 * 
 * @param host - Redis hostname
 * @param options - Additional TLS options
 * @returns TLS configuration
 */
export function createTlsConfigForHost(
  host: string,
  options: TlsConfigOptions = {}
): RedisTlsConfig {
  const cloudInfo = getCloudProviderInfo(host);
  
  // For cloud providers, use their recommended settings
  if (cloudInfo) {
    return createTlsConfig({
      ...options,
      servername: options.servername ?? host,
    });
  }
  
  // For localhost/local IPs, typically don't use TLS
  if (isLocalhost(host)) {
    console.warn('[Redis] TLS is typically not used for localhost connections');
    return createTlsConfig({ ...options, rejectUnauthorized: false });
  }
  
  return createTlsConfig(options);
}

/**
 * Check if host is localhost or local IP
 */
function isLocalhost(host: string): boolean {
  return host === 'localhost' || 
         host === '127.0.0.1' || 
         host === '::1' ||
         host.startsWith('192.168.') ||
         host.startsWith('10.') ||
         host.startsWith('172.16.') ||
         host.startsWith('172.17.') ||
         host.startsWith('172.18.') ||
         host.startsWith('172.19.') ||
         host.startsWith('172.20.') ||
         host.startsWith('172.21.') ||
         host.startsWith('172.22.') ||
         host.startsWith('172.23.') ||
         host.startsWith('172.24.') ||
         host.startsWith('172.25.') ||
         host.startsWith('172.26.') ||
         host.startsWith('172.27.') ||
         host.startsWith('172.28.') ||
         host.startsWith('172.29.') ||
         host.startsWith('172.30.') ||
         host.startsWith('172.31.');
}

// ============================================================================
// Credential Security
// ============================================================================

/**
 * Mask sensitive credentials in a Redis URL for logging
 * 
 * @param url - Redis URL with potential credentials
 * @returns URL with masked credentials
 */
export function maskCredentials(url: string): string {
  if (!url || typeof url !== 'string') return '';
  
  // Mask password in URL format: redis://user:password@host:port
  return url.replace(/(:\/\/[^:]+:)[^@]+(@)/, '$1****$2');
}

/**
 * Mask sensitive data in configuration object
 * 
 * @param config - Configuration object
 * @returns Configuration with masked sensitive values
 */
export function maskConfigSecrets<T extends Record<string, unknown>>(config: T): T {
  const sensitiveKeys = ['password', 'token', 'secret', 'key', 'credential'];
  const masked = { ...config };
  
  for (const key of Object.keys(masked)) {
    const lowerKey = key.toLowerCase();
    if (sensitiveKeys.some(sk => lowerKey.includes(sk))) {
      (masked as any)[key] = '****';
    }
  }
  
  return masked;
}

// ============================================================================
// Error Handling
// ============================================================================

/**
 * Extract error code from error object
 * Handles various error formats safely
 * 
 * @param error - Error object
 * @returns Error code in lowercase or undefined
 */
export function getErrorCode(error: Error | unknown): string | undefined {
  if (!error) return undefined;
  
  if (typeof error === 'object') {
    // Handle Node.js system errors
    if ('code' in error) {
      const code = (error as { code?: unknown }).code;
      if (typeof code === 'string') {
        return code.toLowerCase();
      }
    }
    
    // Handle errno
    if ('errno' in error) {
      const errno = (error as { errno?: unknown }).errno;
      if (typeof errno === 'string') {
        return errno.toLowerCase();
      }
    }
  }
  
  return undefined;
}

/**
 * Extract error message from error object
 * Sanitizes message to prevent information leakage
 * 
 * @param error - Error object
 * @param sanitize - Whether to sanitize sensitive info (default: true in production)
 * @returns Error message in lowercase
 */
export function getErrorMessage(
  error: Error | unknown,
  sanitize: boolean = process.env.NODE_ENV === 'production'
): string {
  let message = '';
  
  if (error instanceof Error) {
    message = error.message;
  } else if (typeof error === 'string') {
    message = error;
  } else {
    message = String(error);
  }
  
  // Sanitize sensitive information in production
  if (sanitize) {
    // Remove potential credentials from error messages
    message = message.replace(/password[=:]\s*\S+/gi, 'password=****');
    message = message.replace(/token[=:]\s*\S+/gi, 'token=****');
    message = message.replace(/:[^:@]+@/g, ':****@');
  }
  
  return message.toLowerCase();
}

/**
 * Create a safe error for external exposure
 * Removes sensitive stack traces and internal details
 * 
 * @param error - Original error
 * @param publicMessage - Public-safe message to use
 * @returns Safe error object
 */
export function createSafeError(error: Error | unknown, publicMessage?: string): Error {
  const safeError = new Error(
    publicMessage ?? 'An error occurred with the Redis connection'
  );
  
  // Preserve error code if available
  const code = getErrorCode(error);
  if (code) {
    (safeError as any).code = code;
  }
  
  // Don't expose stack trace in production
  if (process.env.NODE_ENV === 'production') {
    safeError.stack = undefined;
  }
  
  return safeError;
}

// ============================================================================
// Validation
// ============================================================================

/**
 * Validate Redis URL format
 * 
 * @param url - URL to validate
 * @returns Validation result with error message if invalid
 */
export function validateRedisUrl(url: string): { valid: boolean; error?: string } {
  if (!url || typeof url !== 'string') {
    return { valid: false, error: 'URL is required and must be a string' };
  }
  
  if (!url.startsWith('redis://') && !url.startsWith('rediss://')) {
    return { valid: false, error: 'URL must start with redis:// or rediss://' };
  }
  
  try {
    const parsed = new URL(url);
    
    if (!parsed.hostname) {
      return { valid: false, error: 'URL must include a hostname' };
    }
    
    if (parsed.port && !isValidPort(parseInt(parsed.port, 10))) {
      return { valid: false, error: 'Port must be a valid number between 1 and 65535' };
    }
    
    return { valid: true };
  } catch {
    return { valid: false, error: 'Invalid URL format' };
  }
}

/**
 * Validate Redis connection parameters
 * 
 * @param params - Connection parameters
 * @returns Validation result
 */
export function validateConnectionParams(params: {
  host?: string;
  port?: number;
  password?: string;
}): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  if (params.host && !isValidHostname(params.host)) {
    errors.push('Invalid hostname format');
  }
  
  if (params.port !== undefined && !isValidPort(params.port)) {
    errors.push('Port must be between 1 and 65535');
  }
  
  // Password validation (basic)
  if (params.password && typeof params.password !== 'string') {
    errors.push('Password must be a string');
  }
  
  return { valid: errors.length === 0, errors };
}
