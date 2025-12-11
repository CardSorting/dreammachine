/**
 * Story Cache Key Generator
 * Centralizes cache key generation logic for story caching
 * Uses efficient hashing for better performance and collision resistance
 * 
 * @module lib/redis/utils/StoryCacheKeyGenerator
 */

import { CacheKeyGenerator } from '@/services/imageBufferService/CacheKeyGenerator';

/**
 * Generates cache keys for story resources
 * Ensures consistent key format across the application
 */
export class StoryCacheKeyGenerator {
  /**
   * Hash text input for cache key generation
   * 
   * @param text - Text input
   * @param context - Optional context
   * @returns Hash string
   */
  static hashTextInput(text: string, context?: string): string {
    const input = context ? `${text}:${context}` : text;
    return CacheKeyGenerator.hashPrompt(input);
  }

  /**
   * Hash audio input for cache key generation
   * Uses first 1KB + length + mimeType for efficiency with large audio files
   * 
   * @param audioBase64 - Audio data in base64
   * @param mimeType - MIME type of audio
   * @param context - Optional context
   * @returns Hash string
   */
  static hashAudioInput(audioBase64: string, mimeType: string, context?: string): string {
    // Hash first 1KB + length + mimeType for efficiency
    // This is sufficient for uniqueness while avoiding hashing entire large files
    const prefix = audioBase64.substring(0, Math.min(1024, audioBase64.length));
    const input = context 
      ? `${prefix}:${audioBase64.length}:${mimeType}:${context}` 
      : `${prefix}:${audioBase64.length}:${mimeType}`;
    return CacheKeyGenerator.hashPrompt(input);
  }

  /**
   * Generate Redis cache key for a story
   * 
   * @param inputHash - Hash of the input (text or audio)
   * @param type - Type of input ('text' or 'audio')
   * @returns Redis cache key
   */
  static generateCacheKey(inputHash: string, type: 'text' | 'audio'): string {
    return `story:cache:${inputHash}:${type}`;
  }
}
