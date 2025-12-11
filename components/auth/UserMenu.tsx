'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { useRouter } from 'next/navigation';
import { Button } from '../Button';
import { Avatar } from '../ui';

export const UserMenu: React.FC = () => {
  const { user, profile, signOut } = useAuth();
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const handleSignOut = async () => {
    await signOut();
    setIsOpen(false);
    router.push('/');
  };

  if (!user) return null;

  const displayName = profile?.full_name || user.email?.split('@')[0] || 'User';
  const avatarUrl = profile?.avatar_url || user.user_metadata?.avatar_url;

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-stone-100 transition-colors"
      >
        <Avatar
          src={avatarUrl}
          alt={displayName}
          size="md"
          fallbackInitial={displayName}
        />
        <span className="hidden md:block text-sm font-medium text-stone-700">
          {displayName}
        </span>
        <svg
          className={`w-4 h-4 text-stone-500 transition-transform ${isOpen ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-lg border border-stone-200 py-2 z-50">
          <div className="px-4 py-2 border-b border-stone-100">
            <p className="text-sm font-semibold text-stone-800">{displayName}</p>
            <p className="text-xs text-stone-500 truncate">{user.email}</p>
          </div>
          <button
            onClick={() => {
              router.push('/dashboard');
              setIsOpen(false);
            }}
            className="w-full text-left px-4 py-2 text-sm text-stone-700 hover:bg-stone-50 transition-colors"
          >
            Dashboard
          </button>
          {user && (
            <button
              onClick={() => {
                router.push(`/profile/${user.id}`);
                setIsOpen(false);
              }}
              className="w-full text-left px-4 py-2 text-sm text-stone-700 hover:bg-stone-50 transition-colors"
            >
              My Profile
            </button>
          )}
          {user && (
            <button
              onClick={() => {
                router.push('/profile/settings');
                setIsOpen(false);
              }}
              className="w-full text-left px-4 py-2 text-stone-700 hover:bg-stone-50 transition-colors"
            >
              Settings
            </button>
          )}
          <div className="border-t border-stone-100 my-1"></div>
          <button
            onClick={handleSignOut}
            className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors"
          >
            Sign Out
          </button>
        </div>
      )}
    </div>
  );
};

