import { getErrorCode, getErrorMessage } from './utils';
import { RECONNECTABLE_ERROR_CODES } from './constants';

/**
 * Error context for logging
 */
export interface ErrorContext {
  message: string;
  code?: string;
  status?: string;
  [key: string]: unknown;
}

/**
 * Determine if an error should trigger reconnection
 * 
 * @param error - Error to check
 * @returns True if error should trigger reconnection
 */
export function shouldReconnectOnError(error: Error): boolean {
  const errorMessage = getErrorMessage(error);
  const errorCode = getErrorCode(error);

  // Reconnect on read-only mode
  if (errorMessage.includes('readonly')) {
    return true;
  }

  // Reconnect on connection errors
  if (errorCode && RECONNECTABLE_ERROR_CODES.includes(errorCode as typeof RECONNECTABLE_ERROR_CODES[number])) {
    return true;
  }

  // Reconnect on timeout errors
  if (errorMessage.includes('timeout') || errorMessage.includes('timed out')) {
    return true;
  }

  // Reconnect on connection refused
  if (errorMessage.includes('connection refused') || errorMessage.includes('refused')) {
    return true;
  }

  return false;
}

/**
 * Create error context for logging
 * 
 * @param error - Error object
 * @param additionalContext - Additional context to include
 * @returns Error context object
 */
export function createErrorContext(
  error: Error | unknown,
  additionalContext?: Record<string, unknown>
): ErrorContext {
  const context: ErrorContext = {
    message: error instanceof Error ? error.message : String(error),
  };

  const code = getErrorCode(error);
  if (code) {
    context.code = code;
  }

  if (additionalContext) {
    Object.assign(context, additionalContext);
  }

  return context;
}

/**
 * Get troubleshooting tips for common Redis errors
 * 
 * @param error - Error object
 * @param config - Redis configuration (host, port)
 * @returns Troubleshooting tip or undefined
 */
export function getTroubleshootingTip(
  error: Error | unknown,
  config?: { host?: string; port?: number }
): string | undefined {
  const errorCode = getErrorCode(error);
  const errorMessage = getErrorMessage(error);

  if (errorCode === 'econnrefused') {
    return `Check if Redis server is running and accessible at ${config?.host || 'localhost'}:${config?.port || 6379}`;
  }

  if (errorCode === 'etimedout' || errorMessage.includes('timed out') || errorMessage.includes('timeout')) {
    // Check if it's an Upstash connection
    if (config?.host?.includes('upstash.io') || config?.host?.includes('upstash.com')) {
      return 'Connection timeout to Upstash. This often means the REST token is not the same as the Redis password. Get the Redis connection URL from Upstash dashboard (Redis tab, not REST API tab) and use it as REDIS_URL.';
    }
    return 'Connection timeout - check network connectivity and firewall settings';
  }

  if (errorMessage.includes('noauth') || errorMessage.includes('authentication') || errorMessage.includes('invalid password')) {
    if (config?.host?.includes('upstash.io') || config?.host?.includes('upstash.com')) {
      return 'Authentication failed with Upstash. The REST token is NOT the same as the Redis password. Get the Redis connection URL from https://console.upstash.com → Your Database → Redis tab (not REST API) and use it as REDIS_URL.';
    }
    return 'Authentication failed - check REDIS_PASSWORD environment variable or REDIS_URL password';
  }

  // SSL/TLS errors
  if (errorCode === 'err_ssl_packet_length_too_long' || errorMessage.includes('ssl') || errorMessage.includes('tls')) {
    if (config?.host === 'localhost' || config?.host === '127.0.0.1') {
      return 'SSL error detected. Local Redis typically doesn\'t use SSL. Check if REDIS_TLS_ENABLED is set incorrectly, or if REDIS_URL uses rediss:// when it should use redis://';
    }
    // More specific message for TLS errors
    const fixMessage = 'Your REDIS_URL uses rediss:// (TLS) but the server doesn\'t support TLS on this port. ' +
      'Change REDIS_URL in your .env.local file from rediss:// to redis:// (remove one \'s\'). ' +
      'Example: redis://default:password@host:port';
    return `SSL/TLS configuration mismatch: ${fixMessage}`;
  }

  return undefined;
}
