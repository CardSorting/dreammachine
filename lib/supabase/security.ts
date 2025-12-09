/**
 * Security utilities for Supabase operations
 * 
 * This module provides security-related utilities including rate limiting,
 * input validation, and sanitization functions.
 */

import { ValidationError } from './errors';

/**
 * Rate limiting configuration
 */
interface RateLimitConfig {
  maxRequests: number;
  windowMs: number;
}

/**
 * Simple in-memory rate limiter
 * For production, consider using Redis or a dedicated rate limiting service
 */
class RateLimiter {
  private requests: Map<string, number[]> = new Map();

  /**
   * Check if a request should be rate limited
   * 
   * @param key - Unique identifier for the rate limit (e.g., user ID, IP address)
   * @param config - Rate limit configuration
   * @returns True if request should be allowed, false if rate limited
   */
  check(key: string, config: RateLimitConfig): boolean {
    const now = Date.now();
    const windowStart = now - config.windowMs;

    // Get or create request history for this key
    let requestTimes = this.requests.get(key) || [];

    // Filter out requests outside the current window
    requestTimes = requestTimes.filter((time) => time > windowStart);

    // Check if we've exceeded the limit
    if (requestTimes.length >= config.maxRequests) {
      return false;
    }

    // Add current request
    requestTimes.push(now);
    this.requests.set(key, requestTimes);

    // Clean up old entries periodically (every 1000 requests)
    if (Math.random() < 0.001) {
      this.cleanup(windowStart);
    }

    return true;
  }

  /**
   * Clean up old entries
   */
  private cleanup(windowStart: number): void {
    for (const [key, requestTimes] of this.requests.entries()) {
      const filtered = requestTimes.filter((time) => time > windowStart);
      if (filtered.length === 0) {
        this.requests.delete(key);
      } else {
        this.requests.set(key, filtered);
      }
    }
  }

  /**
   * Reset rate limit for a key
   */
  reset(key: string): void {
    this.requests.delete(key);
  }
}

// Global rate limiter instance
const rateLimiter = new RateLimiter();

/**
 * Rate limit configurations for different operations
 */
export const rateLimits = {
  /**
   * Authentication operations (login, signup, password reset)
   */
  auth: {
    maxRequests: 5,
    windowMs: 15 * 60 * 1000, // 15 minutes
  },

  /**
   * Story creation/updates
   */
  storyWrite: {
    maxRequests: 20,
    windowMs: 60 * 1000, // 1 minute
  },

  /**
   * File uploads
   */
  fileUpload: {
    maxRequests: 10,
    windowMs: 60 * 1000, // 1 minute
  },

  /**
   * General API requests
   */
  api: {
    maxRequests: 100,
    windowMs: 60 * 1000, // 1 minute
  },
} as const;

/**
 * Check if a request is within rate limits
 * 
 * @param key - Unique identifier (user ID, IP address, etc.)
 * @param config - Rate limit configuration
 * @returns True if allowed, false if rate limited
 * 
 * @example
 * ```ts
 * const allowed = checkRateLimit(userId, rateLimits.storyWrite);
 * if (!allowed) {
 *   throw new Error('Rate limit exceeded');
 * }
 * ```
 */
export function checkRateLimit(
  key: string,
  config: RateLimitConfig
): boolean {
  return rateLimiter.check(key, config);
}

/**
 * Reset rate limit for a key
 * 
 * @param key - Unique identifier
 * 
 * @example
 * ```ts
 * resetRateLimit(userId);
 * ```
 */
export function resetRateLimit(key: string): void {
  rateLimiter.reset(key);
}

/**
 * Validate and sanitize UUID
 * 
 * @param value - Value to validate
 * @param fieldName - Name of the field for error messages
 * @returns Sanitized UUID
 * @throws {ValidationError} If value is not a valid UUID
 * 
 * @example
 * ```ts
 * const storyId = validateUUID(params.id, 'storyId');
 * ```
 */
export function validateUUID(value: unknown, fieldName = 'id'): string {
  if (typeof value !== 'string') {
    throw new ValidationError(
      `${fieldName} must be a string`,
      fieldName,
      value
    );
  }

  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  if (!uuidRegex.test(value)) {
    throw new ValidationError(
      `${fieldName} must be a valid UUID`,
      fieldName,
      value
    );
  }

  return value.trim();
}

/**
 * Validate and sanitize email address
 * 
 * @param value - Value to validate
 * @param fieldName - Name of the field for error messages
 * @returns Sanitized email
 * @throws {ValidationError} If value is not a valid email
 * 
 * @example
 * ```ts
 * const email = validateEmail(formData.email, 'email');
 * ```
 */
export function validateEmail(value: unknown, fieldName = 'email'): string {
  if (typeof value !== 'string') {
    throw new ValidationError(
      `${fieldName} must be a string`,
      fieldName,
      value
    );
  }

  const email = value.trim().toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!emailRegex.test(email)) {
    throw new ValidationError(
      `${fieldName} must be a valid email address`,
      fieldName,
      value
    );
  }

  // Additional length check
  if (email.length > 254) {
    throw new ValidationError(
      `${fieldName} is too long (max 254 characters)`,
      fieldName,
      value
    );
  }

  return email;
}

/**
 * Validate and sanitize text input
 * 
 * @param value - Value to validate
 * @param fieldName - Name of the field for error messages
 * @param maxLength - Maximum length (default: 1000)
 * @param minLength - Minimum length (default: 1)
 * @returns Sanitized text
 * @throws {ValidationError} If validation fails
 * 
 * @example
 * ```ts
 * const title = validateText(formData.title, 'title', 500, 1);
 * ```
 */
export function validateText(
  value: unknown,
  fieldName = 'text',
  maxLength = 1000,
  minLength = 1
): string {
  if (typeof value !== 'string') {
    throw new ValidationError(
      `${fieldName} must be a string`,
      fieldName,
      value
    );
  }

  const text = value.trim();

  if (text.length < minLength) {
    throw new ValidationError(
      `${fieldName} must be at least ${minLength} character(s)`,
      fieldName,
      value
    );
  }

  if (text.length > maxLength) {
    throw new ValidationError(
      `${fieldName} must be at most ${maxLength} characters`,
      fieldName,
      value
    );
  }

  return text;
}

/**
 * Validate and sanitize numeric value
 * 
 * @param value - Value to validate
 * @param fieldName - Name of the field for error messages
 * @param min - Minimum value (optional)
 * @param max - Maximum value (optional)
 * @returns Validated number
 * @throws {ValidationError} If validation fails
 * 
 * @example
 * ```ts
 * const pageNumber = validateNumber(formData.pageNumber, 'pageNumber', 1);
 * ```
 */
export function validateNumber(
  value: unknown,
  fieldName = 'number',
  min?: number,
  max?: number
): number {
  if (typeof value === 'string') {
    const parsed = parseFloat(value);
    if (isNaN(parsed)) {
      throw new ValidationError(
        `${fieldName} must be a valid number`,
        fieldName,
        value
      );
    }
    return validateNumber(parsed, fieldName, min, max);
  }

  if (typeof value !== 'number' || isNaN(value)) {
    throw new ValidationError(
      `${fieldName} must be a number`,
      fieldName,
      value
    );
  }

  if (min !== undefined && value < min) {
    throw new ValidationError(
      `${fieldName} must be at least ${min}`,
      fieldName,
      value
    );
  }

  if (max !== undefined && value > max) {
    throw new ValidationError(
      `${fieldName} must be at most ${max}`,
      fieldName,
      value
    );
  }

  return value;
}

/**
 * Sanitize file name to prevent path traversal attacks
 * 
 * @param fileName - File name to sanitize
 * @returns Sanitized file name
 * @throws {ValidationError} If file name is invalid
 * 
 * @example
 * ```ts
 * const safeName = sanitizeFileName(userInput);
 * ```
 */
export function sanitizeFileName(fileName: string): string {
  if (typeof fileName !== 'string') {
    throw new ValidationError('File name must be a string', 'fileName', fileName);
  }

  // Remove path traversal attempts
  let sanitized = fileName
    .replace(/\.\./g, '')
    .replace(/\//g, '_')
    .replace(/\\/g, '_')
    .trim();

  // Remove any remaining dangerous characters
  sanitized = sanitized.replace(/[^a-zA-Z0-9._-]/g, '_');

  // Ensure it's not empty
  if (sanitized.length === 0) {
    throw new ValidationError('File name cannot be empty', 'fileName', fileName);
  }

  // Limit length
  if (sanitized.length > 255) {
    sanitized = sanitized.substring(0, 255);
  }

  return sanitized;
}

/**
 * Validate file type
 * 
 * @param file - File object
 * @param allowedTypes - Array of allowed MIME types
 * @throws {ValidationError} If file type is not allowed
 * 
 * @example
 * ```ts
 * validateFileType(file, ['image/png', 'image/jpeg']);
 * ```
 */
export function validateFileType(file: File, allowedTypes: string[]): void {
  if (!allowedTypes.includes(file.type)) {
    throw new ValidationError(
      `File type ${file.type} is not allowed. Allowed types: ${allowedTypes.join(', ')}`,
      'file.type',
      file.type
    );
  }
}

/**
 * Validate file size
 * 
 * @param file - File object
 * @param maxSizeBytes - Maximum file size in bytes
 * @throws {ValidationError} If file is too large
 * 
 * @example
 * ```ts
 * validateFileSize(file, 10 * 1024 * 1024); // 10MB
 * ```
 */
export function validateFileSize(file: File, maxSizeBytes: number): void {
  if (file.size > maxSizeBytes) {
    const maxSizeMB = (maxSizeBytes / 1024 / 1024).toFixed(2);
    throw new ValidationError(
      `File size exceeds maximum of ${maxSizeMB}MB`,
      'file.size',
      file.size
    );
  }
}

/**
 * Generate a secure random string
 * 
 * @param length - Length of the string (default: 32)
 * @returns Random string
 * 
 * @example
 * ```ts
 * const token = generateSecureToken(64);
 * ```
 */
export function generateSecureToken(length = 32): string {
  const chars =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  const crypto = globalThis.crypto || require('crypto');

  if (crypto.getRandomValues) {
    const array = new Uint8Array(length);
    crypto.getRandomValues(array);
    for (let i = 0; i < length; i++) {
      result += chars[array[i] % chars.length];
    }
  } else {
    // Fallback for environments without crypto.getRandomValues
    for (let i = 0; i < length; i++) {
      result += chars[Math.floor(Math.random() * chars.length)];
    }
  }

  return result;
}

/**
 * Check if a string contains SQL injection patterns
 * 
 * @param value - String to check
 * @returns True if potentially dangerous
 * 
 * @example
 * ```ts
 * if (containsSQLInjection(userInput)) {
 *   throw new ValidationError('Invalid input');
 * }
 * ```
 */
export function containsSQLInjection(value: string): boolean {
  const sqlPatterns = [
    /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|EXECUTE)\b)/i,
    /(--|#|\/\*|\*\/)/,
    /(;|\|)/,
    /(UNION.*SELECT)/i,
    /(OR\s+1\s*=\s*1)/i,
  ];

  return sqlPatterns.some((pattern) => pattern.test(value));
}

/**
 * Sanitize string to prevent SQL injection
 * 
 * @param value - String to sanitize
 * @returns Sanitized string
 * @throws {ValidationError} If string contains dangerous patterns
 * 
 * @example
 * ```ts
 * const safe = sanitizeSQL(userInput);
 * ```
 */
export function sanitizeSQL(value: string): string {
  if (containsSQLInjection(value)) {
    throw new ValidationError(
      'Input contains potentially dangerous characters',
      'input',
      value
    );
  }
  return value.trim();
}

