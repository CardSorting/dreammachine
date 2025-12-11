'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useRouter, useParams, useSearchParams } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { LoadingState } from '@/components/LoadingState';
import { getStoryAction, deleteStoryAction, incrementStoryViewsAction } from '@/app/actions/stories';
import { hasLikedStoryAction, hasBookmarkedStoryAction } from '@/app/actions/social';
import { BookViewer } from '@/components/BookViewer';
import { ShareButtons } from '@/components/ShareButtons';
import { StoryVisibilityToggle } from '@/components/StoryVisibilityToggle';
import { LikeButton } from '@/components/social/LikeButton';
import { BookmarkButton } from '@/components/social/BookmarkButton';
import { CommentSection } from '@/components/social/CommentSection';
import { useRealtimeLikes } from '@/hooks/useRealtimeLikes';
import { useRealtimeComments } from '@/hooks/useRealtimeComments';
import type { Story } from '@/types';
import Link from 'next/link';
import { Button } from '@/components/Button';

/**
 * Story view content component that uses useSearchParams
 * Must be wrapped in Suspense boundary per Next.js 16 requirements
 */
function StoryViewContent() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const storyId = params.id as string;
  const [story, setStory] = useState<Story | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [isCommentsOpen, setIsCommentsOpen] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [isLiked, setIsLiked] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(false);

  useEffect(() => {
    if (storyId) {
      loadStory();
    }
  }, [storyId, user, loading]);

  const loadStory = async () => {
    try {
      setIsLoading(true);
      setError(null);
      
      // Try to load story (public or owned)
      const { story: loadedStory, error: storyError } = await getStoryAction(storyId, true);
      
      if (storyError || !loadedStory) {
        // If public access fails, try authenticated access if user is logged in
        if (user && !loading) {
          const { story: authStory, error: authError } = await getStoryAction(storyId, false);
          if (authError || !authStory) {
            setError(authError || 'Story not found');
          } else {
            setStory(authStory);
            setIsOwner(true);
          }
        } else {
          setError(storyError || 'Story not found or is private');
        }
      } else {
        setStory(loadedStory);
        setLikeCount(loadedStory.likeCount || 0);
        
        // Check ownership by comparing story's userId with current user's ID
        if (user && loadedStory.userId && user.id === loadedStory.userId) {
          setIsOwner(true);
        }
        
        // Load user interaction data
        if (user && loadedStory.id) {
          Promise.all([
            hasLikedStoryAction(loadedStory.id),
            hasBookmarkedStoryAction(loadedStory.id),
          ]).then(([likeResult, bookmarkResult]) => {
            setIsLiked(likeResult.isLiked);
            setIsBookmarked(bookmarkResult.isBookmarked);
          });
        }
        
        // Increment view count if story is public and user is viewing it
        if (loadedStory.isPublic) {
          incrementStoryViewsAction(storyId).catch(console.error);
        }
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load story');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to delete this story? This action cannot be undone.')) {
      return;
    }

    try {
      setIsDeleting(true);
      const { error } = await deleteStoryAction(storyId);
      if (error) {
        alert(`Failed to delete story: ${error}`);
        setIsDeleting(false);
      } else {
        router.push('/dashboard');
      }
    } catch (err: any) {
      alert(`Failed to delete story: ${err.message}`);
      setIsDeleting(false);
    }
  };

  const handleReset = () => {
    router.push('/create');
  };

  const handleVisibilityChange = (newValue: boolean) => {
    if (story) {
      setStory({ ...story, isPublic: newValue });
    }
  };

  // Real-time updates
  useRealtimeLikes({
    storyId,
    enabled: !!story?.isPublic,
    onLikeChange: (newCount) => {
      setLikeCount(newCount);
      if (story) {
        setStory({ ...story, likeCount: newCount });
      }
    },
  });

  useRealtimeComments({
    storyId,
    enabled: isCommentsOpen && !!story?.isPublic,
    onCommentAdded: () => {
      // Refresh comments will be handled by CommentSection
      if (story) {
        setStory({ ...story, commentCount: (story.commentCount || 0) + 1 });
      }
    },
    onCommentDeleted: () => {
      if (story) {
        setStory({ ...story, commentCount: Math.max(0, (story.commentCount || 0) - 1) });
      }
    },
  });

  if (loading || isLoading) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center">
        <LoadingState status="Loading story..." />
      </div>
    );
  }

  if (error || !story) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-8 bg-white rounded-2xl shadow-xl border border-red-100">
          <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h3 className="text-xl font-bold text-stone-800 mb-2">Story Not Found</h3>
          <p className="text-stone-600 mb-6">{error || 'The story you are looking for does not exist.'}</p>
          {user ? (
            <Link href="/dashboard">
              <Button>Back to Dashboard</Button>
            </Link>
          ) : (
            <Link href="/discover">
              <Button>Back to Discover</Button>
            </Link>
          )}
        </div>
      </div>
    );
  }

  const isPublic = story.isPublic || false;

  return (
    <div className="min-h-screen bg-stone-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header Actions */}
        <div className="mb-6 flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-4">
            {isOwner ? (
              <Link href="/dashboard" className="text-indigo-600 hover:text-indigo-700 font-semibold">
                ← Back to Dashboard
              </Link>
            ) : (
              <Link href="/discover" className="text-indigo-600 hover:text-indigo-700 font-semibold">
                ← Back to Discover
              </Link>
            )}
            {isPublic && (
              <span className="px-3 py-1 bg-green-100 text-green-700 text-sm font-medium rounded-full">
                Public
              </span>
            )}
          </div>

          <div className="flex items-center gap-4">
            {/* Share buttons for public stories */}
            {isPublic && (
              <ShareButtons storyId={storyId} storyTitle={story.title} />
            )}

            {/* Owner controls */}
            {isOwner && (
              <>
                <StoryVisibilityToggle
                  storyId={storyId}
                  isPublic={isPublic}
                  onToggle={handleVisibilityChange}
                />
                <Button
                  variant="outline"
                  onClick={handleDelete}
                  isLoading={isDeleting}
                  className="text-red-600 hover:text-red-700 border-red-300 hover:border-red-400"
                >
                  Delete Story
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Story Info */}
        {isPublic && (
          <div className="mb-6 p-4 bg-white rounded-lg border border-stone-200">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-2xl font-bold text-stone-800 mb-1">{story.title}</h2>
                {story.creatorName && (
                  <Link 
                    href={story.userId ? `/profile/${story.userId}` : '#'}
                    className="text-stone-600 hover:text-indigo-600 transition-colors"
                  >
                    Created by {story.creatorName}
                  </Link>
                )}
              </div>
              <div className="flex items-center gap-6">
                {story.viewCount !== undefined && (
                  <div className="text-center">
                    <div className="text-xl font-bold text-indigo-600">{story.viewCount}</div>
                    <div className="text-xs text-stone-600">views</div>
                  </div>
                )}
                {likeCount > 0 && (
                  <div className="text-center">
                    <div className="text-xl font-bold text-red-500">{likeCount}</div>
                    <div className="text-xs text-stone-600">likes</div>
                  </div>
                )}
                {story.commentCount !== undefined && story.commentCount > 0 && (
                  <div className="text-center">
                    <div className="text-xl font-bold text-indigo-600">{story.commentCount}</div>
                    <div className="text-xs text-stone-600">comments</div>
                  </div>
                )}
              </div>
            </div>
            
            {/* Social Actions */}
            <div className="flex items-center gap-4 pt-4 border-t border-stone-200">
              <LikeButton
                storyId={storyId}
                initialLikeCount={likeCount}
                initialIsLiked={isLiked}
                onLikeChange={(newIsLiked, newCount) => {
                  setIsLiked(newIsLiked);
                  setLikeCount(newCount);
                }}
              />
              <button
                onClick={() => setIsCommentsOpen(true)}
                className="flex items-center gap-2 px-4 py-2 rounded-lg hover:bg-stone-100 transition-colors"
              >
                <svg className="w-5 h-5 text-stone-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
                <span className="text-stone-700 font-medium">
                  {story.commentCount || 0} Comments
                </span>
              </button>
              {user && (
                <BookmarkButton
                  storyId={storyId}
                  initialIsBookmarked={isBookmarked}
                  onBookmarkChange={setIsBookmarked}
                />
              )}
              <ShareButtons storyId={storyId} storyTitle={story.title} />
            </div>
          </div>
        )}

        <BookViewer 
          story={story} 
          onReset={handleReset}
          initialPageIndex={(() => {
            if (!story) return undefined;
            const pageParam = searchParams.get('page');
            if (pageParam) {
              const pageIndex = parseInt(pageParam, 10);
              if (!isNaN(pageIndex) && pageIndex >= 0 && pageIndex < story.pages.length) {
                return pageIndex;
              }
            }
            return undefined;
          })()}
        />
      </div>

      {/* Comments Section */}
      {isPublic && (
        <CommentSection
          storyId={storyId}
          initialCommentCount={story.commentCount || 0}
          isOpen={isCommentsOpen}
          onClose={() => setIsCommentsOpen(false)}
          onCommentCountChange={(newCount) => {
            if (story) {
              setStory({ ...story, commentCount: newCount });
            }
          }}
        />
      )}
    </div>
  );
}

/**
 * Story view page component
 * Wraps StoryViewContent in Suspense boundary to satisfy Next.js 16 requirements
 * for useSearchParams()
 */
export default function StoryViewPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-stone-50 flex items-center justify-center">
          <LoadingState status="Loading story..." />
        </div>
      }
    >
      <StoryViewContent />
    </Suspense>
  );
}

