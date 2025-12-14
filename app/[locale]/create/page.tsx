import CreatePageClient from '@/app/create/CreatePageClient';

// Force dynamic rendering to prevent static generation issues
export const dynamic = 'force-dynamic';

export default function CreatePage() {
  return <CreatePageClient />;
}

