'use client';

import React, { useState, useRef } from 'react';
import type { Story } from '@/types';
import { VideoPlayer } from '@/components/video/VideoPlayer';
import { LikeButton } from '@/components/social/LikeButton';
import { BookmarkButton } from '@/components/social/BookmarkButton';
import { CommentSection } from '@/components/social/CommentSection';
import { ShareButtons } from '@/components/ShareButtons';
import { useAuth } from '@/hooks/useAuth';
import { useVideoViews } from '@/hooks/useVideoViews';
import { Link } from '@/i18n/routing';

interface VideoStoryCardProps {
  story: Story;
  onNext?: () => void;
  onPrev?: () => void;
  isActive?: boolean;
  onVideoEnd?: () => void;
}

export const VideoStoryCard: React.FC<VideoStoryCardProps> = ({
  story,
  onNext,
  onPrev,
  isActive = false,
  onVideoEnd,
}) => {
  const { user } = useAuth();
  const [isCommentsOpen, setIsCommentsOpen] = useState(false);
  const [showDescription, setShowDescription] = useState(true);
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  // Track video views
  useVideoViews(story.id, story.hasVideo || false, isVideoPlaying);

  if (!story.videoUrl || !story.hasVideo) {
    return null; // Not a video story
  }

  const handleVideoEnd = () => {
    if (onNext) {
      // Auto-advance to next video after a short delay
      setTimeout(() => {
        onNext();
      }, 1000);
    }
    onVideoEnd?.();
  };

  // Extract hashtags from description (simple regex)
  const extractHashtags = (text?: string): string[] => {
    if (!text) return [];
    const hashtagRegex = /#[\w]+/g;
    return text.match(hashtagRegex) || [];
  };

  const hashtags = extractHashtags(story.videoDescription);

  return (
    <>
      <div
        ref={cardRef}
        className="relative w-full h-screen bg-black flex items-center justify-center overflow-hidden"
      >
        {/* Video Player */}
        <VideoPlayer
          src={story.videoUrl}
          thumbnail={story.videoThumbnailUrl}
          autoplay={isActive}
          muted={true}
          loop={false}
          onEnded={handleVideoEnd}
          onPlay={() => setIsVideoPlaying(true)}
          onPause={() => setIsVideoPlaying(false)}
          className="absolute inset-0"
        />

        {/* Gradient Overlay for Text Readability */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-black/50 pointer-events-none z-10" />

        {/* Creator Info - Top Left */}
        {story.creator && (
          <Link
            href={`/profile/${story.creator.id}`}
            className="absolute top-6 left-6 flex items-center gap-3 z-20 hover:opacity-80 transition-opacity"
            onClick={(e) => e.stopPropagation()}
          >
            {story.creator.avatarUrl ? (
              <img
                src={story.creator.avatarUrl}
                alt={story.creator.fullName || 'Creator'}
                className="w-12 h-12 rounded-full border-2 border-white"
              />
            ) : (
              <div className="w-12 h-12 rounded-full bg-indigo-500 border-2 border-white flex items-center justify-center">
                <span className="text-white font-semibold">
                  {story.creator.fullName?.charAt(0).toUpperCase() || '?'}
                </span>
              </div>
            )}
            <div>
              <div className="font-semibold text-white">
                @{story.creator.username || story.creator.fullName || 'Anonymous'}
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
        <div className="absolute top-6 right-6 z-20 text-right max-w-[40%]">
          <h2 className="text-xl font-bold text-white mb-1 line-clamp-2">{story.title}</h2>
        </div>

        {/* Video Description - Bottom Left */}
        {story.videoDescription && showDescription && (
          <div className="absolute bottom-32 left-6 right-24 z-20 max-w-md">
            <div className="flex items-start gap-3 mb-2">
              <div className="font-semibold text-white text-sm">
                @{story.creator?.username || story.creator?.fullName || 'Anonymous'}
              </div>
            </div>
            <p className="text-white text-sm leading-relaxed mb-2 line-clamp-3">
              {story.videoDescription}
            </p>
            
            {/* Hashtags */}
            {hashtags.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2">
                {hashtags.map((tag, index) => (
                  <Link
                    key={index}
                    href={`/hashtags/${tag.slice(1)}`}
                    className="text-indigo-300 hover:text-indigo-200 text-sm font-medium"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {tag}
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}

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

        {/* Video Views - Bottom Left */}
        {story.videoViews !== undefined && (
          <div className="absolute bottom-6 left-6 flex items-center gap-2 text-white/80 text-sm z-20">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
            <span>{story.videoViews} views</span>
          </div>
        )}

        {/* Toggle Description Button */}
        {story.videoDescription && (
          <button
            onClick={() => setShowDescription(!showDescription)}
            className="absolute bottom-6 right-6 z-20 p-2 bg-black/50 rounded-full backdrop-blur-sm hover:bg-black/70 transition-colors"
            aria-label={showDescription ? 'Hide description' : 'Show description'}
          >
            <svg
              className="w-5 h-5 text-white"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              {showDescription ? (
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              ) : (
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                />
              )}
            </svg>
          </button>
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
