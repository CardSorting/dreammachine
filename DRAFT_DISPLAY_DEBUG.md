# Draft Display Debug Guide

## Issue
Drafts and files appear in Backblaze bucket but not on profile page.

## Debugging Steps

### 1. Check Browser Console
Look for logs starting with:
- `[useProfile]` - Profile hook loading
- `[getUserDraftsAction]` - Draft action execution
- `[getDraftStoriesOperation]` - Database query execution

### 2. Verify Database Records
Check if stories exist with `is_public = false`:
```sql
SELECT id, title, is_public, has_video, video_url, video_thumbnail_url, user_id
FROM stories
WHERE user_id = '<your-user-id>'
ORDER BY created_at DESC;
```

### 3. Check Query Execution
The query should:
- Filter by `user_id = <current-user-id>`
- Filter by `is_public = false`
- Return all matching records

### 4. Verify Data Flow
1. Story created → Should have `is_public = false` by default
2. Video uploaded → `uploadStoryVideoAction` updates video info but NOT `is_public`
3. Draft query → Should return stories with `is_public = false`

## Common Issues

### Issue 1: Stories Created as Public
**Symptom:** Stories appear in Videos tab but not Drafts tab
**Solution:** Ensure `isPublic` is `false` or `undefined` when creating drafts

### Issue 2: RLS Policy Blocking
**Symptom:** Query returns empty array
**Solution:** Check RLS policies allow users to read their own drafts

### Issue 3: Query Not Executing
**Symptom:** No logs in console
**Solution:** Check if `isOwnProfile` is true and hook is executing

## Expected Behavior

1. **Draft Creation:**
   - Story created with `is_public = false` (default)
   - Appears in Drafts tab immediately

2. **Video Upload to Draft:**
   - Video uploaded to Backblaze ✓
   - Database updated with `video_url`, `video_thumbnail_url`
   - `is_public` remains `false` (still a draft)
   - Appears in Drafts tab with video thumbnail

3. **Publish Draft:**
   - `is_public` set to `true`
   - Moves from Drafts tab to Videos tab

## Next Steps

1. Check browser console for error logs
2. Verify database has records with `is_public = false`
3. Check RLS policies
4. Verify user authentication
