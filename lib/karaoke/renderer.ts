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
    const { currentTime, x, y, maxWidth, lineHeight } = options;
    const config = options.config 
      ? { ...this.config, ...options.config }
      : this.config;

    // Calculate word states
    const wordsWithState = calculateWordStates(wordTimings, currentTime);

    // Calculate text layout
    const spaceWidth = this.ctx.measureText(' ').width;
    const lines = calculateTextLayout(wordsWithState, {
      maxWidth,
      spaceWidth,
      measureText: (text: string) => this.ctx.measureText(text).width
    });

    // Draw lines from bottom up
    const totalHeight = lines.length * lineHeight;
    let currentY = y - totalHeight + lineHeight;

    for (const line of lines) {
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
        const color = this.getColorForState(wordData.state, config);
        this.ctx.fillStyle = color;
        this.ctx.fillText(wordData.word, currentX, currentY);
        currentX += this.ctx.measureText(wordData.word).width + spaceWidth;
      }

      currentY += lineHeight;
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
