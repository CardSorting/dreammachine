import { NextRequest, NextResponse } from 'next/server';
import { cancel } from '@/lib/queues/queueService';
import { getServerUser } from '@/lib/supabase/auth/server';
import { QUEUE_NAMES } from '@/lib/queues/types';

/**
 * DELETE /api/queues/[queueName]/jobs/[jobId]/cancel
 * 
 * Generic route handler for canceling jobs from any queue
 * 
 * @param request - Next.js request object
 * @param params - Route parameters containing queueName and jobId
 * @returns Cancellation result
 */

export const maxDuration = 60;

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ queueName: string; jobId: string }> }
) {
  try {
    // Require authentication
    const { user, error: authError } = await getServerUser();
    
    if (authError || !user) {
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

    const result = await cancel(queueName, jobId);

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || 'Failed to cancel job' },
        { status: result.error === 'Job not found' ? 404 : 400 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error canceling job:', error);
    return NextResponse.json(
      {
        error: 'Failed to cancel job',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
