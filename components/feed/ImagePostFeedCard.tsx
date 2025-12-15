'use client';

import React, { useState } from 'react';
import Link from 'next/link';
// FeedImagePost type definition
type FeedImagePost = {
  id: string;
  storyId: string;
  pageIndex: number;
  imageUrl: string;
  imagePrompt: string;
  format: 'square' | 'portrait';
  createdAt: string;
  creator_name?: string;
  creator_username?: string;
  creator_avatar?: string;
  creator_id?: string;
  likeCount?: number;
  commentCount?: number;
  bookmarkCount?: number;
};
import { LikeButton } from '@/components/social/LikeButton';
import { BookmarkButton } from '@/components/social/BookmarkButton';
import { CommentSection } from '@/components/social/CommentSection';
import { ShareButtons } from '@/components/ShareButtons';
import { useAuth } from '@/hooks/useAuth';
import { Avatar } from '@/components/ui/Avatar';
import { isImageUrl } from '@/utils/imageUtils';

interface ImagePostFeedCardProps {
  image: FeedImagePost;
  onNext?: () => void;
  onPrev?: () => void;
  isActive?: boolean;
}

export const ImagePostFeedCard: React.FC<ImagePostFeedCardProps> = ({
  image,
  onNext,
  onPrev,
  isActive = false,
}) => {
  const { user } = useAuth();
  const [isCommentsOpen, setIsCommentsOpen] = useState(false);
  const [showDescription, setShowDescription] = useState(true);
  const [imageError, setImageError] = useState(false);
  const [imageLoading, setImageLoading] = useState(true);

  const aspectRatio = image.format === 'portrait' ? 'aspect-[9/16]' : 'aspect-square';
  const displayName = image.creator_name || image.creator_username || 'Anonymous';
  const username = image.creator_username;
  
  // Validate imageUrl
  const hasValidUrl = image.imageUrl && isImageUrl(image.imageUrl);

  const handleImageError = () => {
    console.warn('Image failed to load:', image.imageUrl?.substring(0, 100));
    setImageError(true);
    setImageLoading(false);
  };

  const handleImageLoad = () => {
    setImageLoading(false);
  };

  return (
    <>
      <div className="relative w-full h-screen bg-black flex items-center justify-center overflow-hidden">
        {/* Image */}
        <div className={`relative w-full max-w-md ${aspectRatio} bg-stone-900`}>
          {!hasValidUrl || imageError ? (
            // Fallback UI when image URL is invalid or failed to load
            <div className="w-full h-full flex flex-col items-center justify-center bg-stone-900 text-stone-400">
              <svg
                className="w-16 h-16 mb-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              </svg>
              <p className="text-sm text-center px-4 text-stone-500">Image unavailable</p>
            </div>
          ) : (
            <>
              {imageLoading && (
                <div className="absolute inset-0 flex items-center justify-center bg-stone-900">
                  <div className="w-12 h-12 border-2 border-stone-600 border-t-stone-300 rounded-full animate-spin" />
                </div>
              )}
              <img
                src={image.imageUrl}
                alt={image.imagePrompt || 'Generated image'}
                className={`w-full h-full object-contain ${
                  imageLoading ? 'opacity-0' : 'opacity-100'
                }`}
                loading="lazy"
                onError={handleImageError}
                onLoad={handleImageLoad}
              />
            </>
          )}
        </div>

        {/* Gradient Overlay for Text Readability */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-black/50 pointer-events-none z-10" />

        {/* Creator Info - Top Left */}
        <Link
          href={`/profile/${image.creator_id}`}
          className="absolute top-6 left-6 flex items-center gap-3 z-20 hover:opacity-80 transition-opacity"
          onClick={(e) => e.stopPropagation()}
        >
          {image.creator_avatar ? (
            <img
              src={image.creator_avatar}
              alt={displayName}
              className="w-12 h-12 rounded-full border-2 border-white"
            />
          ) : (
            <Avatar
              src={undefined}
              alt={displayName}
              size="md"
              fallbackInitial={displayName}
              className="border-2 border-white"
            />
          )}
          <div className="text-white">
            <p className="font-semibold text-sm">{displayName}</p>
            {username && (
              <p className="text-xs text-stone-300">@{username}</p>
            )}
          </div>
        </Link>

        {/* Description Toggle - Top Right */}
        <button
          onClick={() => setShowDescription(!showDescription)}
          className="absolute top-6 right-6 z-20 p-2 bg-black/50 rounded-full hover:bg-black/70 transition-colors"
          aria-label={showDescription ? 'Hide description' : 'Show description'}
        >
          <svg
            className="w-5 h-5 text-white"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d={showDescription ? "M6 18L18 6M6 6l12 12" : "M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"}
            />
          </svg>
        </button>

        {/* Description - Bottom */}
        {showDescription && (
          <div className="absolute bottom-0 left-0 right-0 z-20 p-6 pb-24">
            {image.storyTitle && (
              <h2 className="text-white font-semibold text-lg mb-2">
                {image.storyTitle}
              </h2>
            )}
            {image.imagePrompt && (
              <p className="text-white/90 text-sm mb-2 line-clamp-3">
                {image.imagePrompt}
              </p>
            )}
            <div className="flex items-center gap-2 mt-3">
              <span className="px-2 py-1 bg-white/20 text-white text-xs rounded">
                {image.format}
              </span>
              {image.createdAt && (
                <span className="text-white/70 text-xs">
                  {new Date(image.createdAt).toLocaleDateString()}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Action Buttons - Right Side */}
        <div className="absolute right-6 bottom-24 flex flex-col items-center gap-6 z-20">
          <LikeButton
            storyId={image.storyId}
            initialLikeCount={0}
            initialIsLiked={false}
            size="lg"
          />
          <button
            onClick={() => setIsCommentsOpen(!isCommentsOpen)}
            className="flex flex-col items-center gap-1 text-white hover:opacity-80 transition-opacity"
            aria-label="Comments"
          >
            <div className="w-12 h-12 rounded-full bg-white/10 backdrop-blur-sm flex items-center justify-center hover:bg-white/20 transition-colors">
              <svg
                className="w-6 h-6"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                />
              </svg>
            </div>
            <span className="text-xs font-medium">0</span>
          </button>
          <BookmarkButton
            storyId={image.storyId}
            initialIsBookmarked={false}
            size="lg"
          />
          <ShareButtons
            storyId={image.storyId}
            storyTitle={image.storyTitle || image.imagePrompt}
          />
        </div>

        {/* Navigation Arrows */}
        {onPrev && (
          <button
            onClick={onPrev}
            className="absolute left-4 top-1/2 -translate-y-1/2 z-20 p-2 bg-black/50 rounded-full hover:bg-black/70 transition-colors text-white"
            aria-label="Previous"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
        )}
        {onNext && (
          <button
            onClick={onNext}
            className="absolute right-4 top-1/2 -translate-y-1/2 z-20 p-2 bg-black/50 rounded-full hover:bg-black/70 transition-colors text-white"
            aria-label="Next"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        )}
      </div>

      {/* Comments Section */}
      {isCommentsOpen && (
        <CommentSection
          storyId={image.storyId}
          initialCommentCount={0}
          isOpen={isCommentsOpen}
          onClose={() => setIsCommentsOpen(false)}
        />
      )}
    </>
  );
};
