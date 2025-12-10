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
    console.warn('Deepgram API key not found. Cannot extract transcript.');
    return null;
  }

  try {
    // Initialize Deepgram client
    const deepgram = createClient(apiKey);
    
    // Convert blob to buffer
    const audioBuffer = await blobToBuffer(audioBlob);
    
    // Normalize language code
    const normalizedLang = normalizeLanguageCode(languageCode);

    // Transcribe with Deepgram
    // Using Nova-3 model for best cost/performance ratio ($0.0043/min)
    const { result, error } = await deepgram.listen.prerecorded.transcribeFile(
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

    if (error) {
      console.error('Deepgram transcription error:', error);
      throw new Error(`Deepgram API error: ${error.message || JSON.stringify(error)}`);
    }

    if (!result || !result.results) {
      return null;
    }

    // Extract transcript and word timings
    const words: WordTiming[] = [];
    let fullTranscript = '';

    // Deepgram returns results in channels, then alternatives
    const channel = result.results.channels?.[0];
    if (!channel || !channel.alternatives || channel.alternatives.length === 0) {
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
        words.push({
          word: wordInfo.word || '',
          startTime: wordInfo.start || 0,
          endTime: wordInfo.end || 0,
          confidence: wordInfo.confidence || 1.0,
        });
      }
    }

    if (words.length === 0) {
      return null;
    }

    return {
      transcript: fullTranscript.trim(),
      wordTimings: words
    };
  } catch (error) {
    console.error('Error extracting word timings from audio:', error);
    return null;
  }
}
