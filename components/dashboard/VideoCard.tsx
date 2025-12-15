'use client';

import React from 'react';
import Link from 'next/link';
import { Button } from '@/components/Button';
import { QuickActionsMenu } from './QuickActionsMenu';
import { VideoShareButton } from '@/components/video/VideoShareButton';

export interface Video {
  id: string;
  title: string;
  videoUrl: string | null;
  videoThumbnailUrl: string | null;
  videoDescription: string | null;
  videoDuration: number | null;
  videoViews: number;
  createdAt: string;
  updatedAt: string;
  isPublic: boolean;
  likeCount: number;
  commentCount: number;
  bookmarkCount: number;
}

interface VideoCardProps {
  video: Video;
  onDelete?: (videoId: string) => void;
  onToggleVisibility?: (videoId: string, isPublic: boolean) => void;
  deletingId?: string | null;
  togglingId?: string | null;
}

export const VideoCard: React.FC<VideoCardProps> = ({
  video,
  onDelete,
  onToggleVisibility,
  deletingId,
  togglingId,
}) => {
  const isPublic = video.isPublic || false;
  const isProcessing = deletingId === video.id || togglingId === video.id;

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

  // Format duration
  const formatDuration = (seconds: number | null) => {
    if (!seconds) return '';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-stone-200 overflow-hidden hover:shadow-md transition-all duration-200 group">
      {/* Video Thumbnail */}
      <div className="relative w-full h-48 bg-stone-100 overflow-hidden">
        {video.videoThumbnailUrl ? (
          <img
            src={video.videoThumbnailUrl}
            alt={video.title}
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
        {video.videoUrl && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/30 transition-colors">
            <div className="w-16 h-16 bg-white/90 rounded-full flex items-center justify-center">
              <svg className="w-8 h-8 text-stone-800 ml-1" fill="currentColor" viewBox="0 0 20 20">
                <path d="M6.3 2.841A1.5 1.5 0 004 4.11V15.89a1.5 1.5 0 002.3 1.269l9.344-5.89a1.5 1.5 0 000-2.538L6.3 2.84z" />
              </svg>
            </div>
          </div>
        )}

        {/* Duration Badge */}
        {video.videoDuration && (
          <div className="absolute bottom-2 right-2 px-2 py-1 bg-black/70 text-white text-xs font-semibold rounded">
            {formatDuration(video.videoDuration)}
          </div>
        )}

        {/* Status Badges */}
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

      {/* Card Content */}
      <div className="p-4">
        <h3 className="font-serif font-bold text-stone-800 text-lg mb-2 line-clamp-2">
          {video.title}
        </h3>

        {/* Stats */}
        <div className="flex items-center gap-4 text-sm text-stone-500 mb-3">
          <span className="flex items-center gap-1">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
            {video.videoViews || 0}
          </span>
          <span className="flex items-center gap-1">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
            </svg>
            {video.likeCount || 0}
          </span>
          <span className="flex items-center gap-1">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
            {video.commentCount || 0}
          </span>
        </div>

        {/* Date */}
        <p className="text-xs text-stone-400 mb-3">
          {formatDate(video.createdAt)}
        </p>

        {/* Actions */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex gap-2">
            {video.videoUrl && (
              <VideoShareButton
                videoId={video.id}
                videoUrl={video.videoUrl}
                videoTitle={video.title}
                variant="icon"
              />
            )}
            <Link href="/create">
              <Button
                variant="secondary"
                disabled={isProcessing}
                className="text-sm px-4 py-2"
              >
                View
              </Button>
            </Link>
          </div>

          <QuickActionsMenu
            story={{
              id: video.id,
              title: video.title,
              isPublic: video.isPublic,
              videoUrl: video.videoUrl || undefined,
              hasVideo: true,
            } as any}
            onDelete={onDelete}
            onToggleVisibility={onToggleVisibility}
            isProcessing={isProcessing}
          />
        </div>
      </div>
    </div>
  );
};
