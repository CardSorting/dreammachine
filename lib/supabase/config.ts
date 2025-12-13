import { getSupabaseUrl, getSupabaseApiKey, getSupabaseServiceRoleKey, getSiteUrl } from './env';

/**
 * Centralized Supabase configuration
 * All configuration values are validated through env.ts
 * 
 * Uses getters to defer evaluation until access, preventing build-time errors
 * when environment variables aren't available during Next.js build phase.
 */
export const supabaseConfig = {
  /**
   * Supabase project URL
   * Evaluated lazily to prevent build-time errors
   */
  get url() {
    return getSupabaseUrl();
  },

  /**
   * Public API key (anon or publishable)
   * Use this for client-side and server-side operations with RLS
   * Evaluated lazily to prevent build-time errors
   */
  get anonKey() {
    return getSupabaseApiKey();
  },

  /**
   * Service role key (server-side only)
   * Use this for admin operations that bypass RLS
   * NEVER expose this to the client
   * 
   * This is a getter function to avoid accessing the service role key
   * in client-side code during module evaluation.
   */
  get serviceRoleKey() {
    return getSupabaseServiceRoleKey();
  },

  /**
   * Site URL for OAuth redirects
   * Evaluated lazily to prevent build-time errors
   */
  get siteUrl() {
    return getSiteUrl();
  },

  /**
   * Storage bucket names
   */
  storage: {
    audio: 'story-audio',
    images: 'story-images',
    videos: 'story-videos',
    avatars: 'avatars',
  },

  /**
   * Database connection options
   */
  db: {
    /**
     * Connection pool size (if using connection pooling)
     */
    poolSize: 10,
  },
};

/**
 * Validate configuration at module load time
 * This ensures all required environment variables are present
 * 
 * Note: Validation is skipped:
 * - During build time when SKIP_ENV_VALIDATION=1 is set
 * - On the client side (browser) since NEXT_PUBLIC_* are inlined at build time
 *   and we can't throw errors that would crash the app
 */
try {
  // Check if we're running in the browser (client-side)
  const isClientSide = typeof window !== 'undefined';

  // Skip validation during build time or on client side
  // Client-side validation is handled in env.ts with graceful fallbacks
  const skipValidation = 
    isClientSide ||
    process.env.SKIP_ENV_VALIDATION === '1' || 
    process.env.NEXT_PHASE === 'phase-production-build';
  
  if (!skipValidation) {
    // Access config to trigger validation (server-side only)
    void supabaseConfig.url;
    void supabaseConfig.anonKey;
  }
} catch (error) {
  if (error instanceof Error) {
    console.error('❌ Supabase configuration error:', error.message);
    // Only throw on server-side in production if not skipping validation
    const isClientSide = typeof window !== 'undefined';
    if (!isClientSide && process.env.NODE_ENV === 'production' && process.env.SKIP_ENV_VALIDATION !== '1') {
      throw error;
    }
  }
}

