/**
 * Enqueue Command
 * Encapsulates job enqueueing operation
 * 
 * @module lib/queues/commands/EnqueueCommand
 */

import type { JobsOptions } from 'bullmq';
import { BaseQueueCommand } from './QueueCommand';
import { getQueueManager } from '../core/QueueManager';

/**
 * Enqueue Command
 * Encapsulates job enqueueing with unified error handling
 * 
 * @template TData - Job data type
 */
export class EnqueueCommand<TData = any> extends BaseQueueCommand<string> {
  constructor(
    private queueName: string,
    private data: TData,
    private options?: Partial<JobsOptions>
  ) {
    super();
  }

  protected async executeInternal(): Promise<string> {
    const queueManager = getQueueManager();
    return queueManager.enqueue(this.queueName, this.data, this.options);
  }
}
