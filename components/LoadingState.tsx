'use client';

/**
 * Loading State Component
 * 
 * @deprecated Use ProgressDisplay from '@/components/ui/ProgressDisplay' instead
 * This file is kept for backwards compatibility
 */

import React from 'react';
import { LoadingSpinner } from './ui/ProgressDisplay';

interface LoadingStateProps {
  status: string;
  progress?: number;
  message?: string;
}

/**
 * @deprecated Use ProgressDisplay instead
 */
export const LoadingState: React.FC<LoadingStateProps> = ({ status, progress, message }) => (
  <LoadingSpinner status={status} progress={progress} message={message} />
);
