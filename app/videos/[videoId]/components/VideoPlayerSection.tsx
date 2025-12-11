'use client';

import React, { useState } from 'react';
import { VideoPlayer } from '@/components/video/VideoPlayer';
import type { Video } from '@/types';

interface VideoPlayerSectionProps {
  video: Video;
}

export const VideoPlayerSection: React.FC<VideoPlayerSectionProps> = ({ video }) => {
  const [isPlaying, setIsPlaying] = useState(false);

  if (!video.videoUrl) {
    return (
      <div className="w-full aspect-video bg-stone-100 rounded-lg flex items-center justify-center">
        <p className="text-stone-500">Video not available</p>
      </div>
    );
  }

  return (
    <div className="w-full bg-black rounded-lg overflow-hidden">
      <VideoPlayer
        src={video.videoUrl}
        thumbnail={video.videoThumbnailUrl || undefined}
        autoplay={false}
        muted={false}
        loop={false}
        controls={true}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        className="w-full aspect-video"
      />
    </div>
  );
};
