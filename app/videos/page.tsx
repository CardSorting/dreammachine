'use client';

import React from 'react';
import { useVideosList } from './hooks/useVideosList';
import { VideoFilters } from './components/VideoFilters';
import { VideosGrid } from './components/VideosGrid';
import { Header } from '@/components/Header';

export default function VideosPage() {
  const { videos, isLoading, error, filters, updateFilters } = useVideosList();

  return (
    <>
      <Header />
      <div className="min-h-screen bg-stone-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {/* Page Header */}
          <div className="mb-8">
            <h1 className="text-4xl font-serif font-bold text-stone-800 mb-2">
              Videos
            </h1>
            <p className="text-stone-600">
              Browse and discover videos created by our community
            </p>
          </div>

          {/* Filters */}
          <div className="mb-8">
            <VideoFilters filters={filters} onFiltersChange={updateFilters} />
          </div>

          {/* Error State */}
          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-800">{error}</p>
            </div>
          )}

          {/* Videos Grid */}
          <VideosGrid videos={videos} isLoading={isLoading} />
        </div>
      </div>
    </>
  );
}
