import ProfilePageClient from '@/app/profile/[userId]/ProfilePageClient';

// Force dynamic rendering to prevent static generation issues
export const dynamic = 'force-dynamic';

export default function ProfilePage() {
  return <ProfilePageClient />;
}

