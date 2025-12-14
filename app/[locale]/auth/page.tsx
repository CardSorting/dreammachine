import AuthPageClient from '@/app/auth/AuthPageClient';

// Force dynamic rendering to prevent static generation issues
export const dynamic = 'force-dynamic';

export default function AuthPage() {
  // The locale layout already provides NextIntlClientProvider with messages
  // So we just need to render the client component
  return <AuthPageClient />;
}

