import { WordTiming } from '@/types';

/**
 * Validation result for word timing operations
 */
export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings?: string[];
}

/**
 * Validation context for more detailed error reporting
 */
export interface ValidationContext {
  pageIndex?: number;
  wordIndex?: number;
  timingSource?: string;
  [key: string]: unknown;
}

/**
 * Validates a single word timing object
 * 
 * @param timing - Word timing to validate
 * @param index - Optional index for error reporting
 * @returns Validation result
 */
export function validateWordTiming(
  timing: WordTiming | null | undefined,
  index?: number
): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!timing) {
    errors.push(`Word timing ${index !== undefined ? `at index ${index}` : ''} is null or undefined`);
    return { valid: false, errors, warnings };
  }

  if (typeof timing !== 'object') {
    errors.push(`Word timing ${index !== undefined ? `at index ${index}` : ''} is not an object`);
    return { valid: false, errors, warnings };
  }

  // Validate word text
  if (!timing.word || typeof timing.word !== 'string' || timing.word.trim().length === 0) {
    errors.push(`Word ${index !== undefined ? `at index ${index}` : ''}: word text cannot be empty`);
  }

  // Validate startTime
  if (typeof timing.startTime !== 'number' || isNaN(timing.startTime)) {
    errors.push(`Word ${index !== undefined ? `at index ${index}` : ''} (${timing.word || 'unknown'}): startTime must be a number`);
  } else if (timing.startTime < 0) {
    errors.push(`Word ${index !== undefined ? `at index ${index}` : ''} (${timing.word || 'unknown'}): startTime cannot be negative`);
  }

  // Validate endTime
  if (typeof timing.endTime !== 'number' || isNaN(timing.endTime)) {
    errors.push(`Word ${index !== undefined ? `at index ${index}` : ''} (${timing.word || 'unknown'}): endTime must be a number`);
  } else if (typeof timing.startTime === 'number' && timing.endTime <= timing.startTime) {
    errors.push(`Word ${index !== undefined ? `at index ${index}` : ''} (${timing.word || 'unknown'}): endTime (${timing.endTime}) must be greater than startTime (${timing.startTime})`);
  }

  // Validate confidence if present
  if (timing.confidence !== undefined) {
    if (typeof timing.confidence !== 'number' || isNaN(timing.confidence)) {
      warnings.push(`Word ${index !== undefined ? `at index ${index}` : ''} (${timing.word || 'unknown'}): confidence should be a number`);
    } else if (timing.confidence < 0 || timing.confidence > 1) {
      warnings.push(`Word ${index !== undefined ? `at index ${index}` : ''} (${timing.word || 'unknown'}): confidence should be between 0 and 1`);
    }
  }

  // Warn about very short durations
  if (typeof timing.startTime === 'number' && typeof timing.endTime === 'number') {
    const duration = timing.endTime - timing.startTime;
    if (duration < 0.01) {
      warnings.push(`Word ${index !== undefined ? `at index ${index}` : ''} (${timing.word || 'unknown'}): very short duration (${duration.toFixed(3)}s)`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings: warnings.length > 0 ? warnings : undefined,
  };
}

/**
 * Validates an array of word timings
 * 
 * @param wordTimings - Array of word timings to validate
 * @param options - Validation options
 * @returns Validation result
 */
export function validateWordTimingArray(
  wordTimings: WordTiming[] | null | undefined,
  options: {
    allowEmpty?: boolean;
    checkOrder?: boolean;
    checkOverlaps?: boolean;
  } = {}
): ValidationResult {
  const { allowEmpty = false, checkOrder = true, checkOverlaps = true } = options;
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!wordTimings) {
    errors.push('Word timings array is null or undefined');
    return { valid: false, errors, warnings };
  }

  if (!Array.isArray(wordTimings)) {
    errors.push('Word timings is not an array');
    return { valid: false, errors, warnings };
  }

  if (wordTimings.length === 0) {
    if (!allowEmpty) {
      errors.push('Word timings array is empty');
    }
    return { valid: allowEmpty, errors, warnings };
  }

  // Validate each word timing
  for (let i = 0; i < wordTimings.length; i++) {
    const timing = wordTimings[i];
    const result = validateWordTiming(timing, i);
    
    if (!result.valid) {
      errors.push(...result.errors);
    }
    
    if (result.warnings) {
      warnings.push(...result.warnings);
    }
  }

  // Check ordering if enabled
  if (checkOrder && errors.length === 0) {
    for (let i = 1; i < wordTimings.length; i++) {
      const prev = wordTimings[i - 1];
      const curr = wordTimings[i];
      
      if (prev && curr && typeof prev.endTime === 'number' && typeof curr.startTime === 'number') {
        if (curr.startTime < prev.startTime) {
          errors.push(`Words ${i - 1} and ${i} are out of order: word ${i} starts before word ${i - 1}`);
        }
      }
    }
  }

  // Check overlaps if enabled
  if (checkOverlaps && errors.length === 0) {
    for (let i = 1; i < wordTimings.length; i++) {
      const prev = wordTimings[i - 1];
      const curr = wordTimings[i];
      
      if (prev && curr && typeof prev.endTime === 'number' && typeof curr.startTime === 'number') {
        // Allow small overlaps (up to 0.1s) as words can overlap in natural speech
        const overlap = prev.endTime - curr.startTime;
        if (overlap > 0.1) {
          warnings.push(`Words ${i - 1} (${prev.word}) and ${i} (${curr.word}) have significant overlap: ${overlap.toFixed(3)}s`);
        }
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings: warnings.length > 0 ? warnings : undefined,
  };
}

/**
 * Validates word timings with additional context
 * 
 * @param wordTimings - Array of word timings to validate
 * @param context - Additional context for validation
 * @returns Validation result with context
 */
export function validateWordTimingWithContext(
  wordTimings: WordTiming[] | null | undefined,
  context: ValidationContext = {}
): ValidationResult {
  const result = validateWordTimingArray(wordTimings, {
    allowEmpty: false,
    checkOrder: true,
    checkOverlaps: true,
  });

  // Add context to error messages if provided
  if (context.pageIndex !== undefined || context.wordIndex !== undefined || context.timingSource) {
    const contextPrefix = [
      context.timingSource ? `[${context.timingSource}]` : '',
      context.pageIndex !== undefined ? `Page ${context.pageIndex}` : '',
      context.wordIndex !== undefined ? `Word ${context.wordIndex}` : '',
    ]
      .filter(Boolean)
      .join(' ');

    if (contextPrefix) {
      result.errors = result.errors.map(err => `${contextPrefix}: ${err}`);
      if (result.warnings) {
        result.warnings = result.warnings.map(warn => `${contextPrefix}: ${warn}`);
      }
    }
  }

  return result;
}

/**
 * Type guard to check if word timings are valid
 * 
 * @param wordTimings - Word timings to check
 * @returns True if valid
 */
export function isValidWordTimingArray(
  wordTimings: WordTiming[] | null | undefined
): wordTimings is WordTiming[] {
  const result = validateWordTimingArray(wordTimings, { allowEmpty: false });
  return result.valid;
}

/**
 * Filters out invalid word timings from an array
 * 
 * @param wordTimings - Array of word timings to filter
 * @returns Array of valid word timings
 */
export function filterValidWordTimings(wordTimings: WordTiming[]): WordTiming[] {
  if (!wordTimings || !Array.isArray(wordTimings)) {
    return [];
  }

  return wordTimings.filter((timing, index) => {
    const result = validateWordTiming(timing, index);
    return result.valid;
  });
}
