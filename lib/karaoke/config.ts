/**
 * Karaoke rendering configuration and constants
 * Centralized configuration for karaoke-style text rendering
 */

export interface KaraokeConfig {
  colors: {
    upcoming: string;
    current: string;
    completed: string;
  };
  typography: {
    fontFamily: string;
    fontSize: number;
    lineHeight: number;
  };
  layout: {
    maxWidth: number;
    padding: number;
  };
}

/**
 * Default karaoke configuration
 */
export const DEFAULT_KARAOKE_CONFIG: KaraokeConfig = {
  colors: {
    upcoming: 'rgba(255, 255, 255, 0.5)', // Semi-transparent white
    current: '#fbbf24', // amber-400
    completed: '#ffffff', // White
  },
  typography: {
    fontFamily: '"Crimson Pro", serif',
    fontSize: 50,
    lineHeight: 60,
  },
  layout: {
    maxWidth: 980, // CANVAS_WIDTH (1080) - 100
    padding: 50,
  },
};

/**
 * Canvas-specific karaoke configuration
 */
export const CANVAS_KARAOKE_CONFIG: KaraokeConfig = {
  ...DEFAULT_KARAOKE_CONFIG,
  layout: {
    maxWidth: 980, // CANVAS_WIDTH (1080) - 100
    padding: 50,
  },
};

/**
 * Get karaoke configuration for a specific context
 */
export function getKaraokeConfig(context: 'canvas' | 'default' = 'default'): KaraokeConfig {
  return context === 'canvas' ? CANVAS_KARAOKE_CONFIG : DEFAULT_KARAOKE_CONFIG;
}
