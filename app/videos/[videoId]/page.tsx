'use client';

import React from 'react';
import { useParams, notFound } from 'next/navigation';
import { useVideoDetail } from './hooks/useVideoDetail';
import { VideoDetailContent } from './components/VideoDetailContent';
import { Header } from '@/components/Header';

export default function VideoDetailPage() {
  const params = useParams();
  const videoId = params?.videoId as string;
  
  // Allow public access for public videos
  const { video, isLoading, error } = useVideoDetail(videoId, true);

  if (isLoading) {
    return (
      <>
        <Header />
        <div className="flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="w-16 h-16 border-4 border-stone-200 border-t-indigo-600 rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-stone-600">Loading video...</p>
          </div>
        </div>
      </>
    );
  }

  if (error || !video) {
    notFound();
  }

  return (
    <>
      <Header />
      <VideoDetailContent video={video} />
    </>
  );
}
