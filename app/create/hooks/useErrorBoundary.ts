/**
 * Error boundary hook for the create page
 * Provides error handling utilities
 */

import { useCallback } from 'react';
import { ERROR_MESSAGES } from '../constants';

/**
 * Hook to handle errors consistently
 */
export function useErrorBoundary() {
  const handleError = useCallback((error: unknown): string => {
    if (error instanceof Error) {
      return error.message;
    }
    if (typeof error === 'string') {
      return error;
    }
    return ERROR_MESSAGES.DEFAULT;
  }, []);

  const logError = useCallback((error: unknown, context?: string) => {
    const errorMessage = handleError(error);
    const logContext = context ? `[${context}]` : '';
    console.error(`${logContext} Story generation error:`, errorMessage, error);
  }, [handleError]);

  return {
    handleError,
    logError,
  };
}
