import { WordTiming } from '@/types';
import { KaraokeRenderOptions, WordState } from './types';
import { DEFAULT_KARAOKE_CONFIG, KaraokeConfig } from './config';
import { calculateWordStates } from './wordStateCalculator';
import { calculateTextLayout, calculateLineWidth } from './textLayout';

/**
 * Abstract karaoke renderer interface
 * Allows different implementations (Canvas, DOM, React, etc.)
 */
export interface KaraokeRenderer {
  render(
    wordTimings: WordTiming[],
    options: KaraokeRenderOptions
  ): void;
}

/**
 * Canvas-based karaoke renderer
 */
export class CanvasKaraokeRenderer implements KaraokeRenderer {
  private ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
  private config: KaraokeConfig;

  constructor(
    ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
    config: KaraokeConfig = DEFAULT_KARAOKE_CONFIG
  ) {
    this.ctx = ctx;
    this.config = config;
  }

  render(wordTimings: WordTiming[], options: KaraokeRenderOptions): void {
    // Validate input
    if (!wordTimings || wordTimings.length === 0) {
      console.warn('[KaraokeRenderer] No word timings provided, skipping render');
      return;
    }

    const { currentTime, x, y, maxWidth, lineHeight } = options;
    const config = options.config 
      ? { ...this.config, ...options.config }
      : this.config;

    // Validate options
    if (typeof currentTime !== 'number' || currentTime < 0) {
      console.warn('[KaraokeRenderer] Invalid currentTime:', currentTime);
      return;
    }

    // Ensure font is set before any text operations
    // Use fallback font stack for better compatibility with OffscreenCanvas
    const fontFamily = config.typography.fontFamily || '"Crimson Pro", serif';
    const fallbackFont = `${config.typography.fontSize}px ${fontFamily}, "Times New Roman", serif`;
    this.ctx.font = fallbackFont;
    this.ctx.textAlign = 'left';
    this.ctx.textBaseline = 'alphabetic';

    // Calculate word states
    const wordsWithState = calculateWordStates(wordTimings, currentTime);
    
    if (wordsWithState.length === 0) {
      console.warn('[KaraokeRenderer] No valid words after state calculation');
      return;
    }

    // Debug: Log word states for first render (when time is near 0)
    const isFirstRender = currentTime < 0.1;
    if (isFirstRender) {
      const stateCounts = {
        completed: wordsWithState.filter(w => w.state === WordState.COMPLETED).length,
        current: wordsWithState.filter(w => w.state === WordState.CURRENT).length,
        upcoming: wordsWithState.filter(w => w.state === WordState.UPCOMING).length
      };
      console.log('[KaraokeRenderer] Word states:', {
        totalWords: wordsWithState.length,
        currentTime,
        stateCounts,
        currentWord: wordsWithState.find(w => w.state === WordState.CURRENT)?.word || 'none'
      });
    }

    // Calculate text layout
    const spaceWidth = this.ctx.measureText(' ').width;
    const lines = calculateTextLayout(wordsWithState, {
      maxWidth,
      spaceWidth,
      measureText: (text: string) => this.ctx.measureText(text).width
    });

    // Validate layout parameters
    if (lines.length === 0) {
      console.warn('[KaraokeRenderer] No lines to render after layout calculation');
      return;
    }

    if (maxWidth <= 0 || lineHeight <= 0) {
      console.warn('[KaraokeRenderer] Invalid layout parameters:', { maxWidth, lineHeight });
      return;
    }

    // Draw lines from bottom up
    const totalHeight = lines.length * lineHeight;
    let currentY = y - totalHeight + lineHeight;

    let wordsRendered = 0;
    for (const line of lines) {
      if (!line || line.length === 0) {
        continue; // Skip empty lines
      }

      // Calculate total line width for centering
      const totalLineWidth = calculateLineWidth(
        line,
        (text: string) => this.ctx.measureText(text).width,
        spaceWidth
      );

      // Start from center, offset by half the line width
      let currentX = x - totalLineWidth / 2;

      // Draw each word with its color based on state
      for (const wordData of line) {
        if (!wordData.word || wordData.word.trim().length === 0) {
          continue; // Skip empty words
        }
        const color = this.getColorForState(wordData.state, config);
        this.ctx.fillStyle = color;
        this.ctx.fillText(wordData.word, currentX, currentY);
        currentX += this.ctx.measureText(wordData.word).width + spaceWidth;
        wordsRendered++;
      }

      currentY += lineHeight;
    }

    // Debug: Log rendering success
    if (isFirstRender) {
      console.log('[KaraokeRenderer] Rendered successfully:', {
        wordsRendered,
        linesRendered: lines.length,
        totalWords: wordsWithState.length
      });
    }
  }

  /**
   * Gets color for a word state
   */
  private getColorForState(state: WordState, config: KaraokeConfig): string {
    switch (state) {
      case WordState.COMPLETED:
        return config.colors.completed;
      case WordState.CURRENT:
        return config.colors.current;
      case WordState.UPCOMING:
        return config.colors.upcoming;
      default:
        return config.colors.upcoming;
    }
  }
}

/**
 * Factory function to create a canvas karaoke renderer
 */
export function createCanvasKaraokeRenderer(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  config?: KaraokeConfig
): CanvasKaraokeRenderer {
  return new CanvasKaraokeRenderer(ctx, config);
}
