/**
 * Error state component for the create page
 * Extracted from inline JSX for better maintainability
 * 
 * Memoized to prevent unnecessary re-renders when props haven't changed.
 * The onRetry callback should be stable (memoized) in the parent component.
 */

import React, { memo } from 'react';
import { ErrorState } from '@/components/ui/ErrorState';

/**
 * Props for CreatePageErrorState component
 */
export interface CreatePageErrorStateProps {
  error: string;
  onRetry: () => void;
}

/**
 * Error state component displayed when story generation fails
 * Provides user-friendly error message and retry action
 */
export const CreatePageErrorState: React.FC<CreatePageErrorStateProps> = memo(({
  error,
  onRetry,
}) => {
  return (
    <ErrorState
      title="Oh no! The ink spilled."
      message={error}
      action={{
        label: 'Try Again',
        onClick: onRetry,
      }}
      className="min-h-[calc(100vh-4rem)]"
    />
  );
}, (prevProps, nextProps) => {
  // Custom comparison: only re-render if error or onRetry changes
  return prevProps.error === nextProps.error && prevProps.onRetry === nextProps.onRetry;
});

CreatePageErrorState.displayName = 'CreatePageErrorState';
