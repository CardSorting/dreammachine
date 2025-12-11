'use client';

import React, { useState } from 'react';
import { VideoPlayerSection } from './VideoPlayerSection';
import { VideoMetadata } from './VideoMetadata';
import { VideoActions } from './VideoActions';
import { useVideoViews } from '@/hooks/useVideoViews';
import type { Video } from '@/types';

interface VideoDetailContentProps {
  video: Video;
}

export const VideoDetailContent: React.FC<VideoDetailContentProps> = ({ video }) => {
  // Track video views when video is playing
  const [isPlaying, setIsPlaying] = useState(false);
  useVideoViews(video.id, true, isPlaying);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Video Section */}
        <div className="lg:col-span-2 space-y-6">
          <VideoPlayerSection video={video} />
          
          <VideoMetadata video={video} />
        </div>

        {/* Sidebar with Actions */}
        <div className="lg:col-span-1">
          <div className="sticky top-8">
            <VideoActions video={video} />
          </div>
        </div>
      </div>
    </div>
  );
};
