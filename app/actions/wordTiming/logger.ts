import { LOG_PREFIX } from './constants';

/**
 * Logging context for structured logging
 */
interface LogContext {
  [key: string]: unknown;
}

/**
 * Structured logger for word timing operations
 * Provides consistent logging format with context
 */
class WordTimingLogger {
  private prefix: string;

  constructor(prefix: string = LOG_PREFIX) {
    this.prefix = prefix;
  }

  /**
   * Log informational message with context
   */
  info(message: string, context?: LogContext): void {
    if (context) {
      console.log(`${this.prefix} ${message}`, context);
    } else {
      console.log(`${this.prefix} ${message}`);
    }
  }

  /**
   * Log warning message with context
   */
  warn(message: string, context?: LogContext): void {
    if (context) {
      console.warn(`${this.prefix} ${message}`, context);
    } else {
      console.warn(`${this.prefix} ${message}`);
    }
  }

  /**
   * Log error message with context
   */
  error(message: string, context?: LogContext): void {
    if (context) {
      console.error(`${this.prefix} ${message}`, context);
    } else {
      console.error(`${this.prefix} ${message}`);
    }
  }

  /**
   * Log debug message with context (only in development)
   */
  debug(message: string, context?: LogContext): void {
    if (process.env.NODE_ENV === 'development') {
      if (context) {
        console.debug(`${this.prefix} ${message}`, context);
      } else {
        console.debug(`${this.prefix} ${message}`);
      }
    }
  }
}

/**
 * Singleton logger instance
 */
export const logger = new WordTimingLogger();

/**
 * Helper functions for common logging patterns
 */
export const logHelpers = {
  /**
   * Log audio extraction start
   */
  logExtractionStart: (audioSize: number, languageCode: string) => {
    logger.info('Starting transcript extraction and splitting...', {
      audioSize: `${(audioSize / 1024).toFixed(2)} KB`,
      languageCode,
    });
  },

  /**
   * Log extraction with story context
   */
  logExtractionWithStory: (audioSize: number, pageCount: number, audioDuration: number, languageCode: string) => {
    logger.info('Starting transcript extraction and splitting...', {
      audioSize: `${(audioSize / 1024).toFixed(2)} KB`,
      pageCount,
      audioDuration: `${audioDuration.toFixed(2)}s`,
      languageCode,
    });
  },

  /**
   * Log successful transcript extraction
   */
  logExtractionSuccess: (totalWords: number, transcriptLength: number) => {
    logger.info('Extracted transcript, splitting by pages...', {
      totalWords,
      transcriptLength,
    });
  },

  /**
   * Log splitting completion
   */
  logSplittingComplete: (totalPages: number, pagesWithWords: number, totalWordsInSegments: number, originalWordCount: number) => {
    logger.info('Splitting complete:', {
      totalPages,
      pagesWithWords,
      totalWordsInSegments,
      originalWordCount,
    });
  },

  /**
   * Log page segment details
   */
  logPageSegment: (pageIndex: number, wordCount: number, transcriptLength: number, timeRange: string) => {
    logger.info(`Page ${pageIndex} segment:`, {
      wordCount,
      transcriptLength,
      timeRange,
    });
  },
};
