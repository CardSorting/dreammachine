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

export default function CreatePage() {
  const {
    isLoading,
    appState,
    story,
    loadingStatus,
    loadingProgress,
    error,
    generateStory,
    resetStory,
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
        story={story}
        loadingStatus={loadingStatus}
        loadingProgress={loadingProgress}
        error={error}
        onGenerateStory={generateStory}
        onResetStory={resetStory}
        onApiKeySuccess={handleApiKeySuccess}
      />
    </CreatePageLayout>
  );
}
