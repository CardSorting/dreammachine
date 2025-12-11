/**
 * Validation error display component
 * Provides user feedback for form validation errors
 */

import React from 'react';

interface ValidationErrorProps {
  message: string | null;
}

export const ValidationError: React.FC<ValidationErrorProps> = React.memo(({ message }) => {
  if (!message) return null;

  return (
    <div
      className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg flex items-start gap-2"
      role="alert"
      aria-live="polite"
    >
      <svg
        className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
        />
      </svg>
      <p className="text-sm font-medium">{message}</p>
    </div>
  );
});

ValidationError.displayName = 'ValidationError';
