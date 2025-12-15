'use client';

import React, { useState } from 'react';
import { Button } from '../Button';

interface VideoShareButtonProps {
  videoId: string;
  videoUrl?: string;
  videoTitle?: string;
  creatorName?: string;
  variant?: 'button' | 'icon';
  className?: string;
}

/**
 * VideoShareButton - Allows users to share video links
 * 
 * Features:
 * - Share direct video URL or profile link
 * - Web Share API support (mobile)
 * - Visual feedback on copy
 * - No social media integration - just simple link sharing
 */
export const VideoShareButton: React.FC<VideoShareButtonProps> = ({
  videoId,
  videoUrl,
  videoTitle,
  creatorName,
  variant = 'button',
  className = '',
}) => {
  const [copied, setCopied] = useState(false);
  const [isSharing, setIsSharing] = useState(false);

  // Prefer direct video URL, fallback to profile link
  const shareUrl = videoUrl || (typeof window !== 'undefined' 
    ? `${window.location.origin}/profile/${videoId.split('/')[0]}` // Extract userId if videoId is in format userId/storyId
    : '');

  // Create shareable link - prefer video URL, otherwise use profile
  const getShareUrl = () => {
    if (videoUrl) return videoUrl;
    // If we have a story ID, we could create a shareable link
    // For now, use profile link as fallback
    return typeof window !== 'undefined' 
      ? `${window.location.origin}/profile/${videoId}`
      : '';
  };

  const shareText = videoTitle
    ? `Check out "${videoTitle}"${creatorName ? ` by ${creatorName}` : ''} on DreamBees Art`
    : creatorName
    ? `Check out ${creatorName}'s video on DreamBees Art`
    : 'Check out this video on DreamBees Art';

  const handleCopyLink = async () => {
    const url = getShareUrl();
    if (!url) return;

    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy link:', err);
      // Fallback for older browsers
      const textArea = document.createElement('textarea');
      textArea.value = url;
      textArea.style.position = 'fixed';
      textArea.style.opacity = '0';
      document.body.appendChild(textArea);
      textArea.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch (fallbackErr) {
        console.error('Fallback copy failed:', fallbackErr);
      }
      document.body.removeChild(textArea);
    }
  };

  const handleWebShare = async () => {
    const url = getShareUrl();
    if (!navigator.share || !url) return;

    setIsSharing(true);
    try {
      await navigator.share({
        title: videoTitle || 'Video',
        text: shareText,
        url: url,
      });
    } catch (err) {
      // User cancelled or error occurred - fallback to copy
      if ((err as Error).name !== 'AbortError') {
        console.error('Share failed:', err);
        handleCopyLink();
      }
    } finally {
      setIsSharing(false);
    }
  };

  const handleShare = () => {
    // Use Web Share API if available (mobile), otherwise copy to clipboard
    if (navigator.share && typeof navigator.share === 'function') {
      handleWebShare();
    } else {
      handleCopyLink();
    }
  };

  if (variant === 'icon') {
    return (
      <button
        onClick={handleShare}
        disabled={isSharing}
        className={`p-2 rounded-lg hover:bg-stone-100 transition-colors disabled:opacity-50 ${className}`}
        title={copied ? 'Link copied!' : 'Share video'}
        aria-label={copied ? 'Link copied!' : 'Share video'}
      >
        {copied ? (
          <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        ) : (
          <svg className="w-5 h-5 text-stone-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
          </svg>
        )}
      </button>
    );
  }

  return (
    <Button
      onClick={handleShare}
      disabled={isSharing}
      variant="outline"
      className={className}
    >
      {copied ? (
        <>
          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
          Link Copied!
        </>
      ) : isSharing ? (
        <>
          <svg className="w-4 h-4 mr-2 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Sharing...
        </>
      ) : (
        <>
          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
          </svg>
          Share Video
        </>
      )}
    </Button>
  );
};
