/**
 * State Component Registry
 * Declarative configuration for mapping app states to components
 * Follows the registry pattern for maintainable state-to-component mapping
 */

import React from 'react';
import { AppState, Story } from '@/types';
import { ApiSelectionModal } from '@/components/ApiSelectionModal';
import { InputSection } from '@/components/InputSection';
import { BookViewer } from '@/components/BookViewer';
import { LoadingState } from '@/components/LoadingState';
import { CreatePageErrorState } from './CreatePageErrorState';
import { ANIMATION_CLASSES } from '../constants';
import type { StoryGenerationHandler } from '../types';

/**
 * Props for state component renderers
 */
export interface StateComponentProps {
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
 * State component renderer function type
 */
type StateComponentRenderer = (props: StateComponentProps) => React.ReactNode | null;

/**
 * Registry mapping app states to their component renderers
 * This declarative approach makes it easy to add new states or modify existing ones
 */
export const STATE_COMPONENT_REGISTRY: Record<AppState, StateComponentRenderer> = {
  [AppState.API_KEY_SELECT]: ({ onApiKeySuccess }) => (
    <ApiSelectionModal onSuccess={onApiKeySuccess} />
  ),

  [AppState.INPUT]: ({ onGenerateStory }) => (
    <div className={`w-full ${ANIMATION_CLASSES.FADE_IN_UP}`}>
      <InputSection onSubmit={onGenerateStory} isLoading={false} />
    </div>
  ),

  [AppState.PROCESSING_TEXT]: ({ loadingStatus, loadingProgress }) => (
    <LoadingState status={loadingStatus} progress={loadingProgress} />
  ),

  [AppState.PROCESSING_IMAGES]: ({ loadingStatus, loadingProgress }) => (
    <LoadingState status={loadingStatus} progress={loadingProgress} />
  ),

  [AppState.VIEWING]: ({ story, onResetStory }) => {
    if (!story) {
      return null;
    }
    return (
      <div className={`w-full ${ANIMATION_CLASSES.FADE_IN}`}>
        <BookViewer story={story} onReset={onResetStory} />
      </div>
    );
  },

  [AppState.ERROR]: ({ error, onResetStory }) => {
    if (!error) {
      return null;
    }
    return <CreatePageErrorState error={error} onRetry={onResetStory} />;
  },
};

/**
 * Renders the appropriate component for the given app state
 * Uses the state component registry for declarative rendering
 * 
 * @param props - All props needed for state component rendering
 * @returns The rendered component for the current state, or null
 */
export function renderStateComponent(props: StateComponentProps): React.ReactNode | null {
  const renderer = STATE_COMPONENT_REGISTRY[props.appState];
  if (!renderer) {
    console.warn(`No renderer found for app state: ${props.appState}`);
    return null;
  }
  return renderer(props);
}
