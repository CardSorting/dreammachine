# Story Processor Module

This module handles story generation jobs in the queue system, following industry best practices for separation of concerns, testability, and maintainability.

## Architecture Overview

The story processor follows a **layered architecture** with clear separation of concerns:

```
┌─────────────────────────────────────────┐
│   storyProcessor.ts (Entry Point)      │
│   - Thin adapter for BullMQ             │
└───────────────┬─────────────────────────┘
                │
┌───────────────▼─────────────────────────┐
│   StoryGenerationOrchestrator           │
│   - Coordinates workflow                │
│   - Manages dependencies                │
└───────┬─────────────────────────────────┘
        │
        ├───► GeminiStoryService (AI Operations)
        ├───► StoryRepository (Database Operations)
        ├───► StoryImageService (Image Uploads)
        └───► StoryProgressService (Job Progress)
```

## Module Structure

```
story/
├── config.ts                      # Constants, schemas, and configuration
├── storyGenerationOrchestrator.ts # Main orchestrator coordinating all services
├── repositories/
│   └── storyRepository.ts         # Database operations (Repository pattern)
├── services/
│   ├── geminiStoryService.ts      # AI story generation (Gemini API)
│   ├── storyImageService.ts       # Image upload and processing
│   └── progressService.ts         # Job progress tracking
└── README.md                      # This file
```

## Key Design Patterns

### 1. **Repository Pattern**
- `StoryRepository` abstracts database operations
- Interface-based design (`IStoryRepository`) enables easy testing
- Single responsibility: data persistence only

### 2. **Service Layer Pattern**
- Each service handles one domain concern:
  - **GeminiStoryService**: AI/ML operations
  - **StoryImageService**: Image processing and uploads
  - **StoryProgressService**: Progress tracking
- Services are stateless and testable

### 3. **Orchestrator Pattern**
- `StoryGenerationOrchestrator` coordinates the workflow
- Manages service dependencies via dependency injection
- Handles error propagation and recovery

### 4. **Dependency Injection**
- Services accept dependencies via constructor
- Factory functions provide default implementations
- Enables easy mocking for tests

### 5. **DRY Principles**
- Eliminated duplicate API client initialization
- Unified prompt building logic
- Consolidated progress tracking
- Shared configuration constants

## Components

### Configuration (`config.ts`)
Centralized configuration including:
- Gemini API schema definitions
- System instructions for AI model
- Progress stage definitions
- Slide count targets

### Gemini Story Service (`services/geminiStoryService.ts`)
**Responsibility**: AI-powered story generation

**Features**:
- Unified API client management
- Support for text and audio input
- Consistent prompt building
- Response parsing and validation

**Usage**:
```typescript
const service = new GeminiStoryService();
const story = await service.generateFromText({
  text: 'Your essay here',
  context: 'Optional context'
});
```

### Story Repository (`repositories/storyRepository.ts`)
**Responsibility**: Database persistence

**Features**:
- Story creation
- Bulk page insertion
- Image URL updates
- Type-safe data mapping

**Usage**:
```typescript
const repository = new StoryRepository();
const { storyId } = await repository.createStory({
  userId: 'user-123',
  title: 'My Story',
  styleId: 'style-1'
});
```

### Story Image Service (`services/storyImageService.ts`)
**Responsibility**: Image upload and processing

**Features**:
- Parallel image uploads
- Non-blocking upload failures
- Database synchronization
- Story object updates

### Progress Service (`services/progressService.ts`)
**Responsibility**: Job progress tracking

**Features**:
- Type-safe progress updates
- Predefined stage helpers
- Error handling for progress failures

### Orchestrator (`storyGenerationOrchestrator.ts`)
**Responsibility**: Workflow coordination

**Workflow**:
1. Validation stage
2. Story generation (via GeminiService)
3. Metadata attachment
4. Database persistence (via Repository)
5. Image uploads (via ImageService)
6. Completion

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
- Non-critical operations (image uploads) don't fail the job
- Clear error propagation

## Usage Example

```typescript
import { processStoryGenerationJob } from './storyProcessor';

// The processor handles everything internally
const result = await processStoryGenerationJob(job);
```

## Testing

Each component can be tested independently:

```typescript
// Test repository with mock Supabase client
const mockRepo = {
  createStory: vi.fn(),
  createStoryPages: vi.fn(),
  updatePageImage: vi.fn(),
};

// Test orchestrator with mocked dependencies
const orchestrator = createStoryGenerationOrchestrator(
  progressService,
  { repository: mockRepo }
);
```

## Migration Notes

The original `storyProcessor.ts` (367 lines) has been refactored into:
- **Configuration**: 1 file (constants)
- **Services**: 3 files (AI, Images, Progress)
- **Repository**: 1 file (database)
- **Orchestrator**: 1 file (coordination)
- **Processor**: 1 file (thin adapter)

**Total**: 7 files with clear separation of concerns vs. 1 monolithic file

This improves:
- Code organization
- Testability
- Maintainability
- Reusability
- Readability
