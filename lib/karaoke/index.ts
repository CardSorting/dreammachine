/**
 * Karaoke Rendering - Main Entry Point
 * 
 * This module provides karaoke-style text rendering functionality.
 */

// Configuration
export { 
  DEFAULT_KARAOKE_CONFIG, 
  CANVAS_KARAOKE_CONFIG,
  getKaraokeConfig,
  type KaraokeConfig
} from './config';

// Types
export {
  WordState,
  type WordWithState,
  type KaraokeLine,
  type KaraokeRenderOptions,
  type TimingSource,
  type WordTimingResult
} from './types';

// Renderer
export {
  createCanvasKaraokeRenderer,
  type KaraokeRenderer,
  CanvasKaraokeRenderer
} from './renderer';

// Utilities
export {
  findCurrentWordIndex,
  getWordState,
  calculateWordStates
} from './wordStateCalculator';

export {
  calculateTextLayout,
  calculateLineWidth,
  type TextLayoutOptions
} from './textLayout';
