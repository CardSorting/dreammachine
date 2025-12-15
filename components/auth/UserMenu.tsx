'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { useRouter } from 'next/navigation';
import { Avatar } from '../ui/Avatar';
import { SignOutButton } from './SignOutButton';

// Simple share profile button for menu
const ShareProfileButton: React.FC<{ userId: string; onShare: () => void }> = ({ userId, onShare }) => {
  const [copied, setCopied] = useState(false);

  const handleShare = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const profileUrl = typeof window !== 'undefined' 
      ? `${window.location.origin}/profile/${userId}`
      : '';

    if (!profileUrl) return;

    try {
      // Try Web Share API first (mobile)
      if (navigator.share && typeof navigator.share === 'function') {
        await navigator.share({
          title: 'My Profile',
          text: 'Check out my profile on DreamBees Art',
          url: profileUrl,
        });
      } else {
        // Fallback to clipboard
        await navigator.clipboard.writeText(profileUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch (err) {
      // User cancelled or error - try clipboard fallback
      if ((err as Error).name !== 'AbortError') {
        try {
          await navigator.clipboard.writeText(profileUrl);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch (clipboardErr) {
          console.error('Failed to copy link:', clipboardErr);
        }
      }
    }
    onShare();
  };

  return (
    <button
      onClick={handleShare}
      className="w-full text-left px-4 py-2 text-sm text-stone-700 hover:bg-stone-50 transition-colors flex items-center gap-2"
    >
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
      </svg>
      {copied ? 'Link copied!' : 'Share My Profile'}
    </button>
  );
};

export const UserMenu: React.FC = () => {
  const { user, profile } = useAuth();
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

  if (!user) return null;

  const displayName = profile?.full_name || user.email?.split('@')[0] || 'User';
  const avatarUrl = profile?.avatar_url || user.image || undefined;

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
          <ShareProfileButton userId={user.id} onShare={() => setIsOpen(false)} />
          <div className="border-t border-stone-100 my-1"></div>
          <SignOutButton
            variant="danger"
            size="sm"
            fullWidth
            className="text-left"
            showSpinner={true}
          />
        </div>
      )}
    </div>
  );
};

