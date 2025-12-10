'use client';

import React from 'react';
import Link from 'next/link';
import type { Story } from '@/types';

interface StatsCardsProps {
  stories: Story[];
}

export const StatsCards: React.FC<StatsCardsProps> = ({ stories }) => {
  const totalStories = stories.length;
  const publicStories = stories.filter(s => s.isPublic).length;
  const privateStories = totalStories - publicStories;
  const totalPages = stories.reduce((acc, story) => acc + story.pages.length, 0);
  const totalViews = stories.reduce((acc, story) => acc + (story.viewCount || 0), 0);
  const totalLikes = stories.reduce((acc, story) => acc + (story.likeCount || 0), 0);
  const totalComments = stories.reduce((acc, story) => acc + (story.commentCount || 0), 0);
  const storiesWithVideo = stories.filter(s => s.hasVideo).length;

  const stats = [
    {
      label: 'Total Stories',
      value: totalStories,
      subValue: `${publicStories} public, ${privateStories} drafts`,
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
        </svg>
      ),
      color: 'text-indigo-600',
      bgColor: 'bg-indigo-50',
    },
    {
      label: 'Total Pages',
      value: totalPages,
      subValue: `${(totalPages / Math.max(totalStories, 1)).toFixed(1)} avg per story`,
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      ),
      color: 'text-purple-600',
      bgColor: 'bg-purple-50',
    },
    {
      label: 'Total Views',
      value: totalViews.toLocaleString(),
      subValue: totalViews > 0 ? `${(totalViews / Math.max(publicStories, 1)).toFixed(0)} avg per story` : 'No views yet',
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
      label: 'With Video',
      value: storiesWithVideo,
      subValue: `${((storiesWithVideo / Math.max(totalStories, 1)) * 100).toFixed(0)}% of stories`,
      icon: (
        <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
          <path d="M2 6a2 2 0 012-2h6a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V6zM14.553 7.106A1 1 0 0014 8v4a1 1 0 00.553.894l2 1A1 1 0 0018 13V7a1 1 0 00-1.447-.894l-2 1z" />
        </svg>
      ),
      color: 'text-blue-600',
      bgColor: 'bg-blue-50',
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
                Create Story →
              </div>
              <div className="text-sm text-stone-600">Start a new story</div>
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
