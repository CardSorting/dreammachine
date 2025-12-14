import type { Metadata } from 'next';
import { Crimson_Pro, Lato } from 'next/font/google';
import './globals.css';
import { NextIntlClientProvider } from 'next-intl';
import { defaultLocale } from '@/i18n/config';
import { AuthProvider } from '../components/auth/AuthProvider';
import { QueryProvider } from './providers/QueryProvider';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { ErrorBoundaryFallback } from '../components/ErrorBoundaryFallback';

// Static import of default locale messages to ensure NextIntlClientProvider is available everywhere
// This provides a fallback for pages that don't have their own provider
import enMessagesData from '../messages/en.json';

// Type guard to ensure messages is valid
const enMessages = enMessagesData as Record<string, any>;

const crimsonPro = Crimson_Pro({
  subsets: ['latin'],
  weight: ['400', '600'],
  style: ['normal', 'italic'],
  variable: '--font-serif',
});

const lato = Lato({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-sans',
});

export const metadata: Metadata = {
  title: 'DreamBees Art',
  description: 'Powered by Google Gemini 3 Pro & Nano Banana Pro',
};

// Configure max duration for server actions (in seconds)
// Default is 10s, increased to 5 minutes (300s) for video uploads and processing
// This applies to all server actions in the app
export const maxDuration = 300;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Use static import for messages - provides fallback for all pages
  // Pages under [locale] will override this with their own messages
  const messages = enMessages || { common: {} };
  const locale = (defaultLocale && typeof defaultLocale === 'string') ? defaultLocale : 'en';

  // Ensure messages is a valid object
  const safeMessages = (messages && typeof messages === 'object' && !Array.isArray(messages))
    ? messages
    : { common: {} };

  return (
    <html className={`${crimsonPro.variable} ${lato.variable}`} suppressHydrationWarning>
      <body className="font-sans">
        <ErrorBoundary fallback={<ErrorBoundaryFallback />}>
          <NextIntlClientProvider messages={safeMessages} locale={locale}>
            <QueryProvider>
              <AuthProvider>{children}</AuthProvider>
            </QueryProvider>
          </NextIntlClientProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}

