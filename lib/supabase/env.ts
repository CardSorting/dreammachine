import { z } from 'zod';

/**
 * Environment variable schema for Supabase configuration
 * Validates all required and optional environment variables at runtime
 */
const supabaseEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z
    .string()
    .url('NEXT_PUBLIC_SUPABASE_URL must be a valid URL')
    .min(1, 'NEXT_PUBLIC_SUPABASE_URL is required'),

  // Support both legacy anon key and modern publishable key
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().optional(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().optional(),

  // Service role key (server-side only, never exposed to client)
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),

  // Optional site URL for OAuth redirects
  NEXT_PUBLIC_SITE_URL: z.string().url().optional().or(z.literal('')),
});

/**
 * Validated environment variables
 * Throws error if validation fails
 */
export function getSupabaseEnv() {
  const env = {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  };

  const result = supabaseEnvSchema.safeParse(env);

  if (!result.success) {
    const errors = result.error.issues.map((e) => `${e.path.join('.')}: ${e.message}`).join('\n');
    throw new Error(`Invalid Supabase environment variables:\n${errors}`);
  }

  // Ensure at least one key is provided
  if (!result.data.NEXT_PUBLIC_SUPABASE_ANON_KEY && !result.data.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    throw new Error(
      'Either NEXT_PUBLIC_SUPABASE_ANON_KEY or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY must be provided'
    );
  }

  return result.data;
}

/**
 * Get the Supabase API key (anon or publishable)
 * Prioritizes publishable key as recommended by Supabase
 */
export function getSupabaseApiKey(): string {
  const env = getSupabaseEnv();
  return env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
}

/**
 * Get the Supabase URL
 */
export function getSupabaseUrl(): string {
  return getSupabaseEnv().NEXT_PUBLIC_SUPABASE_URL;
}

/**
 * Get the service role key (server-side only)
 * Throws if not available
 */
export function getSupabaseServiceRoleKey(): string {
  const env = getSupabaseEnv();
  if (!env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is required for admin operations');
  }
  return env.SUPABASE_SERVICE_ROLE_KEY;
}

/**
 * Get the site URL for OAuth redirects
 * Falls back to localhost:3000 in development
 */
export function getSiteUrl(): string {
  // During build time (when env vars might not be set), provide a placeholder
  // This allows Next.js to complete the build without requiring all env vars
  if (!process.env.NEXT_PUBLIC_SITE_URL && typeof window === 'undefined') {
    // Check if we're likely in a build context by trying to get env
    // If env validation would fail, provide a safe default for build
    try {
      const env = getSupabaseEnv();
      if (env.NEXT_PUBLIC_SITE_URL) {
        return env.NEXT_PUBLIC_SITE_URL;
      }
    } catch {
      // If validation fails (likely during build), provide default
      return 'http://localhost:3000';
    }
  }
  
  const env = getSupabaseEnv();
  if (env.NEXT_PUBLIC_SITE_URL) {
    return env.NEXT_PUBLIC_SITE_URL;
  }
  // Default to localhost in development
  if (process.env.NODE_ENV === 'development') {
    return 'http://localhost:3000';
  }
  throw new Error('NEXT_PUBLIC_SITE_URL must be set in production');
}

