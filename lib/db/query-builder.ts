/**
 * Database Query Builder
 * 
 * Provides a simple query builder interface for PostgreSQL operations
 */

import { Pool } from 'pg';

// Create PostgreSQL connection pool
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes('sslmode=require') ? { rejectUnauthorized: false } : false,
});

/**
 * Execute a SQL query
 */
export async function execute<T = unknown>(
  query: string,
  params?: unknown[]
): Promise<T[]> {
  const result = await pool.query(query, params);
  return result.rows as T[];
}

/**
 * Insert data into a table
 */
export async function insert<T = unknown>(
  table: string,
  data: Record<string, unknown>
): Promise<T> {
  const columns = Object.keys(data);
  const values = Object.values(data);
  const placeholders = values.map((_, i) => `$${i + 1}`).join(', ');
  
  const query = `
    INSERT INTO ${table} (${columns.join(', ')})
    VALUES (${placeholders})
    RETURNING *
  `;
  
  const result = await pool.query(query, values);
  return result.rows[0] as T;
}

/**
 * Select data from a table
 */
export async function select<T = unknown>(
  table: string,
  where?: Record<string, unknown>,
  options?: { limit?: number; orderBy?: string }
): Promise<T[]> {
  let query = `SELECT * FROM ${table}`;
  const params: unknown[] = [];
  let paramIndex = 1;

  if (where && Object.keys(where).length > 0) {
    const conditions = Object.entries(where).map(([key, value]) => {
      params.push(value);
      return `${key} = $${paramIndex++}`;
    });
    query += ` WHERE ${conditions.join(' AND ')}`;
  }

  if (options?.orderBy) {
    query += ` ORDER BY ${options.orderBy}`;
  }

  if (options?.limit) {
    params.push(options.limit);
    query += ` LIMIT $${paramIndex}`;
  }

  const result = await pool.query(query, params);
  return result.rows as T[];
}

/**
 * Update data in a table
 */
export async function update<T = unknown>(
  table: string,
  data: Record<string, unknown>,
  where: Record<string, unknown>
): Promise<T> {
  const setClause = Object.keys(data)
    .map((key, i) => `${key} = $${i + 1}`)
    .join(', ');
  
  const whereClause = Object.keys(where)
    .map((key, i) => `${key} = $${Object.keys(data).length + i + 1}`)
    .join(' AND ');

  const values = [...Object.values(data), ...Object.values(where)];
  
  const query = `
    UPDATE ${table}
    SET ${setClause}
    WHERE ${whereClause}
    RETURNING *
  `;
  
  const result = await pool.query(query, values);
  return result.rows[0] as T;
}

/**
 * Delete data from a table
 */
export async function del<T = unknown>(
  table: string,
  where: Record<string, unknown>
): Promise<T[]> {
  const whereClause = Object.keys(where)
    .map((key, i) => `${key} = $${i + 1}`)
    .join(' AND ');

  const query = `
    DELETE FROM ${table}
    WHERE ${whereClause}
    RETURNING *
  `;
  
  const result = await pool.query(query, Object.values(where));
  return result.rows as T[];
}

