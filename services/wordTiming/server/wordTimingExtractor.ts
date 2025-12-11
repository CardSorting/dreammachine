'use server';

import { createClient } from '@deepgram/sdk';
import { AudioTranscriptionResult } from '../shared/types';
import { WordTiming } from '@/types';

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
 * Retry helper for transient failures
 */
async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  maxRetries: number = 2,
  baseDelay: number = 1000
): Promise<T> {
  let lastError: Error | null = null;
  
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      
      // Don't retry on certain errors (auth, invalid input, etc.)
      if (error instanceof Error) {
        const errorMessage = error.message.toLowerCase();
        if (
          errorMessage.includes('unauthorized') ||
          errorMessage.includes('invalid') ||
          errorMessage.includes('forbidden') ||
          errorMessage.includes('not found')
        ) {
          throw error; // Don't retry auth/validation errors
        }
      }
      
      // If this was the last attempt, throw the error
      if (attempt === maxRetries) {
        throw lastError;
      }
      
      // Exponential backoff: wait before retrying
      const delay = baseDelay * Math.pow(2, attempt);
      await new Promise(resolve => setTimeout(resolve, delay));
      
      console.warn(`Deepgram request failed, retrying (attempt ${attempt + 1}/${maxRetries})...`, {
        error: lastError.message,
        delay: `${delay}ms`
      });
    }
  }
  
  throw lastError || new Error('Retry failed');
}

/**
 * Extracts word-level timings and transcript from audio using Deepgram Speech-to-Text API.
 * This provides accurate word-level timestamps and the actual spoken words.
 * 
 * SERVER-ONLY: This function requires access to process.env and should never be called from client code.
 * 
 * @param audioBlob - The audio file as a Blob
 * @param languageCode - Language code (default: 'en-US')
 * @returns Transcript and word timings with absolute timestamps, or null if extraction fails
 */
export async function extractWordTimingsFromAudio(
  audioBlob: Blob,
  languageCode: string = 'en-US'
): Promise<AudioTranscriptionResult | null> {
  // Check if Deepgram API key is available
  const apiKey = process.env.DEEPGRAM_API_KEY;
  
  if (!apiKey) {
    console.warn('[Deepgram] API key not found in environment variables. Cannot extract transcript. Falling back to estimated timings.');
    return null;
  }

  // Validate API key format
  if (!validateApiKey(apiKey)) {
    console.warn('[Deepgram] API key format appears invalid. Key should be at least 20 characters. Falling back to estimated timings.');
    return null;
  }

  // Validate audio blob
  if (!audioBlob || audioBlob.size === 0) {
    console.warn('[Deepgram] Invalid audio blob: empty or null. Cannot extract transcript.');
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
        console.warn('[Deepgram] Failed to convert audio blob to buffer. Audio may be corrupted.');
        return null;
      }
    } catch (bufferError) {
      console.error('[Deepgram] Error converting audio blob to buffer:', bufferError);
      return null;
    }
    
    // Normalize language code
    const normalizedLang = normalizeLanguageCode(languageCode);

    console.log('[Deepgram] Starting transcription...', {
      audioSize: `${(audioBlob.size / 1024).toFixed(2)} KB`,
      language: normalizedLang,
      model: 'nova-3'
    });

    // Transcribe with Deepgram with retry logic
    // Using Nova-3 model for best cost/performance ratio ($0.0043/min)
    const { result, error } = await retryWithBackoff(async () => {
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
    });

    if (error) {
      console.error('[Deepgram] Transcription error:', {
        message: error.message,
        error: JSON.stringify(error, null, 2)
      });
      throw new Error(`Deepgram API error: ${error.message || JSON.stringify(error)}`);
    }

    if (!result || !result.results) {
      console.warn('[Deepgram] No results returned from API. Audio may be empty or unsupported format.');
      return null;
    }

    // Extract transcript and word timings
    const words: WordTiming[] = [];
    let fullTranscript = '';

    // Deepgram returns results in channels, then alternatives
    const channel = result.results.channels?.[0];
    if (!channel || !channel.alternatives || channel.alternatives.length === 0) {
      console.warn('[Deepgram] No channel or alternatives found in result. Audio may be silent or unsupported.');
      return null;
    }

    const alternative = channel.alternatives[0];
    
    // Get full transcript
    if (alternative.transcript) {
      fullTranscript = alternative.transcript;
    }

    // Extract word timings
    // Deepgram provides words array with start, end, word, and confidence
    if (alternative.words && alternative.words.length > 0) {
      for (const wordInfo of alternative.words) {
        // Validate word timing data
        if (!wordInfo.word || wordInfo.word.trim().length === 0) {
          continue; // Skip empty words
        }
        
        const startTime = wordInfo.start ?? 0;
        const endTime = wordInfo.end ?? 0;
        
        // Validate timing values
        if (endTime <= startTime) {
          console.warn(`[Deepgram] Invalid timing for word "${wordInfo.word}": endTime (${endTime}) <= startTime (${startTime}). Skipping.`);
          continue;
        }
        
        words.push({
          word: wordInfo.word.trim(),
          startTime: startTime,
          endTime: endTime,
          confidence: wordInfo.confidence ?? 1.0,
        });
      }
    }

    if (words.length === 0) {
      console.warn('[Deepgram] No word timings extracted. Audio may be empty or contain no speech.');
      return null;
    }

    // Log successful extraction
    console.log('[Deepgram] Transcription successful:', {
      wordCount: words.length,
      transcriptLength: fullTranscript.length,
      duration: words.length > 0 ? `${words[words.length - 1].endTime.toFixed(2)}s` : '0s',
      firstWord: words[0]?.word,
      lastWord: words[words.length - 1]?.word
    });

    return {
      transcript: fullTranscript.trim(),
      wordTimings: words
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    const errorDetails = error instanceof Error ? error.stack : undefined;
    
    console.error('[Deepgram] Error extracting word timings from audio:', {
      message: errorMessage,
      details: errorDetails,
      audioSize: `${(audioBlob.size / 1024).toFixed(2)} KB`
    });
    
    return null;
  }
}
