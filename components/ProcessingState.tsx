'use client';

/**
 * Processing State Component
 * Enhanced loading experience with stage-aware progress
 * 
 * Uses the unified ProgressDisplay with stage detection
 * 
 * @module components/ProcessingState
 */

import React, { useEffect, useState } from 'react';
import { useProgressInterpolation } from '@/app/create/hooks/useProgressInterpolation';
import { detectStage, getStageMetadata } from '@/app/create/utils/stageDetection';
import { VideoGenerationStage } from '@/services/video-generation/progress/VideoGenerationProgressReporter';

interface ProcessingStateProps {
  status: string;
  progress?: number; // 0-100
}

/**
 * Get playful loading messages based on stage and progress
 */
function getPlayfulMessage(stage: VideoGenerationStage, progress: number): string {
  const messages: Record<VideoGenerationStage, string[]> = {
    [VideoGenerationStage.AUDIO_ANALYSIS]: [
      '🎧 Listening carefully to your story...',
      '🎙️ Capturing every word you said...',
      '📝 Transcribing your thoughts...',
    ],
    [VideoGenerationStage.IMAGE_GENERATION]: [
      '🎨 Painting beautiful illustrations...',
      '✨ Bringing your story to life...',
      '🖌️ The artist is at work...',
    ],
    [VideoGenerationStage.VIDEO_RENDERING]: [
      '🎬 Assembling your masterpiece...',
      '✨ Adding the final touches...',
      '🎞️ Weaving your story into video...',
    ],
    [VideoGenerationStage.COMPLETE]: ['🎉 Your story is ready!'],
    [VideoGenerationStage.ERROR]: ['😔 Something went wrong...'],
  };

  const stageMessages = messages[stage] || ['Working on it...'];
  const messageIndex = Math.floor((progress / 100) * stageMessages.length);
  return stageMessages[Math.min(messageIndex, stageMessages.length - 1)];
}

/**
 * Format time estimate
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
 * Processing State Component
 * Uses interpolated progress for smooth animation
 */
export const ProcessingState: React.FC<ProcessingStateProps> = ({ status, progress = 0 }) => {
  const { progress: interpolatedProgress, estimatedTimeRemaining, confidence, isStalled } = useProgressInterpolation(progress);
  const detectedStage = detectStage(progress, status);
  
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
  
  useEffect(() => {
    setPlayfulMessage(getPlayfulMessage(detectedStage, interpolatedProgress));
  }, [detectedStage, interpolatedProgress]);
  
  return (
    <div className="flex flex-col items-center justify-center py-20 animate-fade-in">
      <div className="w-full max-w-md mb-8">
        {/* Progress Bar */}
        <div className="relative w-full h-3 bg-stone-200 rounded-full overflow-hidden mb-8">
          <div
            className="absolute inset-y-0 left-0 bg-gradient-to-r from-indigo-500 to-indigo-600 rounded-full transition-all duration-300 ease-out"
            style={{ width: `${interpolatedProgress}%` }}
          >
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-shimmer" />
          </div>
        </div>
        
        {/* Percentage */}
        <div className="text-center mb-4">
          <span className="text-4xl font-serif font-bold text-indigo-600">
            {Math.round(interpolatedProgress)}%
          </span>
        </div>
        
        {/* Message */}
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

