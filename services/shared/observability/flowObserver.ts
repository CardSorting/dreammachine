/**
 * Flow Observer
 * Atomic observability for multi-stage flows
 * 
 * Provides unified observation of the video generation flow
 * with automatic metrics, tracing, and logging
 * 
 * @module services/shared/observability/flowObserver
 */

import type { ISpan, ILogger, IMetrics, LogContext } from './types';
import { createSpan, withAsyncSpan, getCurrentSpan, SpanKind } from './tracing';
import { getMetrics } from './metrics';
import { getLogger } from './logger';

/**
 * Flow stage definition
 */
export interface FlowStage {
  name: string;
  displayName: string;
  progressMin: number;
  progressMax: number;
}

/**
 * Stage execution result
 */
export interface StageResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: Error;
  duration: number;
}

/**
 * Progress callback type
 */
export type ProgressCallback = (stage: string, progress: number, message?: string) => void;

/**
 * Flow observer for atomic observability
 */
export class FlowObserver {
  private readonly logger: ILogger;
  private readonly metrics: IMetrics;
  private readonly flowName: string;
  private readonly stages: Map<string, FlowStage>;
  private rootSpan: ISpan | null = null;
  private currentStage: string | null = null;
  private stageStartTime: number = 0;
  private onProgress?: ProgressCallback;
  
  constructor(
    flowName: string,
    stages: FlowStage[],
    onProgress?: ProgressCallback
  ) {
    this.flowName = flowName;
    this.logger = getLogger(`Flow:${flowName}`);
    this.metrics = getMetrics();
    this.stages = new Map(stages.map(s => [s.name, s]));
    this.onProgress = onProgress;
  }
  
  /**
   * Start observing a flow
   */
  startFlow(context?: Record<string, unknown>): ISpan {
    this.logger.info(`Starting flow: ${this.flowName}`, context as LogContext);
    
    this.rootSpan = createSpan(`flow.${this.flowName}`, undefined, SpanKind.INTERNAL);
    if (context) {
      this.rootSpan.setAttributes(context);
    }
    
    this.metrics.counter(`flow_${this.flowName}_started`);
    
    return this.rootSpan;
  }
  
  /**
   * Start a stage within the flow
   */
  startStage(stageName: string, context?: Record<string, unknown>): ISpan {
    const stage = this.stages.get(stageName);
    if (!stage) {
      throw new Error(`Unknown stage: ${stageName}`);
    }
    
    this.currentStage = stageName;
    this.stageStartTime = Date.now();
    
    this.logger.info(`Stage started: ${stage.displayName}`, {
      stage: stageName,
      ...context,
    } as LogContext);
    
    const span = createSpan(
      `stage.${stageName}`,
      this.rootSpan ?? undefined,
      SpanKind.INTERNAL
    );
    
    if (context) {
      span.setAttributes(context);
    }
    
    // Report initial progress for stage
    this.onProgress?.(stageName, stage.progressMin, `Starting ${stage.displayName}...`);
    
    return span;
  }
  
  /**
   * Update progress within current stage
   */
  updateProgress(stageProgress: number, message?: string): void {
    if (!this.currentStage) return;
    
    const stage = this.stages.get(this.currentStage);
    if (!stage) return;
    
    // Map stage progress (0-100) to overall progress
    const range = stage.progressMax - stage.progressMin;
    const overallProgress = stage.progressMin + (stageProgress / 100) * range;
    
    this.onProgress?.(this.currentStage, overallProgress, message);
  }
  
  /**
   * Complete a stage
   */
  completeStage(span: ISpan, result?: Record<string, unknown>): void {
    const duration = Date.now() - this.stageStartTime;
    const stageName = this.currentStage;
    
    if (stageName) {
      const stage = this.stages.get(stageName);
      
      span.setAttributes({
        duration,
        ...result,
      });
      span.setStatus('ok');
      span.end();
      
      this.logger.info(`Stage completed: ${stage?.displayName}`, {
        stage: stageName,
        duration,
        ...result,
      } as LogContext);
      
      this.metrics.timing(`flow_${this.flowName}_stage`, duration, { stage: stageName });
      this.metrics.counter(`flow_${this.flowName}_stage_completed`, { stage: stageName });
      
      // Report stage completion progress
      if (stage) {
        this.onProgress?.(stageName, stage.progressMax, `${stage.displayName} complete`);
      }
    }
    
    this.currentStage = null;
  }
  
  /**
   * Fail a stage
   */
  failStage(span: ISpan, error: Error): void {
    const duration = Date.now() - this.stageStartTime;
    const stageName = this.currentStage;
    
    if (stageName) {
      span.setStatus('error', error.message);
      span.setAttribute('error', true);
      span.setAttribute('error.message', error.message);
      span.end();
      
      this.logger.error(`Stage failed: ${stageName}`, error, {
        stage: stageName,
        duration,
      } as LogContext);
      
      this.metrics.counter(`flow_${this.flowName}_stage_failed`, { stage: stageName });
    }
    
    this.currentStage = null;
  }
  
  /**
   * Complete the flow
   */
  completeFlow(result?: Record<string, unknown>): void {
    if (this.rootSpan) {
      const duration = this.rootSpan.getContext().startTime 
        ? Date.now() - this.rootSpan.getContext().startTime 
        : 0;
      
      this.rootSpan.setAttributes({
        duration,
        ...result,
      });
      this.rootSpan.setStatus('ok');
      this.rootSpan.end();
      
      this.logger.info(`Flow completed: ${this.flowName}`, {
        duration,
        ...result,
      } as LogContext);
      
      this.metrics.timing(`flow_${this.flowName}_total`, duration);
      this.metrics.counter(`flow_${this.flowName}_completed`);
      
      this.onProgress?.('complete', 100, 'Complete');
    }
    
    this.rootSpan = null;
  }
  
  /**
   * Fail the flow
   */
  failFlow(error: Error): void {
    if (this.rootSpan) {
      this.rootSpan.setStatus('error', error.message);
      this.rootSpan.setAttribute('error', true);
      this.rootSpan.setAttribute('error.message', error.message);
      this.rootSpan.end();
      
      this.logger.error(`Flow failed: ${this.flowName}`, error);
      
      this.metrics.counter(`flow_${this.flowName}_failed`);
    }
    
    this.rootSpan = null;
  }
  
  /**
   * Execute a stage with automatic observation
   */
  async executeStage<T>(
    stageName: string,
    fn: (updateProgress: (progress: number, message?: string) => void) => Promise<T>,
    context?: Record<string, unknown>
  ): Promise<T> {
    const span = this.startStage(stageName, context);
    
    try {
      const result = await fn((progress, message) => {
        this.updateProgress(progress, message);
      });
      
      this.completeStage(span, { success: true });
      return result;
    } catch (error) {
      this.failStage(span, error instanceof Error ? error : new Error(String(error)));
      throw error;
    }
  }
}

/**
 * Create a flow observer
 */
export function createFlowObserver(
  flowName: string,
  stages: FlowStage[],
  onProgress?: ProgressCallback
): FlowObserver {
  return new FlowObserver(flowName, stages, onProgress);
}

/**
 * Execute a complete flow with automatic observation
 */
export async function withFlowObservation<T>(
  flowName: string,
  stages: FlowStage[],
  fn: (observer: FlowObserver) => Promise<T>,
  options?: {
    context?: Record<string, unknown>;
    onProgress?: ProgressCallback;
  }
): Promise<T> {
  const observer = createFlowObserver(flowName, stages, options?.onProgress);
  
  observer.startFlow(options?.context);
  
  try {
    const result = await fn(observer);
    observer.completeFlow({ success: true });
    return result;
  } catch (error) {
    observer.failFlow(error instanceof Error ? error : new Error(String(error)));
    throw error;
  }
}
