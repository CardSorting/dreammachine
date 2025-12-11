/**
 * Form input sanitization utilities
 * 
 * Provides comprehensive sanitization for form inputs to prevent XSS attacks
 * and ensure data integrity following industry best practices.
 */

/**
 * Sanitize text input by removing HTML tags and dangerous characters
 * 
 * @param input - Raw input string
 * @param options - Sanitization options
 * @returns Sanitized string
 */
export function sanitizeText(
  input: string,
  options: {
    allowNewlines?: boolean;
    maxLength?: number;
    trimWhitespace?: boolean;
  } = {}
): string {
  const {
    allowNewlines = false,
    maxLength,
    trimWhitespace = true,
  } = options;

  if (typeof input !== 'string') {
    return '';
  }

  let sanitized = input;

  // Remove HTML tags and scripts
  sanitized = sanitized.replace(/<[^>]*>/g, '');

  // Remove script content
  sanitized = sanitized.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');

  // Remove event handlers (onclick, onerror, etc.)
  sanitized = sanitized.replace(/on\w+\s*=\s*["'][^"']*["']/gi, '');
  sanitized = sanitized.replace(/on\w+\s*=\s*[^\s>]*/gi, '');

  // Remove javascript: and data: URLs
  sanitized = sanitized.replace(/javascript:/gi, '');
  sanitized = sanitized.replace(/data:text\/html/gi, '');

  // Remove control characters except newlines if allowed
  if (allowNewlines) {
    sanitized = sanitized.replace(/[^\x20-\x7E\n\r\t]/g, '');
  } else {
    sanitized = sanitized.replace(/[^\x20-\x7E\t]/g, '');
  }

  // Normalize whitespace
  if (trimWhitespace) {
    sanitized = sanitized.trim();
  }

  // Normalize multiple spaces to single space (but preserve newlines if allowed)
  if (allowNewlines) {
    sanitized = sanitized.replace(/[ \t]+/g, ' ');
    sanitized = sanitized.replace(/\n{3,}/g, '\n\n');
  } else {
    sanitized = sanitized.replace(/\s+/g, ' ');
  }

  // Apply max length if specified
  if (maxLength && sanitized.length > maxLength) {
    sanitized = sanitized.substring(0, maxLength);
  }

  return sanitized;
}

/**
 * Sanitize username input
 * 
 * @param input - Raw username input
 * @returns Sanitized username (lowercase)
 */
export function sanitizeUsername(input: string): string {
  if (typeof input !== 'string') {
    return '';
  }

  // Remove all characters except alphanumeric, underscores, and hyphens
  let sanitized = input.replace(/[^a-zA-Z0-9_-]/g, '');

  // Remove leading/trailing special characters
  sanitized = sanitized.replace(/^[_-]+|[_-]+$/g, '');

  // Remove consecutive special characters
  sanitized = sanitized.replace(/[_-]{2,}/g, (match) => match[0]);

  // Trim whitespace and convert to lowercase for consistency
  sanitized = sanitized.trim().toLowerCase();

  return sanitized;
}

/**
 * Sanitize URL input
 * 
 * @param input - Raw URL input
 * @returns Sanitized URL or empty string if invalid
 */
export function sanitizeUrl(input: string): string {
  if (typeof input !== 'string') {
    return '';
  }

  const trimmed = input.trim();

  if (!trimmed) {
    return '';
  }

  // Remove javascript: and data: protocols
  let sanitized = trimmed.replace(/^(javascript|data|vbscript):/i, '');

  // Ensure it starts with http:// or https://
  if (!/^https?:\/\//i.test(sanitized)) {
    // If it doesn't start with a protocol, try to add https://
    if (/^[a-zA-Z0-9]/.test(sanitized)) {
      sanitized = 'https://' + sanitized;
    } else {
      return '';
    }
  }

  // Validate URL format
  try {
    const url = new URL(sanitized);
    
    // Only allow http and https protocols
    if (!['http:', 'https:'].includes(url.protocol)) {
      return '';
    }

    // Remove dangerous characters from path
    url.pathname = url.pathname.replace(/[<>"']/g, '');
    url.search = url.search.replace(/[<>"']/g, '');
    url.hash = url.hash.replace(/[<>"']/g, '');

    return url.toString();
  } catch {
    return '';
  }
}

/**
 * Sanitize full name input
 * 
 * @param input - Raw full name input
 * @returns Sanitized full name
 */
export function sanitizeFullName(input: string): string {
  if (typeof input !== 'string') {
    return '';
  }

  // Remove HTML tags
  let sanitized = input.replace(/<[^>]*>/g, '');

  // Remove control characters
  sanitized = sanitized.replace(/[^\x20-\x7E\s'-]/g, '');

  // Normalize whitespace
  sanitized = sanitized.replace(/\s+/g, ' ').trim();

  // Remove excessive apostrophes and hyphens
  sanitized = sanitized.replace(/'{2,}/g, "'");
  sanitized = sanitized.replace(/-{2,}/g, '-');

  return sanitized;
}

/**
 * Sanitize bio/textarea input
 * 
 * @param input - Raw bio input
 * @returns Sanitized bio
 */
export function sanitizeBio(input: string): string {
  if (typeof input !== 'string') {
    return '';
  }

  // Remove HTML tags
  let sanitized = input.replace(/<[^>]*>/g, '');

  // Remove script content
  sanitized = sanitized.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');

  // Remove event handlers
  sanitized = sanitized.replace(/on\w+\s*=\s*["'][^"']*["']/gi, '');
  sanitized = sanitized.replace(/on\w+\s*=\s*[^\s>]*/gi, '');

  // Remove javascript: and data: URLs
  sanitized = sanitized.replace(/javascript:/gi, '');
  sanitized = sanitized.replace(/data:/gi, '');

  // Allow newlines, but remove other control characters
  sanitized = sanitized.replace(/[^\x20-\x7E\n\r]/g, '');

  // Normalize newlines to \n
  sanitized = sanitized.replace(/\r\n/g, '\n');
  sanitized = sanitized.replace(/\r/g, '\n');

  // Normalize multiple newlines (max 2 consecutive)
  sanitized = sanitized.replace(/\n{3,}/g, '\n\n');

  // Trim whitespace from start and end
  sanitized = sanitized.trim();

  return sanitized;
}

/**
 * Sanitize profile form data
 * 
 * @param data - Raw profile form data
 * @returns Sanitized profile form data
 */
export interface ProfileFormData {
  fullName?: string;
  username?: string;
  bio?: string;
  avatarUrl?: string;
}

export function sanitizeProfileForm(data: ProfileFormData): ProfileFormData {
  const sanitized: ProfileFormData = {};

  if (data.fullName !== undefined) {
    sanitized.fullName = sanitizeFullName(data.fullName);
  }

  if (data.username !== undefined) {
    sanitized.username = sanitizeUsername(data.username);
  }

  if (data.bio !== undefined) {
    sanitized.bio = sanitizeBio(data.bio);
  }

  if (data.avatarUrl !== undefined) {
    sanitized.avatarUrl = sanitizeUrl(data.avatarUrl);
  }

  return sanitized;
}
