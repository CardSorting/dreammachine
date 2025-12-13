import { NextIntlClientProvider } from 'next-intl';
import { getMessages, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { locales } from '@/i18n';

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

// RTL languages
const rtlLocales = ['ar', 'he', 'fa', 'ur'];

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  
  // Validate locale
  if (!locales.includes(locale as any)) {
    notFound();
  }

  // Enable static rendering
  setRequestLocale(locale);

  // Providing all messages to the client
  // side is the easiest way to get started
  const messages = await getMessages();

  // Determine if RTL
  const isRTL = rtlLocales.includes(locale);

  return (
    <NextIntlClientProvider messages={messages}>
      <div dir={isRTL ? 'rtl' : 'ltr'} lang={locale}>
        {children}
      </div>
    </NextIntlClientProvider>
  );
}

