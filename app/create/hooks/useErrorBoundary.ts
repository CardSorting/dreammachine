/**
 * Error boundary hook for the create page
 * Provides error handling utilities using centralized error utilities
 * 
 * This hook wraps the shared error utilities to provide a consistent
 * error handling API for React components and hooks.
 */

import { useCallback } from 'react';
import { formatErrorMessage, logError as logErrorUtil, createErrorHandler } from '../utils/errorUtils';

/**
 * Hook to handle errors consistently across the create page
 * Uses centralized error utilities to ensure DRY principles
 * 
 * @example
 * ```tsx
 * const { handleError, logError } = useErrorBoundary();
 * 
 * try {
 *   await someOperation();
 * } catch (error) {
 *   const message = handleError(error);
 *   logError(error, 'SomeOperation');
 *   setError(message);
 * }
 * ```
 */
export function useErrorBoundary() {
  const handleError = useCallback((error: unknown): string => {
    return formatErrorMessage(error);
  }, []);

  const logError = useCallback((error: unknown, context?: string) => {
    logErrorUtil(error, context);
  }, []);

  /**
   * Creates an error handler with a specific context
   * Useful for form validation and component-specific error handling
   */
  const createHandler = useCallback((context?: string) => {
    return createErrorHandler(context);
  }, []);

  return {
    handleError,
    logError,
    createHandler,
  };
}
