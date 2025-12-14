import SettingsPageClient from '@/app/profile/settings/SettingsPageClient';

// Force dynamic rendering to prevent static generation issues
export const dynamic = 'force-dynamic';

export default function SettingsPage() {
  return <SettingsPageClient />;
}

