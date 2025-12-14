import FeedPageClient from '@/app/feed/FeedPageClient';

// Force dynamic rendering to prevent static generation issues
export const dynamic = 'force-dynamic';

export default function FeedPage() {
  // The locale layout already provides NextIntlClientProvider with messages
  // So we just need to render the client component
  return <FeedPageClient />;
}

