'use client';

import React, { useState, useRef, useEffect } from 'react';
import type { Story } from '@/types';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

interface QuickActionsMenuProps {
  story: Story;
  onDelete?: (storyId: string) => void;
  onToggleVisibility?: (storyId: string, isPublic: boolean) => void;
  onDuplicate?: (storyId: string) => void;
  isProcessing?: boolean;
}

export const QuickActionsMenu: React.FC<QuickActionsMenuProps> = ({
  story,
  onDelete,
  onToggleVisibility,
  onDuplicate,
  isProcessing = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const isPublic = story.isPublic || false;

  // Close menu when clicking outside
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

  const handleToggleVisibility = () => {
    if (onToggleVisibility && story.id) {
      onToggleVisibility(story.id, !isPublic);
      setIsOpen(false);
    }
  };

  const handleDuplicate = () => {
    if (onDuplicate && story.id) {
      onDuplicate(story.id);
      setIsOpen(false);
    }
  };

  const handleDeleteClick = () => {
    setShowDeleteConfirm(true);
    setIsOpen(false);
  };

  const handleDeleteConfirm = () => {
    if (onDelete && story.id) {
      onDelete(story.id);
      setShowDeleteConfirm(false);
    }
  };

  const handleDeleteCancel = () => {
    setShowDeleteConfirm(false);
  };

  const handleShare = async () => {
    if (typeof window === 'undefined') return;

    const shareUrl = story.videoUrl || (story.id && story.userId 
      ? `${window.location.origin}/profile/${story.userId}`
      : `${window.location.origin}/`);
    
    const shareText = story.title 
      ? `Check out "${story.title}" on DreamBees Art`
      : 'Check out this video on DreamBees Art';

    try {
      // Try Web Share API first (mobile)
      if (navigator.share && typeof navigator.share === 'function') {
        await navigator.share({
          title: story.title || 'Video',
          text: shareText,
          url: shareUrl,
        });
        setIsOpen(false);
      } else {
        // Fallback to clipboard
        await navigator.clipboard.writeText(shareUrl);
        // Show brief feedback
        const shareButton = document.querySelector('[data-share-video]') as HTMLElement;
        if (shareButton) {
          const original = shareButton.textContent;
          shareButton.textContent = '✓ Copied!';
          setTimeout(() => {
            shareButton.textContent = original;
          }, 2000);
        }
        setIsOpen(false);
      }
    } catch (err) {
      // User cancelled or error - try clipboard fallback
      if ((err as Error).name !== 'AbortError') {
        try {
          await navigator.clipboard.writeText(shareUrl);
          const shareButton = document.querySelector('[data-share-video]') as HTMLElement;
          if (shareButton) {
            const original = shareButton.textContent;
            shareButton.textContent = '✓ Copied!';
            setTimeout(() => {
              shareButton.textContent = original;
            }, 2000);
          }
        } catch (clipboardErr) {
          console.error('Failed to copy link:', clipboardErr);
        }
      }
      setIsOpen(false);
    }
  };

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        disabled={isProcessing}
        className="p-2 rounded-lg hover:bg-stone-100 transition-colors disabled:opacity-50"
        aria-label="Story actions"
      >
        <svg className="w-5 h-5 text-stone-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full mt-2 w-48 bg-white rounded-lg shadow-lg border border-stone-200 z-10 py-1">
          {onToggleVisibility && (
            <button
              onClick={handleToggleVisibility}
              disabled={isProcessing}
              className="w-full text-left px-4 py-2 text-sm text-stone-700 hover:bg-stone-50 transition-colors disabled:opacity-50"
            >
              <div className="flex items-center gap-2">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  {isPublic ? (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.29 3.29m0 0L12 12m-5.71-5.71L12 12" />
                  ) : (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  )}
                </svg>
                {isPublic ? 'Make Private' : 'Make Public'}
              </div>
            </button>
          )}

          {onDuplicate && (
            <button
              onClick={handleDuplicate}
              disabled={isProcessing}
              className="w-full text-left px-4 py-2 text-sm text-stone-700 hover:bg-stone-50 transition-colors disabled:opacity-50"
            >
              <div className="flex items-center gap-2">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
                Duplicate
              </div>
            </button>
          )}

          {isPublic && (
            <button
              onClick={handleShare}
              data-share-video
              className="w-full text-left px-4 py-2 text-sm text-stone-700 hover:bg-stone-50 transition-colors"
            >
              <div className="flex items-center gap-2">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                </svg>
                Share Video
              </div>
            </button>
          )}

          {onDelete && (
            <>
              <div className="border-t border-stone-200 my-1" />
              <button
                onClick={handleDeleteClick}
                disabled={isProcessing}
                className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50"
              >
                <div className="flex items-center gap-2">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                  Delete
                </div>
              </button>
            </>
          )}
        </div>
      )}

      <ConfirmDialog
        isOpen={showDeleteConfirm}
        title="Delete Story"
        message={`Are you sure you want to delete "${story.title}"? This action cannot be undone and all associated data will be permanently removed.`}
        confirmText="Delete"
        cancelText="Cancel"
        variant="danger"
        onConfirm={handleDeleteConfirm}
        onCancel={handleDeleteCancel}
        isLoading={isProcessing}
      />
    </div>
  );
};
