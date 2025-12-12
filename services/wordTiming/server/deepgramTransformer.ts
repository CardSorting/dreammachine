/**
 * Deepgram Response Transformer
 * Transforms Deepgram API response to AudioTranscriptionResult
 * Handles confidence thresholds and validation
 */

import { AudioTranscriptionResult } from '../shared/types';
import { WordTiming } from '@/types';
import { logger } from '../shared/logger';
import { validateWordTiming } from '../shared/validation';

const LOW_CONFIDENCE_THRESHOLD = 0.5;

/**
 * Transforms Deepgram API response to AudioTranscriptionResult
 * 
 * @param deepgramResponse - Raw Deepgram API response
 * @returns AudioTranscriptionResult with transcript and word timings
 * @throws Error if response is invalid or contains no data
 */
export function transformDeepgramResponse(
  deepgramResponse: any
): AudioTranscriptionResult {
  // Handle both 'result' (new SDK) and 'results' (legacy) for compatibility
  const results = deepgramResponse?.result || deepgramResponse?.results;
  
  if (!deepgramResponse || !results) {
    throw new Error('Invalid Deepgram response: missing result/results');
  }

  const channel = results.channels?.[0];
  if (!channel || !channel.alternatives || channel.alternatives.length === 0) {
    throw new Error('No channel or alternatives found in Deepgram response');
  }

  const alternative = channel.alternatives[0];
  const fullTranscript = alternative.transcript || '';
  
  const words: WordTiming[] = [];
  let lowConfidenceCount = 0;

  if (alternative.words && alternative.words.length > 0) {
    for (const wordInfo of alternative.words) {
      if (!wordInfo.word || wordInfo.word.trim().length === 0) {
        continue;
      }

      const startTime = wordInfo.start ?? 0;
      const endTime = wordInfo.end ?? 0;
      const confidence = wordInfo.confidence ?? 1.0;

      if (confidence < LOW_CONFIDENCE_THRESHOLD) {
        lowConfidenceCount++;
      }

      const wordTiming: WordTiming = {
        word: wordInfo.word.trim(),
        startTime: startTime,
        endTime: endTime,
        confidence: confidence,
      };

      const validation = validateWordTiming(wordTiming);
      if (!validation.valid) {
        logger.warn(`Invalid timing for word "${wordInfo.word}": ${validation.errors.join(', ')}. Skipping.`);
        continue;
      }

      words.push(wordTiming);
    }
  }

  if (words.length === 0) {
    throw new Error('No word timings extracted from Deepgram response');
  }

  if (lowConfidenceCount > 0) {
    logger.warn(`Found ${lowConfidenceCount} words with low confidence (<${LOW_CONFIDENCE_THRESHOLD})`);
  }

  // Validate transcript consistency
  const wordsFromTimings = words.map(w => w.word).join(' ').toLowerCase().trim();
  const transcriptNormalized = fullTranscript.toLowerCase().trim();
  const transcriptWords = transcriptNormalized.split(/\s+/).filter((w: string) => w.length > 0);
  const timingWords = wordsFromTimings.split(/\s+/).filter(w => w.length > 0);

  if (transcriptWords.length > 0 && timingWords.length > 0) {
    const wordCountDiff = Math.abs(transcriptWords.length - timingWords.length);
    const maxExpectedDiff = Math.max(1, Math.floor(timingWords.length * 0.1));

    if (wordCountDiff > maxExpectedDiff) {
      logger.warn('Transcript word count differs significantly from word timings:', {
        transcriptWords: transcriptWords.length,
        timingWords: timingWords.length,
        difference: wordCountDiff,
      });
    }
  }

  logger.info('Deepgram transcription transformed successfully:', {
    wordCount: words.length,
    transcriptLength: fullTranscript.length,
    duration: words.length > 0 ? `${words[words.length - 1].endTime.toFixed(2)}s` : '0s',
      averageConfidence: words.length > 0
      ? (words.reduce((sum, w: WordTiming) => sum + (w.confidence ?? 1.0), 0) / words.length).toFixed(2)
      : undefined,
  });

  return {
    transcript: fullTranscript.trim(),
    wordTimings: words,
  };
}

