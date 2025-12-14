/**
 * Social interaction queries
 *
 * @deprecated This file is maintained for backward compatibility.
 * Please import from './social' (the new modular structure) instead.
 *
 * This module provides query builders for social features: likes, comments, follows, and bookmarks.
 * All queries respect Row Level Security (RLS) policies.
 */

// Re-export from the new modular structure for backward compatibility
export {
  // Story Likes
  toggleStoryLike,
  hasUserLikedStory,
  getStoryLikes,
  // Story Comments
  addStoryComment,
  getStoryComments,
  updateStoryComment,
  deleteStoryComment,
  // User Follows
  toggleFollow,
  isFollowing,
  getUserFollowers,
  getUserFollowing,
  // Story Bookmarks
  toggleStoryBookmark,
  hasUserBookmarkedStory,
  getUserBookmarks,
} from './social/index';
