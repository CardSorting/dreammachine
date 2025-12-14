'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import type { Story } from '@/types';
import { Button } from '@/components/Button';
import { QuickActionsMenu } from './QuickActionsMenu';

interface EnhancedStoryCardProps {
  story: Story;
  onDelete?: (storyId: string) => void;
  onToggleVisibility?: (storyId: string, isPublic: boolean) => void;
  onDuplicate?: (storyId: string) => void;
  deletingId?: string | null;
  togglingId?: string | null;
  duplicatingId?: string | null;
}

export const EnhancedStoryCard: React.FC<EnhancedStoryCardProps> = ({
  story,
  onDelete,
  onToggleVisibility,
  onDuplicate,
  deletingId,
  togglingId,
  duplicatingId,
}) => {
  const isPublic = story.isPublic || false;
  const hasVideo = story.hasVideo || false;
  const hasAudio = !!story.audioId;
  const videoThumbnail = story.videoThumbnailUrl;
  const videoUrl = story.videoUrl;

  // Format date helper
  const formatDate = (dateString?: string) => {
    if (!dateString) return 'Unknown';
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
    if (diffDays < 365) return `${Math.floor(diffDays / 30)} months ago`;
    return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  };

  const isProcessing = deletingId === story.id || togglingId === story.id || duplicatingId === story.id;

  // Show video section if we have a video URL, or if we have a thumbnail (even without URL, e.g. for drafts)
  const showVideoSection = (hasVideo && videoUrl) || (hasVideo && videoThumbnail);

  return (
    <div className="bg-white rounded-xl shadow-sm border border-stone-200 overflow-hidden hover:shadow-md transition-all duration-200 group">
      {/* Image/Video Preview */}
      {showVideoSection ? (
        videoUrl ? (
          <a
            href={videoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="block"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative w-full h-48 bg-stone-100 overflow-hidden">
              {videoThumbnail ? (
                <img
                  src={videoThumbnail}
                  alt={story.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-stone-100 to-stone-200">
                  <svg className="w-16 h-16 text-stone-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                </div>
              )}
              
              {/* Play Button Overlay */}
              <div className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/30 transition-colors">
                <div className="w-16 h-16 bg-white/90 rounded-full flex items-center justify-center">
                  <svg className="w-8 h-8 text-stone-800 ml-1" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M6.3 2.841A1.5 1.5 0 004 4.11V15.89a1.5 1.5 0 002.3 1.269l9.344-5.89a1.5 1.5 0 000-2.538L6.3 2.84z" />
                  </svg>
                </div>
              </div>

              {/* Status Badges Overlay */}
              <div className="absolute top-2 left-2 flex flex-col gap-2">
                {isPublic ? (
                  <span className="px-2 py-1 bg-green-500/90 text-white text-xs font-semibold rounded">
                    Public
                  </span>
                ) : (
                  <span className="px-2 py-1 bg-stone-500/90 text-white text-xs font-semibold rounded">
                    Draft
                  </span>
                )}
              </div>

              {/* Media Type Indicators */}
              <div className="absolute top-2 right-2 flex gap-2">
                {hasVideo && (
                  <div className="px-2 py-1 bg-indigo-500/90 text-white text-xs font-semibold rounded flex items-center gap-1">
                    <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M2 6a2 2 0 012-2h6a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V6zM14.553 7.106A1 1 0 0014 8v4a1 1 0 00.553.894l2 1A1 1 0 0018 13V7a1 1 0 00-1.447-.894l-2 1z" />
                    </svg>
                    Video
                  </div>
                )}
                {hasAudio && (
                  <div className="px-2 py-1 bg-purple-500/90 text-white text-xs font-semibold rounded flex items-center gap-1">
                    <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M9.383 3.076A1 1 0 0110 4v12a1 1 0 01-1.707.707L4.586 13H2a1 1 0 01-1-1V8a1 1 0 011-1h2.586l3.707-3.707a1 1 0 011.09-.217zM14.657 2.929a1 1 0 011.414 0A9.972 9.972 0 0119 12a9.972 9.972 0 01-2.929 7.071 1 1 0 01-1.414-1.414A7.971 7.971 0 0017 12c0-2.21-.894-4.208-2.343-5.657a1 1 0 010-1.414zm-2.829 2.828a1 1 0 011.415 0A5.983 5.983 0 0115 12a5.984 5.984 0 01-1.757 4.243 1 1 0 01-1.415-1.415A3.984 3.984 0 0013 12a3.983 3.983 0 00-1.172-2.828 1 1 0 010-1.415z" clipRule="evenodd" />
                    </svg>
                    Audio
                  </div>
                )}
              </div>
            </div>
          </a>
        ) : (
          // Draft with thumbnail but no video URL yet
          <div className="relative w-full h-48 bg-stone-100 overflow-hidden">
            {videoThumbnail ? (
              <img
                src={videoThumbnail}
                alt={story.title}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-stone-100 to-stone-200">
                <svg className="w-16 h-16 text-stone-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
              </div>
            )}
            
            {/* Status Badges Overlay */}
            <div className="absolute top-2 left-2 flex flex-col gap-2">
              {isPublic ? (
                <span className="px-2 py-1 bg-green-500/90 text-white text-xs font-semibold rounded">
                  Public
                </span>
              ) : (
                <span className="px-2 py-1 bg-stone-500/90 text-white text-xs font-semibold rounded">
                  Draft
                </span>
              )}
            </div>

            {/* Media Type Indicators */}
            <div className="absolute top-2 right-2 flex gap-2">
              {hasVideo && (
                <div className="px-2 py-1 bg-indigo-500/90 text-white text-xs font-semibold rounded flex items-center gap-1">
                  <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M2 6a2 2 0 012-2h6a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V6zM14.553 7.106A1 1 0 0014 8v4a1 1 0 00.553.894l2 1A1 1 0 0018 13V7a1 1 0 00-1.447-.894l-2 1z" />
                  </svg>
                  Video
                </div>
              )}
              {hasAudio && (
                <div className="px-2 py-1 bg-purple-500/90 text-white text-xs font-semibold rounded flex items-center gap-1">
                  <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M9.383 3.076A1 1 0 0110 4v12a1 1 0 01-1.707.707L4.586 13H2a1 1 0 01-1-1V8a1 1 0 011-1h2.586l3.707-3.707a1 1 0 011.09-.217zM14.657 2.929a1 1 0 011.414 0A9.972 9.972 0 0119 12a9.972 9.972 0 01-2.929 7.071 1 1 0 01-1.414-1.414A7.971 7.971 0 0017 12c0-2.21-.894-4.208-2.343-5.657a1 1 0 010-1.414zm-2.829 2.828a1 1 0 011.415 0A5.983 5.983 0 0115 12a5.984 5.984 0 01-1.757 4.243 1 1 0 01-1.415-1.415A3.984 3.984 0 0013 12a3.983 3.983 0 00-1.172-2.828 1 1 0 010-1.415z" clipRule="evenodd" />
                  </svg>
                  Audio
                </div>
              )}
            </div>
          </div>
        )
      ) : (
        <div className="relative w-full h-48 bg-stone-100 overflow-hidden">
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-stone-100 to-stone-200">
            <svg className="w-16 h-16 text-stone-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
          
          {/* Status Badges Overlay */}
          <div className="absolute top-2 left-2 flex flex-col gap-2">
            {isPublic ? (
              <span className="px-2 py-1 bg-green-500/90 text-white text-xs font-semibold rounded">
                Public
              </span>
            ) : (
              <span className="px-2 py-1 bg-stone-500/90 text-white text-xs font-semibold rounded">
                Draft
              </span>
            )}
          </div>
        </div>
      )}

      {/* Content */}
      <div className="p-6">
        <div className="flex items-start justify-between mb-3">
          <div className="flex-1">
            <h3 className="text-lg font-semibold text-stone-800 mb-1 line-clamp-2">
              {story.title}
            </h3>
          </div>
          <QuickActionsMenu
            story={story}
            onDelete={onDelete}
            onToggleVisibility={onToggleVisibility}
            onDuplicate={onDuplicate}
            isProcessing={isProcessing}
          />
        </div>

        {/* Metadata */}
        <div className="space-y-2">
          {/* Stats Row */}
          <div className="flex items-center gap-4 text-sm text-stone-500 flex-wrap">
            {story.viewCount !== undefined && story.viewCount > 0 && (
              <div className="flex items-center gap-1">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
                <span>{story.viewCount}</span>
              </div>
            )}
            {story.likeCount !== undefined && story.likeCount > 0 && (
              <div className="flex items-center gap-1">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                </svg>
                <span>{story.likeCount}</span>
              </div>
            )}
            {story.commentCount !== undefined && story.commentCount > 0 && (
              <div className="flex items-center gap-1">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
                <span>{story.commentCount}</span>
              </div>
            )}
            {story.styleId && (
              <span className="px-2 py-0.5 bg-stone-100 rounded text-xs font-medium">
                {story.styleId}
              </span>
            )}
          </div>

          {/* Date Info */}
          {story.updatedAt && (
            <div className="text-xs text-stone-400">
              Updated {formatDate(story.updatedAt)}
            </div>
          )}
          {!story.updatedAt && story.createdAt && (
            <div className="text-xs text-stone-400">
              Created {formatDate(story.createdAt)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
