# Create Page to Finished Video - Unified Flow Architecture

## Overview

This document describes the complete, centralized flow from the `/create` page to a finished video. The flow crosses server and client boundaries with clear separation of concerns.

## Architecture Principles

1. **Atomic Observability**: Every operation is traced with metrics, logging, and distributed tracing
2. **Separation of Concerns**: Clear boundaries between UI, hooks, services, and server actions
3. **DRY Compliance**: Single source of truth for types, constants, and error handling
4. **Industry-Standard Patterns**: OpenTelemetry-compatible observability, adapter pattern for progress

## High-Level Flow Diagram

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                              USER INTERFACE                                     │
│                                                                                 │
│  ┌──────────────────┐     ┌──────────────────┐     ┌──────────────────┐        │
│  │   InputSection   │ ──▶ │  ProcessingState │ ──▶ │   VideoPreview   │        │
│  │  (Audio Upload)  │     │   (Progress UI)  │     │ (Download/Upload)│        │
│  └──────────────────┘     └──────────────────┘     └──────────────────┘        │
│           │                        ▲                        ▲                   │
└───────────┼────────────────────────┼────────────────────────┼───────────────────┘
            │                        │                        │
            ▼                        │                        │
┌─────────────────────────────────────────────────────────────────────────────────┐
│                          REACT HOOKS LAYER                                      │
│                                                                                 │
│  ┌──────────────────────────────────────────────────────────────────────┐      │
│  │                      useCreatePage (Facade)                          │      │
│  │  ┌─────────────────┐  ┌──────────────────┐  ┌────────────────────┐  │      │
│  │  │useCreatePageAuth│  │useVideoGeneration│  │useAppStateMachine  │  │      │
│  │  └─────────────────┘  └────────┬─────────┘  └────────────────────┘  │      │
│  └────────────────────────────────┼─────────────────────────────────────┘      │
│                                   │                                             │
│                                   ▼                                             │
│  ┌──────────────────────────────────────────────────────────────────────┐      │
│  │               useVideoGenerationState (State Machine)                │      │
│  │  States: INPUT → GENERATING_VIDEO → VIDEO_READY | ERROR              │      │
│  └──────────────────────────────────────────────────────────────────────┘      │
│                                                                                 │
└─────────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                      VIDEO GENERATION COORDINATOR (Client)                      │
│                      services/video-generation/VideoGenerationCoordinator.ts    │
│                                                                                 │
│  • Coordinates entire flow across server/client boundary                        │
│  • Manages progress aggregation via VideoGenerationProgressReporter             │
│  • Handles abort signals and error mapping                                      │
│                                                                                 │
└─────────────────────────────────────────────────────────────────────────────────┘
                                    │
            ┌───────────────────────┴───────────────────────┐
            │                                               │
            ▼                                               ▼
┌───────────────────────────────────┐     ┌───────────────────────────────────────┐
│    SERVER PHASE (0-50%)           │     │     CLIENT PHASE (50-100%)            │
│                                   │     │                                        │
│  Server Action:                   │     │  VideoExportService                   │
│  generateVideoFromAudioAction()   │     │  ├── VideoExportPipeline              │
│         │                         │     │  └── VideoExportOrchestrator          │
│         ▼                         │     │                                        │
│  VideoGenerationOrchestrator      │     │  ┌─────────────────────────────┐      │
│  (Server-only)                    │     │  │   Stage: Video Rendering   │      │
│  ├── GeminiService (Audio→Story)  │     │  │   Progress: 50-100%        │      │
│  └── ImageGenerationOrchestrator  │     │  │   - Audio preparation      │      │
│                                   │     │  │   - Frame rendering        │      │
│  ┌─────────────────────────────┐  │     │  │   - Video encoding         │      │
│  │ Stage: Audio Analysis       │  │     │  │   - Muxing to MP4          │      │
│  │ Progress: 0-10%             │  │     │  └─────────────────────────────┘      │
│  └─────────────────────────────┘  │     │                                        │
│  ┌─────────────────────────────┐  │     └───────────────────────────────────────┘
│  │ Stage: Image Generation     │  │
│  │ Progress: 10-50%            │  │
│  └─────────────────────────────┘  │
│                                   │
└───────────────────────────────────┘
```

## Progress Stages

| Stage | Progress Range | Description | Location |
|-------|----------------|-------------|----------|
| Audio Analysis | 0-10% | Gemini transcribes audio and generates story structure | Server |
| Image Generation | 10-50% | Replicate generates images for each page | Server (via queue) |
| Video Rendering | 50-100% | WebCodecs renders video frames | Client |
| Complete | 100% | Video ready for download/upload | Client |

## AppState Flow

```
┌─────────────────┐
│ API_KEY_SELECT  │ (if API key needed)
└────────┬────────┘
         │
         ▼
┌─────────────────┐     generateVideo()     ┌─────────────────────┐
│      INPUT      │ ──────────────────────▶ │  GENERATING_VIDEO   │
└─────────────────┘                         └──────────┬──────────┘
         ▲                                             │
         │ resetVideo()                    ┌───────────┼───────────┐
         │                                 │ Success   │   Error   │
         │                                 ▼           │           ▼
┌─────────────────┐                 ┌──────────────┐   │    ┌──────────┐
│   VIDEO_READY   │ ◀───────────────┤  Processing  │   └───▶│  ERROR   │
└─────────────────┘                 └──────────────┘        └──────────┘
```

## File Structure

```
/app/create/
├── page.tsx                          # Entry point
├── CreatePageClient.tsx              # Client component
├── types.ts                          # Input types (StoryGenerationInput)
├── constants.ts                      # UI constants, messages
├── hooks/
│   ├── useCreatePage.ts              # Facade hook (main entry)
│   ├── useVideoGeneration.ts         # Video generation orchestration
│   ├── useVideoGenerationState.ts    # State machine
│   ├── useAppStateMachine.ts         # State transitions
│   └── useCreatePageAuth.ts          # Auth handling
├── components/
│   ├── CreatePageContent.tsx         # State-based renderer
│   ├── stateComponentRegistry.tsx    # State → Component mapping
│   └── ...
└── utils/
    ├── stageDetection.ts             # Progress stage detection
    └── ...

/services/video-generation/
├── index.ts                          # Exports
├── VideoGenerationCoordinator.ts     # CLIENT: Coordinates full flow
├── VideoGenerationOrchestrator.ts    # SERVER: Story + images
├── types.ts                          # Service types (VideoGenerationInput)
├── progress/
│   └── VideoGenerationProgressReporter.ts  # Progress aggregation
└── config/
    └── VideoGenerationConfig.ts      # Progress thresholds

/services/video-export/
├── index.ts                          # Exports
├── VideoExportService.ts             # Entry point for video rendering
├── pipeline/
│   └── VideoExportPipeline.ts        # State management
├── orchestration/
│   └── VideoExportOrchestrator.ts    # Rendering orchestration
└── ...

/app/actions/
└── video-generation.ts               # Server action wrapper
```

## Component Responsibilities

### UI Layer

| Component | Responsibility |
|-----------|----------------|
| `InputSection` | Audio file upload, style selection, context input |
| `ProcessingState` | Progress bar, stage indicators, status messages |
| `VideoPreview` | Video player, download button, upload to feed |

### Hook Layer

| Hook | Responsibility |
|------|----------------|
| `useCreatePage` | Facade hook - combines all logic into simple API |
| `useVideoGeneration` | Orchestrates video generation, manages state |
| `useVideoGenerationState` | State machine for AppState transitions |
| `useAppStateMachine` | Handles state sync with initialization |

### Service Layer

| Service | Location | Responsibility |
|---------|----------|----------------|
| `VideoGenerationCoordinator` | Client | Coordinates server + client phases |
| `VideoGenerationOrchestrator` | Server | Generates story structure and images |
| `VideoExportService` | Client | Renders video from story |

## Type Definitions

### StoryGenerationInput (UI Layer)
```typescript
// app/create/types.ts
interface StoryGenerationInput {
  type: 'audio';
  file: File;
  data: string;       // base64 encoded
  mimeType: string;
  styleId?: string;
  context?: string;
}
```

### VideoGenerationInput (Service Layer)
```typescript
// services/video-generation/types.ts
interface VideoGenerationInput {
  audioBlob: File | Blob;
  audioBase64: string;
  mimeType: string;
  styleId?: string;
  context?: string;
}
```

### VideoGenerationResult (Output)
```typescript
// services/video-generation/types.ts
interface VideoGenerationResult {
  videoBlob: Blob;
  videoUrl: string;
  metadata: {
    thumbnail: Blob;
    duration: number;
  };
  story: Story;
}
```

## Progress Reporting Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                  VideoGenerationProgressReporter                 │
│                                                                  │
│  Aggregates progress from multiple stages into unified 0-100%   │
│                                                                  │
│  ┌──────────────────┐                                           │
│  │ Stage: audio-analysis     │ → Maps to 0-10%                  │
│  │ Stage: image-generation   │ → Maps to 10-50%                 │
│  │ Stage: video-rendering    │ → Maps to 50-100%                │
│  └──────────────────┘                                           │
│                                                                  │
│  Input: stage, stageProgress (0-100% within stage)              │
│  Output: aggregatedProgress (0-100% overall)                    │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

## Error Handling Flow

```
1. User action triggers error
       │
       ▼
2. Error caught in useVideoGeneration
       │
       ▼
3. setError(message) called
       │
       ▼
4. AppState → ERROR
       │
       ▼
5. CreatePageErrorState rendered
       │
       ▼
6. User clicks "Retry" → resetVideo() → AppState → INPUT
```

## Key Design Decisions

### 1. Server/Client Boundary
- **Server-only code**: GeminiService (API keys), ImageGenerationOrchestrator (API calls)
- **Client-only code**: VideoExportService (WebCodecs), IndexedDB storage
- **Boundary**: VideoGenerationCoordinator calls server action for server phase

### 2. Progress Aggregation
- Each phase reports 0-100% within its stage
- VideoGenerationProgressReporter maps to overall 0-100%
- UI receives unified progress for smooth progress bar

### 3. State Machine
- Single source of truth: `useVideoGenerationState`
- Clear transitions prevent invalid states
- Error state preserves context for retry

### 4. Type Adaptation
- UI uses `StoryGenerationInput` (File-based)
- Services use `VideoGenerationInput` (Blob-based)
- `adaptStoryGenerationInputToVideoGenerationInput()` converts between them

### 5. Naming Conventions

| Name | Layer | Purpose |
|------|-------|---------|
| **Coordinator** | Client | Coordinates across server/client boundary |
| **Orchestrator** | Single layer | Orchestrates multiple services within a layer |
| **Service** | Any | Single-responsibility service |
| **Pipeline** | Any | Multi-stage workflow with state management |

The naming follows this pattern:
- `VideoGenerationCoordinator` - Client-side, coordinates server action + client rendering
- `VideoGenerationOrchestrator` - Server-side, orchestrates Gemini + image generation
- `VideoExportService` - Client-side, entry point for video rendering
- `VideoExportOrchestrator` - Client-side, orchestrates audio prep + encoding + muxing

## Usage Example

```typescript
// In React component
import { useCreatePage } from '@/app/create';

function CreatePage() {
  const {
    appState,          // Current state: INPUT, GENERATING_VIDEO, VIDEO_READY, ERROR
    videoResult,       // VideoGenerationResult when VIDEO_READY
    loadingProgress,   // 0-100 during GENERATING_VIDEO
    loadingStatus,     // Human-readable status message
    error,             // Error message when ERROR
    generateVideo,     // (input: StoryGenerationInput) => Promise<void>
    resetVideo,        // () => void - reset to INPUT
  } = useCreatePage();

  // Component renders based on appState
  // See stateComponentRegistry.tsx for mapping
}
```

## Observability Infrastructure

### Location
`services/shared/observability/`

### Components

| Component | Purpose |
|-----------|---------|
| `Span` / `withAsyncSpan` | Distributed tracing for operations |
| `MetricsCollector` | Counters, histograms, gauges |
| `ObservabilityLogger` | Structured logging with trace context |
| `FlowObserver` | Multi-stage flow observation |
| `Observability` | Unified facade for all observability features |

### Usage

```typescript
import { getObservability, withAsyncSpan, createFlowObserver } from '@/services/shared/observability';

// Simple operation tracing
const result = await withAsyncSpan('fetchData', async (span) => {
  span.setAttribute('key', 'value');
  return await fetch('/api/data');
});

// Flow observation
const observer = createFlowObserver('video-generation', [
  { name: 'audio-analysis', displayName: 'Audio Analysis', progressMin: 0, progressMax: 10 },
  { name: 'image-generation', displayName: 'Image Generation', progressMin: 10, progressMax: 50 },
]);

observer.startFlow({ inputType: 'audio' });
await observer.executeStage('audio-analysis', async (updateProgress) => {
  updateProgress(50, 'Analyzing...');
  // ... operation
});
observer.completeFlow();
```

## Progress Reporting Architecture

### Single System with Adapters

```
┌─────────────────────────────────────────────────────────────────┐
│                    IProgressReporter Interface                   │
│                                                                  │
│  update(stage, progress, message)                               │
│  complete(message)                                               │
│  error(error)                                                    │
└─────────────────────────────────────────────────────────────────┘
                              │
        ┌─────────────────────┼─────────────────────┐
        ▼                     ▼                     ▼
┌───────────────┐    ┌───────────────┐    ┌───────────────┐
│ Callback      │    │ Queue         │    │ NoOp          │
│ Reporter      │    │ Reporter      │    │ Reporter      │
└───────────────┘    └───────────────┘    └───────────────┘
        │
        ▼
┌───────────────────────────────────────────────────────────────┐
│                    ProgressAdapter                             │
│                                                                │
│  - Throttles updates                                          │
│  - Maps stage progress to overall progress                    │
│  - Creates child adapters for sub-stages                      │
└───────────────────────────────────────────────────────────────┘
```

### Location
`services/shared/progress/`

## UI Components

### Unified ProgressDisplay

Single component for all progress states:

```typescript
import { ProgressDisplay } from '@/components/ui/ProgressDisplay';

// Spinner variant
<ProgressDisplay status="Loading..." variant="spinner" />

// Bar variant with full features
<ProgressDisplay
  progress={75}
  status="Rendering video"
  variant="bar"
  size="lg"
  showTimeEstimate
  showPlayfulMessages
/>
```

### Backwards Compatibility

Legacy components re-export from unified component:
- `LoadingState` → Uses `LoadingSpinner` 
- `ProcessingState` → Uses stage-aware progress

## Migration Notes

If updating this flow:

1. **Add new stage**: 
   - Add to `VideoGenerationStage` enum
   - Add to `FLOW_STAGES` in `flowConstants.ts`
   - Update `stageDetection.ts` with new keywords

2. **Add new AppState**:
   - Add to `AppState` enum in `types.ts`
   - Add handler in `stateComponentRegistry.tsx`
   - Update state transitions in `useVideoGenerationState.ts`

3. **Modify progress thresholds**:
   - Update `PROGRESS_THRESHOLDS` in `flowConstants.ts`
   - Config-driven - no other changes needed

4. **Add observability**:
   - Use `FlowObserver` for multi-stage flows
   - Use `withAsyncSpan` for single operations
   - Use `getMetrics()` for custom metrics
