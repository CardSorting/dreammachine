/**
 * Get Stats Command
 * Encapsulates queue statistics retrieval operation
 * 
 * @module lib/queues/commands/GetStatsCommand
 */

import type { QueueStats } from '../repository/interfaces';
import { BaseQueueCommand } from './QueueCommand';
import { getQueueManager } from '../core/QueueManager';

/**
 * Get Stats Command
 * Encapsulates queue statistics retrieval with unified error handling
 */
export class GetStatsCommand extends BaseQueueCommand<QueueStats> {
  constructor(private queueName: string) {
    super();
  }

  protected async executeInternal(): Promise<QueueStats> {
    const queueManager = getQueueManager();
    return queueManager.getStats(this.queueName);
  }
}
