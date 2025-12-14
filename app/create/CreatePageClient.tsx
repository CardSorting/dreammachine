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

import React, { useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useCreatePage } from './hooks/useCreatePage';
import { CreatePageLayout } from './components/CreatePageLayout';
import { CreatePageContent } from './components/CreatePageContent';
import { CreatePageLoadingState } from './components/CreatePageLoadingState';

export default function CreatePageClient() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const storyId = searchParams.get('storyId');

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

  // Handle storyId query parameter (for draft editing)
  useEffect(() => {
    if (storyId && !isLoading) {
      // If storyId is present, this is a draft edit attempt
      // Since the create page is designed for NEW video generation,
      // redirect to profile with a message or show info
      // For now, we'll just log and let the user know
      console.log('[CreatePage] Draft storyId detected:', storyId);
      // TODO: Implement draft loading or show appropriate message
      // For now, removing storyId from URL to prevent confusion
      const newUrl = window.location.pathname;
      router.replace(newUrl);
    }
  }, [storyId, isLoading, router]);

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
