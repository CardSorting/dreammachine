/**
 * Better Auth server instance for Neon
 * 
 * This creates the server-side auth instance that connects to Neon Auth
 * or uses Better Auth directly with Neon database.
 * 
 * Note: Neon Auth provisioning may be required first via MCP tool.
 */

import 'server-only';
import { betterAuth } from 'better-auth';
import { neon } from '@neondatabase/serverless';
import { getDatabaseUrl } from '../env';

// Create a wrapper that supports both tagged template and function call syntax
// This is needed because better-auth may call sql() as a function, but
// @neondatabase/serverless v1.0.2+ requires tagged templates or sql.query()
const sqlBase = neon(getDatabaseUrl());

// Helper function to convert $1, $2, etc. placeholders to tagged template
function convertToTaggedTemplate(query: string, params?: unknown[]) {
  if (!params || params.length === 0) {
    return sqlBase`${query}`;
  }
  
  // Convert $1, $2, etc. to tagged template
  const parts: string[] = [];
  const templateValues: unknown[] = [];
  let lastIndex = 0;
  const placeholderRegex = /\$(\d+)/g;
  let match;
  
  while ((match = placeholderRegex.exec(query)) !== null) {
    const paramIndex = parseInt(match[1], 10) - 1;
    if (paramIndex >= 0 && paramIndex < params.length) {
      parts.push(query.slice(lastIndex, match.index));
      templateValues.push(params[paramIndex]);
      lastIndex = match.index + match[0].length;
    }
  }
  parts.push(query.slice(lastIndex));
  
  return sqlBase(parts as unknown as TemplateStringsArray, ...templateValues);
}

// Create a function that handles function-style calls
// This will be used when better-auth calls sql(query, params)
function sqlFunction(query: string, params?: unknown[], options?: unknown) {
  return convertToTaggedTemplate(query, params);
}

// Create the sql wrapper that supports both tagged templates and function calls
// Use Object.assign to create a callable function with properties
const sql = Object.assign(
  // Main function: supports tagged templates (primary API)
  function(strings: TemplateStringsArray, ...values: unknown[]) {
    return sqlBase(strings, ...values);
  },
  {
    // .query() method for explicit function-style calls
    query: sqlFunction,
    // .database property that better-auth might access
    database: sqlFunction,
  }
) as typeof sqlBase & { 
  query: (query: string, params?: unknown[], options?: unknown) => ReturnType<typeof sqlBase>;
  database: (query: string, params?: unknown[], options?: unknown) => ReturnType<typeof sqlBase>;
};

// Use Proxy to intercept function calls (when called as sql(query, params))
const sqlProxy = new Proxy(sql, {
  apply(target, thisArg, args) {
    // If called as a function with string as first arg: sql("SELECT $1", [value])
    if (args.length >= 1 && typeof args[0] === 'string') {
      return sqlFunction(args[0], args[1] as unknown[] | undefined, args[2]);
    }
    // Otherwise, treat as tagged template call
    return Reflect.apply(target, thisArg, args);
  }
}) as typeof sql;

/**
 * Better Auth server instance
 * 
 * Configured to work with Neon database and Neon Auth service (if provisioned)
 */
export const auth = betterAuth({
  database: sqlProxy,
  baseURL: process.env.NEON_AUTH_URL || process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
  secret: process.env.BETTER_AUTH_SECRET || process.env.AUTH_SECRET || 'change-me-in-production',
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false, // Set to true in production
  },
});

/**
 * Get current session from request
 */
export async function getSession() {
  try {
    const { cookies } = await import('next/headers');
    const cookieStore = await cookies();
    const cookieHeader = cookieStore.toString();
    
    const session = await auth.api.getSession({
      headers: {
        cookie: cookieHeader,
      },
    });
    
    return session;
  } catch (error) {
    console.error('[Neon Auth] Error getting session:', error);
    return null;
  }
}

/**
 * Get current user from session
 */
export async function getCurrentUser() {
  const session = await getSession();
  return session?.user || null;
}

/**
 * Require authenticated user (throws if not authenticated)
 */
export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error('Authentication required');
  }
  return user;
}

/**
 * Get user ID from session
 */
export async function getUserId(): Promise<string | null> {
  const user = await getCurrentUser();
  return user?.id || null;
}

/**
 * Require user ID (throws if not authenticated)
 */
export async function requireUserId(): Promise<string> {
  const userId = await getUserId();
  if (!userId) {
    throw new Error('Authentication required');
  }
  return userId;
}
