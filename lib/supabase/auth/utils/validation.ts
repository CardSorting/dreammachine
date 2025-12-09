/**
 * Authentication validation utilities
 * 
 * Provides validation functions for email, password, and other auth-related inputs.
 */

/**
 * Email validation regex pattern
 */
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Password requirements
 */
export const PASSWORD_REQUIREMENTS = {
  minLength: 6,
  maxLength: 128,
} as const;

/**
 * Validate email address format
 * 
 * @param email - Email address to validate
 * @returns True if email is valid
 * 
 * @example
 * ```ts
 * if (isValidEmail(email)) {
 *   // Email is valid
 * }
 * ```
 */
export function isValidEmail(email: string): boolean {
  if (!email || typeof email !== 'string') {
    return false;
  }
  
  return EMAIL_REGEX.test(email.trim());
}

/**
 * Validate password strength
 * 
 * @param password - Password to validate
 * @returns Validation result with isValid flag and optional error message
 * 
 * @example
 * ```ts
 * const { isValid, error } = validatePassword(password);
 * if (!isValid) {
 *   console.error(error);
 * }
 * ```
 */
export function validatePassword(password: string): {
  isValid: boolean;
  error?: string;
} {
  if (!password || typeof password !== 'string') {
    return {
      isValid: false,
      error: 'Password is required',
    };
  }
  
  if (password.length < PASSWORD_REQUIREMENTS.minLength) {
    return {
      isValid: false,
      error: `Password must be at least ${PASSWORD_REQUIREMENTS.minLength} characters`,
    };
  }
  
  if (password.length > PASSWORD_REQUIREMENTS.maxLength) {
    return {
      isValid: false,
      error: `Password must be no more than ${PASSWORD_REQUIREMENTS.maxLength} characters`,
    };
  }
  
  return {
    isValid: true,
  };
}

/**
 * Validate full name
 * 
 * @param fullName - Full name to validate
 * @returns Validation result with isValid flag and optional error message
 * 
 * @example
 * ```ts
 * const { isValid, error } = validateFullName(fullName);
 * ```
 */
export function validateFullName(fullName: string): {
  isValid: boolean;
  error?: string;
} {
  if (!fullName || typeof fullName !== 'string') {
    return {
      isValid: true, // Full name is optional
    };
  }
  
  const trimmed = fullName.trim();
  
  if (trimmed.length > 100) {
    return {
      isValid: false,
      error: 'Full name must be no more than 100 characters',
    };
  }
  
  return {
    isValid: true,
  };
}

/**
 * Validate sign up form data
 * 
 * @param email - Email address
 * @param password - Password
 * @param fullName - Optional full name
 * @returns Validation result with isValid flag and optional errors
 * 
 * @example
 * ```ts
 * const { isValid, errors } = validateSignUpForm(email, password, fullName);
 * ```
 */
export function validateSignUpForm(
  email: string,
  password: string,
  fullName?: string
): {
  isValid: boolean;
  errors: {
    email?: string;
    password?: string;
    fullName?: string;
  };
} {
  const errors: {
    email?: string;
    password?: string;
    fullName?: string;
  } = {};
  
  if (!isValidEmail(email)) {
    errors.email = 'Please enter a valid email address';
  }
  
  const passwordValidation = validatePassword(password);
  if (!passwordValidation.isValid) {
    errors.password = passwordValidation.error;
  }
  
  if (fullName !== undefined) {
    const fullNameValidation = validateFullName(fullName);
    if (!fullNameValidation.isValid) {
      errors.fullName = fullNameValidation.error;
    }
  }
  
  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Validate sign in form data
 * 
 * @param email - Email address
 * @param password - Password
 * @returns Validation result with isValid flag and optional errors
 * 
 * @example
 * ```ts
 * const { isValid, errors } = validateSignInForm(email, password);
 * ```
 */
export function validateSignInForm(
  email: string,
  password: string
): {
  isValid: boolean;
  errors: {
    email?: string;
    password?: string;
  };
} {
  const errors: {
    email?: string;
    password?: string;
  } = {};
  
  if (!isValidEmail(email)) {
    errors.email = 'Please enter a valid email address';
  }
  
  if (!password || password.length === 0) {
    errors.password = 'Password is required';
  }
  
  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Validate reset password form data
 * 
 * @param email - Email address
 * @returns Validation result with isValid flag and optional error
 * 
 * @example
 * ```ts
 * const { isValid, error } = validateResetPasswordForm(email);
 * ```
 */
export function validateResetPasswordForm(email: string): {
  isValid: boolean;
  error?: string;
} {
  if (!isValidEmail(email)) {
    return {
      isValid: false,
      error: 'Please enter a valid email address',
    };
  }
  
  return {
    isValid: true,
  };
}

