import VideoPageClient from '@/app/create/video/VideoPageClient';

// Force dynamic rendering to prevent static generation issues
export const dynamic = 'force-dynamic';

export default function VideoPage() {
  return <VideoPageClient />;
}

