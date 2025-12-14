'use client';

import { useTranslations as useNextIntlTranslations } from 'next-intl';
import { useContext } from 'react';
import { NextIntlClientContext } from 'next-intl';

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
  // Check if context is available
  const context = useContext(NextIntlClientContext);
  
  // #region agent log
  const hasContext = !!context;
  if (typeof window !== 'undefined') {
    const logData = {location:'hooks/useSafeTranslations.ts:25',message:'useSafeTranslations called',data:{namespace,hasContext,hasMessages:!!context?.messages},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'};
    console.log('[DEBUG]', logData);
    fetch('http://127.0.0.1:7242/ingest/f615ceba-2f94-4e1a-a539-c292a1b556f5',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(logData)}).catch(()=>{});
  }
  // #endregion agent log

  // Try to use the real hook if context is available
  let translations: ReturnType<typeof useNextIntlTranslations> | null = null;
  let hasError = false;
  
  try {
    if (hasContext) {
      translations = useNextIntlTranslations(namespace);
    }
  } catch (error) {
    // #region agent log
    if (typeof window !== 'undefined') {
      const logData = {location:'hooks/useSafeTranslations.ts:40',message:'useTranslations threw error',data:{namespace,error:error instanceof Error?error.message:'unknown',hasContext},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'};
      console.error('[DEBUG]', logData);
      fetch('http://127.0.0.1:7242/ingest/f615ceba-2f94-4e1a-a539-c292a1b556f5',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(logData)}).catch(()=>{});
    }
    // #endregion agent log
    hasError = true;
  }

  // Return a safe translation function that never throws
  return (key: string, options?: { defaultValue?: string; [key: string]: any }) => {
    // If we have translations, use them
    if (translations && !hasError) {
      try {
        return translations(key, options);
      } catch (error) {
        // #region agent log
        if (typeof window !== 'undefined') {
          const logData = {location:'hooks/useSafeTranslations.ts:55',message:'translation lookup failed',data:{namespace,key,error:error instanceof Error?error.message:'unknown'},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'};
          console.warn('[DEBUG]', logData);
          fetch('http://127.0.0.1:7242/ingest/f615ceba-2f94-4e1a-a539-c292a1b556f5',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(logData)}).catch(()=>{});
        }
        // #endregion agent log
        // Fall through to fallback
      }
    }

    // Fallback: return defaultValue or the key itself
    if (options?.defaultValue) {
      return options.defaultValue;
    }

    // Last resort: return a formatted version of the key
    return key.split('.').pop() || key;
  };
}

/**
 * Check if NextIntl context is available
 * Useful for conditional rendering based on translation availability
 */
export function useHasTranslations(): boolean {
  const context = useContext(NextIntlClientContext);
  return !!context?.messages;
}

