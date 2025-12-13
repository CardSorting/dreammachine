import { getRequestConfig } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { locales, defaultLocale, type Locale } from './i18n/config';

// Re-export from config for backwards compatibility
export { locales, type Locale } from './i18n/config';

export default getRequestConfig(async ({ locale }) => {
  // Use default locale if not provided
  const resolvedLocale = locale ?? defaultLocale;
  
  // Validate that the incoming `locale` parameter is valid
  if (!locales.includes(resolvedLocale as Locale)) notFound();

  return {
    locale: resolvedLocale,
    messages: (await import(`./messages/${resolvedLocale}.json`)).default
  };
});

