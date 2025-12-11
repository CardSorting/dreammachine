import { NextRequest, NextResponse } from 'next/server';
import { getStats } from '@/lib/queues/queueService';
import { getServerUser } from '@/lib/supabase/auth/server';
import { QUEUE_NAMES } from '@/lib/queues/types';

/**
 * GET /api/queues/[queueName]/stats
 * 
 * Generic route handler for getting queue statistics
 * 
 * @param request - Next.js request object
 * @param params - Route parameters containing queueName
 * @returns Queue statistics
 */

export const maxDuration = 60;

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ queueName: string }> }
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

    const { queueName } = await params;

    if (!queueName) {
      return NextResponse.json(
        { error: 'Queue name is required' },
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

    const stats = await getStats(queueName);

    return NextResponse.json(stats);
  } catch (error) {
    console.error('Error fetching queue stats:', error);
    return NextResponse.json(
      {
        error: 'Failed to fetch queue stats',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
