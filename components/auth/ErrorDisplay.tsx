'use client';

import React from 'react';
import { AuthError } from '@supabase/supabase-js';
import { getAuthErrorMessage, isNetworkError, isRateLimitError } from '@/lib/errors/authErrors';

interface ErrorDisplayProps {
  error: AuthError | Error | string | null;
  className?: string;
}

export const ErrorDisplay: React.FC<ErrorDisplayProps> = ({ error, className = '' }) => {
  if (!error) return null;

  const errorMessage = typeof error === 'string' 
    ? error 
    : getAuthErrorMessage(error as AuthError | Error);

  const isNetwork = typeof error !== 'string' && isNetworkError(error as Error);
  const isRateLimit = typeof error !== 'string' && isRateLimitError(error as Error);

  return (
    <div
      className={`p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 ${className}`}
      role="alert"
    >
      <div className="flex items-start gap-3">
        <svg
          className="w-5 h-5 flex-shrink-0 mt-0.5"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
          />
        </svg>
        <div className="flex-1">
          <p className="font-medium">{errorMessage}</p>
          {isNetwork && (
            <p className="text-sm mt-1 text-red-600">
              Please check your internet connection and try again.
            </p>
          )}
          {isRateLimit && (
            <p className="text-sm mt-1 text-red-600">
              Please wait a few minutes before trying again.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

