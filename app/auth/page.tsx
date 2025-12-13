import AuthPageClient from './AuthPageClient';

// Force dynamic rendering to prevent static generation issues
export const dynamic = 'force-dynamic';

/**
 * Auth page server component wrapper
 * Exports dynamic config and renders the client component
 */
export default function AuthPage() {
  return <AuthPageClient />;
}
