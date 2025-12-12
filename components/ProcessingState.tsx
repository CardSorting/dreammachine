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
  
  useEffect(() => {
    if (isStalled) {
      const timer = setTimeout(() => setShowStallMessage(true), 2000);
      return () => clearTimeout(timer);
    } else {
      setShowStallMessage(false);
    }
  }, [isStalled]);
  
  // Get all stages for display
  const allStages: VideoGenerationStage[] = [
    VideoGenerationStage.AUDIO_ANALYSIS,
    VideoGenerationStage.IMAGE_GENERATION,
    VideoGenerationStage.VIDEO_RENDERING,
  ];
  
  const getStageStatus = (stage: VideoGenerationStage): 'completed' | 'active' | 'pending' => {
    if (stage === detectedStage) {
      return 'active';
    }
    
    const stageMeta = getStageMetadata(stage);
    // Use actual progress (not interpolated) for stage completion detection (more accurate)
    if (progress >= stageMeta.progressRange.max) {
      return 'completed';
    }
    
    return 'pending';
  };
  
  return (
    <div className="flex flex-col items-center justify-center py-20 animate-fade-in">
      {/* Main Progress Display */}
      <div className="w-full max-w-md mb-8">
        {/* Stage Progress Bar */}
        <div className="relative w-full h-2 bg-stone-200 rounded-full overflow-hidden mb-6">
          {/* Overall progress fill */}
          <div
            className="absolute inset-y-0 left-0 bg-gradient-to-r from-indigo-500 to-indigo-600 rounded-full transition-all duration-300 ease-out"
            style={{ width: `${interpolatedProgress}%` }}
          >
            {/* Shimmer effect */}
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-shimmer" />
          </div>
          
          {/* Stage markers */}
          {allStages.map((stage, index) => {
            const stageMeta = getStageMetadata(stage);
            const position = stageMeta.progressRange.max;
            const status = getStageStatus(stage);
            
            return (
              <div
                key={stage}
                className="absolute top-1/2 -translate-y-1/2 w-3 h-3 rounded-full border-2 border-white transition-all duration-300"
                style={{
                  left: `${position}%`,
                  transform: 'translate(-50%, -50%)',
                  backgroundColor: status === 'completed' ? 'rgb(34, 197, 94)' : status === 'active' ? 'rgb(99, 102, 241)' : 'rgb(231, 229, 228)',
                }}
              />
            );
          })}
        </div>
        
        {/* Active Stage Display */}
        <div className="text-center mb-4">
          <div className={`inline-flex items-center gap-3 px-4 py-3 rounded-lg ${colorClasses.bg} ${colorClasses.border} border-2 animate-pulse-subtle`}>
            <div className={colorClasses.text}>
              <StageIcon iconName={stageMetadata.iconName} />
            </div>
            <div className="text-left">
              <h3 className="text-lg font-serif font-bold text-stone-800">{stageMetadata.name}</h3>
              <p className="text-sm text-stone-600">{stageMetadata.description}</p>
            </div>
          </div>
        </div>
        
        {/* Progress Percentage */}
        <div className="text-center mb-2">
          <span className="text-3xl font-serif font-bold text-indigo-600">
            {Math.round(interpolatedProgress)}%
          </span>
        </div>
        
        {/* Time Estimate */}
        <div className="text-center mb-4">
          <p className="text-sm text-stone-500">
            {showStallMessage ? (
              <span className="italic">Just a moment...</span>
            ) : (
              formatTimeEstimate(estimatedTimeRemaining, confidence)
            )}
          </p>
        </div>
      </div>
      
      {/* Stage List */}
      <div className="w-full max-w-md space-y-2">
        {allStages.map((stage) => {
          const stageMeta = getStageMetadata(stage);
          const stageStatus = getStageStatus(stage);
          const isActive = stageStatus === 'active';
          const isCompleted = stageStatus === 'completed';
          
          return (
            <div
              key={stage}
              className={`flex items-center gap-3 px-4 py-2 rounded-lg transition-all duration-300 ${
                isActive
                  ? `${colorClasses.bg} ${colorClasses.border} border-2`
                  : isCompleted
                  ? 'bg-green-50 border-2 border-green-200'
                  : 'bg-stone-50 border border-stone-200 opacity-50'
              }`}
            >
              <div
                className={`transition-all duration-300 ${
                  isActive ? colorClasses.text : isCompleted ? 'text-green-600' : 'text-stone-400'
                }`}
              >
                {isCompleted ? (
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                ) : (
                  <StageIcon iconName={stageMeta.iconName} className="w-5 h-5" />
                )}
              </div>
              <div className="flex-1">
                <p
                  className={`text-sm font-medium transition-all duration-300 ${
                    isActive ? 'text-stone-800' : isCompleted ? 'text-green-700' : 'text-stone-500'
                  }`}
                >
                  {stageMeta.name}
                </p>
              </div>
              {isActive && (
                <div className="w-2 h-2 bg-indigo-600 rounded-full animate-pulse" />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

