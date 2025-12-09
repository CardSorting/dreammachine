import { AuthError } from '@supabase/supabase-js';

export function getAuthErrorMessage(error: AuthError | Error | null): string {
  if (!error) return 'An unknown error occurred';

  if (error instanceof AuthError) {
    // Map common Supabase auth errors to user-friendly messages
    switch (error.message) {
      case 'Invalid login credentials':
        return 'Invalid email or password. Please try again.';
      case 'Email not confirmed':
        return 'Please check your email and confirm your account before signing in.';
      case 'User already registered':
        return 'An account with this email already exists. Please sign in instead.';
      case 'Password should be at least 6 characters':
        return 'Password must be at least 6 characters long.';
      case 'Signup is disabled':
        return 'New account registration is currently disabled.';
      case 'Email rate limit exceeded':
        return 'Too many emails sent. Please wait a few minutes before trying again.';
      default:
        return error.message || 'An authentication error occurred';
    }
  }

  return error.message || 'An unknown error occurred';
}

export function isNetworkError(error: Error): boolean {
  return (
    error.message.includes('network') ||
    error.message.includes('fetch') ||
    error.message.includes('Failed to fetch') ||
    error.message.includes('NetworkError')
  );
}

export function isRateLimitError(error: Error): boolean {
  return (
    error.message.includes('rate limit') ||
    error.message.includes('too many requests') ||
    error.message.includes('429')
  );
}

