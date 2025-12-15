/**
 * State Component Registry
 * Declarative configuration for mapping app states to components
 * Follows the registry pattern for maintainable state-to-component mapping
 */

import React from 'react';
import { AppState } from '@/types';
import type { VideoGenerationResult } from '@/services/video-generation/client';
import { ApiSelectionModal } from '@/components/ApiSelectionModal';
import { InputSection } from '@/components/InputSection/InputSection';
import { VideoPreview } from '@/components/VideoPreview';
import { ProgressDisplay } from '@/components/ui/ProgressDisplay';
import { CreatePageErrorState } from './CreatePageErrorState';
import { ANIMATION_CLASSES } from '../constants';
import type { StoryGenerationHandler } from '../types';

/**
 * Props for state component renderers
 */
export interface StateComponentProps {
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

  [AppState.INPUT]: ({ onGenerateVideo }) => (
    <div className={`w-full ${ANIMATION_CLASSES.FADE_IN_UP}`}>
      <InputSection onSubmit={onGenerateVideo} isLoading={false} />
    </div>
  ),

  [AppState.PROCESSING_TEXT]: ({ loadingStatus, loadingProgress }) => (
    <ProgressDisplay
      status={loadingStatus}
      progress={loadingProgress}
      variant="bar"
      size="lg"
      showPlayfulMessages
      showTimeEstimate
    />
  ),

  [AppState.PROCESSING_IMAGES]: ({ loadingStatus, loadingProgress }) => (
    <ProgressDisplay
      status={loadingStatus}
      progress={loadingProgress}
      variant="bar"
      size="lg"
      showPlayfulMessages
      showTimeEstimate
    />
  ),

  [AppState.GENERATING_VIDEO]: ({ loadingStatus, loadingProgress }) => (
    <ProgressDisplay
      status={loadingStatus}
      progress={loadingProgress}
      variant="bar"
      size="lg"
      showPlayfulMessages
      showTimeEstimate
    />
  ),

  [AppState.VIDEO_READY]: ({ videoResult, onResetVideo }) => {
    if (!videoResult) {
      return null;
    }
    return (
      <div className={`w-full ${ANIMATION_CLASSES.FADE_IN}`}>
        <VideoPreview videoResult={videoResult} onReset={onResetVideo} />
      </div>
    );
  },

  [AppState.ERROR]: ({ error, onResetVideo }) => {
    if (!error) {
      return null;
    }
    return <CreatePageErrorState error={error} onRetry={onResetVideo} />;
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
