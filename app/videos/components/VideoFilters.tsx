'use client';

import React from 'react';
import type { VideoQueryOptions } from '@/app/actions/videos';

interface VideoFiltersProps {
  filters: VideoQueryOptions;
  onFiltersChange: (filters: Partial<VideoQueryOptions>) => void;
}

export const VideoFilters: React.FC<VideoFiltersProps> = ({ filters, onFiltersChange }) => {
  const [searchQuery, setSearchQuery] = React.useState(filters.search || '');

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    onFiltersChange({ search: searchQuery || undefined });
  };

  return (
    <div className="bg-white rounded-lg border border-stone-200 p-4 space-y-4">
      {/* Search */}
      <form onSubmit={handleSearch} className="flex gap-2">
        <input
          type="text"
          placeholder="Search videos..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="flex-1 px-4 py-2 border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <button
          type="submit"
          className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
        >
          Search
        </button>
      </form>

      {/* Filters */}
      <div className="flex flex-wrap gap-4">
        {/* Filter by visibility */}
        <div className="flex items-center gap-2">
          <label className="text-sm font-medium text-stone-700">Filter:</label>
          <select
            value={filters.isPublic === undefined ? 'all' : filters.isPublic ? 'public' : 'private'}
            onChange={(e) => {
              const value = e.target.value;
              onFiltersChange({
                isPublic: value === 'all' ? undefined : value === 'public',
              });
            }}
            className="px-3 py-1.5 border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="all">All Videos</option>
            <option value="public">Public Only</option>
            <option value="private">Private Only</option>
          </select>
        </div>

        {/* Sort */}
        <div className="flex items-center gap-2">
          <label className="text-sm font-medium text-stone-700">Sort:</label>
          <select
            value={filters.sortBy || 'newest'}
            onChange={(e) => onFiltersChange({ sortBy: e.target.value as VideoQueryOptions['sortBy'] })}
            className="px-3 py-1.5 border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="views">Most Views</option>
            <option value="likes">Most Likes</option>
          </select>
        </div>
      </div>
    </div>
  );
};
