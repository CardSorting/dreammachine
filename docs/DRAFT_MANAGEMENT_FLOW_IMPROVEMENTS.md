# Draft Management Flow Improvements

## Current State Analysis

### What Works Well
- ✅ Drafts are properly filtered (is_public = false)
- ✅ Delete functionality works
- ✅ Publish/unpublish toggle works
- ✅ Drafts are only visible on own profile
- ✅ EnhancedStoryCard provides good UI for management

### Areas for Improvement

#### 1. **Edit/Continue Draft Flow** ⚠️ MISSING
**Problem**: Users cannot continue editing a draft from the profile page. They can only delete or publish it.

**Solution**: 
- Make draft cards clickable to navigate to create page with draft loaded
- Add "Continue Editing" button/action
- Pass storyId as query param to create page: `/create?storyId={id}`
- Create page should load the draft when storyId is present

#### 2. **Duplicate Functionality** ⚠️ NOT CONNECTED
**Problem**: `QuickActionsMenu` has duplicate functionality, but it's not wired up in profile page.

**Solution**: 
- Add `onDuplicate` handler to profile page
- Use existing `duplicateStoryAction`
- Refresh drafts list after duplication

#### 3. **Draft Metadata** ⚠️ INCOMPLETE
**Problem**: Created/updated dates are commented out in EnhancedStoryCard. Users can't see when drafts were created or last modified.

**Solution**:
- Add `createdAt` and `updatedAt` to Story type (if not already present)
- Display formatted dates in draft cards
- Show "Last edited X days ago" or similar

#### 4. **Visual Feedback** ⚠️ COULD BE BETTER
**Problem**: When publishing a draft, there's no clear indication of success or automatic navigation.

**Solution**:
- Show toast notification on publish
- Optionally auto-switch to Videos tab when publishing
- Add loading states during operations

#### 5. **Draft Status Indicators** ⚠️ COULD BE ENHANCED
**Problem**: While EnhancedStoryCard shows video/audio indicators, we could show more draft-specific status.

**Solution**:
- Show completion status (has audio, has video, ready to publish)
- Add progress indicators
- Show warning if draft is incomplete

#### 6. **Navigation Flow** ⚠️ COULD BE SMOOTHER
**Problem**: After publishing, user stays on drafts tab. Should optionally navigate to videos.

**Solution**:
- Add option to auto-switch tabs after publish
- Or show success message with link to videos tab

## Implementation Plan

### Phase 1: Core Improvements (High Priority)
1. ✅ Add duplicate functionality to profile page
2. ✅ Add click-to-edit functionality (navigate to create page)
3. ✅ Show draft metadata (dates)
4. ✅ Improve visual feedback with toasts

### Phase 2: Enhanced UX (Medium Priority)
1. Add draft completion status indicators
2. Add auto-navigation after publish
3. Add bulk actions (select multiple drafts)
4. Add draft search/filter

### Phase 3: Advanced Features (Low Priority)
1. Draft templates
2. Draft sharing (private links)
3. Draft versioning
4. Draft scheduling

## Technical Implementation Details

### 1. Edit Draft Flow
```typescript
// In profile page
const handleEditDraft = (storyId: string) => {
  router.push(`/create?storyId=${storyId}`);
};

// In create page
const { storyId } = useSearchParams();
if (storyId) {
  // Load draft story
  const draft = await getStoryAction(storyId);
  // Initialize create page with draft data
}
```

### 2. Duplicate Handler
```typescript
const handleDuplicateDraft = async (storyId: string) => {
  const result = await duplicateStoryAction(storyId);
  if (!result.error) {
    await refetchDrafts();
    // Show success toast
  }
};
```

### 3. Date Display
```typescript
// Add to Story type
interface Story {
  // ... existing fields
  createdAt?: string;
  updatedAt?: string;
}

// Format helper
const formatDate = (dateString: string) => {
  const date = new Date(dateString);
  const now = new Date();
  const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
  
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  // ... more formatting
};
```

### 4. Toast Notifications
```typescript
import { useToast } from '@/hooks/useToast';

const { showToast } = useToast();

// After publish
showToast({
  type: 'success',
  message: 'Draft published successfully!',
  action: {
    label: 'View Videos',
    onClick: () => setActiveTab('videos')
  }
});
```

## Success Metrics

- ✅ Users can edit drafts from profile page
- ✅ Users can duplicate drafts
- ✅ Draft metadata is visible
- ✅ Clear feedback on all actions
- ✅ Smooth navigation between drafts and videos

