# Video Export Test Suite

Comprehensive test suite for the video export flow to prevent costly API expenses.

## Overview

This test suite provides complete coverage of the video export pipeline with all costly API calls mocked. It includes:

- **Unit Tests**: Individual component testing with isolated mocks
- **Integration Tests**: Full flow testing with all components working together
- **API Mocking**: Complete mocks for Deepgram, Veo API, WebCodecs, and storage services
- **Validation**: Ensures no real API calls are made during testing

## Running Tests

```bash
# Run all tests once
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage

# Run tests with UI
npm run test:ui

# Run tests in CI mode (verbose + coverage)
npm run test:ci
```

## Test Structure

```
tests/
├── setup/
│   ├── vitest.setup.ts          # Global test setup
│   ├── mocks/                    # API mocks
│   │   ├── deepgram.ts          # Deepgram API mocks
│   │   ├── veo.ts                # Veo API mocks
│   │   ├── webcodecs.ts         # WebCodecs API mocks
│   │   ├── storage.ts            # Storage service mocks
│   │   ├── serverActions.ts     # Server action mocks
│   │   └── canvasRenderer.ts    # Canvas renderer mocks
│   └── fixtures/
│       └── stories.ts            # Test story fixtures
├── unit/                         # Unit tests
│   ├── videoExportPipeline.test.ts
│   ├── videoExportService.test.ts
│   ├── videoUploadPreparation.test.ts
│   ├── videoResourceCoordinator.test.ts
│   └── imageBufferService.test.ts
├── integration/                  # Integration tests
│   └── videoExportFlow.test.ts
└── utils/                        # Test utilities
    ├── testHelpers.ts
    └── apiCallValidator.ts
```

## Mocked APIs

All costly APIs are mocked to prevent expenses:

1. **Deepgram API** - Audio transcription service
2. **Veo API (Google Gemini)** - Video generation service
3. **Gemini Image Generation API** - Static image generation (square and portrait)
4. **WebCodecs API** - Video/audio encoding (browser API)
5. **Storage Services** - IndexedDB and Supabase storage
6. **Server Actions** - Next.js server actions
7. **Resource Cache** - In-memory resource caching

## Test Coverage

### Unit Tests

- ✅ VideoExportPipeline state management
- ✅ VideoExportPipeline error handling
- ✅ VideoExportPipeline abort flow
- ✅ renderStoryToVideo audio processing
- ✅ renderStoryToVideo transcription logic
- ✅ renderStoryToVideo rendering logic
- ✅ videoUploadPreparation metadata generation
- ✅ VideoResourceCoordinator initialization
- ✅ ImageBufferService image loading and generation
- ✅ ImageBufferService portrait vs square image handling
- ✅ ImageBufferService caching and prefetching

### Integration Tests

- ✅ Complete export flow from story to uploaded video
- ✅ Error scenarios (API failures, missing data)
- ✅ Abort scenarios
- ✅ Multiple page stories
- ✅ Stories with and without Veo videos
- ✅ Stories requiring image generation during export
- ✅ Resource cleanup

## Validation

The test suite includes validation to ensure no real API calls are made:

- Environment variable validation (must start with 'test-')
- Fetch call monitoring
- Mock function validation
- Automatic validation after each integration test

## Adding New Tests

When adding new tests:

1. Use fixtures from `tests/setup/fixtures/stories.ts` for test data
2. Use helpers from `tests/utils/testHelpers.ts` for common utilities
3. Ensure all API calls are mocked (check `tests/setup/mocks/`)
4. Call `validateNoRealApiCalls()` in integration tests
5. Reset mocks in `afterEach` hooks

## CI/CD

The test suite is CI-friendly:

- `npm run test:ci` runs tests with verbose output and coverage
- Tests fail fast if real API calls are detected
- All mocks are automatically set up in `vitest.setup.ts`

## Cost Prevention

This test suite is designed to prevent costly API expenses by:

1. Mocking all external API calls
2. Validating that mocks are working
3. Failing fast if real APIs are called
4. Using test environment variables
5. Monitoring fetch calls

Never commit code that makes real API calls in tests!
