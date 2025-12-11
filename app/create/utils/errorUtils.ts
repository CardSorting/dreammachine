/**
 * Error handling utilities for the create page
 * Provides unified error formatting and handling following DRY principles
 */

import { ERROR_MESSAGES } from '../constants';

/**
 * Formats an unknown error into a user-friendly string message
 * Handles various error types consistently across the application
 * 
 * @param error - The error to format (Error, string, or unknown)
 * @returns A user-friendly error message string
 */
export function formatErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === 'string') {
    return error;
  }
  return ERROR_MESSAGES.DEFAULT;
}

/**
 * Logs an error with optional context information
 * Provides consistent error logging across the application
 * 
 * @param error - The error to log
 * @param context - Optional context string to identify where the error occurred
 */
export function logError(error: unknown, context?: string): void {
  const errorMessage = formatErrorMessage(error);
  const logContext = context ? `[${context}]` : '';
  console.error(`${logContext} Story generation error:`, errorMessage, error);
}

/**
 * Creates a standardized error handler function
 * Useful for consistent error handling in hooks and components
 * 
 * @param context - Optional context for error logging
 * @returns An object with error handling functions
 */
export function createErrorHandler(context?: string) {
  return {
    format: (error: unknown) => formatErrorMessage(error),
    log: (error: unknown) => logError(error, context),
    handle: (error: unknown): string => {
      const message = formatErrorMessage(error);
      logError(error, context);
      return message;
    },
  };
}
