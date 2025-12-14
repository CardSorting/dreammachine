import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { defaultLocale } from '@/i18n/config';
import AuthPageClient from './AuthPageClient';

// Force dynamic rendering to prevent static generation issues
export const dynamic = 'force-dynamic';

/**
 * Auth page server component wrapper
 * Exports dynamic config and renders the client component
 * Wraps with NextIntlClientProvider to support translations in Header component
 */
export default async function AuthPage() {
  // Load messages for the default locale since /auth is a non-localized route
  const messages = await getMessages({ locale: defaultLocale });

  return (
    <NextIntlClientProvider messages={messages} locale={defaultLocale}>
      <AuthPageClient />
    </NextIntlClientProvider>
  );
}
