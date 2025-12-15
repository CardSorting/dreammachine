import { getDatabaseUrl, getSiteUrl } from './env';

/**
 * Centralized Neon configuration
 * All configuration values are validated through env.ts
 */
export const neonConfig = {
  /**
   * Neon database connection string
   * Evaluated lazily to prevent build-time errors
   */
  get databaseUrl() {
    return getDatabaseUrl();
  },

  /**
   * Site URL for redirects and links
   * Evaluated lazily to prevent build-time errors
   */
  get siteUrl() {
    return getSiteUrl();
  },
};

/**
 * Validate configuration at module load time
 */
try {
  const isClientSide = typeof window !== 'undefined';

  const skipValidation = 
    isClientSide ||
    process.env.SKIP_ENV_VALIDATION === '1' || 
    process.env.NEXT_PHASE === 'phase-production-build';
  
  if (!skipValidation) {
    void neonConfig.databaseUrl;
  }
} catch (error) {
  if (error instanceof Error) {
    console.error('❌ Neon configuration error:', error.message);
    const isClientSide = typeof window !== 'undefined';
    if (!isClientSide && process.env.NODE_ENV === 'production' && process.env.SKIP_ENV_VALIDATION !== '1') {
      throw error;
    }
  }
}
