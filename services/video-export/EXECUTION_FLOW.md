# Video Export Execution Flow

## Overview

All video processing and export operations flow through a clear, centralized execution path:

```
User Action
  ↓
useVideoExport Hook (React)
  ↓
VideoExportService (Unified Entry Point) ⭐
  ↓
VideoExportPipeline (State Management)
  ↓
VideoExportOrchestrator (Rendering)
  ↓
VideoCoordinationService (Service Access)
  ↓
Individual Services (Audio, Video, Encoding, Muxing)
```

## Detailed Flow

### 1. User Initiates Export
```typescript
// In React component
const { startExport } = useVideoExport(story);
await startExport();
```

### 2. Hook Calls VideoExportService
```typescript
// hooks/useVideoExport.ts
const service = new VideoExportService({
  onProgress: (percent) => setProgress(percent),
  onStateChange: (state) => setExportState(state),
});

await service.exportStory(story);
```

### 3. Service Delegates to Pipeline
```typescript
// services/video-export/VideoExportService.ts
async exportStory(story: Story): Promise<VideoExportResult> {
  const result = await this.pipeline.startExport(story, signal);
  return { videoBlob, videoUrl, metadata };
}
```

### 4. Pipeline Manages State & Orchestrates
```typescript
// services/video-export/pipeline/VideoExportPipeline.ts
async startExport(story: Story): Promise<PipelineResult> {
  this.setState('preparing');
  this.setState('rendering');
  
  // Render video
  const videoBlob = await this.orchestrator.renderStoryToVideo(...);
  
  // Prepare metadata
  const metadata = await prepareUploadMetadata(videoBlob);
  
  this.setState('ready');
  return { videoBlob, videoUrl, metadata };
}
```

### 5. Orchestrator Coordinates Services
```typescript
// services/video-export/orchestration/VideoExportOrchestrator.ts
async renderStoryToVideo(story, signal, onProgress, config) {
  // 1. Prepare audio
  const audioBuffer = await audioPrepService.prepareAudio(audioBlob);
  
  // 2. Extract word timings
  const storyWithTimings = await prepareStoryWithTimings(...);
  
  // 3. Initialize resources
  const imageBuffer = new ImageBufferService(...);
  const videoCoordinator = new VideoResourceCoordinator();
  
  // 4. Setup encoders
  const encoderManager = coordination.getEncoderManager(...);
  
  // 5. Encode audio
  await audioEncodingService.encodeAudio(...);
  
  // 6. Encode video frames
  await encodingService.encodeFrames(...);
  
  // 7. Finalize
  const videoBlob = muxerService.finalize();
  return videoBlob;
}
```

### 6. Coordination Service Provides Services
```typescript
// services/video-coordination/VideoCoordinationService.ts
getEncoderManager(options) {
  return this.diContainer.getEncoderManager(options);
}

getAudioPreparationService() {
  return this.diContainer.getAudioPreparationService();
}
// ... etc
```

## Key Benefits

1. **Single Entry Point**: All operations go through `VideoExportService`
2. **Clear Separation**: Each layer has a specific responsibility
3. **State Management**: Pipeline manages export state machine
4. **Service Coordination**: Coordination service provides unified access
5. **Error Handling**: Errors propagate cleanly through layers
6. **Resource Management**: Automatic cleanup at each layer

## Usage Patterns

### Pattern 1: Using VideoExportService (Recommended)
```typescript
const service = createVideoExportService({
  onProgress: (p) => console.log(p),
  onStateChange: (s) => console.log(s),
});

const result = await service.exportStory(story);
await service.uploadVideo(storyId, description);
service.cleanup();
```

### Pattern 2: Using Convenience Function
```typescript
const result = await exportStoryToVideo(story, {
  onProgress: (p) => console.log(p),
});
// Auto-cleanup
```

### Pattern 3: Direct Pipeline Access (Advanced)
```typescript
const pipeline = new VideoExportPipeline({...});
await pipeline.startExport(story);
await pipeline.uploadVideo(storyId);
```

## State Machine

```
idle → preparing → rendering → ready → uploading → completed
  ↑                                                      ↓
  └────────────────── error ←──────────────────────────┘
```

## Service Dependencies

```
VideoExportService
  ├── VideoExportPipeline
  │     └── VideoExportOrchestrator
  │           ├── VideoCoordinationService
  │           │     ├── AudioPreparationService
  │           │     ├── AudioEncodingService
  │           │     ├── VideoFrameService
  │           │     ├── MuxerService
  │           │     ├── EncoderManager
  │           │     └── ResourceManager
  │           ├── VideoRenderingService
  │           ├── VideoEncodingService
  │           ├── ImageBufferService
  │           └── VideoResourceCoordinator
  └── Upload utilities
```

## Error Handling

Errors propagate through layers:
1. Service layer catches and formats errors
2. Pipeline manages error state
3. Orchestrator handles service errors
4. Coordination service provides error context

## Resource Cleanup

Resources are cleaned up automatically:
1. Service cleanup → Pipeline cleanup
2. Pipeline cleanup → Orchestrator cleanup
3. Orchestrator cleanup → ResourceManager cleanup
4. ResourceManager → Individual service cleanup
