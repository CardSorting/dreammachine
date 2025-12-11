/**
 * Loading state component for the create page
 * Extracted for reusability and consistency
 */

import React from 'react';
import { LoadingState } from '@/components/LoadingState';
import { LOADING_MESSAGES } from '../constants';

export const CreatePageLoadingState: React.FC = () => {
  return (
    <div className="h-screen flex items-center justify-center bg-stone-50">
      <LoadingState status={LOADING_MESSAGES.INITIALIZING} />
    </div>
  );
};
