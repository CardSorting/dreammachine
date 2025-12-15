'use client';

import React from 'react';
import type { Story } from '../types';
import Link from 'next/link';
import { Avatar } from '@/components/ui/Avatar';
import { VideoShareButton } from '@/components/video/VideoShareButton';

interface PublicStoryCardProps {
  story: Story;
}

export const PublicStoryCard: React.FC<PublicStoryCardProps> = ({ story }) => {
  const videoThumbnail = story.videoThumbnailUrl;
  const hasVideo = story.hasVideo || false;

  const cardContent = (
    <>
      {/* Video Thumbnail or Placeholder */}
      {videoThumbnail ? (
        <div className="relative w-full h-48 bg-stone-100 overflow-hidden">
          <img
            src={videoThumbnail}
            alt={story.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
          />
          {hasVideo && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/30 transition-colors">
              <div className="w-16 h-16 bg-white/90 rounded-full flex items-center justify-center">
                <svg className="w-8 h-8 text-stone-800 ml-1" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M6.3 2.841A1.5 1.5 0 004 4.11V15.89a1.5 1.5 0 002.3 1.269l9.344-5.89a1.5 1.5 0 000-2.538L6.3 2.84z" />
                </svg>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="relative w-full h-48 bg-stone-100 overflow-hidden flex items-center justify-center">
          <svg className="w-16 h-16 text-stone-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
          </svg>
        </div>
      )}

      <div className="p-6">
        <h3 className="text-xl font-semibold text-stone-800 mb-2 line-clamp-2 group-hover:text-indigo-600 transition-colors">
          {story.title}
        </h3>

        {/* Creator Info */}
        {(story.creatorName || story.creatorAvatar) && (
          <div className="flex items-center gap-2 mb-3">
            <Avatar
              src={story.creatorAvatar}
              alt={story.creatorName || 'Creator'}
              size="sm"
              fallbackInitial={story.creatorName}
              className="bg-indigo-100"
            />
            <span className="text-sm text-stone-600">
              {story.creator?.username 
                ? `@${story.creator.username}`
                : story.creatorName || 'Anonymous'}
            </span>
          </div>
        )}

        {/* Stats */}
        <div className="flex items-center gap-4 text-sm text-stone-500 flex-wrap">
          {story.viewCount !== undefined && (
            <div className="flex items-center gap-1">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
              </svg>
              <span>{story.viewCount}</span>
            </div>
          )}
          {story.likeCount !== undefined && (
            <div className="flex items-center gap-1">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
              </svg>
              <span>{story.likeCount}</span>
            </div>
          )}
          {story.commentCount !== undefined && (
            <div className="flex items-center gap-1">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
              <span>{story.commentCount}</span>
            </div>
          )}
          {story.styleId && (
            <span className="px-2 py-1 bg-stone-100 rounded text-xs font-medium">
              {story.styleId}
            </span>
          )}
        </div>
      </div>
    </>
  );

  // Link to creator's profile if available, otherwise to create page
  const href = story.creator?.id 
    ? `/profile/${story.creator.id}`
    : story.userId 
    ? `/profile/${story.userId}`
    : '/create';

  return (
    <div className="relative bg-white rounded-xl shadow-sm border border-stone-200 overflow-hidden hover:shadow-lg transition-all duration-200 group">
      <Link
        href={href}
        className="block"
      >
        {cardContent}
      </Link>
      {/* Share button overlay - positioned absolutely to avoid link interference */}
      {hasVideo && story.videoUrl && story.id && (
        <div 
          className="absolute top-2 right-2 z-10 opacity-0 group-hover:opacity-100 transition-opacity"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
        >
          <VideoShareButton
            videoId={story.id}
            videoUrl={story.videoUrl}
            videoTitle={story.title}
            creatorName={story.creatorName || story.creator?.fullName}
            variant="icon"
            className="bg-white/90 hover:bg-white shadow-lg"
          />
        </div>
      )}
    </div>
  );
};
