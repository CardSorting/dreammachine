/**
 * Profile validation utilities
 * 
 * Provides validation functions for profile-related fields following
 * industry best practices with comprehensive error messages.
 * 
 * Note: Validation should be performed AFTER sanitization.
 * Use sanitization utilities from @/lib/sanitization/form before validation.
 */

export interface ValidationResult {
  isValid: boolean;
  error?: string;
}

/**
 * Username validation rules:
 * - 3-30 characters
 * - Only alphanumeric, underscores, and hyphens
 * - Must start with a letter or number
 * - No consecutive special characters
 * - Case-insensitive (stored in lowercase)
 * - Cannot be a reserved username
 */
const USERNAME_MIN_LENGTH = 3;
const USERNAME_MAX_LENGTH = 30;
const USERNAME_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9_-]*[a-zA-Z0-9]$|^[a-zA-Z0-9]$/;

/**
 * Reserved usernames that cannot be used
 * These are common system/route names that could cause conflicts
 */
const RESERVED_USERNAMES = new Set([
  // System routes
  'admin',
  'api',
  'app',
  'apps',
  'dashboard',
  'settings',
  'profile',
  'profiles',
  'user',
  'users',
  'account',
  'accounts',
  'auth',
  'login',
  'logout',
  'signup',
  'signin',
  'signout',
  'register',
  'discover',
  'feed',
  'stories',
  'story',
  'create',
  'edit',
  'delete',
  'search',
  'explore',
  'home',
  'about',
  'contact',
  'help',
  'support',
  'privacy',
  'terms',
  'legal',
  'blog',
  'news',
  'docs',
  'documentation',
  // Common system names
  'root',
  'system',
  'test',
  'testing',
  'dev',
  'development',
  'staging',
  'prod',
  'production',
  'www',
  'mail',
  'email',
  'ftp',
  'localhost',
  // Social/community
  'community',
  'forum',
  'forums',
  'discussion',
  'chat',
  'messaging',
  'notifications',
  'activity',
  'following',
  'followers',
  'likes',
  'bookmarks',
  'comments',
  'replies',
].map(name => name.toLowerCase()));

/**
 * Full name validation rules:
 * - 1-100 characters
 * - Allows letters, spaces, hyphens, apostrophes
 */
const FULL_NAME_MIN_LENGTH = 1;
const FULL_NAME_MAX_LENGTH = 100;
const FULL_NAME_PATTERN = /^[a-zA-Z\s'-]+$/;

/**
 * Bio validation rules:
 * - 0-500 characters (optional)
 * - No special restrictions
 */
const BIO_MAX_LENGTH = 500;

/**
 * Avatar URL validation rules:
 * - Valid URL format
 * - Must be http or https
 */
const URL_PATTERN = /^https?:\/\/.+/;

/**
 * Validate username
 * 
 * @param username - Username to validate
 * @param options - Validation options
 * @param options.checkReserved - Whether to check against reserved usernames (default: true)
 * @returns Validation result
 */
export function validateUsername(
  username: string,
  options: { checkReserved?: boolean } = {}
): ValidationResult {
  const { checkReserved = true } = options;

  if (!username || username.trim().length === 0) {
    return { isValid: true }; // Username is optional
  }

  const trimmed = username.trim();
  const lowercased = trimmed.toLowerCase();

  // Length validation
  if (trimmed.length < USERNAME_MIN_LENGTH) {
    return {
      isValid: false,
      error: `Username must be at least ${USERNAME_MIN_LENGTH} characters`,
    };
  }

  if (trimmed.length > USERNAME_MAX_LENGTH) {
    return {
      isValid: false,
      error: `Username must be at most ${USERNAME_MAX_LENGTH} characters`,
    };
  }

  // Pattern validation
  if (!USERNAME_PATTERN.test(trimmed)) {
    return {
      isValid: false,
      error: 'Username can only contain letters, numbers, underscores, and hyphens. Must start and end with a letter or number.',
    };
  }

  // Check for consecutive special characters
  if (/[_-]{2,}/.test(trimmed)) {
    return {
      isValid: false,
      error: 'Username cannot contain consecutive underscores or hyphens',
    };
  }

  // Check for reserved usernames (case-insensitive)
  if (checkReserved && RESERVED_USERNAMES.has(lowercased)) {
    return {
      isValid: false,
      error: 'This username is reserved and cannot be used',
    };
  }

  // Check for common patterns that might be problematic
  if (lowercased.startsWith('_') || lowercased.endsWith('_')) {
    return {
      isValid: false,
      error: 'Username cannot start or end with an underscore',
    };
  }

  if (lowercased.startsWith('-') || lowercased.endsWith('-')) {
    return {
      isValid: false,
      error: 'Username cannot start or end with a hyphen',
    };
  }

  // Check for only numbers (usernames should have at least one letter)
  if (/^\d+$/.test(trimmed)) {
    return {
      isValid: false,
      error: 'Username must contain at least one letter',
    };
  }

  // Additional security checks
  // Check for suspicious patterns (SQL injection attempts, XSS attempts)
  const suspiciousPatterns = [
    /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|EXECUTE|UNION)\b)/i,
    /[<>'"`]/,
    /javascript:/i,
    /on\w+\s*=/i,
    /data:text\/html/i,
    /eval\s*\(/i,
    /expression\s*\(/i,
  ];

  for (const pattern of suspiciousPatterns) {
    if (pattern.test(trimmed)) {
      return {
        isValid: false,
        error: 'Username contains invalid characters or patterns',
      };
    }
  }

  // Check for excessive special characters (more than 3 underscores/hyphens total)
  const specialCharCount = (trimmed.match(/[_-]/g) || []).length;
  if (specialCharCount > 3) {
    return {
      isValid: false,
      error: 'Username cannot contain more than 3 underscores or hyphens',
    };
  }

  // Check for repeated characters (more than 3 consecutive same characters)
  if (/(.)\1{3,}/.test(trimmed)) {
    return {
      isValid: false,
      error: 'Username cannot contain more than 3 consecutive identical characters',
    };
  }

  // Check for common spam patterns
  const spamPatterns = [
    /^spam/i,
    /^bot/i,
    /^fake/i,
    /^test\d+$/i,
    /^user\d+$/i,
    /^admin\d+$/i,
  ];

  for (const pattern of spamPatterns) {
    if (pattern.test(trimmed)) {
      return {
        isValid: false,
        error: 'This username pattern is not allowed',
      };
    }
  }

  return { isValid: true };
}

/**
 * Validate full name
 */
export function validateFullName(fullName: string): ValidationResult {
  if (!fullName || fullName.trim().length === 0) {
    return { isValid: true }; // Full name is optional
  }

  const trimmed = fullName.trim();

  if (trimmed.length < FULL_NAME_MIN_LENGTH) {
    return {
      isValid: false,
      error: `Full name must be at least ${FULL_NAME_MIN_LENGTH} character`,
    };
  }

  if (trimmed.length > FULL_NAME_MAX_LENGTH) {
    return {
      isValid: false,
      error: `Full name must be at most ${FULL_NAME_MAX_LENGTH} characters`,
    };
  }

  if (!FULL_NAME_PATTERN.test(trimmed)) {
    return {
      isValid: false,
      error: 'Full name can only contain letters, spaces, hyphens, and apostrophes',
    };
  }

  return { isValid: true };
}

/**
 * Validate bio
 */
export function validateBio(bio: string): ValidationResult {
  if (!bio || bio.trim().length === 0) {
    return { isValid: true }; // Bio is optional
  }

  if (bio.length > BIO_MAX_LENGTH) {
    return {
      isValid: false,
      error: `Bio must be at most ${BIO_MAX_LENGTH} characters`,
    };
  }

  return { isValid: true };
}

/**
 * Validate avatar URL
 */
export function validateAvatarUrl(url: string): ValidationResult {
  if (!url || url.trim().length === 0) {
    return { isValid: true }; // Avatar URL is optional
  }

  const trimmed = url.trim();

  if (!URL_PATTERN.test(trimmed)) {
    return {
      isValid: false,
      error: 'Avatar URL must be a valid HTTP or HTTPS URL',
    };
  }

  // Additional URL validation
  try {
    new URL(trimmed);
  } catch {
    return {
      isValid: false,
      error: 'Avatar URL must be a valid URL',
    };
  }

  return { isValid: true };
}

/**
 * Validate all profile fields at once
 */
export interface ProfileFormData {
  fullName?: string;
  username?: string;
  bio?: string;
  avatarUrl?: string;
}

export interface ProfileValidationErrors {
  fullName?: string;
  username?: string;
  bio?: string;
  avatarUrl?: string;
}

export function validateProfileForm(data: ProfileFormData): {
  isValid: boolean;
  errors: ProfileValidationErrors;
} {
  const errors: ProfileValidationErrors = {};

  if (data.fullName !== undefined) {
    const result = validateFullName(data.fullName);
    if (!result.isValid) {
      errors.fullName = result.error;
    }
  }

  if (data.username !== undefined) {
    const result = validateUsername(data.username);
    if (!result.isValid) {
      errors.username = result.error;
    }
  }

  if (data.bio !== undefined) {
    const result = validateBio(data.bio);
    if (!result.isValid) {
      errors.bio = result.error;
    }
  }

  if (data.avatarUrl !== undefined) {
    const result = validateAvatarUrl(data.avatarUrl);
    if (!result.isValid) {
      errors.avatarUrl = result.error;
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}
