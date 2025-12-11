/**
 * Get Status Command
 * Encapsulates job status retrieval operation
 * 
 * @module lib/queues/commands/GetStatusCommand
 */

import type { JobStatusResponse } from '../types';
import { BaseQueueCommand } from './QueueCommand';
import { getQueueManager } from '../core/QueueManager';

/**
 * Get Status Command
 * Encapsulates job status retrieval with unified error handling
 * 
 * @template TResult - Job result type
 */
export class GetStatusCommand<TResult = any> extends BaseQueueCommand<
  JobStatusResponse<TResult> | null
> {
  constructor(
    private queueName: string,
    private jobId: string
  ) {
    super();
  }

  protected async executeInternal(): Promise<JobStatusResponse<TResult> | null> {
    const queueManager = getQueueManager();
    return queueManager.getStatus<TResult>(this.queueName, this.jobId);
  }
}
