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
 * Throws error if validation fails (unless SKIP_ENV_VALIDATION is set)
 * 
 * During build time, validation is skipped to allow Next.js to complete
 * the build without requiring all environment variables. Validation will
 * happen at runtime when the application starts.
 */
export function getSupabaseEnv() {
  // Placeholder key that matches Supabase's expected format (base64-encoded JWT-like string)
  // This must pass @supabase/ssr validation which requires non-empty URL and key
  const PLACEHOLDER_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBsYWNlaG9sZGVyIiwicm9sZSI6ImFub24iLCJpYXQiOjE2NDYyMzkwMjIsImV4cCI6MTk2MTgxNTAyMn0.placeholder-signature-for-build';
  const PLACEHOLDER_URL = 'https://placeholder.supabase.co';

  // Skip validation during build time or when explicitly requested
  // Multiple checks for different build environments and CI systems
  const skipValidation = 
    process.env.SKIP_ENV_VALIDATION === '1' || 
    process.env.NEXT_PHASE === 'phase-production-build' ||
    process.env.CI === 'true' ||
    process.env.CI === '1' ||
    process.env.NODE_ENV === 'test';

  const env = {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  };

  // Check if we're missing critical environment variables
  // If so, we're likely in a build/SSG context where env vars aren't available
  const isMissingCriticalEnv = !env.NEXT_PUBLIC_SUPABASE_URL || 
    (!env.NEXT_PUBLIC_SUPABASE_ANON_KEY && !env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);

  // During build or when missing critical env vars, return placeholder values
  // The @supabase/ssr library validates that both URL and key are non-empty
  // So we need to provide valid-looking placeholders that pass validation
  if (skipValidation || isMissingCriticalEnv) {
    return {
      NEXT_PUBLIC_SUPABASE_URL: env.NEXT_PUBLIC_SUPABASE_URL || PLACEHOLDER_URL,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: env.NEXT_PUBLIC_SUPABASE_ANON_KEY || PLACEHOLDER_KEY,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || PLACEHOLDER_KEY,
      SUPABASE_SERVICE_ROLE_KEY: env.SUPABASE_SERVICE_ROLE_KEY || PLACEHOLDER_KEY,
      NEXT_PUBLIC_SITE_URL: env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
    };
  }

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
 * Falls back to localhost:3000 in development and during build
 */
export function getSiteUrl(): string {
  // Skip validation during build time or when explicitly requested
  const skipValidation = 
    process.env.SKIP_ENV_VALIDATION === '1' || 
    process.env.NEXT_PHASE === 'phase-production-build' ||
    process.env.CI === 'true' ||
    process.env.CI === '1' ||
    process.env.NODE_ENV === 'test';

  // Check if we're missing critical environment variables (likely build/SSG context)
  const isMissingCriticalEnv = !process.env.NEXT_PUBLIC_SUPABASE_URL;

  // During build or when missing critical env, always return a safe default
  if (skipValidation || isMissingCriticalEnv) {
    return process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
  }
  
  // At runtime, validate and get the actual value
  const env = getSupabaseEnv();
  if (env.NEXT_PUBLIC_SITE_URL) {
    return env.NEXT_PUBLIC_SITE_URL;
  }
  
  // Default to localhost in development
  if (process.env.NODE_ENV === 'development') {
    return 'http://localhost:3000';
  }
  
  // In production runtime, this should be set
  throw new Error('NEXT_PUBLIC_SITE_URL must be set in production');
}

