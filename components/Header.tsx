'use client';

import React from 'react';
import Link from 'next/link';
import { UserMenu } from './auth/UserMenu';
import { useAuth } from '../hooks/useAuth';
import { useAuthNavigation } from '../hooks/useAuthNavigation';
import { Button } from './Button';

export const Header: React.FC = () => {
  const { user } = useAuth();
  const { navigateToAuth } = useAuthNavigation();

  return (
    <nav className="w-full bg-white/80 backdrop-blur-md border-b border-stone-200 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
          <span className="text-2xl">📚</span>
          <span className="font-serif font-bold text-xl tracking-tight text-stone-800">DreamBees Art</span>
        </Link>
        <div className="flex items-center gap-4">
          <Link href="/discover" className="text-sm font-medium text-stone-700 hover:text-indigo-600 transition-colors">
            Discover
          </Link>
          <Link href="/videos" className="text-sm font-medium text-stone-700 hover:text-indigo-600 transition-colors">
            Videos
          </Link>
          {user ? (
            <>
              <Link 
                href="/create" 
                className="text-sm font-medium text-stone-700 hover:text-indigo-600 transition-colors"
              >
                Create
              </Link>
              <Link 
                href={`/profile/${user.id}`} 
                className="text-sm font-medium text-stone-700 hover:text-indigo-600 transition-colors"
              >
                Profile
              </Link>
              <div className="text-xs font-medium bg-indigo-50 text-indigo-700 px-2 py-1 rounded border border-indigo-100">
                Gemini 3 Pro Preview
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
                Sign In
              </Button>
              <Button
                variant="primary"
                onClick={() => navigateToAuth('signup')}
                className="text-sm px-4 py-2"
              >
                Get Started
              </Button>
            </>
          )}
        </div>
      </div>
    </nav>
  );
};

