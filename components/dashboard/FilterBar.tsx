'use client';

import React from 'react';

export type FilterType = 'all' | 'public' | 'private' | 'with-video' | 'without-video';
export type SortType = 'updated' | 'created' | 'views' | 'likes' | 'title-asc' | 'title-desc';

interface FilterBarProps {
  filter: FilterType;
  sort: SortType;
  searchQuery: string;
  onFilterChange: (filter: FilterType) => void;
  onSortChange: (sort: SortType) => void;
  onSearchChange: (query: string) => void;
}

export const FilterBar: React.FC<FilterBarProps> = ({
  filter,
  sort,
  searchQuery,
  onFilterChange,
  onSortChange,
  onSearchChange,
}) => {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-stone-200 p-4 mb-6">
      <div className="flex flex-col md:flex-row gap-4">
        {/* Search */}
        <div className="flex-1">
          <div className="relative">
            <svg
              className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-stone-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              placeholder="Search stories by title..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-stone-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
            />
          </div>
        </div>

        {/* Filter */}
        <div className="flex-shrink-0">
          <select
            value={filter}
            onChange={(e) => onFilterChange(e.target.value as FilterType)}
            className="px-4 py-2 border border-stone-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none bg-white"
          >
            <option value="all">All Stories</option>
            <option value="public">Published</option>
            <option value="private">Drafts</option>
            <option value="with-video">With Video</option>
            <option value="without-video">Without Video</option>
          </select>
        </div>

        {/* Sort */}
        <div className="flex-shrink-0">
          <select
            value={sort}
            onChange={(e) => onSortChange(e.target.value as SortType)}
            className="px-4 py-2 border border-stone-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none bg-white"
          >
            <option value="updated">Recently Updated</option>
            <option value="created">Recently Created</option>
            <option value="views">Most Viewed</option>
            <option value="likes">Most Liked</option>
            <option value="title-asc">Title (A-Z)</option>
            <option value="title-desc">Title (Z-A)</option>
          </select>
        </div>
      </div>
    </div>
  );
};
