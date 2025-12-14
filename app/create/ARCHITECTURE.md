# Create Page Architecture Documentation

## Overview

The `/create` route implements a world-class architecture following industry best practices, DRY principles, and modern React patterns. This document provides comprehensive documentation of the architecture, patterns, and usage.

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [State Management](#state-management)
3. [Component Structure](#component-structure)
4. [Hooks Architecture](#hooks-architecture)
5. [Type System](#type-system)
6. [Error Handling](#error-handling)
7. [Performance Optimizations](#performance-optimizations)
8. [Usage Examples](#usage-examples)

## Architecture Overview

The create page follows a **layered architecture** with clear separation of concerns:

```
┌─────────────────────────────────────┐
│         Page Component              │
│      (app/create/page.tsx)          │
└──────────────┬──────────────────────┘
               │
               ▼
┌─────────────────────────────────────┐
│      Facade Hook (useCreatePage)   │
│   Combines all business logic      │
└──────────────┬──────────────────────┘
               │
       ┌───────┴────────┐
       ▼                ▼
┌──────────────┐  ┌──────────────┐
│ State Hooks  │  │  UI Hooks    │
└──────────────┘  └──────────────┘
       │                │
       ▼                ▼
┌──────────────┐  ┌──────────────┐
│  Components  │  │   Utilities   │
└──────────────┘  └──────────────┘
```

### Key Principles

- **Single Responsibility**: Each module has one clear purpose
- **DRY (Don't Repeat Yourself)**: Zero duplicate code
- **Type Safety**: Full TypeScript coverage with strict types
- **Performance**: Optimized with memoization and efficient re-renders
- **Maintainability**: Clear structure and comprehensive documentation

## State Management

### State Machine Pattern

The create page uses a **state machine pattern** to manage application state transitions:

```typescript
enum AppState {
  API_KEY_SELECT = 'API_KEY_SELECT',
  INPUT = 'INPUT',
  PROCESSING_TEXT = 'PROCESSING_TEXT',     // Legacy (unused)
  PROCESSING_IMAGES = 'PROCESSING_IMAGES', // Legacy (unused)
  GENERATING_VIDEO = 'GENERATING_VIDEO',   // Active: Video generation in progress
  VIDEO_READY = 'VIDEO_READY',             // Active: Video ready for download/upload
  ERROR = 'ERROR'
}
```

### State Flow

```
API_KEY_SELECT → INPUT → GENERATING_VIDEO → VIDEO_READY
                              ↓
                            ERROR
```

> **Note**: See `docs/CREATE_TO_VIDEO_FLOW.md` for the complete flow documentation.

### State Selectors

State selectors provide computed state values:

```typescript
import { isProcessingState, isViewingState } from '@/app/create';

// Check if app is processing
const isProcessing = isProcessingState(appState);

// Check if story is ready to view
const canView = isViewingState(appState) && story !== null;
```

## Component Structure

### Component Hierarchy

```
CreatePage (page.tsx)
├── CreatePageLayout
│   ├── Header
│   └── CreatePageContent (state-based rendering)
│       ├── ApiSelectionModal (API_KEY_SELECT state)
│       ├── InputSection (INPUT state)
│       ├── ProcessingState (GENERATING_VIDEO state)
│       ├── VideoPreview (VIDEO_READY state)
│       └── CreatePageErrorState (ERROR state)
└── Footer
```

### State Component Registry

The `CreatePageContent` component uses a **declarative state component registry** pattern:

```typescript
// State-to-component mapping
const STATE_COMPONENT_REGISTRY = {
  [AppState.INPUT]: ({ onGenerateVideo }) => <InputSection ... />,
  [AppState.GENERATING_VIDEO]: ({ loadingStatus, loadingProgress }) => <ProcessingState ... />,
  [AppState.VIDEO_READY]: ({ videoResult }) => <VideoPreview ... />,
  [AppState.ERROR]: ({ error, onResetVideo }) => <CreatePageErrorState ... />,
  // ... other states
};
```

**Benefits:**
- Easy to add new states
- Maintainable state-to-component mapping
- Type-safe state transitions

## Hooks Architecture

### Hook Hierarchy

```
useCreatePage (Facade)
├── useCreatePageAuth (Authentication)
├── useAppInitialization (App setup)
├── useVideoGeneration (Video generation orchestration)
│   └── useVideoGenerationState (State machine)
└── useAppStateMachine (State transitions)
```

> **Note**: The video generation flow uses `VideoGenerationCoordinator` (client-side) 
> which calls the server action `generateVideoFromAudioAction` for the server phase.

### Main Hooks

#### `useCreatePage`

The main facade hook that combines all create page logic:

```typescript
const {
  isLoading,
  isAuthenticated,
  appState,
  videoResult,
  loadingStatus,
  loadingProgress,
  error,
  generateVideo,
  resetVideo,
  handleApiKeySuccess,
} = useCreatePage();
```

#### `useVideoGeneration`

Orchestrates video generation using the VideoGenerationCoordinator:

```typescript
const {
  appState,
  videoResult,
  loadingStatus,
  loadingProgress,
  error,
  generateVideo,
  resetVideo,
} = useVideoGeneration(initialAppState);
```

## Type System

### Branded Types

Branded types prevent accidental mixing of different ID types:

```typescript
type JobId = string & { readonly __brand: 'JobId' };
type StoryId = string & { readonly __brand: 'StoryId' };

// Create branded IDs
const jobId = createJobId('job-123');
const storyId = createStoryId('story-456');
```

### Discriminated Unions

Discriminated unions provide type-safe state handling:

```typescript
type StoryGenerationInput =
  | { type: 'text'; data: string; file?: never }
  | { type: 'audio'; file: File; mimeType: string; data: string };

// TypeScript narrows the type based on 'type' field
if (input.type === 'audio') {
  // input.file is guaranteed to exist
  console.log(input.file.name);
}
```

## Error Handling

### Centralized Error Utilities

All error handling uses centralized utilities:

```typescript
import { formatErrorMessage, logError } from '@/app/create/utils/errorUtils';

try {
  await someOperation();
} catch (error) {
  const message = formatErrorMessage(error);
  logError(error, 'OperationContext');
  setError(message);
}
```

### Error Handling Hook

```typescript
const { handleError, logError } = useErrorBoundary();

try {
  await operation();
} catch (error) {
  const message = handleError(error);
  logError(error, 'Context');
}
```

## Performance Optimizations

### Memoization Strategy

1. **Components**: React.memo for stable props
2. **Callbacks**: useCallback for event handlers
3. **Computed Values**: useMemo for expensive calculations
4. **State Objects**: Memoized to prevent unnecessary re-renders

### Example

```typescript
// Memoized component
export const CreatePageContent = memo(({ appState, story, ... }) => {
  const content = useMemo(() => {
    return renderStateComponent({ appState, story, ... });
  }, [appState, story, ...]);
  
  return <>{content}</>;
}, (prev, next) => {
  // Custom comparison for optimal re-renders
  return prev.appState === next.appState && prev.story === next.story;
});
```

## Usage Examples

### Basic Usage

```typescript
import { useCreatePage } from '@/app/create';

function CreatePage() {
  const {
    isLoading,
    appState,
    videoResult,
    loadingStatus,
    loadingProgress,
    error,
    generateVideo,
    resetVideo,
  } = useCreatePage();

  if (isLoading) {
    return <CreatePageLoadingState />;
  }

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
      />
    </CreatePageLayout>
  );
}
```

### Custom Hook Composition

```typescript
import { useVideoGeneration } from '@/app/create/hooks/useVideoGeneration';
import { useErrorBoundary } from '@/app/create/hooks/useErrorBoundary';

function CustomVideoGenerator() {
  const { handleError } = useErrorBoundary();
  const { generateVideo, videoResult, error } = useVideoGeneration();

  const handleSubmit = async (input) => {
    try {
      await generateVideo(input);
    } catch (error) {
      const message = handleError(error);
      console.error(message);
    }
  };

  return <YourCustomUI />;
}
```

### Validation

```typescript
import { validateStoryInput, isInputReady } from '@/app/create';

const input: StoryGenerationInput = {
  type: 'text',
  data: 'Your story text...',
};

// Validate input
const validation = validateStoryInput(input);
if (!validation.isValid) {
  console.error(validation.error);
}

// Check if ready for submission
if (isInputReady(input)) {
  await generateStory(input);
}
```

### State Selectors

```typescript
import { AppState } from '@/types';

// Check if generating video
if (appState === AppState.GENERATING_VIDEO) {
  // Show loading UI with progress
}

// Check if video is ready
if (appState === AppState.VIDEO_READY && videoResult) {
  // Show video preview
}

// Check for error
if (appState === AppState.ERROR && error) {
  // Show error state
}
```

## File Structure

```
app/create/
├── components/
│   ├── CreatePageContent.tsx        # State-based content renderer
│   ├── CreatePageErrorState.tsx     # Error display component
│   ├── CreatePageLayout.tsx         # Page layout wrapper
│   ├── CreatePageLoadingState.tsx   # Loading state component
│   └── stateComponentRegistry.tsx   # State-to-component mapping
├── hooks/
│   ├── useCreatePage.ts             # Main facade hook
│   ├── useVideoGeneration.ts        # Video generation orchestration
│   ├── useVideoGenerationState.ts   # State machine
│   ├── useAppStateMachine.ts        # State machine transitions
│   ├── useCreatePageAuth.ts         # Authentication logic
│   └── useErrorBoundary.ts          # Error handling utilities
├── utils/
│   ├── errorUtils.ts                # Centralized error handling
│   ├── validation.ts                # Input validation
│   ├── stateSelectors.ts            # State selector functions
│   ├── stageDetection.ts            # Progress stage detection
│   ├── storyGenerationUtils.ts      # Story generation helpers
│   └── queryKeys.ts                 # React Query keys
├── constants.ts                     # Configuration constants
├── types.ts                         # Type definitions (StoryGenerationInput)
├── index.ts                         # Public exports
└── page.tsx                         # Main page component
```

### Related Services

```
services/video-generation/
├── VideoGenerationCoordinator.ts    # Client: Coordinates full flow
├── VideoGenerationOrchestrator.ts   # Server: Story + image generation
├── types.ts                         # Service types (VideoGenerationInput)
└── progress/
    └── VideoGenerationProgressReporter.ts

services/video-export/
├── VideoExportService.ts            # Entry point for video rendering
├── pipeline/VideoExportPipeline.ts  # State management
└── orchestration/VideoExportOrchestrator.ts
```

## Best Practices

1. **Always use the facade hook** (`useCreatePage`) unless you need fine-grained control
2. **Memoize callbacks** passed to child components
3. **Use state selectors** for computed state values
4. **Handle errors** using centralized error utilities
5. **Validate input** before submission
6. **Use branded types** for IDs to prevent type errors
7. **Leverage discriminated unions** for type-safe state handling

## Migration Guide

If you're migrating from the old implementation:

1. Replace direct hook usage with `useCreatePage`
2. Update error handling to use `formatErrorMessage`
3. Use state selectors instead of direct state checks
4. Replace inline error handling with `useErrorBoundary`
5. Use branded types for IDs

## Testing

The architecture is designed for easy testing:

- **Hooks**: Can be tested in isolation
- **Components**: Clear props interfaces for testing
- **Utilities**: Pure functions, easy to unit test
- **State Selectors**: Pure functions, testable independently

## Performance Considerations

- All components are memoized where appropriate
- State updates are optimized to prevent unnecessary re-renders
- React Query handles server state caching and polling
- Callbacks are memoized to maintain stable references

## Future Enhancements

Potential areas for future improvement:

1. Add state persistence (localStorage/sessionStorage)
2. Implement optimistic updates for better UX
3. Add state machine visualization/debugging tools
4. Consider Zustand/Redux if state complexity grows
5. Add performance monitoring hooks
