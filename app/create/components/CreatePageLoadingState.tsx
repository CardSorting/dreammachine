/**
 * Loading state component for the create page
 * Extracted for reusability and consistency
 * 
 * Memoized since it has no props and renders static content.
 * This prevents unnecessary re-renders during parent component updates.
 */

import React, { memo } from 'react';
import { LoadingState } from '@/components/LoadingState';
import { LOADING_MESSAGES } from '../constants';

/**
 * Loading state component displayed during page initialization
 * Shows a loading indicator while the create page is initializing
 */
export const CreatePageLoadingState: React.FC = memo(() => {
  return (
    <div className="h-screen flex items-center justify-center bg-stone-50">
      <LoadingState status={LOADING_MESSAGES.INITIALIZING} />
    </div>
  );
});

CreatePageLoadingState.displayName = 'CreatePageLoadingState';
