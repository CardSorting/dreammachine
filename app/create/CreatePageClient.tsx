'use client';

/**
 * Create Page - Refactored with world-class structure
 * 
 * Improvements:
 * - Separation of concerns (hooks, components, utilities)
 * - DRY principles (no duplicate code)
 * - Type safety
 * - Better error handling
 * - State machine pattern
 * - Industry-standard component composition
 * - Unified hook pattern for simplified API
 */

import React from 'react';
import { useCreatePage } from './hooks/useCreatePage';
import { CreatePageLayout } from './components/CreatePageLayout';
import { CreatePageContent } from './components/CreatePageContent';
import { CreatePageLoadingState } from './components/CreatePageLoadingState';

export default function CreatePageClient() {
  const {
    isLoading,
    appState,
    videoResult,
    loadingStatus,
    loadingProgress,
    error,
    generateVideo,
    resetVideo,
    handleApiKeySuccess,
  } = useCreatePage();

  // Show loading state during initialization
  if (isLoading) {
    return <CreatePageLoadingState />;
  }

  // Render main page content
  return (
    <CreatePageLayout>
      <CreatePageContent
        appState={appState}
        videoResult={videoResult}
        loadingStatus={loadingStatus}
        loadingProgress={loadingProgress}
        error={error}
        onGenerateVideo={generateVideo}
        onResetVideo={resetVideo}
        onApiKeySuccess={handleApiKeySuccess}
      />
    </CreatePageLayout>
  );
}
