import { NextRequest, NextResponse } from 'next/server';
import { getStatus } from '@/lib/queues/queueService';
import { getCurrentUser } from '@/lib/neon/auth/server';
import { QUEUE_NAMES } from '@/lib/queues/types';

/**
 * GET /api/queues/[queueName]/jobs/[jobId]
 * 
 * Generic route handler for getting job status from any queue
 * Replaces duplicate /api/queue/status/[jobId] and /api/image-generation/jobs/[jobId]
 * 
 * @param request - Next.js request object
 * @param params - Route parameters containing queueName and jobId
 * @returns Job status information
 */

// Vercel Hobby plan: max 10s, Pro plan: max 60s, Enterprise: max 900s
export const maxDuration = 10;

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ queueName: string; jobId: string }> }
) {
  try {
    // Require authentication
    const user = await getCurrentUser();
    
    if (!user) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      );
    }

    const { queueName, jobId } = await params;

    if (!queueName || !jobId) {
      return NextResponse.json(
        { error: 'Queue name and job ID are required' },
        { status: 400 }
      );
    }

    // Validate queue name
    const validQueueNames = Object.values(QUEUE_NAMES);
    if (!validQueueNames.includes(queueName as any)) {
      return NextResponse.json(
        { error: `Invalid queue name. Must be one of: ${validQueueNames.join(', ')}` },
        { status: 400 }
      );
    }

    const status = await getStatus(queueName, jobId);

    if (!status) {
      return NextResponse.json(
        { error: 'Job not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(status);
  } catch (error) {
    console.error('Error fetching job status:', error);
    return NextResponse.json(
      {
        error: 'Failed to fetch job status',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
