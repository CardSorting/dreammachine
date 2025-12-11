/**
 * Alert component for displaying messages
 * 
 * Provides consistent styling for success, error, and info messages.
 */

import React from 'react';

export type AlertVariant = 'success' | 'error' | 'info' | 'warning';

export interface AlertProps {
  variant: AlertVariant;
  message: string;
  className?: string;
  onDismiss?: () => void;
}

const variantStyles = {
  success: 'bg-green-50 border-green-200 text-green-700',
  error: 'bg-red-50 border-red-200 text-red-700',
  info: 'bg-blue-50 border-blue-200 text-blue-700',
  warning: 'bg-yellow-50 border-yellow-200 text-yellow-700',
};

export const Alert: React.FC<AlertProps> = ({
  variant,
  message,
  className = '',
  onDismiss,
}) => {
  return (
    <div
      className={`
        mb-6 p-4 border rounded-lg
        ${variantStyles[variant]}
        ${className}
      `.trim().replace(/\s+/g, ' ')}
      role="alert"
    >
      <div className="flex items-start justify-between">
        <p className="flex-1">{message}</p>
        {onDismiss && (
          <button
            onClick={onDismiss}
            className="ml-4 text-current opacity-70 hover:opacity-100 transition-opacity"
            aria-label="Dismiss"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
};
