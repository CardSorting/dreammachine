'use client';

import React from 'react';
import { useSafeTranslations } from '@/hooks/useSafeTranslations';

interface LoadingStateProps {
  status: string;
  progress?: number; // 0-100
  message?: string; // Optional custom message
}

export const LoadingState: React.FC<LoadingStateProps> = ({ status, progress, message }) => {
  const t = useSafeTranslations('common');
  const defaultMessage = message || t('processingDefault', { defaultValue: 'Processing...' });

  return (
    <div className="flex flex-col items-center justify-center py-20 animate-fade-in">
      <div className="relative w-24 h-24 mb-8">
        <div className="absolute inset-0 border-4 border-stone-200 rounded-full"></div>
        <div 
          className="absolute inset-0 border-4 border-indigo-600 rounded-full border-t-transparent animate-spin"
        ></div>
        <div className="absolute inset-0 flex items-center justify-center font-serif font-bold text-indigo-600 text-lg">
           {progress ? `${Math.round(progress)}%` : ''}
        </div>
      </div>
      <h3 className="text-2xl font-serif text-stone-800 mb-2">{status}</h3>
      {defaultMessage && (
        <p className="text-stone-500 max-w-sm text-center">{defaultMessage}</p>
      )}
    </div>
  );
};
