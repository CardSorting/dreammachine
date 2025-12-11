# Video Processor Module

This module handles video processing jobs in the queue system, following industry best practices for separation of concerns, testability, and maintainability.

## Architecture Overview

The video processor follows a **layered architecture** with clear separation of concerns:

```
┌─────────────────────────────────────────┐
│   videoProcessor.ts (Entry Point)       │
│   - Thin adapter for BullMQ             │
└───────────────┬─────────────────────────┘
                │
┌───────────────▼─────────────────────────┐
│   VideoProcessingOrchestrator           │
│   - Coordinates workflow                │
│   - Manages dependencies                │
└───────┬─────────────────────────────────┘
        │
        ├───► VideoExtensionService (Video Extension)
        ├───► VideoUploadService (Storage Operations)
        ├───► VideoCacheService (Caching)
        └───► VideoProgressService (Job Progress)
```

## Module Structure

```
video/
├── config.ts                          # Constants, schemas, and configuration
├── videoProcessingOrchestrator.ts     # Main orchestrator coordinating all services
├── services/
│   ├── videoExtensionService.ts       # Video extension operations (Veo API)
│   ├── videoUploadService.ts          # Video upload and storage
│   ├── videoCacheService.ts           # Video caching operations
│   └── progressService.ts             # Job progress tracking
└── README.md                          # This file
```

## Key Design Patterns

### 1. **Repository Pattern**
- `VeoVideoRepository` abstracts storage operations (external dependency)
- Single responsibility: data persistence only

### 2. **Service Layer Pattern**
- Each service handles one domain concern:
  - **VideoExtensionService**: Video extension operations
  - **VideoUploadService**: Video upload and storage
  - **VideoCacheService**: Caching operations
  - **VideoProgressService**: Progress tracking
- Services are stateless and testable

### 3. **Orchestrator Pattern**
- `VideoProcessingOrchestrator` coordinates the workflow
- Manages service dependencies via dependency injection
- Handles error propagation and recovery

### 4. **Dependency Injection**
- Services accept dependencies via constructor
- Factory functions provide default implementations
- Enables easy mocking for tests

### 5. **DRY Principles**
- Eliminated duplicate extension config creation
- Unified extension count calculation
- Consolidated prompt array creation
- Shared progress calculation logic
- Centralized error handling

## Components

### Configuration (`config.ts`)
Centralized configuration including:
- Progress stage definitions
- Extension constants (seconds per extension, max extensions, etc.)
- Progress calculation helpers
- Extension config factory functions

### Video Extension Service (`services/videoExtensionService.ts`)
**Responsibility**: Video extension operations using Veo API

**Features**:
- Unified extension logic
- Progress callback support
- Type-safe configuration

**Usage**:
```typescript
const service = new VideoExtensionService();
const result = await service.extendVideo(
  videoUri,
  {
    extensionSeconds: 14,
    prompt: 'Continue seamlessly'
  },
  (progress) => console.log(`Progress: ${progress}%`)
);
```

### Video Upload Service (`services/videoUploadService.ts`)
**Responsibility**: Video storage operations

**Features**:
- Extended video uploads
- Regular video uploads
- Type-safe upload options

**Usage**:
```typescript
const service = new VideoUploadService(repository);
const url = await service.uploadExtendedVideo(videoBlob, {
  storyId: 'story-123',
  userId: 'user-456',
  pageNumber: 1
});
```

### Video Cache Service (`services/videoCacheService.ts`)
**Responsibility**: Video caching operations

**Features**:
- Cache key generation
- Cache entry management
- Processed video caching

### Progress Service (`services/progressService.ts`)
**Responsibility**: Job progress tracking

**Features**:
- Type-safe progress updates
- Predefined stage helpers
- Extension progress calculation
- Error handling for progress failures

### Orchestrator (`videoProcessingOrchestrator.ts`)
**Responsibility**: Workflow coordination

**Supported Job Types**:
1. **extend-veo-video**: Extend a Veo video beyond 8 seconds
2. **replace-veo-audio**: Returns error (client-side only)
3. **extend-and-replace-audio**: Extend video, return URL for client-side audio replacement

**Workflow** (for extend-veo-video):
1. Validation and initialization
2. Video extension (via ExtensionService)
3. Video upload (via UploadService)
4. Completion

**Workflow** (for extend-and-replace-audio):
1. Validation and initialization
2. Video extension (via ExtensionService)
3. Video upload (via UploadService)
4. Cache result (via CacheService)
5. Completion (with note about client-side audio replacement)

## Benefits of This Architecture

### 1. **Testability**
- Each component can be tested in isolation
- Dependencies can be easily mocked
- Clear interfaces enable contract testing

### 2. **Maintainability**
- Single Responsibility Principle enforced
- Changes to one layer don't affect others
- Clear separation of concerns

### 3. **Extensibility**
- New services can be added without modifying existing code
- Repository pattern allows swapping data sources
- Orchestrator can be extended with new workflow steps

### 4. **Reusability**
- Services can be reused in other contexts
- Repository can be used outside queue processing
- Configuration is centralized and reusable

### 5. **Error Handling**
- Errors are handled at appropriate levels
- Consistent error propagation
- Clear error messages

### 6. **DRY Principles**
- Eliminated duplicate code between job processors
- Shared extension logic
- Unified progress calculation
- Centralized configuration

## Usage Example

```typescript
import { processVideoProcessingJob } from './videoProcessor';

// The processor handles everything internally
const result = await processVideoProcessingJob(job);
```

## Testing

Each component can be tested independently:

```typescript
// Test extension service with mock generator
const mockGenerator = {
  extendVideoMultiple: vi.fn().resolves({
    videoBlob: new Blob(),
    finalVideoUri: 'https://example.com/video.mp4'
  })
};
const service = new VideoExtensionService(mockGenerator);

// Test orchestrator with mocked dependencies
const mockDeps = {
  extensionService: mockExtensionService,
  uploadService: mockUploadService,
  cacheService: mockCacheService,
};
const orchestrator = createVideoProcessingOrchestrator(
  progressService,
  mockDeps
);
```

## Migration Notes

The original `videoProcessor.ts` (239 lines) has been refactored into:
- **Configuration**: 1 file (constants and helpers)
- **Services**: 4 files (Extension, Upload, Cache, Progress)
- **Orchestrator**: 1 file (coordination)
- **Processor**: 1 file (thin adapter)

**Total**: 7 files with clear separation of concerns vs. 1 monolithic file

This improves:
- Code organization
- Testability
- Maintainability
- Reusability
- Readability
- DRY principles (eliminated ~100 lines of duplicate code)

## Code Quality Improvements

### Before
- ❌ Duplicate extension config creation (2 places)
- ❌ Duplicate extension count calculation (2 places)
- ❌ Duplicate prompt array creation (2 places)
- ❌ Duplicate upload logic (2 places)
- ❌ Mixed concerns in single functions
- ❌ Hard-coded dependencies
- ❌ Difficult to test

### After
- ✅ Single source of truth for extension logic
- ✅ Unified configuration creation
- ✅ Centralized progress calculation
- ✅ Clear separation of concerns
- ✅ Dependency injection enabled
- ✅ Highly testable components
- ✅ Reusable services
