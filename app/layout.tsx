import type { Metadata } from 'next';
import { Crimson_Pro, Lato } from 'next/font/google';
import './globals.css';
import { AuthProvider } from '../components/auth/AuthProvider';
import { QueryProvider } from './providers/QueryProvider';
import { ErrorBoundary } from '../components/ErrorBoundary';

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
    <html className={`${crimsonPro.variable} ${lato.variable}`} suppressHydrationWarning>
      <body className="font-sans">
        <ErrorBoundary
          fallback={
            <div className="min-h-screen flex items-center justify-center bg-stone-50 p-6">
              <div className="max-w-md w-full text-center">
                <div className="mb-4">
                  <svg className="w-16 h-16 mx-auto text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                </div>
                <h1 className="text-2xl font-bold text-stone-900 mb-2">Something went wrong</h1>
                <p className="text-stone-600 mb-6">
                  We encountered an unexpected error. Please refresh the page or try again later.
                </p>
                <button
                  onClick={() => window.location.reload()}
                  className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
                >
                  Refresh Page
                </button>
              </div>
            </div>
          }
        >
          <QueryProvider>
            <AuthProvider>{children}</AuthProvider>
          </QueryProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}

