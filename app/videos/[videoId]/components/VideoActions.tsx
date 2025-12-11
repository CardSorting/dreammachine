'use client';

import React, { useState } from 'react';
import { LikeButton } from '@/components/social/LikeButton';
import { BookmarkButton } from '@/components/social/BookmarkButton';
import { ShareButtons } from '@/components/ShareButtons';
import { CommentSection } from '@/components/social/CommentSection';
import { useAuth } from '@/hooks/useAuth';
import type { Video } from '@/types';

interface VideoActionsProps {
  video: Video;
}

export const VideoActions: React.FC<VideoActionsProps> = ({ video }) => {
  const { user } = useAuth();
  const [isCommentsOpen, setIsCommentsOpen] = useState(false);

  return (
    <>
      <div className="flex items-center gap-4">
        <LikeButton
          storyId={video.id}
          initialLikeCount={video.likeCount || 0}
          initialIsLiked={false} // TODO: Get from video data if available
          size="lg"
        />
        
        <button
          onClick={() => setIsCommentsOpen(true)}
          className="flex items-center gap-2 px-4 py-2 bg-stone-100 hover:bg-stone-200 rounded-lg transition-colors"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
          <span className="font-medium">{video.commentCount || 0}</span>
        </button>

        <ShareButtons
          storyId={video.id}
          storyTitle={video.title}
        />

        {user && (
          <BookmarkButton
            storyId={video.id}
            initialIsBookmarked={false} // TODO: Get from video data if available
            size="lg"
          />
        )}
      </div>

      <CommentSection
        storyId={video.id}
        initialCommentCount={video.commentCount || 0}
        isOpen={isCommentsOpen}
        onClose={() => setIsCommentsOpen(false)}
        onCommentCountChange={(count) => {
          // Update local state if needed
        }}
      />
    </>
  );
};
