export function getAuthErrorMessage(error: Error | null | unknown): string {
  if (!error) return 'An unknown error occurred';

  if (error instanceof Error) {
    // Map common auth errors to user-friendly messages
    const message = error.message.toLowerCase();
    
    if (message.includes('invalid') && (message.includes('login') || message.includes('credentials'))) {
      return 'Invalid email or password. Please try again.';
    }
    if (message.includes('email not confirmed') || message.includes('email not verified')) {
      return 'Please check your email and confirm your account before signing in.';
    }
    if (message.includes('already registered') || message.includes('already exists')) {
      return 'An account with this email already exists. Please sign in instead.';
    }
    if (message.includes('password') && message.includes('6 characters')) {
      return 'Password must be at least 6 characters long.';
    }
    if (message.includes('signup is disabled') || message.includes('registration disabled')) {
      return 'New account registration is currently disabled.';
    }
    if (message.includes('rate limit') || message.includes('too many')) {
      return 'Too many requests. Please wait a few minutes before trying again.';
    }
    
    return error.message || 'An authentication error occurred';
  }

  return 'An unknown error occurred';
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

