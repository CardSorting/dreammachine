/**
 * Main content component for the create page
 * Handles rendering different states based on app state
 * Uses declarative state component registry for maintainable rendering
 * 
 * This component uses a registry pattern to map app states to components,
 * making it easy to add new states or modify existing ones without
 * modifying the component logic itself.
 */

import React, { useMemo, memo } from 'react';
import { AppState } from '@/types';
import type { VideoGenerationResult } from '@/services/video-generation/client';
import type { StoryGenerationHandler } from '../types';
import { renderStateComponent, type StateComponentProps } from './stateComponentRegistry';

/**
 * Props for the CreatePageContent component
 */
export interface CreatePageContentProps {
  appState: AppState;
  videoResult: VideoGenerationResult | null;
  loadingStatus: string;
  loadingProgress: number;
  error: string | null;
  onGenerateVideo: StoryGenerationHandler;
  onResetVideo: () => void;
  onApiKeySuccess: () => void;
}

/**
 * State-based content renderer
 * Uses declarative state component registry for rendering
 * 
 * Memoized to prevent unnecessary re-renders when props haven't changed.
 * The component registry pattern makes state-to-component mapping maintainable.
 */
export const CreatePageContent: React.FC<CreatePageContentProps> = memo(({
  appState,
  videoResult,
  loadingStatus,
  loadingProgress,
  error,
  onGenerateVideo,
  onResetVideo,
  onApiKeySuccess,
}) => {
  // Memoize state-based rendering using the declarative registry
  const content = useMemo(() => {
    const props: StateComponentProps = {
      appState,
      videoResult,
      loadingStatus,
      loadingProgress,
      error,
      onGenerateVideo,
      onResetVideo,
      onApiKeySuccess,
    };
    return renderStateComponent(props);
  }, [
    appState,
    videoResult,
    loadingStatus,
    loadingProgress,
    error,
    onGenerateVideo,
    onResetVideo,
    onApiKeySuccess,
  ]);

  return <>{content}</>;
}, (prevProps, nextProps) => {
  // Custom comparison function for React.memo
  // Only re-render if relevant props have changed
  return (
    prevProps.appState === nextProps.appState &&
    prevProps.videoResult === nextProps.videoResult &&
    prevProps.loadingStatus === nextProps.loadingStatus &&
    prevProps.loadingProgress === nextProps.loadingProgress &&
    prevProps.error === nextProps.error &&
    prevProps.onGenerateVideo === nextProps.onGenerateVideo &&
    prevProps.onResetVideo === nextProps.onResetVideo &&
    prevProps.onApiKeySuccess === nextProps.onApiKeySuccess
  );
});

CreatePageContent.displayName = 'CreatePageContent';
