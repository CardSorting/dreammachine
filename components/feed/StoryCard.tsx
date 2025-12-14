'use client';

import React, { useState, useRef, useEffect } from 'react';
import type { Story } from '@/types';
import { LikeButton } from '@/components/social/LikeButton';
import { BookmarkButton } from '@/components/social/BookmarkButton';
import { CommentSection } from '@/components/social/CommentSection';
import { ShareButtons } from '@/components/ShareButtons';
import { useAuth } from '@/hooks/useAuth';
import { Avatar } from '@/components/ui';
import { Link } from '@/i18n/routing';

interface StoryCardProps {
  story: Story;
  onNext?: () => void;
  onPrev?: () => void;
  isActive?: boolean;
}

export const StoryCard: React.FC<StoryCardProps> = ({
  story,
  onNext,
  onPrev,
  isActive = false,
}) => {
  const { user } = useAuth();
  const [isCommentsOpen, setIsCommentsOpen] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  // Videos don't have pages - show video instead
  const hasVideo = story.hasVideo && story.videoUrl;
  const videoThumbnail = story.videoThumbnailUrl;

  // For videos, just show the video - no page navigation needed
  // If no video, show placeholder

  // Handle swipe gestures for navigation between videos
  const minSwipeDistance = 50;
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [touchEnd, setTouchEnd] = useState<number | null>(null);

  const onTouchStart = (e: React.TouchEvent) => {
    setTouchEnd(null);
    setTouchStart(e.targetTouches[0].clientY);
  };

  const onTouchMove = (e: React.TouchEvent) => {
    setTouchEnd(e.targetTouches[0].clientY);
  };

  const onTouchEnd = () => {
    if (!touchStart || !touchEnd) return;

    const distance = touchStart - touchEnd;
    const isUpSwipe = distance > minSwipeDistance;
    const isDownSwipe = distance < -minSwipeDistance;

    if (isUpSwipe && onNext) {
      onNext();
    } else if (isDownSwipe && onPrev) {
      onPrev();
    }
  };

  const handleClick = (e: React.MouseEvent) => {
    const rect = cardRef.current?.getBoundingClientRect();
    if (!rect) return;

    const clickY = e.clientY - rect.top;
    const middleY = rect.height / 2;

    if (clickY < middleY && onPrev) {
      onPrev();
    } else if (clickY >= middleY && onNext) {
      onNext();
    }
  };

  if (!hasVideo && !videoThumbnail) {
    // No video content to show
    return null;
  }

  return (
    <>
      <div
        ref={cardRef}
        className="relative w-full h-screen bg-black flex items-center justify-center overflow-hidden"
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onClick={handleClick}
      >
        {/* Video or Thumbnail */}
        {hasVideo && story.videoUrl ? (
          <video
            src={story.videoUrl}
            className="w-full h-full object-cover"
            controls
            autoPlay={isActive}
            loop
            muted
          />
        ) : videoThumbnail ? (
          <img
            src={videoThumbnail}
            alt={story.title}
            className="w-full h-full object-cover"
          />
        ) : null}

        {/* Gradient Overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />

        {/* Story Content */}
        <div className="absolute bottom-0 left-0 right-0 p-6 pb-20 text-white z-10">
          <h3 className="text-2xl font-bold mb-3">{story.title}</h3>
          {story.videoDescription && (
            <p className="text-lg leading-relaxed mb-4">{story.videoDescription}</p>
          )}
        </div>

        {/* Creator Info - Top Left */}
        {story.creator && (
          <Link
            href={`/profile/${story.creator.id}`}
            className="absolute top-6 left-6 flex items-center gap-3 z-20 hover:opacity-80 transition-opacity"
            onClick={(e) => e.stopPropagation()}
          >
            <Avatar
              src={story.creator.avatarUrl}
              alt={story.creator.fullName || 'Creator'}
              size="lg"
              fallbackInitial={story.creator.fullName}
              borderColor="border-white"
              borderWidth={2}
            />
            <div>
              <div className="font-semibold text-white">
                {story.creator.username 
                  ? `@${story.creator.username}`
                  : story.creator.fullName || 'Anonymous'}
              </div>
              {story.creator.followerCount !== undefined && (
                <div className="text-xs text-white/80">
                  {story.creator.followerCount} followers
                </div>
              )}
            </div>
          </Link>
        )}

        {/* Story Title - Top Right */}
        <div className="absolute top-6 right-6 z-20 text-right">
          <h2 className="text-xl font-bold text-white mb-1">{story.title}</h2>
          {story.videoDuration && (
            <div className="text-sm text-white/80">
              {Math.floor(story.videoDuration / 60)}:{(story.videoDuration % 60).toFixed(0).padStart(2, '0')}
            </div>
          )}
        </div>

        {/* Social Actions - Right Side */}
        <div
          className="absolute right-6 bottom-32 flex flex-col items-center gap-4 z-20"
          onClick={(e) => e.stopPropagation()}
        >
          <LikeButton
            storyId={story.id!}
            initialLikeCount={story.likeCount || 0}
            initialIsLiked={story.isLiked || false}
            size="lg"
          />
          
          <button
            onClick={() => setIsCommentsOpen(true)}
            className="flex flex-col items-center gap-1 text-white hover:scale-110 transition-transform"
          >
            <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
            {story.commentCount !== undefined && story.commentCount > 0 && (
              <span className="text-xs font-medium">{story.commentCount}</span>
            )}
          </button>

          <ShareButtons
            storyId={story.id!}
            storyTitle={story.title}
            className="text-white"
          />

          {user && (
            <BookmarkButton
              storyId={story.id!}
              initialIsBookmarked={story.isBookmarked || false}
              size="lg"
            />
          )}
        </div>

        {/* View Count - Bottom Left */}
        {story.viewCount !== undefined && (
          <div className="absolute bottom-6 left-6 flex items-center gap-2 text-white/80 text-sm z-20">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
            <span>{story.viewCount} views</span>
          </div>
        )}
      </div>

      {/* Comments Drawer */}
      <CommentSection
        storyId={story.id!}
        initialCommentCount={story.commentCount || 0}
        isOpen={isCommentsOpen}
        onClose={() => setIsCommentsOpen(false)}
        onCommentCountChange={(count) => {
          // Update local state if needed
        }}
      />
    </>
  );
};
