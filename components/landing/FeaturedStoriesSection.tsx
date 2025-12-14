'use client';

import React, { useEffect, useState } from 'react';
import { useTranslations } from '@/hooks/useSafeTranslations';
import { Link } from '@/i18n/routing';
import { SectionWrapper } from './SectionWrapper';
import { SectionHeader } from './SectionHeader';
import { PublicStoryCard } from '../PublicStoryCard';
import { getPublicStoriesAction } from '@/app/actions/stories';
import type { Story } from '@/types';
import { Button } from '../Button';

export const FeaturedStoriesSection: React.FC = () => {
  const t = useSafeTranslations('featuredStories');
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
        title={t('title')}
        subtitle={t('subtitle')}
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
            <Link href="/feed">
              <Button variant="outline" className="text-lg px-8 py-4">
                {t('viewAll')}
              </Button>
            </Link>
          </div>
        </>
      ) : (
        <div className="text-center py-12">
          <p className="text-stone-600 mb-4">{t('emptyState.message')}</p>
          <Link href="/create">
            <Button>{t('emptyState.cta')}</Button>
          </Link>
        </div>
      )}
    </SectionWrapper>
  );
};

