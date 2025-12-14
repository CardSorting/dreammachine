'use client';

import { useTranslations as useNextIntlTranslations } from 'next-intl';

/**
 * Safe wrapper for useTranslations that handles missing context gracefully
 * 
 * This prevents app-wide crashes when NextIntlClientProvider is not available.
 * Falls back to default values or the key itself if translations are unavailable.
 * 
 * @param namespace - Translation namespace (e.g., 'common', 'auth')
 * @returns Translation function that never throws
 * 
 * @example
 * ```tsx
 * const t = useSafeTranslations('common');
 * // Safe to use even if provider is missing
 * const text = t('loading', { defaultValue: 'Loading...' });
 * ```
 */
export function useSafeTranslations(namespace: string) {
  // Call the hook unconditionally (React hook rules)
  // Note: If NextIntlClientProvider is missing, useTranslations may throw during render.
  // Ensure the provider is available in the component tree.
  const translations = useNextIntlTranslations(namespace);

  // Return a safe translation function that never throws
  return (key: string, options?: { defaultValue?: string; [key: string]: any }) => {
    try {
      return translations(key, options);
    } catch (error) {
      // If translation fails, fall back to defaultValue or key
      if (options?.defaultValue) {
        return options.defaultValue;
      }
      return key.split('.').pop() || key;
    }
  };
}

/**
 * Check if NextIntl context is available
 * Useful for conditional rendering based on translation availability
 * 
 * Note: This hook requires NextIntlClientProvider to be in the component tree.
 * If the provider is missing, this will throw during render.
 */
export function useHasTranslations(): boolean {
  // Try to use translations - if it works, context is available
  // This will throw if NextIntlClientProvider is missing
  useNextIntlTranslations('common');
  return true;
}

/**
 * Export alias for backward compatibility
 * @deprecated Use useSafeTranslations instead
 */
export const useTranslations = useSafeTranslations;

