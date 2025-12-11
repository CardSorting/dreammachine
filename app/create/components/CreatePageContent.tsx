/**
 * Main content component for the create page
 * Handles rendering different states based on app state
 */

/**
 * Main content component for the create page
 * Handles rendering different states based on app state
 * Uses state machine pattern for predictable rendering
 */

import React, { useMemo } from 'react';
import { AppState, Story } from '@/types';
import { ApiSelectionModal } from '@/components/ApiSelectionModal';
import { InputSection } from '@/components/InputSection';
import { BookViewer } from '@/components/BookViewer';
import { LoadingState } from '@/components/LoadingState';
import { CreatePageErrorState } from './CreatePageErrorState';
import type { StoryGenerationHandler } from '../types';
import { ANIMATION_CLASSES } from '../constants';

interface CreatePageContentProps {
  appState: AppState;
  story: Story | null;
  loadingStatus: string;
  loadingProgress: number;
  error: string | null;
  onGenerateStory: StoryGenerationHandler;
  onResetStory: () => void;
  onApiKeySuccess: () => void;
}

/**
 * State-based content renderer
 * Maps app states to appropriate UI components
 */
export const CreatePageContent: React.FC<CreatePageContentProps> = ({
  appState,
  story,
  loadingStatus,
  loadingProgress,
  error,
  onGenerateStory,
  onResetStory,
  onApiKeySuccess,
}) => {
  // Memoize state-based rendering for performance
  const content = useMemo(() => {
    switch (appState) {
      case AppState.API_KEY_SELECT:
        return <ApiSelectionModal onSuccess={onApiKeySuccess} />;

      case AppState.INPUT:
        return (
          <div className={`w-full ${ANIMATION_CLASSES.FADE_IN_UP}`}>
            <InputSection onSubmit={onGenerateStory} isLoading={false} />
          </div>
        );

      case AppState.PROCESSING_TEXT:
        return (
          <LoadingState status={loadingStatus} progress={loadingProgress} />
        );

      case AppState.VIEWING:
        if (!story) {
          return null;
        }
        return (
          <div className={`w-full ${ANIMATION_CLASSES.FADE_IN}`}>
            <BookViewer story={story} onReset={onResetStory} />
          </div>
        );

      case AppState.ERROR:
        if (!error) {
          return null;
        }
        return <CreatePageErrorState error={error} onRetry={onResetStory} />;

      default:
        return null;
    }
  }, [
    appState,
    story,
    loadingStatus,
    loadingProgress,
    error,
    onGenerateStory,
    onResetStory,
    onApiKeySuccess,
  ]);

  return content;
};
