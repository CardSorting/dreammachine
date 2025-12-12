/**
 * Progress Interpolation Hook
 * Smoothly interpolates progress between updates for perceived responsiveness
 * Provides optimistic initial state, smooth animation, and time estimation
 * 
 * @module app/create/hooks/useProgressInterpolation
 */

import { useState, useEffect, useRef, useCallback } from 'react';

/**
 * Progress update with timestamp
 */
interface ProgressUpdate {
  progress: number;
  timestamp: number;
}

/**
 * Time estimation confidence level
 */
export type TimeEstimateConfidence = 'high' | 'medium' | 'low' | 'calculating';

/**
 * Interpolated progress result
 */
export interface InterpolatedProgress {
  progress: number;
  estimatedTimeRemaining: number | null; // in seconds
  confidence: TimeEstimateConfidence;
  isStalled: boolean;
}

/**
 * Options for progress interpolation
 */
export interface UseProgressInterpolationOptions {
  /**
   * Optimistic initial progress (default: 5)
   */
  initialProgress?: number;
  
  /**
   * Maximum interpolation speed per second (default: 2%)
   */
  maxInterpolationSpeed?: number;
  
  /**
   * Stall threshold in milliseconds (default: 3000)
   */
  stallThreshold?: number;
  
  /**
   * Minimum data points for time estimation (default: 3)
   */
  minDataPoints?: number;
  
  /**
   * Maximum time estimate in seconds (default: 600)
   */
  maxTimeEstimate?: number;
}

const DEFAULT_OPTIONS: Required<UseProgressInterpolationOptions> = {
  initialProgress: 5,
  maxInterpolationSpeed: 2, // 2% per second
  stallThreshold: 3000,
  minDataPoints: 3,
  maxTimeEstimate: 600, // 10 minutes
};

/**
 * Hook for smooth progress interpolation
 */
export function useProgressInterpolation(
  actualProgress: number,
  options: UseProgressInterpolationOptions = {}
): InterpolatedProgress {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  
  const [interpolatedProgress, setInterpolatedProgress] = useState(opts.initialProgress);
  const [estimatedTime, setEstimatedTime] = useState<number | null>(null);
  const [confidence, setConfidence] = useState<TimeEstimateConfidence>('calculating');
  const [isStalled, setIsStalled] = useState(false);
  
  const progressHistoryRef = useRef<ProgressUpdate[]>([]);
  const animationFrameRef = useRef<number | null>(null);
  const lastUpdateTimeRef = useRef<number>(Date.now());
  const targetProgressRef = useRef<number>(opts.initialProgress);
  const lastActualProgressRef = useRef<number>(opts.initialProgress);
  
  /**
   * Calculate progress velocity from history
   * Uses weighted average (recent updates weighted more)
   */
  const calculateVelocity = useCallback((): number => {
    const history = progressHistoryRef.current;
    if (history.length < 2) {
      return 0;
    }
    
    // Use last 5 updates for velocity calculation
    const recent = history.slice(-5);
    let totalWeight = 0;
    let weightedVelocity = 0;
    
    for (let i = 1; i < recent.length; i++) {
      const prev = recent[i - 1];
      const curr = recent[i];
      const timeDelta = (curr.timestamp - prev.timestamp) / 1000; // seconds
      
      if (timeDelta > 0) {
        const velocity = (curr.progress - prev.progress) / timeDelta; // % per second
        const weight = i; // More recent = higher weight
        weightedVelocity += velocity * weight;
        totalWeight += weight;
      }
    }
    
    return totalWeight > 0 ? weightedVelocity / totalWeight : 0;
  }, []);
  
  /**
   * Estimate time remaining
   */
  const estimateTimeRemaining = useCallback((): { time: number | null; conf: TimeEstimateConfidence } => {
    const history = progressHistoryRef.current;
    
    if (history.length < opts.minDataPoints) {
      return { time: null, conf: 'calculating' };
    }
    
    const velocity = calculateVelocity();
    
    if (velocity <= 0) {
      return { time: null, conf: 'low' };
    }
    
    const remaining = 100 - interpolatedProgress;
    const estimatedSeconds = remaining / velocity;
    
    // Cap at maximum
    const cappedSeconds = Math.min(estimatedSeconds, opts.maxTimeEstimate);
    
    // Determine confidence based on data quality
    let conf: TimeEstimateConfidence = 'low';
    if (history.length >= 5 && velocity > 0.5) {
      conf = 'high';
    } else if (history.length >= opts.minDataPoints && velocity > 0.1) {
      conf = 'medium';
    }
    
    return { time: cappedSeconds, conf };
  }, [interpolatedProgress, calculateVelocity, opts.minDataPoints, opts.maxTimeEstimate]);
  
  /**
   * Update progress history
   */
  const updateHistory = useCallback((progress: number) => {
    const now = Date.now();
    progressHistoryRef.current.push({ progress, timestamp: now });
    
    // Keep only last 10 updates
    if (progressHistoryRef.current.length > 10) {
      progressHistoryRef.current.shift();
    }
  }, []);
  
  /**
   * Animation loop for smooth interpolation
   */
  useEffect(() => {
    const animate = () => {
      const now = Date.now();
      const timeSinceLastUpdate = now - lastUpdateTimeRef.current;
      
      // Check for stall
      if (timeSinceLastUpdate > opts.stallThreshold) {
        setIsStalled(true);
        // Slow down interpolation when stalled
        const slowFactor = 0.3;
        const velocity = calculateVelocity() * slowFactor;
        const delta = (velocity / 60) * slowFactor; // 60fps
        setInterpolatedProgress((prev) => Math.min(prev + delta, targetProgressRef.current));
      } else {
        setIsStalled(false);
        const velocity = calculateVelocity();
        
        // Cap velocity to prevent unrealistic jumps
        const cappedVelocity = Math.min(velocity, opts.maxInterpolationSpeed);
        const delta = cappedVelocity / 60; // 60fps
        
        // Smoothly interpolate towards target
        setInterpolatedProgress((prev) => {
          const diff = targetProgressRef.current - prev;
          const step = Math.min(Math.abs(diff), delta);
          const direction = diff > 0 ? 1 : -1;
          
          // Apply easing (ease-out)
          const easedStep = step * (1 - Math.min(Math.abs(diff) / 10, 0.5));
          
          return Math.min(prev + easedStep * direction, 100);
        });
      }
      
      // Update time estimate
      const { time, conf } = estimateTimeRemaining();
      setEstimatedTime(time);
      setConfidence(conf);
      
      animationFrameRef.current = requestAnimationFrame(animate);
    };
    
    animationFrameRef.current = requestAnimationFrame(animate);
    
    return () => {
      if (animationFrameRef.current !== null) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [calculateVelocity, estimateTimeRemaining, opts.stallThreshold, opts.maxInterpolationSpeed]);
  
  /**
   * Handle actual progress updates
   */
  useEffect(() => {
    // Only update if progress actually changed
    if (actualProgress === lastActualProgressRef.current) {
      return;
    }
    
    lastActualProgressRef.current = actualProgress;
    targetProgressRef.current = actualProgress;
    lastUpdateTimeRef.current = Date.now();
    
    // Update history for velocity calculation
    updateHistory(actualProgress);
    
    // If this is the first real update, jump to it (but smoothly)
    if (progressHistoryRef.current.length === 1) {
      setInterpolatedProgress(actualProgress);
    }
  }, [actualProgress, updateHistory]);
  
  return {
    progress: Math.max(0, Math.min(100, Math.round(interpolatedProgress * 10) / 10)),
    estimatedTimeRemaining: estimatedTime,
    confidence,
    isStalled,
  };
}

