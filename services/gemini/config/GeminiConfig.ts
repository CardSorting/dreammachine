/**
 * Gemini API Configuration
 * Centralized configuration for Gemini model settings
 */

export const GEMINI_CONFIG = {
  MODEL: 'gemini-3-pro-preview',
  THINKING_BUDGET: 2048,
  RESPONSE_MIME_TYPE: 'application/json' as const,
} as const;

/**
 * Story cache configuration
 */
export const STORY_CACHE_CONFIG = {
  TTL_SECONDS: 7 * 24 * 60 * 60, // 7 days
  PREFIX: 'story:cache',
} as const;

/**
 * Rate limit configuration
 */
export const RATE_LIMIT_CONFIG = {
  DEFAULT_MAX_CALLS: 100,
  DEFAULT_WINDOW_MINUTES: 60,
  KEY_PREFIX: 'rate:limit',
} as const;

/**
 * Get Gemini API key from environment
 * Prioritizes NEXT_PUBLIC_GEMINI_API_KEY
 */
export function getGeminiApiKey(): string {
  const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
  if (!apiKey || apiKey.trim().length === 0) {
    throw new Error(
      'Gemini API key not found. Please set NEXT_PUBLIC_GEMINI_API_KEY environment variable.'
    );
  }
  return apiKey;
}

/**
 * Check if API key is available
 * Checks both environment variable and AI Studio (client-side only)
 */
export async function checkApiKeyAvailability(): Promise<boolean> {
  // Check environment variable first
  const projectApiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
  if (projectApiKey && projectApiKey.trim().length > 0) {
    return true;
  }

  // Fall back to AI Studio (client-side only)
  if (typeof window !== 'undefined') {
    const aistudio = (window as any).aistudio;
    if (aistudio && aistudio.hasSelectedApiKey) {
      return await aistudio.hasSelectedApiKey();
    }
  }

  return false;
}

/**
 * Open AI Studio key selection dialog (client-side only)
 */
export async function openApiKeySelection(): Promise<void> {
  if (typeof window === 'undefined') {
    console.warn('openApiKeySelection can only be called from client-side code.');
    return;
  }

  const aistudio = (window as any).aistudio;
  if (aistudio && aistudio.openSelectKey) {
    await aistudio.openSelectKey();
  } else {
    console.warn('AI Studio client library not found.');
  }
}
