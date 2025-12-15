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
 * Get a Neon database client instance (sql tagged template function)
 * Uses connection pooling for optimal performance
 * 
 * @returns Neon SQL tagged template function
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
  const sqlFn = getNeonClient();
  
  // @neondatabase/serverless v1.0.2+ requires tagged template literals or sql.query()
  // Try using sql.query() first (as suggested by error message)
  if (params && params.length > 0 && typeof (sqlFn as any).query === 'function') {
    const result = await (sqlFn as any).query(sql, params);
    return result as unknown as T[];
  }
  
  // Fallback: Convert $1, $2, etc. to tagged template literal
  if (params && params.length > 0) {
    // Build template parts by replacing $N with ${param}
    const parts: string[] = [];
    const values: unknown[] = [];
    let lastIndex = 0;
    const placeholderRegex = /\$(\d+)/g;
    let match;
    
    while ((match = placeholderRegex.exec(sql)) !== null) {
      const paramIndex = parseInt(match[1], 10) - 1;
      if (paramIndex >= 0 && paramIndex < params.length) {
        // Add text before placeholder
        parts.push(sql.slice(lastIndex, match.index));
        // Add parameter value
        values.push(params[paramIndex]);
        lastIndex = match.index + match[0].length;
      }
    }
    
    // Add remaining text
    parts.push(sql.slice(lastIndex));
    
    // Call tagged template function: sqlFn(parts, ...values)
    // Tagged templates receive [strings, ...values] as arguments
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = await (sqlFn as any)(parts, ...values);
    return result as unknown as T[];
  } else {
    // No parameters - use simple tagged template
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = await (sqlFn as any)`${sql}`;
    return result as unknown as T[];
  }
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
