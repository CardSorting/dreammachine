'use client';

/**
 * Unified Progress Display Component
 * Consolidates LoadingState and ProcessingState into a single, flexible component
 * 
 * Follows the principle: One component, multiple variants
 * 
 * @module components/ui/ProgressDisplay
 */

import React, { useEffect, useState, useMemo } from 'react';

// ============================================================================
// Types
// ============================================================================

export type ProgressVariant = 'spinner' | 'bar' | 'minimal';
export type ProgressSize = 'sm' | 'md' | 'lg';

export interface ProgressDisplayProps {
  /** Current progress (0-100). If undefined, shows indeterminate state */
  progress?: number;
  /** Status message */
  status?: string;
  /** Optional detailed message */
  message?: string;
  /** Visual variant */
  variant?: ProgressVariant;
  /** Size */
  size?: ProgressSize;
  /** Whether to show time estimate */
  showTimeEstimate?: boolean;
  /** Whether to show playful messages */
  showPlayfulMessages?: boolean;
  /** Custom class name */
  className?: string;
}

// ============================================================================
// Constants
// ============================================================================

const SIZE_CONFIG = {
  sm: {
    container: 'py-8',
    spinner: 'w-12 h-12',
    progressBar: 'h-2',
    percentage: 'text-xl',
    status: 'text-lg',
    message: 'text-sm',
  },
  md: {
    container: 'py-16',
    spinner: 'w-20 h-20',
    progressBar: 'h-3',
    percentage: 'text-3xl',
    status: 'text-xl',
    message: 'text-base',
  },
  lg: {
    container: 'py-20',
    spinner: 'w-24 h-24',
    progressBar: 'h-4',
    percentage: 'text-4xl',
    status: 'text-2xl',
    message: 'text-lg',
  },
} as const;

const PLAYFUL_MESSAGES = [
  '🎧 Listening carefully...',
  '🎨 Painting beautiful scenes...',
  '✨ Adding magic...',
  '🎬 Almost ready...',
  '🌟 Finishing touches...',
];

// ============================================================================
// Sub-components
// ============================================================================

/**
 * Spinner variant
 */
function SpinnerProgress({
  progress,
  size,
  status,
  message,
}: {
  progress?: number;
  size: ProgressSize;
  status?: string;
  message?: string;
}) {
  const config = SIZE_CONFIG[size];
  const showProgress = progress !== undefined;

  return (
    <div className="flex flex-col items-center">
      {/* Spinner with optional percentage */}
      <div className={`relative ${config.spinner} mb-6`}>
        <div className="absolute inset-0 border-4 border-stone-200 rounded-full" />
        <div className="absolute inset-0 border-4 border-indigo-600 rounded-full border-t-transparent animate-spin" />
        {showProgress && (
          <div className={`absolute inset-0 flex items-center justify-center font-serif font-bold text-indigo-600 ${config.percentage}`}>
            {Math.round(progress)}%
          </div>
        )}
      </div>

      {/* Status */}
      {status && (
        <h3 className={`font-serif text-stone-800 mb-2 ${config.status}`}>
          {status}
        </h3>
      )}

      {/* Message */}
      {message && (
        <p className={`text-stone-500 max-w-sm text-center ${config.message}`}>
          {message}
        </p>
      )}
    </div>
  );
}

/**
 * Progress bar variant
 */
function BarProgress({
  progress = 0,
  size,
  status,
  message,
  showTimeEstimate,
  showPlayfulMessages,
}: {
  progress?: number;
  size: ProgressSize;
  status?: string;
  message?: string;
  showTimeEstimate?: boolean;
  showPlayfulMessages?: boolean;
}) {
  const config = SIZE_CONFIG[size];
  const [playfulMessage, setPlayfulMessage] = useState('');

  // Update playful message based on progress
  useEffect(() => {
    if (showPlayfulMessages) {
      const index = Math.min(
        Math.floor((progress / 100) * PLAYFUL_MESSAGES.length),
        PLAYFUL_MESSAGES.length - 1
      );
      setPlayfulMessage(PLAYFUL_MESSAGES[index]);
    }
  }, [progress, showPlayfulMessages]);

  // Estimate time remaining
  const timeEstimate = useMemo(() => {
    if (!showTimeEstimate || progress <= 0 || progress >= 100) {
      return null;
    }
    // Rough estimate: assume linear progress
    const remaining = (100 - progress) / progress;
    const seconds = Math.round(remaining * 30); // Assume 30s total as baseline
    if (seconds < 60) {
      return `~${seconds} second${seconds !== 1 ? 's' : ''} remaining`;
    }
    const minutes = Math.round(seconds / 60);
    return `~${minutes} minute${minutes !== 1 ? 's' : ''} remaining`;
  }, [progress, showTimeEstimate]);

  return (
    <div className="w-full max-w-md">
      {/* Progress Bar */}
      <div className={`relative w-full bg-stone-200 rounded-full overflow-hidden mb-6 ${config.progressBar}`}>
        <div
          className="absolute inset-y-0 left-0 bg-gradient-to-r from-indigo-500 to-indigo-600 rounded-full transition-all duration-300 ease-out"
          style={{ width: `${progress}%` }}
        >
          {/* Shimmer effect */}
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-shimmer" />
        </div>
      </div>

      {/* Percentage */}
      <div className="text-center mb-4">
        <span className={`font-serif font-bold text-indigo-600 ${config.percentage}`}>
          {Math.round(progress)}%
        </span>
      </div>

      {/* Status or Playful Message */}
      <div className="text-center mb-2">
        <p className={`text-stone-700 font-medium ${config.status}`}>
          {showPlayfulMessages ? playfulMessage : status || 'Processing...'}
        </p>
      </div>

      {/* Message */}
      {message && (
        <div className="text-center mb-2">
          <p className={`text-stone-500 ${config.message}`}>{message}</p>
        </div>
      )}

      {/* Time estimate */}
      {timeEstimate && (
        <div className="text-center">
          <p className="text-sm text-stone-400">{timeEstimate}</p>
        </div>
      )}
    </div>
  );
}

/**
 * Minimal variant (just text and optional spinner)
 */
function MinimalProgress({
  progress,
  status,
  size,
}: {
  progress?: number;
  status?: string;
  size: ProgressSize;
}) {
  const config = SIZE_CONFIG[size];

  return (
    <div className="flex items-center gap-3">
      {/* Small spinner */}
      <div className="w-5 h-5 border-2 border-stone-200 border-t-indigo-600 rounded-full animate-spin" />
      
      {/* Status with optional percentage */}
      <span className={`text-stone-600 ${config.message}`}>
        {status || 'Loading...'}
        {progress !== undefined && ` (${Math.round(progress)}%)`}
      </span>
    </div>
  );
}

// ============================================================================
// Main Component
// ============================================================================

/**
 * Unified Progress Display
 * 
 * @example
 * // Simple spinner
 * <ProgressDisplay status="Loading..." />
 * 
 * @example
 * // Progress bar with percentage
 * <ProgressDisplay progress={45} status="Generating..." variant="bar" />
 * 
 * @example
 * // Full featured
 * <ProgressDisplay
 *   progress={75}
 *   status="Rendering video"
 *   message="Please wait..."
 *   variant="bar"
 *   size="lg"
 *   showTimeEstimate
 *   showPlayfulMessages
 * />
 */
export const ProgressDisplay: React.FC<ProgressDisplayProps> = ({
  progress,
  status,
  message,
  variant = 'spinner',
  size = 'md',
  showTimeEstimate = false,
  showPlayfulMessages = false,
  className = '',
}) => {
  const config = SIZE_CONFIG[size];

  return (
    <div className={`flex flex-col items-center justify-center ${config.container} animate-fade-in ${className}`}>
      {variant === 'spinner' && (
        <SpinnerProgress
          progress={progress}
          size={size}
          status={status}
          message={message}
        />
      )}

      {variant === 'bar' && (
        <BarProgress
          progress={progress}
          size={size}
          status={status}
          message={message}
          showTimeEstimate={showTimeEstimate}
          showPlayfulMessages={showPlayfulMessages}
        />
      )}

      {variant === 'minimal' && (
        <MinimalProgress
          progress={progress}
          status={status}
          size={size}
        />
      )}
    </div>
  );
};

// ============================================================================
// Convenience Exports
// ============================================================================

/**
 * Loading spinner (backwards compatible with LoadingState)
 */
export const LoadingSpinner: React.FC<{
  status?: string;
  message?: string;
  progress?: number;
}> = ({ status = 'Loading...', message, progress }) => (
  <ProgressDisplay
    progress={progress}
    status={status}
    message={message}
    variant="spinner"
    size="lg"
  />
);

/**
 * Processing bar (backwards compatible with ProcessingState)
 */
export const ProcessingBar: React.FC<{
  status?: string;
  progress?: number;
}> = ({ status = 'Processing...', progress = 0 }) => (
  <ProgressDisplay
    progress={progress}
    status={status}
    variant="bar"
    size="lg"
    showPlayfulMessages
    showTimeEstimate
  />
);

export default ProgressDisplay;
