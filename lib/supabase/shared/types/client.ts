/**
 * Client interface types for Supabase operations
 * 
 * This module defines interfaces that abstract Supabase client operations,
 * allowing better decoupling between client and server implementations.
 * 
 * These types are shared and can be used by both client and server code
 * without creating dependencies between them.
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../../types';

/**
 * Typed Supabase client interface
 * 
 * This type represents any Supabase client instance (browser, server, or admin)
 * and is used by shared operations to work with any client type.
 */
export type TypedSupabaseClient = SupabaseClient<Database>;

/**
 * Client factory interface
 * 
 * This interface abstracts client creation, allowing dependency injection
 * and better testability. Both client and server implementations can
 * provide their own factory implementations.
 */
export interface SupabaseClientFactory {
  /**
   * Create or get a Supabase client instance
   * 
   * @returns Supabase client instance
   */
  createClient(): TypedSupabaseClient | Promise<TypedSupabaseClient>;
}

/**
 * Client operation context
 * 
 * This type is used by shared operations to work with any client type
 * without knowing whether it's a browser, server, or admin client.
 */
export interface ClientContext {
  /**
   * The Supabase client instance
   */
  client: TypedSupabaseClient;
  
  /**
   * Optional user ID for operations that require authentication
   */
  userId?: string;
}

