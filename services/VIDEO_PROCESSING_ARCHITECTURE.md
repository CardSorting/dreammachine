# Video Processing Architecture

## Execution Flow

The video processing and export system follows a clear layered architecture:

```
useVideoExport (React Hook)
  ↓
VideoExportPipeline (High-level Pipeline)
  ↓
VideoExportOrchestrator (Orchestration Layer)
  ↓
VideoCoordinationService (Coordination Layer)
  ↓
Individual Services (Audio, Video, Encoding, Muxing)
```

## Layer Responsibilities

### 1. useVideoExport Hook
- **Location**: `hooks/useVideoExport.ts`
- **Purpose**: React integration layer
- **Responsibilities**:
  - Manages UI state (progress, errors, export state)
  - Initializes and manages VideoExportPipeline lifecycle
  - Provides user-facing API (startExport, uploadVideo, cancelExport)

### 2. VideoExportPipeline
- **Location**: `services/videoExportPipeline.ts`
- **Purpose**: High-level pipeline management
- **Responsibilities**:
  - Manages export state machine (idle → preparing → rendering → ready → uploading → completed)
  - Coordinates video rendering and metadata preparation
  - Handles upload workflow
  - Manages abort signals and cleanup

### 3. VideoExportOrchestrator
- **Location**: `services/video-export/orchestration/VideoExportOrchestrator.ts`
- **Purpose**: Orchestrates the video rendering process
- **Responsibilities**:
  - Coordinates all services in correct order
  - Manages story preparation with word timings
  - Handles frame rendering loop
  - Manages progress reporting
  - Uses VideoCoordinationService for all service access

### 4. VideoCoordinationService
- **Location**: `services/video-coordination/VideoCoordinationService.ts`
- **Purpose**: Central coordination layer for all video operations
- **Responsibilities**:
  - Provides unified access to all video services
  - Manages dependency injection container
  - Ensures single source of truth for all services
  - Provides factory methods for service creation

### 5. Individual Services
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

### Primary Import Path (Recommended)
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

### Video Export Services (Re-exports)
```typescript
import {
  VideoExportOrchestrator,
  VideoExportPipeline,
  // ... other exports
} from '@/services/video-export';
```

## Key Principles

1. **Single Source of Truth**: All services are defined in `video-coordination/shared/`
2. **Interface-Based**: Services use interfaces (IEncoderManager, IAudioEncodingService, etc.)
3. **Dependency Injection**: Services are provided through VideoCoordinationService
4. **No Direct Instantiation**: Services should not be directly instantiated outside coordination layer
5. **Centralized Access**: All service access goes through VideoCoordinationService

## Removed Duplicates

The following duplicate implementations have been removed:
- `utils/encoderManager.ts` → Use `services/video-coordination/shared/encoding/EncoderManager.ts`
- `utils/audioProcessing.ts` → Use `services/video-coordination/shared/audio/audioProcessing.ts`
- `services/video-export/audio/*` → Use `services/video-coordination/shared/audio/*`
- `services/video-export/muxing/MuxerService.ts` → Use `services/video-coordination/shared/muxing/MuxerService.ts`

## Migration Notes

- All imports from `utils/encoderManager` and `utils/audioProcessing` have been updated
- All services now use `IEncoderManager` interface instead of concrete `EncoderManager` class
- VideoExportOrchestrator now uses `VideoCoordinationService.getEncoderManager()` instead of direct instantiation
