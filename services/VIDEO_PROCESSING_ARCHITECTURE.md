# Video Processing Architecture

## Execution Flow

The video processing and export system follows a clear, centralized layered architecture with all functionality unified under `services/video-export/`:

```
useVideoExport (React Hook)
  ↓
VideoExportService (Unified Entry Point) ⭐ PRIMARY ENTRY POINT
  ↓
VideoExportPipeline (State Management & Workflow)
  ↓
VideoExportOrchestrator (Rendering Orchestration)
  ↓
VideoCoordinationService (Service Coordination)
  ↓
Individual Services (Audio, Video, Encoding, Muxing)
```

**Key Principle**: All video export operations should go through `VideoExportService` for a unified, consistent execution flow.

## Centralized Structure

All video export functionality is centralized under `services/video-export/`:

```
services/video-export/
├── VideoExportService.ts               # ⭐ UNIFIED ENTRY POINT - Use this for all operations
├── pipeline/
│   └── VideoExportPipeline.ts          # State management & workflow orchestration
├── orchestration/
│   └── VideoExportOrchestrator.ts      # Video rendering orchestration
├── upload/
│   └── videoUploadPreparation.ts       # Upload metadata and form data
├── core/
│   ├── VideoExportConfig.ts            # Configuration management
│   ├── VideoExportContext.ts           # Export context
│   ├── interfaces.ts                   # Service interfaces
│   ├── constants.ts                    # Export constants
│   ├── timing.ts                       # Timing utilities
│   └── validation.ts                   # Validation utilities
├── video/
│   ├── VideoEncodingService.ts         # Video frame encoding
│   ├── VideoRenderingService.ts        # Frame rendering
│   └── VideoFrameService.ts            # VideoFrame creation
├── resources/
│   ├── ResourceManager.ts              # Resource cleanup (re-exported)
│   └── ResourcePool.ts                 # Resource pooling
└── index.ts                            # Unified export point
```

## Layer Responsibilities

### 1. useVideoExport Hook
- **Location**: `hooks/useVideoExport.ts`
- **Purpose**: React integration layer
- **Responsibilities**:
  - Manages UI state (progress, errors, export state)
  - Initializes and manages VideoExportService lifecycle
  - Provides user-facing API (startExport, uploadVideo, cancelExport)

### 2. VideoExportService ⭐ PRIMARY ENTRY POINT
- **Location**: `services/video-export/VideoExportService.ts`
- **Purpose**: Unified entry point for all video export operations
- **Responsibilities**:
  - Provides single, consistent API for all video export operations
  - Wraps VideoExportPipeline with additional convenience methods
  - Manages service lifecycle and resource cleanup
  - Provides both high-level (exportStory) and low-level (exportStoryDirect) APIs
  - Handles error formatting and propagation

### 3. VideoExportPipeline
- **Location**: `services/video-export/pipeline/VideoExportPipeline.ts`
- **Purpose**: High-level pipeline management
- **Responsibilities**:
  - Manages export state machine (idle → preparing → rendering → ready → uploading → completed)
  - Coordinates video rendering and metadata preparation
  - Handles upload workflow
  - Manages abort signals and cleanup

### 4. VideoExportOrchestrator
- **Location**: `services/video-export/orchestration/VideoExportOrchestrator.ts`
- **Purpose**: Orchestrates the video rendering process
- **Responsibilities**:
  - Coordinates all services in correct order
  - Manages story preparation with word timings
  - Handles frame rendering loop
  - Manages progress reporting
  - Uses VideoCoordinationService for all service access

### 5. VideoCoordinationService
- **Location**: `services/video-coordination/VideoCoordinationService.ts`
- **Purpose**: Central coordination layer for all video operations
- **Responsibilities**:
  - Provides unified access to all video services
  - Manages dependency injection container
  - Ensures single source of truth for all services
  - Provides factory methods for service creation

### 6. Individual Services
All services are located in `services/video-coordination/shared/`:

- **AudioPreparationService**: Decodes audio blobs to AudioBuffer
- **AudioEncodingService**: Encodes audio tracks using EncoderManager
- **VideoFrameService**: Creates VideoFrame objects from canvases
- **VideoRenderingService**: Renders frames to canvas (in video-export/)
- **VideoEncodingService**: Encodes video frames (in video-export/)
- **MuxerService**: Muxes video and audio into final MP4
- **EncoderManager**: Manages VideoEncoder and AudioEncoder lifecycle
- **ResourceManager**: Manages resource cleanup

## Service Access Pattern

All services should be accessed through `VideoCoordinationService`:

```typescript
const coordination = createVideoCoordinationService();
const audioPrep = coordination.getAudioPreparationService();
const encoderManager = coordination.getEncoderManager({...});
```

## Import Paths

### Primary Import Path (Recommended) - Video Export
All video export functionality is available through a single import:

```typescript
// ⭐ RECOMMENDED: Use VideoExportService for all operations
import {
  VideoExportService,
  createVideoExportService,
  exportStoryToVideo, // Convenience function
  VideoExportServiceOptions,
  VideoExportResult,
  // Lower-level APIs (if needed)
  VideoExportPipeline,
  VideoExportOrchestrator,
  prepareUploadMetadata,
  createUploadFormData,
  VideoEncodingConfig,
  DEFAULT_ENCODING_CONFIG,
  calculateTimestamp,
  validateVideoConfig,
  // ... other exports
} from '@/services/video-export';
```

### Usage Examples

#### Using VideoExportService (Recommended)
```typescript
// Create service instance
const service = createVideoExportService({
  onProgress: (percent) => console.log(`Progress: ${percent}%`),
  onStateChange: (state) => console.log(`State: ${state}`),
});

// Export story
const result = await service.exportStory(story);
// result.videoBlob, result.videoUrl, result.metadata

// Upload video
await service.uploadVideo(storyId, description);

// Cleanup
service.cleanup();
```

#### Using Convenience Function
```typescript
// One-shot export
const result = await exportStoryToVideo(story, {
  onProgress: (percent) => console.log(`Progress: ${percent}%`),
});
// Service is automatically cleaned up
```

### Video Coordination Services
For low-level service access:

```typescript
import { 
  VideoCoordinationService,
  createVideoCoordinationService,
  AudioPreparationService,
  AudioEncodingService,
  EncoderManager,
  IEncoderManager,
  // ... other services
} from '@/services/video-coordination';
```

## Key Principles

1. **Single Entry Point**: All video export operations go through `VideoExportService` ⭐
2. **Single Source of Truth**: All video export functionality is centralized in `services/video-export/`
3. **Interface-Based**: Services use interfaces (IEncoderManager, IAudioEncodingService, etc.)
4. **Dependency Injection**: Services are provided through VideoCoordinationService
5. **No Direct Instantiation**: Services should not be directly instantiated outside coordination layer
6. **Centralized Access**: All export functionality accessible through unified `video-export` module
7. **Clear Execution Flow**: Service → Pipeline → Orchestrator → Coordination → Services
8. **Layered Abstraction**: Each layer provides appropriate abstraction level for its use case

## Removed Duplicates

The following duplicate implementations have been removed:
- `services/videoExportPipeline.ts` → Moved to `services/video-export/pipeline/VideoExportPipeline.ts`
- `services/videoUploadPreparation.ts` → Moved to `services/video-export/upload/videoUploadPreparation.ts`
- `utils/videoUtils.ts` → Use `services/video-coordination/shared/video/videoUtils.ts`
- `utils/video-export/*` → Moved to `services/video-export/core/*`
- `utils/encoderManager.ts` → Use `services/video-coordination/shared/encoding/EncoderManager.ts`
- `utils/audioProcessing.ts` → Use `services/video-coordination/shared/audio/audioProcessing.ts`
- `services/video-export/audio/*` → Use `services/video-coordination/shared/audio/*`
- `services/video-export/muxing/MuxerService.ts` → Use `services/video-coordination/shared/muxing/MuxerService.ts`

## Migration Notes

- All imports from old locations (`services/videoExportPipeline.ts`, `services/videoUploadPreparation.ts`) have been updated to use `services/video-export`
- All utility functions from `utils/video-export/` are now in `services/video-export/core/`
- All imports from `utils/encoderManager` and `utils/audioProcessing` have been updated
- All services now use `IEncoderManager` interface instead of concrete `EncoderManager` class
- VideoExportOrchestrator now uses `VideoCoordinationService.getEncoderManager()` instead of direct instantiation
- Use the unified `services/video-export` export point for all video export needs
