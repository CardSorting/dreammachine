/**
 * SQL query builder utilities for Neon
 * Provides type-safe SQL query construction
 */

import { query, queryOne } from './client';

export interface QueryOptions {
  limit?: number;
  offset?: number;
  orderBy?: string;
  orderDirection?: 'asc' | 'desc';
}

/**
 * Build a SELECT query with common options
 */
export function buildSelectQuery(
  table: string,
  columns: string[] = ['*'],
  where?: Record<string, unknown>,
  options?: QueryOptions
): string {
  const cols = columns.join(', ');
  let sql = `SELECT ${cols} FROM ${table}`;

  const params: unknown[] = [];
  let paramIndex = 1;

  if (where && Object.keys(where).length > 0) {
    const conditions: string[] = [];
    for (const [key, value] of Object.entries(where)) {
      if (value === null) {
        conditions.push(`${key} IS NULL`);
      } else if (value === undefined) {
        continue;
      } else {
        conditions.push(`${key} = $${paramIndex}`);
        params.push(value);
        paramIndex++;
      }
    }
    if (conditions.length > 0) {
      sql += ` WHERE ${conditions.join(' AND ')}`;
    }
  }

  if (options?.orderBy) {
    sql += ` ORDER BY ${options.orderBy} ${options.orderDirection || 'DESC'}`;
  }

  if (options?.limit) {
    sql += ` LIMIT $${paramIndex}`;
    params.push(options.limit);
    paramIndex++;
  }

  if (options?.offset) {
    sql += ` OFFSET $${paramIndex}`;
    params.push(options.offset);
  }

  return sql;
}

/**
 * Execute a SELECT query
 */
export async function select<T>(
  table: string,
  columns?: string[],
  where?: Record<string, unknown>,
  options?: QueryOptions
): Promise<T[]> {
  const sql = buildSelectQuery(table, columns, where, options);
  const params: unknown[] = [];
  
  // Extract params from where clause
  if (where) {
    for (const value of Object.values(where)) {
      if (value !== null && value !== undefined) {
        params.push(value);
      }
    }
  }
  
  // Add limit and offset
  if (options?.limit) params.push(options.limit);
  if (options?.offset) params.push(options.offset);
  
  return query<T>(sql, params.length > 0 ? params : undefined);
}

/**
 * Execute a SELECT query and return first row
 */
export async function selectOne<T>(
  table: string,
  columns?: string[],
  where?: Record<string, unknown>
): Promise<T | null> {
  const results = await select<T>(table, columns, where, { limit: 1 });
  return results[0] || null;
}

/**
 * Build an INSERT query
 */
export function buildInsertQuery(
  table: string,
  data: Record<string, unknown>
): { sql: string; params: unknown[] } {
  const keys = Object.keys(data).filter(k => data[k] !== undefined);
  const values = keys.map((_, i) => `$${i + 1}`);
  const params = keys.map(k => data[k]);

  const sql = `
    INSERT INTO ${table} (${keys.join(', ')})
    VALUES (${values.join(', ')})
    RETURNING *
  `.trim();

  return { sql, params };
}

/**
 * Execute an INSERT query
 */
export async function insert<T>(
  table: string,
  data: Record<string, unknown>
): Promise<T> {
  const { sql, params } = buildInsertQuery(table, data);
  const results = await query<T>(sql, params);
  if (results.length === 0) {
    throw new Error(`Failed to insert into ${table}`);
  }
  return results[0];
}

/**
 * Build an UPDATE query
 */
export function buildUpdateQuery(
  table: string,
  data: Record<string, unknown>,
  where: Record<string, unknown>
): { sql: string; params: unknown[] } {
  const setKeys = Object.keys(data).filter(k => data[k] !== undefined);
  const setClauses = setKeys.map((k, i) => `${k} = $${i + 1}`);
  const params = setKeys.map(k => data[k]);

  let paramIndex = setKeys.length + 1;
  const whereConditions: string[] = [];
  
  for (const [key, value] of Object.entries(where)) {
    if (value === null) {
      whereConditions.push(`${key} IS NULL`);
    } else if (value !== undefined) {
      whereConditions.push(`${key} = $${paramIndex}`);
      params.push(value);
      paramIndex++;
    }
  }

  const sql = `
    UPDATE ${table}
    SET ${setClauses.join(', ')}
    WHERE ${whereConditions.join(' AND ')}
    RETURNING *
  `.trim();

  return { sql, params };
}

/**
 * Execute an UPDATE query
 */
export async function update<T>(
  table: string,
  data: Record<string, unknown>,
  where: Record<string, unknown>
): Promise<T | null> {
  const { sql, params } = buildUpdateQuery(table, data, where);
  const results = await query<T>(sql, params);
  return results[0] || null;
}

/**
 * Build a DELETE query
 */
export function buildDeleteQuery(
  table: string,
  where: Record<string, unknown>
): { sql: string; params: unknown[] } {
  const params: unknown[] = [];
  let paramIndex = 1;
  const whereConditions: string[] = [];

  for (const [key, value] of Object.entries(where)) {
    if (value === null) {
      whereConditions.push(`${key} IS NULL`);
    } else if (value !== undefined) {
      whereConditions.push(`${key} = $${paramIndex}`);
      params.push(value);
      paramIndex++;
    }
  }

  const sql = `
    DELETE FROM ${table}
    WHERE ${whereConditions.join(' AND ')}
    RETURNING *
  `.trim();

  return { sql, params };
}

/**
 * Execute a DELETE query
 */
export async function deleteRow<T>(
  table: string,
  where: Record<string, unknown>
): Promise<T | null> {
  const { sql, params } = buildDeleteQuery(table, where);
  const results = await query<T>(sql, params);
  return results[0] || null;
}

/**
 * Execute a raw SQL query
 */
export async function execute<T>(
  sql: string,
  params?: unknown[]
): Promise<T[]> {
  return query<T>(sql, params);
}

/**
 * Execute a raw SQL query and return first row
 */
export async function executeOne<T>(
  sql: string,
  params?: unknown[]
): Promise<T | null> {
  return queryOne<T>(sql, params);
}
