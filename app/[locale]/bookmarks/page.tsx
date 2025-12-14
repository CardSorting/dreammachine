import BookmarksPageClient from '@/app/bookmarks/BookmarksPageClient';

// Force dynamic rendering to prevent static generation issues
export const dynamic = 'force-dynamic';

export default function BookmarksPage() {
  return <BookmarksPageClient />;
}

