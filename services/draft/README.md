# Draft Service Module

Centralized draft management service layer following industry best practices and separation of concerns.

## Architecture

This module follows a layered architecture:

```
┌─────────────────────────────────────────────────────────────┐
│                    Draft Service Facade                      │
│                  (services/draft/DraftService)              │
│              Provides unified public API                     │
└──────────────────────┬──────────────────────────────────────┘
                       │
        ┌──────────────┼──────────────┐
        │              │              │
┌───────▼──────┐ ┌─────▼──────┐ ┌────▼────────┐
│   Metadata   │ │ Validation │ │   Utils     │
│   Service    │ │  Service   │ │             │
└──────────────┘ └────────────┘ └─────────────┘
```

## Services

### DraftService (Facade)
Main entry point for draft operations. Provides a unified interface coordinating between metadata, validation, and utility services.

**Key Methods:**
- `computeMetadata()` - Compute draft metadata
- `storyToDraft()` - Convert story to draft
- `validateDraftId()` - Validate draft ID
- `canPublish()` - Check if draft can be published
- `buildEditUrl()` - Build edit URL for draft
- `generateDuplicateTitle()` - Generate title for duplicate

### DraftMetadataService
Handles computation of draft metadata and status.

**Key Methods:**
- `computeStatus()` - Determine draft status (incomplete/ready/published)
- `computeMetadata()` - Compute full metadata object
- `storyToDraft()` - Convert story to draft with metadata
- `storiesToDrafts()` - Batch conversion

### DraftValidationService
Handles validation logic for draft operations.

**Key Methods:**
- `validateDraftId()` - Validate draft ID format
- `validateCreateData()` - Validate draft creation data
- `validateUpdateData()` - Validate draft update data
- `canPublish()` - Check if draft can be published
- `canDuplicate()` - Check if draft can be duplicated
- `canDelete()` - Check if draft can be deleted

## Types

All types are exported from `services/draft/types.ts`:

- `DraftStatus` - Draft completion status
- `DraftMetadata` - Enhanced metadata for drafts
- `DraftWithMetadata` - Draft with computed metadata
- `DraftOperationState` - Operation state tracking
- `DraftQueryOptions` - Query options for drafts

## Utilities

Utility functions are exported from `services/draft/utils.ts`:

- `isDraftOperating()` - Check if any operation is in progress
- `isDraftOperatingById()` - Check if specific draft has operation
- `buildDraftEditUrl()` - Build edit URL
- `generateDuplicateTitle()` - Generate duplicate title
- `validateDraftTitle()` - Validate title format
- `filterDraftsByStatus()` - Filter drafts by status
- `sortDraftsByDate()` - Sort drafts by date

## Constants

Constants are exported from `services/draft/constants.ts`:

- `DRAFT_MESSAGES` - User-facing messages
- `DEFAULT_DRAFT_QUERY_OPTIONS` - Default query options
- `DRAFT_ROUTES` - Route constants
- `DRAFT_OPERATIONS` - Operation constants

## Usage Examples

### In Hooks

```typescript
import { draftService, createInitialOperationState } from '@/services/draft';

// In component
const [operationState, setOperationState] = useState(
  createInitialOperationState()
);

const isOperating = draftService.isOperating(operationState);
const editUrl = draftService.buildEditUrl(draftId);
```

### In Server Actions

```typescript
import { 
  draftMetadataService, 
  draftValidationService,
  DEFAULT_DRAFT_QUERY_OPTIONS 
} from '@/services/draft';

// Convert stories to drafts
const drafts = draftMetadataService.storiesToDrafts(stories);

// Validate data
const validation = draftValidationService.validateCreateData(data);
if (!validation.valid) {
  return { success: false, error: validation.error };
}
```

### In Components

```typescript
import { 
  draftService, 
  getStatusLabel,
  isStatusReady 
} from '@/services/draft';

// Get human-readable status
const label = getStatusLabel(draft.metadata.status);

// Check if ready
if (isStatusReady(draft.metadata.status)) {
  // Show publish button
}
```

## Benefits

1. **Separation of Concerns** - Each service has a single responsibility
2. **DRY Principle** - No duplicate code across the application
3. **Type Safety** - Centralized types ensure consistency
4. **Testability** - Services can be easily unit tested
5. **Maintainability** - Changes to business logic are localized
6. **Reusability** - Services can be used across hooks, actions, and components

## Migration Notes

When refactoring existing code:

1. Replace inline validation with `draftValidationService`
2. Replace inline metadata computation with `draftMetadataService`
3. Replace duplicate utility functions with centralized utils
4. Use `draftService` facade for common operations
5. Import types from `services/draft/types` instead of local definitions
