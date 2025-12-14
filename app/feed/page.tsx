import { NextIntlClientProvider } from 'next-intl';
import { defaultLocale } from '@/i18n/config';
import FeedPageClient from './FeedPageClient';

// Static import of default locale messages to avoid dynamic import issues
import enMessagesData from '../../messages/en.json';

// Type guard to ensure messages is valid
const enMessages = enMessagesData as Record<string, any>;

// Force dynamic rendering to prevent static generation issues
export const dynamic = 'force-dynamic';

export default function FeedPage() {
  // Use static import for messages - this prevents any dynamic import failures
  // Since feed page always uses default locale (en), this is safe
  const messages = enMessages || { common: {} };
  const locale = (defaultLocale && typeof defaultLocale === 'string') ? defaultLocale : 'en';

  // Ensure messages is a valid object
  const safeMessages = (messages && typeof messages === 'object' && !Array.isArray(messages))
    ? messages
    : { common: {} };

  return (
    <NextIntlClientProvider messages={safeMessages} locale={locale}>
      <FeedPageClient />
    </NextIntlClientProvider>
  );
}

