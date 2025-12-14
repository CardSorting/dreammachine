# Draft & Upload Investigation Summary

## Issues Found

### Issue 1: Upload to Feed Function
**Status:** ✅ Partially Fixed
**Location:** `components/VideoPreview.tsx`

**Problem:**
- Upload function may fail silently or show unclear errors
- No validation of video blob before upload
- No automatic navigation after success

**Fix Applied:**
- Added validation for video blob and thumbnail
- Added console error logging for debugging
- Added automatic navigation to `/feed` after successful upload
- Improved error messages

**Remaining Work:**
- Test upload flow end-to-end
- Verify error messages are user-friendly
- Check network error handling

### Issue 2: Draft Display (Thumbnails/Videos Not Showing)
**Status:** ✅ Fixed
**Location:** `components/dashboard/EnhancedStoryCard.tsx`

**Problem:**
- Draft cards only showed video section if both `hasVideo && videoUrl` were true
- Drafts with thumbnails but no video URL weren't displayed correctly
- Fallback logic tried to use `story.pages[0].imageData` which is always empty for videos

**Fix Applied:**
- Changed logic to show video section if `hasVideo && (videoUrl || videoThumbnail)`
- Added separate rendering for drafts with thumbnails but no video URL
- Improved click handler to prevent navigation when clicking on links/buttons
- Added proper placeholder for drafts without videos or thumbnails

**Code Changes:**
```typescript
// Before:
{hasVideo && videoUrl ? (
  // Video section
) : (
  // Fallback (would show placeholder even if thumbnail exists)
)}

// After:
const showVideoSection = (hasVideo && videoUrl) || (hasVideo && videoThumbnail);

{showVideoSection ? (
  videoUrl ? (
    // Video with clickable link
  ) : (
    // Draft with thumbnail but no URL yet
  )
) : (
  // No video/thumbnail - show placeholder
)}
```

### Issue 3: Draft Click Navigation - Draft Not Loading
**Status:** ⚠️ Architectural Issue
**Location:** `app/create/CreatePageClient.tsx`, `app/create/hooks/useCreatePage.ts`

**Problem:**
- When clicking a draft, navigation goes to `/create?storyId={id}`
- Create page doesn't read the `storyId` query parameter
- No draft loading logic exists
- Create page is designed for NEW video generation, not editing existing drafts

**Current Flow:**
1. User clicks draft → navigates to `/create?storyId={id}`
2. Create page loads but doesn't check for `storyId`
3. Page shows empty input form

**Architectural Considerations:**
The create page is currently designed for the flow:
```
Audio Input → Story Generation (Gemini) → Video Rendering → Upload
```

However, drafts may be in different states:
- Draft with audio but no video
- Draft with video but not published
- Draft with partial data

**Recommended Solutions:**

**Option 1: Simple Message (Quick Fix)**
- Detect `storyId` in URL
- Show message: "This draft already has a video. You can publish it from your profile."
- Link back to profile

**Option 2: View/Edit Draft (Medium Complexity)**
- Load draft when `storyId` is present
- Show draft details (title, thumbnail, video if exists)
- Allow regenerating video or uploading new video
- Requires refactoring create page to support draft loading

**Option 3: Separate Edit Page (Clean Architecture)**
- Create `/edit/[storyId]` route
- Separate page for editing existing drafts
- Reuses create page components where possible

**Recommendation:** Start with Option 1 for immediate fix, then implement Option 2 or 3 based on user needs.

## Data Flow Verification

### Draft Fetching
✅ Working correctly:
- `getUserDraftsAction()` → `storyService.getDraftStories()` → `storyRowToStory()`
- All fields including `videoUrl` and `videoThumbnailUrl` are properly mapped
- Drafts with videos have correct data structure

### Story Data Structure
```typescript
interface Story {
  id?: string;
  title: string;
  videoUrl?: string;           // ✅ Properly mapped from video_url
  videoThumbnailUrl?: string;  // ✅ Properly mapped from video_thumbnail_url
  hasVideo?: boolean;          // ✅ Properly mapped from has_video
  // ... other fields
}
```

## Testing Checklist

- [x] Drafts display thumbnails correctly
- [x] Drafts display videos correctly (when videoUrl exists)
- [x] Drafts show placeholder when no thumbnail/video
- [ ] Upload to feed works (needs testing)
- [ ] Error messages are clear
- [ ] Draft click navigation handled appropriately
- [ ] Create page handles storyId query param (not implemented yet)

## Next Steps

1. **Immediate:**
   - Test upload to feed function
   - Verify draft display fixes work in production
   - Add draft loading or message when storyId is present

2. **Short-term:**
   - Implement draft loading on create page (if needed)
   - Add better error handling for edge cases
   - Improve user feedback for all operations

3. **Long-term:**
   - Consider separate edit page for drafts
   - Add draft preview functionality
   - Support draft versioning
