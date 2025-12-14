'use client';

import React from 'react';
import { Link } from '@/i18n/routing';
import type { Video } from './VideoCard';

interface StatsCardsProps {
  videos: Video[];
}

export const StatsCards: React.FC<StatsCardsProps> = ({ videos }) => {
  const totalVideos = videos.length;
  const publicVideos = videos.filter(v => v.isPublic).length;
  const privateVideos = totalVideos - publicVideos;
  const totalViews = videos.reduce((acc, video) => acc + (video.videoViews || 0), 0);
  const totalLikes = videos.reduce((acc, video) => acc + (video.likeCount || 0), 0);
  const totalComments = videos.reduce((acc, video) => acc + (video.commentCount || 0), 0);
  const totalDuration = videos.reduce((acc, video) => acc + (video.videoDuration || 0), 0);

  const stats = [
    {
      label: 'Total Videos',
      value: totalVideos,
      subValue: `${publicVideos} public, ${privateVideos} drafts`,
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
        </svg>
      ),
      color: 'text-indigo-600',
      bgColor: 'bg-indigo-50',
    },
    {
      label: 'Total Duration',
      value: `${Math.floor(totalDuration / 60)}m`,
      subValue: `${totalDuration.toFixed(0)}s total`,
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
      color: 'text-purple-600',
      bgColor: 'bg-purple-50',
    },
    {
      label: 'Total Views',
      value: totalViews.toLocaleString(),
      subValue: totalViews > 0 ? `${(totalViews / Math.max(publicVideos, 1)).toFixed(0)} avg per video` : 'No views yet',
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
        </svg>
      ),
      color: 'text-green-600',
      bgColor: 'bg-green-50',
    },
    {
      label: 'Engagement',
      value: `${totalLikes + totalComments}`,
      subValue: `${totalLikes} likes, ${totalComments} comments`,
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
        </svg>
      ),
      color: 'text-pink-600',
      bgColor: 'bg-pink-50',
    },
    {
      label: 'Create New',
      value: null,
      subValue: null,
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
        </svg>
      ),
      color: 'text-indigo-600',
      bgColor: 'bg-indigo-50',
      isAction: true,
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
      {stats.map((stat, index) => {
        if (stat.isAction) {
          return (
            <Link
              key={index}
              href="/create"
              className="bg-white rounded-xl p-6 shadow-sm border border-stone-200 hover:shadow-md hover:border-indigo-300 transition-all group cursor-pointer"
            >
              <div className={`w-12 h-12 ${stat.bgColor} rounded-lg flex items-center justify-center ${stat.color} mb-4 group-hover:scale-110 transition-transform`}>
                {stat.icon}
              </div>
              <div className={`text-2xl font-bold ${stat.color} mb-1 group-hover:underline`}>
                Create Video →
              </div>
              <div className="text-sm text-stone-600">Start a new video</div>
            </Link>
          );
        }

        return (
          <div
            key={index}
            className="bg-white rounded-xl p-6 shadow-sm border border-stone-200"
          >
            <div className={`w-12 h-12 ${stat.bgColor} rounded-lg flex items-center justify-center ${stat.color} mb-4`}>
              {stat.icon}
            </div>
            <div className={`text-3xl font-bold ${stat.color} mb-1`}>
              {stat.value}
            </div>
            <div className="text-stone-600 font-medium mb-1">{stat.label}</div>
            {stat.subValue && (
              <div className="text-xs text-stone-500">{stat.subValue}</div>
            )}
          </div>
        );
      })}
    </div>
  );
};
