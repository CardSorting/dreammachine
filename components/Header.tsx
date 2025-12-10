'use client';

import React from 'react';
import Link from 'next/link';
import { UserMenu } from './auth/UserMenu';
import { AuthModal } from './auth/AuthModal';
import { useAuth } from '../hooks/useAuth';
import { useAuthModal } from '../hooks/useAuthModal';
import { Button } from './Button';

export const Header: React.FC = () => {
  const { user } = useAuth();
  const { isOpen, openModal, closeModal, handleSuccess } = useAuthModal();

  return (
    <>
      <nav className="w-full bg-white/80 backdrop-blur-md border-b border-stone-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-2xl">📚</span>
            <span className="font-serif font-bold text-xl tracking-tight text-stone-800">DreamBees Art</span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/discover" className="text-sm font-medium text-stone-700 hover:text-indigo-600 transition-colors">
              Discover
            </Link>
            <Link href="/gallery" className="text-sm font-medium text-stone-700 hover:text-indigo-600 transition-colors">
              Gallery
            </Link>
            {user ? (
              <>
                <div className="text-xs font-medium bg-indigo-50 text-indigo-700 px-2 py-1 rounded border border-indigo-100">
                  Gemini 3 Pro Preview
                </div>
                <UserMenu />
              </>
            ) : (
              <>
                <Button
                  variant="outline"
                  onClick={openModal}
                  className="text-sm px-4 py-2"
                >
                  Sign In
                </Button>
                <Button
                  variant="primary"
                  onClick={openModal}
                  className="text-sm px-4 py-2"
                >
                  Get Started
                </Button>
              </>
            )}
          </div>
        </div>
      </nav>

      <AuthModal
        isOpen={isOpen}
        onClose={closeModal}
        onSuccess={handleSuccess}
        initialMode="signup"
      />
    </>
  );
};

