/**
 * Core Interfaces
 *
 * Defines contracts for repositories, services, and observability.
 * Follows Interface Segregation Principle (ISP) and Dependency Inversion Principle (DIP).
 */

import type { NormalizedPaginationOptions } from '../types';

// =============================================================================
// Observability Interfaces
// =============================================================================

/**
 * Metrics for tracking operation performance
 */
export interface OperationMetrics {
  operation: string;
  duration: number;
  success: boolean;
  error?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Logger interface for structured logging
 */
export interface ILogger {
  debug(message: string, metadata?: Record<string, unknown>): void;
  info(message: string, metadata?: Record<string, unknown>): void;
  warn(message: string, metadata?: Record<string, unknown>): void;
  error(message: string, error: unknown, metadata?: Record<string, unknown>): void;
}

/**
 * Metrics collector interface
 */
export interface IMetricsCollector {
  recordOperation(metrics: OperationMetrics): void;
  incrementCounter(name: string, tags?: Record<string, string>): void;
  recordHistogram(name: string, value: number, tags?: Record<string, string>): void;
}

/**
 * Observability context for operations
 */
export interface ObservabilityContext {
  logger: ILogger;
  metrics: IMetricsCollector;
  operationId: string;
  userId?: string;
  resourceId?: string;
}

// =============================================================================
// Repository Interfaces
// =============================================================================

/**
 * Base repository interface for common operations
 */
export interface IBaseRepository {
  /**
   * Get observability context
   */
  getContext(): ObservabilityContext;
}

/**
 * Toggle operation result
 */
export interface ToggleResult {
  exists: boolean;
  id: string | null;
}

/**
 * Repository for toggleable relationships (follows, bookmarks)
 */
export interface IToggleRepository<TId = string> {
  /**
   * Check if relationship exists
   */
  checkExists(conditions: Record<string, unknown>): Promise<ToggleResult>;
  
  /**
   * Create relationship
   */
  create(data: Record<string, unknown>): Promise<TId>;
  
  /**
   * Delete relationship by ID
   */
  delete(id: TId): Promise<void>;
}

/**
 * Repository for count-based operations
 */
export interface ICountRepository {
  /**
   * Get current count
   */
  getCount(resourceId: string): Promise<number>;
  
  /**
   * Increment count
   */
  increment(resourceId: string): Promise<void>;
  
  /**
   * Decrement count
   */
  decrement(resourceId: string): Promise<void>;
}

// =============================================================================
// Service Interfaces
// =============================================================================

/**
 * Base service interface
 */
export interface IBaseService {
  /**
   * Get observability context
   */
  getContext(): ObservabilityContext;
}

/**
 * Service for toggle operations
 */
export interface IToggleService {
  /**
   * Toggle relationship state
   */
  toggle(conditions: Record<string, unknown>): Promise<boolean>;
  
  /**
   * Check if relationship exists
   */
  exists(conditions: Record<string, unknown>): Promise<boolean>;
}

/**
 * Service for count operations
 */
export interface ICountService {
  /**
   * Get current count
   */
  getCount(resourceId: string): Promise<number>;
  
  /**
   * Increment count
   */
  increment(resourceId: string): Promise<void>;
  
  /**
   * Decrement count
   */
  decrement(resourceId: string): Promise<void>;
}

// =============================================================================
// RPC Service Interface
// =============================================================================

/**
 * RPC operation configuration
 */
export interface RPCOperationConfig {
  functionName: string;
  paramName: string;
  resourceType: 'story' | 'user';
}

/**
 * RPC service for count operations
 */
export interface IRPCService {
  /**
   * Execute increment RPC
   */
  increment(config: RPCOperationConfig, resourceId: string): Promise<void>;
  
  /**
   * Execute decrement RPC
   */
  decrement(config: RPCOperationConfig, resourceId: string): Promise<void>;
}
