'use server';

import { createClient } from '@deepgram/sdk';
import { AudioTranscriptionResult } from '../shared/types';
import { WordTiming } from '@/types';
import { retryWithBackoff } from '../shared/retry';
import { logger } from '../shared/logger';
import { validateWordTiming } from '../shared/validation';

/**
 * Server-only word timing extraction using Deepgram Speech-to-Text API
 * This file should NEVER be imported in client-side code
 * 
 * Deepgram provides cost-effective, modern speech-to-text with word-level timestamps
 * Pricing: $0.0043/min (Nova-3 model) vs Google Cloud's outdated pricing
 */

/**
 * Converts audio blob to Buffer for Deepgram API
 */
async function blobToBuffer(audioBlob: Blob): Promise<Buffer> {
  const arrayBuffer = await audioBlob.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

/**
 * Converts Deepgram language code format (en-US) to Deepgram's format
 * Deepgram uses 'en-US' format directly, but we normalize it
 */
function normalizeLanguageCode(languageCode: string): string {
  // Deepgram supports codes like 'en-US', 'en', etc.
  // Map common variations if needed
  const normalized = languageCode.toLowerCase();
  if (normalized === 'en' || normalized === 'en-us') {
    return 'en-US';
  }
  return languageCode;
}

/**
 * Validates Deepgram API key format
 * Deepgram API keys typically start with specific prefixes
 */
function validateApiKey(apiKey: string): boolean {
  if (!apiKey || typeof apiKey !== 'string' || apiKey.trim().length === 0) {
    return false;
  }
  // Deepgram API keys are typically long strings
  // Basic validation: should be at least 20 characters
  return apiKey.trim().length >= 20;
}


/**
 * Default timeout for Deepgram API calls (in milliseconds)
 * Based on audio size: ~1 minute per MB, minimum 30s, maximum 5 minutes
 */
function calculateTimeout(audioSizeBytes: number): number {
  const sizeMB = audioSizeBytes / (1024 * 1024);
  const baseTimeout = 30000; // 30 seconds minimum
  const perMBTimeout = 60000; // 1 minute per MB
  const maxTimeout = 300000; // 5 minutes maximum
  
  const calculatedTimeout = baseTimeout + (sizeMB * perMBTimeout);
  return Math.min(Math.max(calculatedTimeout, baseTimeout), maxTimeout);
}

/**
 * Maximum audio size we'll attempt to transcribe (100 MB)
 * Larger files may cause timeouts or API errors
 */
const MAX_AUDIO_SIZE_BYTES = 100 * 1024 * 1024; // 100 MB

/**
 * Creates a timeout promise that rejects after specified milliseconds
 */
function createTimeoutPromise(timeoutMs: number): Promise<never> {
  return new Promise((_, reject) => {
    setTimeout(() => {
      reject(new Error(`Deepgram transcription timed out after ${timeoutMs}ms`));
    }, timeoutMs);
  });
}

/**
 * Extracts word-level timings and transcript from audio using Deepgram Speech-to-Text API.
 * This provides accurate word-level timestamps and the actual spoken words.
 * 
 * SERVER-ONLY: This function requires access to process.env and should never be called from client code.
 * 
 * @param audioBlob - The audio file as a Blob
 * @param languageCode - Language code (default: 'en-US')
 * @param abortSignal - Optional abort signal to cancel the operation
 * @returns Transcript and word timings with absolute timestamps, or null if extraction fails
 */
export async function extractWordTimingsFromAudio(
  audioBlob: Blob,
  languageCode: string = 'en-US',
  abortSignal?: AbortSignal
): Promise<AudioTranscriptionResult | null> {
  // Check if Deepgram API key is available
  const apiKey = process.env.DEEPGRAM_API_KEY;
  
  if (!apiKey) {
    logger.warn('API key not found in environment variables. Cannot extract transcript. Falling back to estimated timings.');
    return null;
  }

  // Validate API key format
  if (!validateApiKey(apiKey)) {
    logger.warn('API key format appears invalid. Key should be at least 20 characters. Falling back to estimated timings.');
    return null;
  }

  // Validate audio blob
  if (!audioBlob || audioBlob.size === 0) {
    logger.warn('Invalid audio blob: empty or null. Cannot extract transcript.');
    return null;
  }

  // Check if operation was aborted
  if (abortSignal?.aborted) {
    logger.warn('Operation aborted before transcription started.');
    return null;
  }

  // Validate audio size - reject files that are too large
  if (audioBlob.size > MAX_AUDIO_SIZE_BYTES) {
    logger.warn(`Audio file too large: ${(audioBlob.size / (1024 * 1024)).toFixed(2)} MB. Maximum allowed: ${MAX_AUDIO_SIZE_BYTES / (1024 * 1024)} MB.`);
    return null;
  }

  try {
    // Initialize Deepgram client
    const deepgram = createClient(apiKey);
    
    // Convert blob to buffer
    let audioBuffer: Buffer;
    try {
      audioBuffer = await blobToBuffer(audioBlob);
      if (!audioBuffer || audioBuffer.length === 0) {
        logger.warn('Failed to convert audio blob to buffer. Audio may be corrupted.');
        return null;
      }
    } catch (bufferError) {
      logger.error('Error converting audio blob to buffer:', { error: bufferError });
      return null;
    }
    
    // Normalize language code
    const normalizedLang = normalizeLanguageCode(languageCode);

    // Calculate timeout based on audio size
    const timeoutMs = calculateTimeout(audioBlob.size);
    
    logger.info('Starting transcription...', {
      audioSize: `${(audioBlob.size / 1024).toFixed(2)} KB`,
      language: normalizedLang,
      model: 'nova-3',
      timeout: `${(timeoutMs / 1000).toFixed(0)}s`
    });

    // Transcribe with Deepgram with retry logic and timeout
    // Using Nova-3 model for best cost/performance ratio ($0.0043/min)
    let result: any = null;
    let error: any = null;
    
    try {
      // Create a promise that wraps the Deepgram call with timeout and abort support
      const transcriptionPromise = (async () => {
        // Check abort signal before starting
        if (abortSignal?.aborted) {
          throw new Error('Operation aborted');
        }

        // Use retryWithBackoff but wrap it to handle the result/error pattern
        const retryPromise = retryWithBackoff(
          async () => {
            // Check abort signal before each attempt
            if (abortSignal?.aborted) {
              throw new Error('Operation aborted');
            }

            const response = await deepgram.listen.prerecorded.transcribeFile(
              audioBuffer,
              {
                model: 'nova-3', // Latest model with best cost/performance ratio ($0.0043/min)
                language: normalizedLang,
                punctuate: true,
                diarize: false,
                utterances: false, // We want word-level, not utterance-level
                smart_format: true,
                // Enable word timestamps (default behavior in Deepgram)
              }
            );
            return response;
          },
          {
            maxRetries: 2,
            baseDelay: 1000,
            shouldRetry: (err: Error) => {
              // Don't retry on abort or timeout
              if (err.message.includes('aborted') || err.message.includes('timeout')) {
                return false;
              }
              // Retry on network errors, rate limits, and server errors
              const errorMsg = err.message.toLowerCase();
              return errorMsg.includes('network') || 
                     errorMsg.includes('rate limit') || 
                     errorMsg.includes('server error') ||
                     errorMsg.includes('econnreset') ||
                     errorMsg.includes('etimedout');
            },
            onRetry: (attempt, err, delay) => {
              logger.warn(`Deepgram request failed, retrying (attempt ${attempt}/2)...`, {
                error: err.message,
                delay: `${delay}ms`
              });
            },
          }
        );

        // Race against timeout
        return await Promise.race([
          retryPromise,
          createTimeoutPromise(timeoutMs)
        ]);
      })();

      result = await transcriptionPromise;
    } catch (err: any) {
      error = err;
      
      // Check if it was a timeout
      if (err.message && err.message.includes('timeout')) {
        logger.error('Deepgram transcription timed out:', {
          timeout: `${(timeoutMs / 1000).toFixed(0)}s`,
          audioSize: `${(audioBlob.size / 1024).toFixed(2)} KB`
        });
      } else if (err.message && err.message.includes('aborted')) {
        logger.warn('Deepgram transcription was aborted');
      } else {
        logger.error('Deepgram transcription error:', {
          message: err.message,
          error: JSON.stringify(err, null, 2)
        });
      }
    }

    // Check if operation was aborted during execution
    if (abortSignal?.aborted) {
      logger.warn('Operation aborted during transcription.');
      return null;
    }

    if (error) {
      // Don't throw - return null to allow graceful fallback
      // The error has already been logged above
      return null;
    }

    if (!result || !result.results) {
      logger.warn('No results returned from API. Audio may be empty or unsupported format.');
      return null;
    }

    // Extract transcript and word timings
    const words: WordTiming[] = [];
    let fullTranscript = '';

    // Deepgram returns results in channels, then alternatives
    const channel = result.results.channels?.[0];
    if (!channel || !channel.alternatives || channel.alternatives.length === 0) {
      logger.warn('No channel or alternatives found in result. Audio may be silent or unsupported.');
      return null;
    }

    const alternative = channel.alternatives[0];
    
    // Get full transcript
    if (alternative.transcript) {
      fullTranscript = alternative.transcript;
    }

    // Extract word timings
    // Deepgram provides words array with start, end, word, and confidence
    const LOW_CONFIDENCE_THRESHOLD = 0.5; // Log words with confidence below this
    let lowConfidenceCount = 0;
    
    if (alternative.words && alternative.words.length > 0) {
      for (const wordInfo of alternative.words) {
        // Validate word timing data
        if (!wordInfo.word || wordInfo.word.trim().length === 0) {
          continue; // Skip empty words
        }
        
        const startTime = wordInfo.start ?? 0;
        const endTime = wordInfo.end ?? 0;
        const confidence = wordInfo.confidence ?? 1.0;
        
        // Track low-confidence words for logging
        if (confidence < LOW_CONFIDENCE_THRESHOLD) {
          lowConfidenceCount++;
        }
        
        // Create word timing object
        const wordTiming: WordTiming = {
          word: wordInfo.word.trim(),
          startTime: startTime,
          endTime: endTime,
          confidence: confidence,
        };
        
        // Validate timing values using shared validation
        const validation = validateWordTiming(wordTiming);
        if (!validation.valid) {
          logger.warn(`Invalid timing for word "${wordInfo.word}": ${validation.errors.join(', ')}. Skipping.`);
          continue;
        }
        
        words.push(wordTiming);
      }
      
      // Log low-confidence words if any
      if (lowConfidenceCount > 0) {
        logger.warn(`Found ${lowConfidenceCount} words with low confidence (<${LOW_CONFIDENCE_THRESHOLD})`);
      }
    }

    if (words.length === 0) {
      logger.warn('No word timings extracted. Audio may be empty or contain no speech.');
      return null;
    }

    // Validate transcript consistency: ensure transcript matches word timings
    // Deepgram's transcript may have punctuation/capitalization, so we compare normalized versions
    const wordsFromTimings = words.map(w => w.word).join(' ').toLowerCase().trim();
    const transcriptNormalized = fullTranscript.toLowerCase().trim();
    
    // Check if transcript is reasonably consistent with word timings
    // Allow some differences due to punctuation, capitalization, etc.
    const transcriptWords = transcriptNormalized.split(/\s+/).filter(w => w.length > 0);
    const timingWords = wordsFromTimings.split(/\s+/).filter(w => w.length > 0);
    
    if (transcriptWords.length > 0 && timingWords.length > 0) {
      const wordCountDiff = Math.abs(transcriptWords.length - timingWords.length);
      const maxExpectedDiff = Math.max(1, Math.floor(timingWords.length * 0.1)); // Allow 10% difference
      
      if (wordCountDiff > maxExpectedDiff) {
        logger.warn('Transcript word count differs significantly from word timings:', {
          transcriptWords: transcriptWords.length,
          timingWords: timingWords.length,
          difference: wordCountDiff
        });
      }
    }

    // Log successful extraction
    logger.info('Transcription successful:', {
      wordCount: words.length,
      transcriptLength: fullTranscript.length,
      duration: words.length > 0 ? `${words[words.length - 1].endTime.toFixed(2)}s` : '0s',
      firstWord: words[0]?.word,
      lastWord: words[words.length - 1]?.word,
      lowConfidenceWords: lowConfidenceCount > 0 ? lowConfidenceCount : undefined,
      averageConfidence: words.length > 0 
        ? (words.reduce((sum, w) => sum + (w.confidence ?? 1.0), 0) / words.length).toFixed(2)
        : undefined
    });

    return {
      transcript: fullTranscript.trim(),
      wordTimings: words
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    const errorDetails = error instanceof Error ? error.stack : undefined;
    
    logger.error('Error extracting word timings from audio:', {
      message: errorMessage,
      details: errorDetails,
      audioSize: `${(audioBlob.size / 1024).toFixed(2)} KB`
    });
    
    return null;
  }
}
