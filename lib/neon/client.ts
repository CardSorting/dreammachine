import { neon } from '@neondatabase/serverless';
import { neonConfig } from './config';

/**
 * Sanitize database connection string
 * Removes any command wrappers like 'psql ' prefix and quotes
 */
function sanitizeConnectionString(connectionString: string): string {
  // Remove 'psql ' prefix if present
  let cleaned = connectionString.replace(/^psql\s+/i, '');
  
  // Remove surrounding single or double quotes
  cleaned = cleaned.replace(/^['"]|['"]$/g, '');
  
  // Trim whitespace
  cleaned = cleaned.trim();
  
  return cleaned;
}

/**
 * Get a Neon database client instance
 * Uses connection pooling for optimal performance
 * 
 * @returns Neon SQL client instance
 */
export function getNeonClient() {
  const connectionString = neonConfig.databaseUrl;
  
  if (!connectionString) {
    throw new Error(
      'Neon configuration is missing. DATABASE_URL must be set as an environment variable.'
    );
  }

  // Sanitize the connection string to remove any command wrappers
  const sanitized = sanitizeConnectionString(connectionString);

  return neon(sanitized);
}

/**
 * Execute a SQL query
 * 
 * @param sql - SQL query string (use $1, $2, etc. for parameters)
 * @param params - Query parameters (optional)
 * @returns Query result
 */
export async function query<T = unknown>(
  sql: string,
  params?: unknown[]
): Promise<T[]> {
  const client = getNeonClient();
  const result = await client.query(sql, params || []);
  // Neon client's query method returns Record<string, any>[] directly
  return result as unknown as T[];
}

/**
 * Execute a SQL query and return the first row
 * 
 * @param sql - SQL query string
 * @param params - Query parameters (optional)
 * @returns First row or null
 */
export async function queryOne<T = unknown>(
  sql: string,
  params?: unknown[]
): Promise<T | null> {
  const results = await query<T>(sql, params);
  return results[0] || null;
}
