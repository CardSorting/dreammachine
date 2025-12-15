/**
 * Rate Limiting Helper
 * 
 * Extracts duplicate rate limiting logic for video uploads
 * following DRY principles.
 * 
 * @module app/actions/helpers/rateLimitHelper
 */

import { getVideoRateLimiterService } from '@/lib/redis/services/VideoRateLimiterService';

/**
 * Rate limit check result
 */
export interface RateLimitCheckResult {
  allowed: boolean;
  error?: string;
  hourlyCount: number;
  dailyCount: number;
  hourlyLimit: number;
  dailyLimit: number;
}

/**
 * Check video upload rate limit for a user
 * 
 * @param userId - User ID to check
 * @returns Rate limit check result with formatted error message if exceeded
 */
export async function checkVideoRateLimit(userId: string): Promise<RateLimitCheckResult> {
  const rateLimiter = getVideoRateLimiterService();
  const result = await rateLimiter.checkVideoLimit(userId);

  if (result.allowed) {
    return {
      allowed: true,
      hourlyCount: result.hourlyCount,
      dailyCount: result.dailyCount,
      hourlyLimit: result.hourlyLimit,
      dailyLimit: result.dailyLimit,
    };
  }

  // Build user-friendly error message
  const exceededLimits: string[] = [];

  if (result.hourlyCount >= result.hourlyLimit) {
    const resetTime = result.nextResetHour
      ? new Date(result.nextResetHour).toLocaleTimeString()
      : 'soon';
    exceededLimits.push(`${result.hourlyLimit} per hour (resets at ${resetTime})`);
  }

  if (result.dailyCount >= result.dailyLimit) {
    const resetTime = result.nextResetDay
      ? new Date(result.nextResetDay).toLocaleDateString()
      : 'tomorrow';
    exceededLimits.push(`${result.dailyLimit} per day (resets ${resetTime})`);
  }

  const error = `Rate limit exceeded. You've reached your limit of ${exceededLimits.join(' and ')}. Please try again later.`;

  return {
    allowed: false,
    error,
    hourlyCount: result.hourlyCount,
    dailyCount: result.dailyCount,
    hourlyLimit: result.hourlyLimit,
    dailyLimit: result.dailyLimit,
  };
}

/**
 * Increment completed video counter
 * 
 * @param userId - User ID
 */
export async function incrementVideoCounter(userId: string): Promise<void> {
  const rateLimiter = getVideoRateLimiterService();
  await rateLimiter.incrementCompletedVideo(userId);
}

/**
 * Parse video form data
 * 
 * @param formData - Form data containing video upload
 * @returns Parsed video data or validation error
 */
export interface ParsedVideoFormData {
  videoFile: File;
  thumbnailFile: File | null;
  description: string | null;
  duration: number | undefined;
}

export interface VideoFormDataResult {
  success: boolean;
  data?: ParsedVideoFormData;
  error?: string;
}

export function parseVideoFormData(formData: FormData): VideoFormDataResult {
  const videoFile = formData.get('video') as File | null;
  const thumbnailFile = formData.get('thumbnail') as File | null;
  const description = formData.get('description') as string | null;
  const durationStr = formData.get('duration') as string | null;
  const duration = durationStr ? parseFloat(durationStr) : undefined;

  if (!videoFile) {
    return { success: false, error: 'Video file is required' };
  }

  return {
    success: true,
    data: {
      videoFile,
      thumbnailFile,
      description,
      duration,
    },
  };
}
