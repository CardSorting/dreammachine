/**
 * Query Builder Utilities
 *
 * Common query building patterns to eliminate duplication.
 * Provides reusable query construction helpers.
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import type { NormalizedPaginationOptions } from '../types';
import { calculateQueryRange } from '../utils';

// =============================================================================
// Query Builder Types
// =============================================================================

export interface QueryOptions {
  pagination?: NormalizedPaginationOptions;
  orderBy?: {
    column: string;
    ascending?: boolean;
  };
  filters?: Array<{
    column: string;
    operator: 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte' | 'in' | 'is' | 'like';
    value: unknown;
  }>;
}

// =============================================================================
// Query Builder Functions
// =============================================================================

/**
 * Build a paginated query with common options
 */
export function buildPaginatedQuery<T>(
  query: any,
  options?: QueryOptions
): any {
  let builtQuery = query;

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
        case 'gt':
          builtQuery = builtQuery.gt(filter.column, filter.value);
          break;
        case 'gte':
          builtQuery = builtQuery.gte(filter.column, filter.value);
          break;
        case 'lt':
          builtQuery = builtQuery.lt(filter.column, filter.value);
          break;
        case 'lte':
          builtQuery = builtQuery.lte(filter.column, filter.value);
          break;
        case 'in':
          builtQuery = builtQuery.in(filter.column, filter.value as any[]);
          break;
        case 'is':
          builtQuery = builtQuery.is(filter.column, filter.value);
          break;
        case 'like':
          builtQuery = builtQuery.like(filter.column, filter.value as string);
          break;
      }
    }
  }

  // Apply ordering
  if (options?.orderBy) {
    builtQuery = builtQuery.order(options.orderBy.column, {
      ascending: options.orderBy.ascending ?? true,
    });
  }

  // Apply pagination
  if (options?.pagination) {
    const [start, end] = calculateQueryRange(
      options.pagination.offset,
      options.pagination.limit
    );
    builtQuery = builtQuery.range(start, end);
  }

  return builtQuery;
}

/**
 * Transform Supabase response with profile join
 */
export function transformProfileJoin<T extends { profiles?: any }>(
  data: T | T[] | null,
  profileKey: string = 'user'
): any {
  if (!data) {
    return Array.isArray(data) ? [] : null;
  }

  const items = Array.isArray(data) ? data : [data];

  return items.map((item: any) => {
    if (item.profiles) {
      return {
        ...item,
        [profileKey]: item.profiles,
      };
    }
    return item;
  });
}

/**
 * Transform nested relationship data
 */
export function transformNestedData<T>(
  data: T | T[] | null,
  transformFn: (item: any) => any
): any {
  if (!data) {
    return Array.isArray(data) ? [] : null;
  }

  const items = Array.isArray(data) ? data : [data];
  return items.map(transformFn);
}
