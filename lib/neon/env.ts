import { z } from 'zod';

/**
 * Environment variable schema for Neon configuration
 * Validates all required environment variables at runtime
 */
const neonEnvSchema = z.object({
  DATABASE_URL: z
    .string()
    .url('DATABASE_URL must be a valid PostgreSQL connection string')
    .min(1, 'DATABASE_URL is required'),
  
  // Optional site URL for redirects and links
  NEXT_PUBLIC_SITE_URL: z.string().url().optional().or(z.literal('')),
});

/**
 * Validated environment variables
 * Throws error if validation fails (unless SKIP_ENV_VALIDATION is set)
 */
export function getNeonEnv() {
  const isClientSide = typeof window !== 'undefined';
  
  const skipValidation = 
    isClientSide ||
    process.env.SKIP_ENV_VALIDATION === '1' || 
    process.env.NEXT_PHASE === 'phase-production-build' ||
    process.env.CI === 'true' ||
    process.env.CI === '1' ||
    process.env.NODE_ENV === 'test';

  const env = {
    DATABASE_URL: process.env.DATABASE_URL,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  };

  if (skipValidation) {
    return {
      DATABASE_URL: env.DATABASE_URL || 'postgresql://placeholder:placeholder@localhost:5432/placeholder',
      NEXT_PUBLIC_SITE_URL: env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
    };
  }

  const result = neonEnvSchema.safeParse(env);

  if (!result.success) {
    const errors = result.error.issues.map((e) => `${e.path.join('.')}: ${e.message}`).join('\n');
    throw new Error(`Invalid Neon environment variables:\n${errors}`);
  }

  return result.data;
}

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
 * Get the Neon database connection string
 */
export function getDatabaseUrl(): string {
  const url = getNeonEnv().DATABASE_URL;
  return sanitizeConnectionString(url);
}

/**
 * Get the site URL for redirects and links (client-side)
 */
export function getClientSiteUrl(): string {
  if (typeof window !== 'undefined') {
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
    if (siteUrl && siteUrl.trim() !== '') {
      return siteUrl.trim();
    }
    
    if (process.env.NODE_ENV === 'production') {
      console.warn(
        '⚠️ NEXT_PUBLIC_SITE_URL is not set or is empty. Falling back to window.location.origin.'
      );
    }
    
    const origin = window.location.origin;
    if (origin.includes('0.0.0.0')) {
      return origin.replace('0.0.0.0', 'localhost');
    }
    
    return origin;
  }
  
  return 'http://localhost:3000';
}

/**
 * Get the site URL for redirects and links
 */
export function getSiteUrl(): string {
  const isClientSide = typeof window !== 'undefined';

  const skipValidation = 
    isClientSide ||
    process.env.SKIP_ENV_VALIDATION === '1' || 
    process.env.NEXT_PHASE === 'phase-production-build' ||
    process.env.CI === 'true' ||
    process.env.CI === '1' ||
    process.env.NODE_ENV === 'test';

  if (skipValidation) {
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
    if (siteUrl && siteUrl.trim() !== '') {
      return siteUrl.trim();
    }
    return 'http://localhost:3000';
  }
  
  const env = getNeonEnv();
  if (env.NEXT_PUBLIC_SITE_URL && env.NEXT_PUBLIC_SITE_URL.trim() !== '') {
    return env.NEXT_PUBLIC_SITE_URL.trim();
  }
  
  if (process.env.NODE_ENV === 'development') {
    return 'http://localhost:3000';
  }
  
  console.error(
    '⚠️ NEXT_PUBLIC_SITE_URL is not set or is empty in production.',
    `Current value: "${env.NEXT_PUBLIC_SITE_URL || '(empty)'}"`
  );
  return 'http://localhost:3000';
}
