'use client';

import React, { useEffect, useState } from 'react';
import { SectionWrapper } from './SectionWrapper';
import { SectionHeader } from './SectionHeader';
import { PublicStoryCard } from '../PublicStoryCard';
import { getPublicStoriesAction } from '@/app/actions/stories';
import type { Story } from '@/types';
import { Button } from '../Button';
import Link from 'next/link';

export const FeaturedStoriesSection: React.FC = () => {
  const [stories, setStories] = useState<Story[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadFeaturedStories();
  }, []);

  const loadFeaturedStories = async () => {
    try {
      const { stories: publicStories } = await getPublicStoriesAction(6, 0);
      setStories(publicStories);
    } catch (err) {
      console.error('Failed to load featured stories:', err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SectionWrapper id="featured-stories" variant="default">
      <SectionHeader
        title="Featured Stories"
        subtitle="Discover amazing visual storybooks created by our community"
      />

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="bg-white rounded-xl shadow-sm border border-stone-200 h-64 animate-pulse" />
          ))}
        </div>
      ) : stories.length > 0 ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
            {stories.map((story) => (
              <PublicStoryCard key={story.id} story={story} />
            ))}
          </div>
          <div className="text-center">
            <Link href="/discover">
              <Button variant="outline" className="text-lg px-8 py-4">
                View All Stories
              </Button>
            </Link>
          </div>
        </>
      ) : (
        <div className="text-center py-12">
          <p className="text-stone-600 mb-4">No featured stories yet. Be the first to share!</p>
          <Link href="/create">
            <Button>Create Your Story</Button>
          </Link>
        </div>
      )}
    </SectionWrapper>
  );
};

