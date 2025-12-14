/**
 * Profile Module Core Interfaces
 *
 * Defines contracts for repositories, services, and observability.
 * Follows Interface Segregation Principle (ISP) and Dependency Inversion Principle (DIP).
 */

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
 * Profile repository interface
 */
export interface IProfileRepository extends IBaseRepository {
  /**
   * Get profile by ID
   */
  findById(userId: string): Promise<any | null>;
  
  /**
   * Get profile by email
   */
  findByEmail(email: string): Promise<any | null>;
  
  /**
   * Check if username is available
   */
  isUsernameAvailable(username: string, excludeUserId?: string): Promise<boolean>;
  
  /**
   * Update profile
   */
  update(userId: string, updates: Record<string, unknown>): Promise<any>;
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
 * Profile service interface
 */
export interface IProfileService extends IBaseService {
  /**
   * Get current user's profile
   */
  getCurrentProfile(): Promise<any | null>;
  
  /**
   * Get profile by ID (with authorization check)
   */
  getProfileById(userId: string): Promise<any | null>;
  
  /**
   * Get profile by email (with authorization check)
   */
  getProfileByEmail(email: string): Promise<any | null>;
  
  /**
   * Update current user's profile
   */
  updateProfile(updates: Record<string, unknown>): Promise<any>;
  
  /**
   * Check if username is available
   */
  isUsernameAvailable(username: string, excludeUserId?: string): Promise<boolean>;
}
