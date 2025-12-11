import { getSupabaseUrl, getSupabaseApiKey, getSupabaseServiceRoleKey, getSiteUrl } from './env';

/**
 * Centralized Supabase configuration
 * All configuration values are validated through env.ts
 */
export const supabaseConfig = {
  /**
   * Supabase project URL
   */
  url: getSupabaseUrl(),

  /**
   * Public API key (anon or publishable)
   * Use this for client-side and server-side operations with RLS
   */
  anonKey: getSupabaseApiKey(),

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
   */
  siteUrl: getSiteUrl(),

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
} as const;

/**
 * Validate configuration at module load time
 * This ensures all required environment variables are present
 */
try {
  // Access config to trigger validation
  void supabaseConfig.url;
  void supabaseConfig.anonKey;
} catch (error) {
  if (error instanceof Error) {
    console.error('❌ Supabase configuration error:', error.message);
    if (process.env.NODE_ENV === 'production') {
      throw error;
    }
  }
}

