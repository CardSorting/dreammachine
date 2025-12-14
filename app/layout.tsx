import type { Metadata } from 'next';
import { Crimson_Pro, Lato } from 'next/font/google';
import './globals.css';
import { AuthProvider } from '../components/auth/AuthProvider';
import { QueryProvider } from './providers/QueryProvider';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { ErrorBoundaryFallback } from '../components/ErrorBoundaryFallback';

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
  return (
    <html lang="en" className={`${crimsonPro.variable} ${lato.variable}`} suppressHydrationWarning>
      <body className="font-sans">
        <ErrorBoundary fallback={<ErrorBoundaryFallback />}>
          <QueryProvider>
            <AuthProvider>{children}</AuthProvider>
          </QueryProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
