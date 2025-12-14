/**
 * Profile Query Builder Utilities
 *
 * Common query building patterns to eliminate duplication.
 * Provides reusable query construction helpers.
 */

import type { SupabaseClient } from '@supabase/supabase-js';

// =============================================================================
// Query Builder Types
// =============================================================================

export interface ProfileQueryOptions {
  select?: string;
  filters?: Array<{
    column: string;
    operator: 'eq' | 'neq' | 'ilike' | 'in' | 'is';
    value: unknown;
  }>;
}

// =============================================================================
// Query Builder Functions
// =============================================================================

/**
 * Build a profile query with common options
 */
export function buildProfileQuery<T>(
  query: any,
  options?: ProfileQueryOptions
): any {
  let builtQuery = query;

  // Apply select first (must be called before filters)
  if (options?.select) {
    builtQuery = builtQuery.select(options.select);
  } else {
    // Default to selecting all if not specified
    builtQuery = builtQuery.select('*');
  }

  // Apply filters
  if (options?.filters) {
    for (const filter of options.filters) {
      switch (filter.operator) {
        case 'eq':
          builtQuery = builtQuery.eq(filter.column, filter.value);
          break;
        case 'neq':
          builtQuery = builtQuery.neq(filter.column, filter.value);
          break;
        case 'ilike':
          builtQuery = builtQuery.ilike(filter.column, filter.value as string);
          break;
        case 'in':
          builtQuery = builtQuery.in(filter.column, filter.value as any[]);
          break;
        case 'is':
          builtQuery = builtQuery.is(filter.column, filter.value);
          break;
      }
    }
  }

  return builtQuery;
}

/**
 * Execute a single result query with error handling
 */
export async function executeSingleQuery<T>(
  query: any,
  notFoundCode: string = 'PGRST116'
): Promise<T | null> {
  const { data, error } = await query.single();

  if (error) {
    if (error.code === notFoundCode) {
      return null; // Resource not found
    }
    // Re-throw to be handled by withObservability
    throw error;
  }

  return data;
}

/**
 * Execute a query with error handling
 */
export async function executeQuery<T>(
  query: any
): Promise<T[]> {
  const { data, error } = await query;

  if (error) {
    // Re-throw to be handled by withObservability
    throw error;
  }

  return data || [];
}
