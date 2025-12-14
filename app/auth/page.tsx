import { NextIntlClientProvider } from 'next-intl';
import { defaultLocale } from '@/i18n/config';
import AuthPageClient from './AuthPageClient';

// Force dynamic rendering to prevent static generation issues
export const dynamic = 'force-dynamic';

/**
 * Safely loads translation messages with multiple fallback strategies
 * Returns empty object if all strategies fail to prevent crashes
 */
async function loadMessagesSafely(): Promise<Record<string, any>> {
  // Strategy 1: Direct import of default locale messages (most reliable)
  // This works even without locale context since we're importing a static file
  try {
    const messagesModule = await import(`@/messages/${defaultLocale}.json`);
    const messages = messagesModule.default || messagesModule;
    
    // Validate that messages is a non-null object
    if (messages && typeof messages === 'object' && !Array.isArray(messages)) {
      return messages;
    }
  } catch (importError) {
    // Log warning but continue to next strategy
    if (process.env.NODE_ENV === 'development') {
      console.warn('[AuthPage] Direct message import failed, trying getMessages:', importError);
    }
  }

  // Strategy 2: Try to load messages using next-intl's getMessages
  // This may work if there's a locale context, but often fails for non-localized routes
  try {
    const { getMessages } = await import('next-intl/server');
    const messages = await getMessages({ locale: defaultLocale });
    
    // Validate that messages is a non-null object
    if (messages && typeof messages === 'object' && !Array.isArray(messages)) {
      return messages;
    }
  } catch (getMessagesError) {
    // This is expected to fail for non-localized routes, so we only log in dev
    if (process.env.NODE_ENV === 'development') {
      console.warn('[AuthPage] getMessages failed (expected for non-localized routes):', getMessagesError);
    }
  }

  // Strategy 3: Return minimal empty structure as last resort to prevent crashes
  // This ensures NextIntlClientProvider receives a valid object
  // Components using useTranslations will show translation keys if messages are missing
  if (process.env.NODE_ENV === 'development') {
    console.warn('[AuthPage] Using empty messages object as fallback. Translations may not work.');
  }
  
  return { common: {} };
}

/**
 * Auth page server component wrapper
 * Exports dynamic config and renders the client component
 * Wraps with NextIntlClientProvider to support translations in Header component
 * Uses defensive message loading to prevent crashes
 */
export default async function AuthPage() {
  let messages: Record<string, any> = { common: {} };

  try {
    // Load messages with multiple fallback strategies
    const loadedMessages = await loadMessagesSafely();
    
    // Final validation: ensure messages is a valid object
    if (loadedMessages && typeof loadedMessages === 'object' && !Array.isArray(loadedMessages)) {
      messages = loadedMessages;
    } else {
      // Use fallback if validation fails
      messages = { common: {} };
      if (process.env.NODE_ENV === 'development') {
        console.warn('[AuthPage] Loaded messages failed validation, using fallback');
      }
    }
  } catch (error) {
    // Catch any unexpected errors and use fallback
    // Don't crash the page - empty messages allow the page to render
    console.error('[AuthPage] Unexpected error loading messages:', error);
    messages = { common: {} };
  }

  // Always provide a valid locale - use defaultLocale with fallback
  const locale = (defaultLocale && typeof defaultLocale === 'string') 
    ? defaultLocale 
    : 'en';

  // Ensure NextIntlClientProvider always receives valid props
  // React component errors are handled by ErrorBoundary in AuthPageClient
  return (
    <NextIntlClientProvider messages={messages} locale={locale}>
      <AuthPageClient />
    </NextIntlClientProvider>
  );
}
