'use client';

import React from 'react';
import Link from 'next/link';
import { Avatar } from '@/components/ui';
import type { Video } from '@/types';

interface VideoMetadataProps {
  video: Video;
}

export const VideoMetadata: React.FC<VideoMetadataProps> = ({ video }) => {
  // Extract hashtags from description
  const extractHashtags = (text?: string | null): string[] => {
    if (!text) return [];
    const hashtagRegex = /#[\w]+/g;
    return text.match(hashtagRegex) || [];
  };

  const hashtags = extractHashtags(video.videoDescription);

  // Format duration
  const formatDuration = (seconds: number | null) => {
    if (!seconds) return '';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Format date
  const formatDate = (dateString?: string) => {
    if (!dateString) return 'Unknown';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });
  };

  return (
    <div className="space-y-4">
      {/* Title */}
      <h1 className="text-3xl font-serif font-bold text-stone-800">
        {video.title}
      </h1>

      {/* Stats */}
      <div className="flex items-center gap-6 text-stone-600">
        <div className="flex items-center gap-2">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
          </svg>
          <span className="font-medium">{video.videoViews || 0} views</span>
        </div>
        
        {video.videoDuration && (
          <div className="flex items-center gap-2">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className="font-medium">{formatDuration(video.videoDuration)}</span>
          </div>
        )}

        <div className="flex items-center gap-2">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          <span className="font-medium">{formatDate(video.createdAt)}</span>
        </div>
      </div>

      {/* Creator Info */}
      {video.creator && (
        <div className="flex items-center gap-3 pt-4 border-t border-stone-200">
          <Link href={`/profile/${video.creator.id}`}>
            <Avatar
              src={video.creator.avatarUrl}
              alt={video.creator.fullName || video.creator.username || 'Creator'}
              size="lg"
              fallbackInitial={video.creator.fullName || video.creator.username}
              className="hover:opacity-80 transition-opacity"
            />
          </Link>
          <div className="flex-1">
            <Link 
              href={`/profile/${video.creator.id}`}
              className="block hover:text-indigo-600 transition-colors"
            >
              <div className="font-semibold text-stone-800">
                {video.creator.fullName || video.creator.username || 'Anonymous'}
              </div>
              {video.creator.username && (
                <div className="text-sm text-stone-500">
                  @{video.creator.username}
                </div>
              )}
            </Link>
            {video.creator.followerCount !== undefined && (
              <div className="text-sm text-stone-500 mt-1">
                {video.creator.followerCount} followers
              </div>
            )}
          </div>
        </div>
      )}

      {/* Description */}
      {video.videoDescription && (
        <div className="pt-4 border-t border-stone-200">
          <p className="text-stone-700 whitespace-pre-wrap leading-relaxed">
            {video.videoDescription}
          </p>
          
          {/* Hashtags */}
          {hashtags.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-4">
              {hashtags.map((tag, index) => (
                <Link
                  key={index}
                  href={`/hashtags/${tag.slice(1)}`}
                  className="text-indigo-600 hover:text-indigo-700 text-sm font-medium"
                >
                  {tag}
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
