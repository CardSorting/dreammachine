import FeedPageClient from './FeedPageClient';

// Force dynamic rendering to prevent static generation issues
export const dynamic = 'force-dynamic';

export default function FeedPage() {
  return <FeedPageClient />;
}

