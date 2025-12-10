/**
 * Social interaction queries
 * 
 * This module provides query builders for social features: likes, comments, follows, and bookmarks.
 * All queries respect Row Level Security (RLS) policies.
 */

import { createClient } from '../../server';
import { getServerUser, requireServerUserId } from '../../auth/server';
import { DatabaseError, NotFoundError, handleDatabaseError } from '../../errors';
import type { Database } from '../../types';

type StoryLikeRow = Database['public']['Tables']['story_likes']['Row'];
type StoryCommentRow = Database['public']['Tables']['story_comments']['Row'];
type UserFollowRow = Database['public']['Tables']['user_follows']['Row'];
type StoryBookmarkRow = Database['public']['Tables']['story_bookmarks']['Row'];
type ProfileRow = Database['public']['Tables']['profiles']['Row'];

// ============================================================================
// Story Likes
// ============================================================================

/**
 * Toggle like on a story
 * 
 * @param storyId - Story ID
 * @param userId - User ID
 * @returns true if liked, false if unliked
 * @throws {DatabaseError} If operation fails
 */
export async function toggleStoryLike(
  storyId: string,
  userId: string
): Promise<boolean> {
  const supabase = await createClient();

  // Check if already liked
  const { data: existingLike, error: checkError } = await supabase
    .from('story_likes')
    .select('id')
    .eq('story_id', storyId)
    .eq('user_id', userId)
    .maybeSingle();

  if (checkError) {
    throw handleDatabaseError(checkError);
  }

  if (existingLike) {
    // Unlike: delete the like
    const { error: deleteError } = await supabase
      .from('story_likes')
      .delete()
      .eq('id', existingLike.id);

    if (deleteError) {
      throw handleDatabaseError(deleteError);
    }

    // Decrement count
    const { error: decrementError } = await supabase.rpc('decrement_story_likes', {
      story_id_param: storyId,
    });

    if (decrementError) {
      throw handleDatabaseError(decrementError);
    }

    return false;
  } else {
    // Like: create the like
    const { error: insertError } = await supabase
      .from('story_likes')
      .insert({
        story_id: storyId,
        user_id: userId,
      });

    if (insertError) {
      throw handleDatabaseError(insertError);
    }

    // Increment count
    const { error: incrementError } = await supabase.rpc('increment_story_likes', {
      story_id_param: storyId,
    });

    if (incrementError) {
      throw handleDatabaseError(incrementError);
    }

    return true;
  }
}

/**
 * Check if user has liked a story
 * 
 * @param storyId - Story ID
 * @param userId - User ID
 * @returns true if liked, false otherwise
 * @throws {DatabaseError} If query fails
 */
export async function hasUserLikedStory(
  storyId: string,
  userId: string
): Promise<boolean> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('story_likes')
    .select('id')
    .eq('story_id', storyId)
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw handleDatabaseError(error);
  }

  return !!data;
}

/**
 * Get users who liked a story
 * 
 * @param storyId - Story ID
 * @param limit - Maximum number of users to return
 * @returns Array of user profiles who liked the story
 * @throws {DatabaseError} If query fails
 */
export async function getStoryLikes(
  storyId: string,
  limit: number = 50
): Promise<Array<ProfileRow & { liked_at: string }>> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('story_likes')
    .select(`
      created_at,
      profiles!story_likes_user_id_fkey (
        id,
        email,
        full_name,
        username,
        avatar_url,
        bio,
        follower_count,
        following_count,
        story_count,
        created_at,
        updated_at
      )
    `)
    .eq('story_id', storyId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    throw handleDatabaseError(error);
  }

  return (data || []).map((like: any) => ({
    ...like.profiles,
    liked_at: like.created_at,
  }));
}

// ============================================================================
// Story Comments
// ============================================================================

/**
 * Add a comment to a story
 * 
 * @param storyId - Story ID
 * @param userId - User ID
 * @param content - Comment content
 * @param parentId - Optional parent comment ID for replies
 * @returns Created comment
 * @throws {DatabaseError} If creation fails
 */
export async function addStoryComment(
  storyId: string,
  userId: string,
  content: string,
  parentId?: string
): Promise<StoryCommentRow & { user: ProfileRow }> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('story_comments')
    .insert({
      story_id: storyId,
      user_id: userId,
      content: content.trim(),
      parent_id: parentId || null,
    })
    .select(`
      *,
      profiles!story_comments_user_id_fkey (
        id,
        email,
        full_name,
        username,
        avatar_url,
        bio,
        follower_count,
        following_count,
        story_count,
        created_at,
        updated_at
      )
    `)
    .single();

  if (error) {
    throw handleDatabaseError(error);
  }

  if (!data) {
    throw new DatabaseError('Failed to create comment');
  }

  // Increment comment count
  const { error: incrementError } = await supabase.rpc('increment_story_comments', {
    story_id_param: storyId,
  });

  if (incrementError) {
    throw handleDatabaseError(incrementError);
  }

  return {
    ...data,
    user: (data as any).profiles,
  } as StoryCommentRow & { user: ProfileRow };
}

/**
 * Get comments for a story
 * 
 * @param storyId - Story ID
 * @param limit - Maximum number of comments to return
 * @param offset - Number of comments to skip
 * @returns Array of comments with user info and nested replies
 * @throws {DatabaseError} If query fails
 */
export async function getStoryComments(
  storyId: string,
  limit: number = 50,
  offset: number = 0
): Promise<Array<StoryCommentRow & { user: ProfileRow; replies?: StoryCommentRow[] }>> {
  const supabase = await createClient();

  // Get top-level comments (no parent)
  const { data: comments, error: commentsError } = await supabase
    .from('story_comments')
    .select(`
      *,
      profiles!story_comments_user_id_fkey (
        id,
        email,
        full_name,
        username,
        avatar_url,
        bio,
        follower_count,
        following_count,
        story_count,
        created_at,
        updated_at
      )
    `)
    .eq('story_id', storyId)
    .is('parent_id', null)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (commentsError) {
    throw handleDatabaseError(commentsError);
  }

  if (!comments || comments.length === 0) {
    return [];
  }

  // Get replies for each comment
  const commentIds = comments.map((c: any) => c.id);
  const { data: replies, error: repliesError } = await supabase
    .from('story_comments')
    .select(`
      *,
      profiles!story_comments_user_id_fkey (
        id,
        email,
        full_name,
        username,
        avatar_url,
        bio,
        follower_count,
        following_count,
        story_count,
        created_at,
        updated_at
      )
    `)
    .in('parent_id', commentIds)
    .order('created_at', { ascending: true });

  if (repliesError) {
    throw handleDatabaseError(repliesError);
  }

  // Group replies by parent comment
  const repliesByParent = new Map<string, any[]>();
  (replies || []).forEach((reply: any) => {
    const parentId = reply.parent_id;
    if (!repliesByParent.has(parentId)) {
      repliesByParent.set(parentId, []);
    }
    repliesByParent.get(parentId)!.push({
      ...reply,
      user: reply.profiles,
    });
  });

  // Combine comments with their replies
  return (comments || []).map((comment: any) => ({
    ...comment,
    user: comment.profiles,
    replies: repliesByParent.get(comment.id) || [],
  }));
}

/**
 * Update a comment
 * 
 * @param commentId - Comment ID
 * @param userId - User ID (must be comment owner)
 * @param content - New comment content
 * @returns Updated comment
 * @throws {DatabaseError} If update fails
 * @throws {NotFoundError} If comment not found
 */
export async function updateStoryComment(
  commentId: string,
  userId: string,
  content: string
): Promise<StoryCommentRow> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('story_comments')
    .update({ content: content.trim() })
    .eq('id', commentId)
    .eq('user_id', userId)
    .select()
    .single();

  if (error) {
    throw handleDatabaseError(error);
  }

  if (!data) {
    throw new NotFoundError('Comment not found', 'comment', commentId);
  }

  return data;
}

/**
 * Delete a comment
 * 
 * @param commentId - Comment ID
 * @param userId - User ID (must be comment owner)
 * @throws {DatabaseError} If deletion fails
 * @throws {NotFoundError} If comment not found
 */
export async function deleteStoryComment(
  commentId: string,
  userId: string
): Promise<void> {
  const supabase = await createClient();

  // Get comment to find story_id for count decrement
  const { data: comment, error: fetchError } = await supabase
    .from('story_comments')
    .select('story_id')
    .eq('id', commentId)
    .eq('user_id', userId)
    .single();

  if (fetchError) {
    if (fetchError.code === 'PGRST116') {
      throw new NotFoundError('Comment not found', 'comment', commentId);
    }
    throw handleDatabaseError(fetchError);
  }

  // Delete the comment (cascade will handle replies)
  const { error: deleteError } = await supabase
    .from('story_comments')
    .delete()
    .eq('id', commentId)
    .eq('user_id', userId);

  if (deleteError) {
    throw handleDatabaseError(deleteError);
  }

  // Decrement comment count
  const { error: decrementError } = await supabase.rpc('decrement_story_comments', {
    story_id_param: comment.story_id,
  });

  if (decrementError) {
    throw handleDatabaseError(decrementError);
  }
}

// ============================================================================
// User Follows
// ============================================================================

/**
 * Toggle follow relationship
 * 
 * @param followerId - User ID of the follower
 * @param followingId - User ID of the user being followed
 * @returns true if following, false if unfollowed
 * @throws {DatabaseError} If operation fails
 */
export async function toggleFollow(
  followerId: string,
  followingId: string
): Promise<boolean> {
  const supabase = await createClient();

  if (followerId === followingId) {
    throw new DatabaseError('Cannot follow yourself');
  }

  // Check if already following
  const { data: existingFollow, error: checkError } = await supabase
    .from('user_follows')
    .select('id')
    .eq('follower_id', followerId)
    .eq('following_id', followingId)
    .maybeSingle();

  if (checkError) {
    throw handleDatabaseError(checkError);
  }

  if (existingFollow) {
    // Unfollow: delete the relationship
    const { error: deleteError } = await supabase
      .from('user_follows')
      .delete()
      .eq('id', existingFollow.id);

    if (deleteError) {
      throw handleDatabaseError(deleteError);
    }

    // Decrement counts
    await supabase.rpc('decrement_user_followers', { user_id_param: followingId });
    await supabase.rpc('decrement_user_following', { user_id_param: followerId });

    return false;
  } else {
    // Follow: create the relationship
    const { error: insertError } = await supabase
      .from('user_follows')
      .insert({
        follower_id: followerId,
        following_id: followingId,
      });

    if (insertError) {
      throw handleDatabaseError(insertError);
    }

    // Increment counts
    await supabase.rpc('increment_user_followers', { user_id_param: followingId });
    await supabase.rpc('increment_user_following', { user_id_param: followerId });

    return true;
  }
}

/**
 * Check if user is following another user
 * 
 * @param followerId - User ID of the follower
 * @param followingId - User ID of the user being followed
 * @returns true if following, false otherwise
 * @throws {DatabaseError} If query fails
 */
export async function isFollowing(
  followerId: string,
  followingId: string
): Promise<boolean> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('user_follows')
    .select('id')
    .eq('follower_id', followerId)
    .eq('following_id', followingId)
    .maybeSingle();

  if (error) {
    throw handleDatabaseError(error);
  }

  return !!data;
}

/**
 * Get followers of a user
 * 
 * @param userId - User ID
 * @param limit - Maximum number of followers to return
 * @param offset - Number of followers to skip
 * @returns Array of follower profiles
 * @throws {DatabaseError} If query fails
 */
export async function getUserFollowers(
  userId: string,
  limit: number = 50,
  offset: number = 0
): Promise<Array<ProfileRow & { followed_at: string }>> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('user_follows')
    .select(`
      created_at,
      profiles!user_follows_follower_id_fkey (
        id,
        email,
        full_name,
        username,
        avatar_url,
        bio,
        follower_count,
        following_count,
        story_count,
        created_at,
        updated_at
      )
    `)
    .eq('following_id', userId)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) {
    throw handleDatabaseError(error);
  }

  return (data || []).map((follow: any) => ({
    ...follow.profiles,
    followed_at: follow.created_at,
  }));
}

/**
 * Get users that a user is following
 * 
 * @param userId - User ID
 * @param limit - Maximum number of users to return
 * @param offset - Number of users to skip
 * @returns Array of followed user profiles
 * @throws {DatabaseError} If query fails
 */
export async function getUserFollowing(
  userId: string,
  limit: number = 50,
  offset: number = 0
): Promise<Array<ProfileRow & { followed_at: string }>> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('user_follows')
    .select(`
      created_at,
      profiles!user_follows_following_id_fkey (
        id,
        email,
        full_name,
        username,
        avatar_url,
        bio,
        follower_count,
        following_count,
        story_count,
        created_at,
        updated_at
      )
    `)
    .eq('follower_id', userId)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) {
    throw handleDatabaseError(error);
  }

  return (data || []).map((follow: any) => ({
    ...follow.profiles,
    followed_at: follow.created_at,
  }));
}

// ============================================================================
// Story Bookmarks
// ============================================================================

/**
 * Toggle bookmark on a story
 * 
 * @param storyId - Story ID
 * @param userId - User ID
 * @returns true if bookmarked, false if unbookmarked
 * @throws {DatabaseError} If operation fails
 */
export async function toggleStoryBookmark(
  storyId: string,
  userId: string
): Promise<boolean> {
  const supabase = await createClient();

  // Check if already bookmarked
  const { data: existingBookmark, error: checkError } = await supabase
    .from('story_bookmarks')
    .select('id')
    .eq('story_id', storyId)
    .eq('user_id', userId)
    .maybeSingle();

  if (checkError) {
    throw handleDatabaseError(checkError);
  }

  if (existingBookmark) {
    // Unbookmark: delete the bookmark
    const { error: deleteError } = await supabase
      .from('story_bookmarks')
      .delete()
      .eq('id', existingBookmark.id);

    if (deleteError) {
      throw handleDatabaseError(deleteError);
    }

    // Decrement count
    const { error: decrementError } = await supabase.rpc('decrement_story_bookmarks', {
      story_id_param: storyId,
    });

    if (decrementError) {
      throw handleDatabaseError(decrementError);
    }

    return false;
  } else {
    // Bookmark: create the bookmark
    const { error: insertError } = await supabase
      .from('story_bookmarks')
      .insert({
        story_id: storyId,
        user_id: userId,
      });

    if (insertError) {
      throw handleDatabaseError(insertError);
    }

    // Increment count
    const { error: incrementError } = await supabase.rpc('increment_story_bookmarks', {
      story_id_param: storyId,
    });

    if (incrementError) {
      throw handleDatabaseError(incrementError);
    }

    return true;
  }
}

/**
 * Check if user has bookmarked a story
 * 
 * @param storyId - Story ID
 * @param userId - User ID
 * @returns true if bookmarked, false otherwise
 * @throws {DatabaseError} If query fails
 */
export async function hasUserBookmarkedStory(
  storyId: string,
  userId: string
): Promise<boolean> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('story_bookmarks')
    .select('id')
    .eq('story_id', storyId)
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw handleDatabaseError(error);
  }

  return !!data;
}

/**
 * Get bookmarked stories for a user
 * 
 * @param userId - User ID
 * @param limit - Maximum number of stories to return
 * @param offset - Number of stories to skip
 * @returns Array of bookmarked stories
 * @throws {DatabaseError} If query fails
 */
export async function getUserBookmarks(
  userId: string,
  limit: number = 50,
  offset: number = 0
): Promise<Array<StoryBookmarkRow & { story: any }>> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('story_bookmarks')
    .select(`
      *,
      stories!story_bookmarks_story_id_fkey (
        *,
        profiles!stories_user_id_fkey (
          id,
          email,
          full_name,
          username,
          avatar_url,
          bio,
          follower_count,
          following_count,
          story_count,
          created_at,
          updated_at
        )
      )
    `)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) {
    throw handleDatabaseError(error);
  }

  return (data || []).map((bookmark: any) => ({
    ...bookmark,
    story: bookmark.stories,
  }));
}
