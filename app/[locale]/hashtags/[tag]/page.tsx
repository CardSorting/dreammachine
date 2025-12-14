import HashtagPageClient from '@/app/hashtags/[tag]/HashtagPageClient';

// Force dynamic rendering to prevent static generation issues
export const dynamic = 'force-dynamic';

export default function HashtagPage() {
  return <HashtagPageClient />;
}

