/**
 * Error state component for the create page
 * Extracted from inline JSX for better maintainability
 */

import React from 'react';
import { ErrorState } from '@/components/ui/ErrorState';

interface CreatePageErrorStateProps {
  error: string;
  onRetry: () => void;
}

export const CreatePageErrorState: React.FC<CreatePageErrorStateProps> = ({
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
};
