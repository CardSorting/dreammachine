# Investigation Report: Upload to Feed & Draft Display Issues

## Issues Identified

### 1. Upload to Feed Function Not Working

**Root Cause Analysis:**
- The upload function in `VideoPreview.tsx` looks correct structurally
- However, there may be runtime errors not being properly caught or displayed
- The function validates video blob and thumbnail, but errors might occur during:
  - FormData creation
  - Network upload
  - Server-side processing

**Potential Issues:**
1. Video blob might be invalid or corrupted
2. Thumbnail blob generation might fail
3. Network errors during upload
4. Server-side validation failures
5. Rate limiting issues

**Current Implementation:**
```typescript
// components/VideoPreview.tsx
const handleUpload = useCallback(async () => {
  // Validates videoBlob and thumbnail
  // Creates FormData
  // Calls uploadAndPublishDraft or createNewVideo
  // Sets success state
}, [dependencies]);
```

**Fixes Applied:**
- ✅ Added validation for video blob and thumbnail
- ✅ Added console error logging
- ✅ Added automatic navigation to feed after success
- ⚠️ Need to verify error messages are user-friendly

### 2. Drafts Don't Show Video/Thumbnail

**Root Cause Analysis:**
- Drafts are fetched using `getUserDraftsAction()` which calls `storyService.getDraftStories()`
- The converter `storyRowToStory()` properly maps database fields to Story type
- `videoThumbnailUrl` and `videoUrl` should be available on draft stories
- The issue was in `EnhancedStoryCard.tsx` logic:
  - It checked `hasVideo && videoUrl` but drafts might have thumbnails without URLs yet
  - Fallback to `firstPageImage` used `story.pages?.[0]?.imageData` which is always empty for videos

**Current Data Flow:**
1. `useProfile` hook calls `getUserDraftsAction()`
2. Action calls `storyService.getDraftStories()`
3. Service calls `storyQueries.getDraftStories()`
4. Query selects all fields from `stories` table where `is_public = false`
5. Converter `storyRowToStory()` maps fields including `video_thumbnail_url` → `videoThumbnailUrl`
6. `EnhancedStoryCard` receives Story with `videoThumbnailUrl` field

**Issues Found:**
1. ✅ Fixed: Card logic only showed video section if both `hasVideo && videoUrl` were true
   - Solution: Now shows video section if `hasVideo && (videoUrl || videoThumbnail)`
2. ✅ Fixed: Click handler wasn't preventing navigation on video links
   - Solution: Added `stopPropagation` and improved click handler

### 3. Draft Click Routes to /create But Doesn't Load Draft

**Root Cause Analysis:**
- When clicking a draft, `handleDraftClick` calls `handleEditDraft(storyId)`
- This navigates to `/create?storyId=${storyId}`
- However, `CreatePageClient` and `useCreatePage` hook don't read the `storyId` query parameter
- The `useAppInitialization` hook doesn't check for `storyId` to load a draft

**Missing Implementation:**
- `useCreatePage` doesn't use `useSearchParams` to get `storyId`
- No draft loading logic when `storyId` is present
- No way to initialize create page with existing draft data

**Required Fix:**
1. Add `useSearchParams` in `useCreatePage` or `CreatePageClient`
2. Check for `storyId` query parameter
3. Load draft story using `getStoryAction` or `getDraftAction`
4. Initialize create page state with draft data

## Recommendations

### Immediate Fixes Needed

1. **Implement Draft Loading on Create Page**
   - Add query parameter reading
   - Load draft story when storyId is present
   - Initialize form/state with draft data

2. **Improve Error Handling for Upload**
   - Add more detailed error messages
   - Log errors to console for debugging
   - Show user-friendly error messages
   - Handle network errors gracefully

3. **Verify Draft Data Structure**
   - Ensure `videoThumbnailUrl` is properly stored and retrieved
   - Verify `hasVideo` flag is set correctly
   - Check database schema matches expectations

### Testing Checklist

- [ ] Upload to feed works with valid video
- [ ] Upload shows proper error messages on failure
- [ ] Drafts with videos show thumbnails correctly
- [ ] Drafts without videos show placeholder
- [ ] Clicking draft navigates to create page
- [ ] Create page loads draft data when storyId is present
- [ ] Draft video can be edited/regenerated
