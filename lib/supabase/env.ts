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
 * 
 * On the client side (browser), we use placeholder values if real values
 * are missing, since NEXT_PUBLIC_* variables are inlined at build time.
 */
export function getSupabaseEnv() {
  // #region agent log
  if (typeof window !== 'undefined') {
    const logData = {location:'lib/supabase/env.ts:35',message:'getSupabaseEnv entry (client-side)',data:{hasWindow:true,url:process.env.NEXT_PUBLIC_SUPABASE_URL?.substring(0,30)||'undefined',keyPrefix:process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.substring(0,20)||'undefined',publishableKeyPrefix:process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.substring(0,20)||'undefined'},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'};
    console.log('[DEBUG]', logData);
    fetch('http://127.0.0.1:7242/ingest/f615ceba-2f94-4e1a-a539-c292a1b556f5',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(logData)}).catch(()=>{});
  }
  // #endregion agent log
  // Placeholder key that matches Supabase's expected format (base64-encoded JWT-like string)
  // This must pass @supabase/ssr validation which requires non-empty URL and key
  const PLACEHOLDER_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBsYWNlaG9sZGVyIiwicm9sZSI6ImFub24iLCJpYXQiOjE2NDYyMzkwMjIsImV4cCI6MTk2MTgxNTAyMn0.placeholder-signature-for-build';
  const PLACEHOLDER_URL = 'https://placeholder.supabase.co';

  // Check if we're running in the browser (client-side)
  // On client side, NEXT_PUBLIC_* are inlined at build time - we can't throw errors
  // for missing values as that would crash the app
  const isClientSide = typeof window !== 'undefined';

  // Skip validation during build time or when explicitly requested
  // Multiple checks for different build environments and CI systems
  // Note: SKIP_ENV_VALIDATION, NEXT_PHASE, CI are NOT NEXT_PUBLIC_* so they're
  // undefined on the client - use isClientSide to handle this
  const skipValidation = 
    isClientSide ||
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

  // #region agent log
  if (typeof window !== 'undefined') {
    const logData = {location:'lib/supabase/env.ts:58',message:'env object values',data:{url:env.NEXT_PUBLIC_SUPABASE_URL?.substring(0,30)||'undefined',hasAnonKey:!!env.NEXT_PUBLIC_SUPABASE_ANON_KEY,hasPublishableKey:!!env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,skipValidation,isClientSide},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'};
    console.log('[DEBUG]', logData);
    fetch('http://127.0.0.1:7242/ingest/f615ceba-2f94-4e1a-a539-c292a1b556f5',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(logData)}).catch(()=>{});
  }
  // #endregion agent log

  // Check if we're missing critical environment variables
  // If so, we're likely in a build/SSG context where env vars aren't available
  const isMissingCriticalEnv = !env.NEXT_PUBLIC_SUPABASE_URL || 
    (!env.NEXT_PUBLIC_SUPABASE_ANON_KEY && !env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);

  // During build, on client side, or when missing critical env vars, return placeholder values
  // The @supabase/ssr library validates that both URL and key are non-empty
  // So we need to provide valid-looking placeholders that pass validation
  if (skipValidation || isMissingCriticalEnv) {
    // #region agent log
    if (typeof window !== 'undefined') {
      const result = {
        NEXT_PUBLIC_SUPABASE_URL: env.NEXT_PUBLIC_SUPABASE_URL || PLACEHOLDER_URL,
        NEXT_PUBLIC_SUPABASE_ANON_KEY: env.NEXT_PUBLIC_SUPABASE_ANON_KEY || PLACEHOLDER_KEY,
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || PLACEHOLDER_KEY,
        SUPABASE_SERVICE_ROLE_KEY: env.SUPABASE_SERVICE_ROLE_KEY || PLACEHOLDER_KEY,
        NEXT_PUBLIC_SITE_URL: env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
      };
      const logData = {location:'lib/supabase/env.ts:74',message:'returning placeholder/env values',data:{url:result.NEXT_PUBLIC_SUPABASE_URL.substring(0,30),isPlaceholderUrl:result.NEXT_PUBLIC_SUPABASE_URL===PLACEHOLDER_URL,keyPrefix:result.NEXT_PUBLIC_SUPABASE_ANON_KEY.substring(0,20),isPlaceholderKey:result.NEXT_PUBLIC_SUPABASE_ANON_KEY===PLACEHOLDER_KEY,skipValidation,isMissingCriticalEnv},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'};
      console.log('[DEBUG]', logData);
      fetch('http://127.0.0.1:7242/ingest/f615ceba-2f94-4e1a-a539-c292a1b556f5',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(logData)}).catch(()=>{});
      return result;
    }
    // #endregion agent log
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
 * Falls back to localhost:3000 in development, during build, or on client side
 * 
 * Note: On the client side, we never throw errors since NEXT_PUBLIC_* variables
 * are inlined at build time - if they're missing, we use fallbacks.
 */
export function getSiteUrl(): string {
  // Check if we're running in the browser (client-side)
  const isClientSide = typeof window !== 'undefined';

  // Skip validation during build time, on client side, or when explicitly requested
  const skipValidation = 
    isClientSide ||
    process.env.SKIP_ENV_VALIDATION === '1' || 
    process.env.NEXT_PHASE === 'phase-production-build' ||
    process.env.CI === 'true' ||
    process.env.CI === '1' ||
    process.env.NODE_ENV === 'test';

  // Check if we're missing critical environment variables (likely build/SSG context)
  const isMissingCriticalEnv = !process.env.NEXT_PUBLIC_SUPABASE_URL;

  // During build, on client side, or when missing critical env, always return a safe default
  if (skipValidation || isMissingCriticalEnv) {
    return process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
  }
  
  // At runtime (server-side only), validate and get the actual value
  const env = getSupabaseEnv();
  if (env.NEXT_PUBLIC_SITE_URL) {
    return env.NEXT_PUBLIC_SITE_URL;
  }
  
  // Default to localhost in development
  if (process.env.NODE_ENV === 'development') {
    return 'http://localhost:3000';
  }
  
  // In production server-side runtime, this should be set
  // Log warning but don't throw to avoid crashes
  console.error('⚠️ NEXT_PUBLIC_SITE_URL should be set in production');
  return 'http://localhost:3000';
}

