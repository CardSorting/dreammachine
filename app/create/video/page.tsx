'use client';

/**
 * Video Generation Page
 * Dedicated page for generating videos from audio input
 * 
 * This page focuses solely on video generation workflow:
 * 1. Audio input
 * 2. Video generation
 * 3. Video preview and upload
 */

import React from 'react';
import { useCreatePage } from '../hooks/useCreatePage';
import { CreatePageLayout } from '../components/CreatePageLayout';
import { CreatePageContent } from '../components/CreatePageContent';
import { CreatePageLoadingState } from '../components/CreatePageLoadingState';

export default function VideoGenerationPage() {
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
