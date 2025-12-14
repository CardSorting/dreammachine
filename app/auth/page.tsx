import { NextIntlClientProvider } from 'next-intl';
import { defaultLocale } from '@/i18n/config';
import AuthPageClient from './AuthPageClient';

// Static import of default locale messages to avoid dynamic import issues
// This is safe since we always use the default locale for the auth page
// Type assertion ensures TypeScript treats this as the expected type
import enMessagesData from '../../messages/en.json';

// Type guard to ensure messages is valid
const enMessages = enMessagesData as Record<string, any>;

// Force dynamic rendering to prevent static generation issues
export const dynamic = 'force-dynamic';

/**
 * Auth page server component wrapper
 * Exports dynamic config and renders the client component
 * Wraps with NextIntlClientProvider to support translations in Header component
 * Uses static import of messages to prevent runtime errors
 */
export default function AuthPage() {
  // Use static import for messages - this prevents any dynamic import failures
  // Since auth page always uses default locale (en), this is safe
  const messages = enMessages || { common: {} };
  const locale = (defaultLocale && typeof defaultLocale === 'string') ? defaultLocale : 'en';

  // Ensure messages is a valid object
  const safeMessages = (messages && typeof messages === 'object' && !Array.isArray(messages))
    ? messages
    : { common: {} };

  // Render with provider - errors in provider will be caught by ErrorBoundary in AuthPageClient
  return (
    <NextIntlClientProvider messages={safeMessages} locale={locale}>
      <AuthPageClient />
    </NextIntlClientProvider>
  );
}
