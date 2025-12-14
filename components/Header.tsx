'use client';

import React from 'react';
import { useSafeTranslations } from '@/hooks/useSafeTranslations';
import { Link } from '@/i18n/routing';
import { UserMenu } from './auth/UserMenu';
import { useAuth } from '../hooks/useAuth';
import { useAuthNavigation } from '../hooks/useAuthNavigation';
import { Button } from './Button';
import { LanguageSwitcher } from './LanguageSwitcher';

export const Header: React.FC = () => {
  const { user } = useAuth();
  const { navigateToAuth } = useAuthNavigation();
  const t = useSafeTranslations('common');

  return (
    <nav className="w-full bg-white/80 backdrop-blur-md border-b border-stone-200 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
          <span className="text-2xl">📚</span>
          <span className="font-serif font-bold text-xl tracking-tight text-stone-800">DreamBees Art</span>
        </Link>
        <div className="flex items-center gap-4">
          <LanguageSwitcher />
          {user && (
            <Link href="/feed" className="text-sm font-medium text-stone-700 hover:text-indigo-600 transition-colors">
              {t('feed')}
            </Link>
          )}
          {user ? (
            <>
              <Link 
                href="/create" 
                className="text-sm font-medium text-stone-700 hover:text-indigo-600 transition-colors"
              >
                {t('create')}
              </Link>
              <Link 
                href={`/profile/${user.id}`} 
                className="text-sm font-medium text-stone-700 hover:text-indigo-600 transition-colors"
              >
                {t('profile')}
              </Link>
              <div className="text-xs font-medium bg-indigo-50 text-indigo-700 px-2 py-1 rounded border border-indigo-100">
                {t('geminiPreview')}
              </div>
              <UserMenu />
            </>
          ) : (
            <>
              <Button
                variant="outline"
                onClick={() => navigateToAuth('login')}
                className="text-sm px-4 py-2"
              >
                {t('signIn')}
              </Button>
              <Button
                variant="primary"
                onClick={() => navigateToAuth('signup')}
                className="text-sm px-4 py-2"
              >
                {t('getStarted')}
              </Button>
            </>
          )}
        </div>
      </div>
    </nav>
  );
};

