'use client';

/**
 * Processing State Component
 * Enhanced loading experience with stage-aware progress, smooth animations,
 * and perceived responsiveness features
 * 
 * @module components/ProcessingState
 */

import React, { useEffect, useState } from 'react';
import { useProgressInterpolation } from '@/app/create/hooks/useProgressInterpolation';
import { detectStage, getStageMetadata, getStageColorClasses } from '@/app/create/utils/stageDetection';
import { VideoGenerationStage } from '@/services/video-generation/progress/VideoGenerationProgressReporter';

interface ProcessingStateProps {
  status: string;
  progress?: number; // 0-100
}

/**
 * Render stage icon based on icon name
 */
function StageIcon({ iconName, className }: { iconName: string; className?: string }) {
  const baseClasses = className || 'w-6 h-6';
  
  switch (iconName) {
    case 'microphone':
      return (
        <svg className={baseClasses} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
        </svg>
      );
    case 'image':
      return (
        <svg className={baseClasses} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      );
    case 'video':
      return (
        <svg className={baseClasses} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
        </svg>
      );
    case 'check':
      return (
        <svg className={baseClasses} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
        </svg>
      );
    case 'error':
      return (
        <svg className={baseClasses} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      );
    default:
      return null;
  }
}

/**
 * Format time estimate in human-readable format
 */
function formatTimeEstimate(seconds: number | null, confidence: string): string {
  if (seconds === null) {
    return confidence === 'calculating' ? 'Calculating...' : 'Just a moment...';
  }
  
  if (seconds < 60) {
    return `~${Math.round(seconds)} second${Math.round(seconds) !== 1 ? 's' : ''}`;
  }
  
  const minutes = Math.round(seconds / 60);
  return `~${minutes} minute${minutes !== 1 ? 's' : ''}`;
}

/**
 * Get playful loading messages based on stage and progress
 */
function getPlayfulMessage(stage: VideoGenerationStage, progress: number): string {
  const messages: Record<VideoGenerationStage, string[]> = {
    [VideoGenerationStage.AUDIO_ANALYSIS]: [
      '🎧 Listening carefully to your story...',
      '🎙️ Capturing every word you said...',
      '👂 The AI is all ears...',
      '📝 Transcribing your thoughts...',
      '🎵 Tuning into your narrative...',
    ],
    [VideoGenerationStage.IMAGE_GENERATION]: [
      '🎨 Painting beautiful illustrations...',
      '🖼️ Creating stunning visuals...',
      '✨ Bringing your story to life...',
      '🌈 Crafting colorful scenes...',
      '🎭 Designing your visual narrative...',
      '🖌️ The artist is at work...',
      '📸 Capturing the perfect moments...',
    ],
    [VideoGenerationStage.VIDEO_RENDERING]: [
      '🎬 Assembling your masterpiece...',
      '🎥 Putting it all together...',
      '✨ Adding the final touches...',
      '🎞️ Weaving your story into video...',
      '🎪 Almost ready to dazzle...',
      '🎯 Polishing every frame...',
    ],
    [VideoGenerationStage.COMPLETE]: [
      '🎉 Your story is ready!',
      '✨ All done!',
      '🌟 Complete!',
    ],
    [VideoGenerationStage.ERROR]: [
      '😔 Something went wrong...',
    ],
  };

  const stageMessages = messages[stage] || ['Working on it...'];
  
  // Use progress to cycle through messages for variety
  const messageIndex = Math.floor((progress / 100) * stageMessages.length);
  return stageMessages[Math.min(messageIndex, stageMessages.length - 1)];
}

/**
 * Processing State Component
 */
export const ProcessingState: React.FC<ProcessingStateProps> = ({ status, progress = 0 }) => {
  // Use progress interpolation for smooth animation (for display)
  const { progress: interpolatedProgress, estimatedTimeRemaining, confidence, isStalled } = useProgressInterpolation(progress);
  
  // Detect current stage using actual progress (not interpolated) for accuracy
  const detectedStage = detectStage(progress, status);
  const stageMetadata = getStageMetadata(detectedStage);
  const colorClasses = getStageColorClasses(detectedStage);
  
  // Track if we should show "Just a moment" message
  const [showStallMessage, setShowStallMessage] = useState(false);
  const [playfulMessage, setPlayfulMessage] = useState('');
  
  useEffect(() => {
    if (isStalled) {
      const timer = setTimeout(() => setShowStallMessage(true), 2000);
      return () => clearTimeout(timer);
    } else {
      setShowStallMessage(false);
    }
  }, [isStalled]);
  
  // Update playful message based on stage and progress
  useEffect(() => {
    const message = getPlayfulMessage(detectedStage, interpolatedProgress);
    setPlayfulMessage(message);
  }, [detectedStage, interpolatedProgress]);
  
  return (
    <div className="flex flex-col items-center justify-center py-20 animate-fade-in">
      {/* Main Progress Display */}
      <div className="w-full max-w-md mb-8">
        {/* Progress Bar */}
        <div className="relative w-full h-3 bg-stone-200 rounded-full overflow-hidden mb-8">
          {/* Progress fill */}
          <div
            className="absolute inset-y-0 left-0 bg-gradient-to-r from-indigo-500 to-indigo-600 rounded-full transition-all duration-300 ease-out"
            style={{ width: `${interpolatedProgress}%` }}
          >
            {/* Shimmer effect */}
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-shimmer" />
          </div>
        </div>
        
        {/* Progress Percentage */}
        <div className="text-center mb-4">
          <span className="text-4xl font-serif font-bold text-indigo-600">
            {Math.round(interpolatedProgress)}%
          </span>
        </div>
        
        {/* Playful Loading Message */}
        <div className="text-center mb-4">
          <p className="text-lg text-stone-700 font-medium animate-fade-in">
            {showStallMessage ? (
              <span className="italic">Just a moment, we're still working on it... ⏳</span>
            ) : (
              playfulMessage || 'Working on it...'
            )}
          </p>
        </div>
        
        {/* Time Estimate */}
        <div className="text-center">
          <p className="text-sm text-stone-500">
            {formatTimeEstimate(estimatedTimeRemaining, confidence)}
          </p>
        </div>
      </div>
    </div>
  );
};

