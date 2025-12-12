/**
 * Deepgram API Service
 * Pure Deepgram API interaction - no retry, timeout, or abort handling
 * These are handled by BullMQ queue system
 */

import { createClient } from '@deepgram/sdk';
import { logger } from '../shared/logger';

/**
 * Deepgram transcription options
 */
export interface DeepgramOptions {
  model?: string;
  language?: string;
  punctuate?: boolean;
  diarize?: boolean;
  utterances?: boolean;
  smart_format?: boolean;
}

/**
 * Validates Deepgram API key format
 */
function validateApiKey(apiKey: string): boolean {
  if (!apiKey || typeof apiKey !== 'string' || apiKey.trim().length === 0) {
    return false;
  }
  return apiKey.trim().length >= 20;
}

/**
 * Normalizes language code format (en-US)
 */
function normalizeLanguageCode(languageCode: string): string {
  const normalized = languageCode.toLowerCase();
  if (normalized === 'en' || normalized === 'en-us') {
    return 'en-US';
  }
  return languageCode;
}

/**
 * Transcribes audio using Deepgram API
 * Pure function - throws errors instead of returning null
 * Retry/timeout/abort handling is done by BullMQ
 * 
 * @param audioBuffer - Audio file as Buffer
 * @param languageCode - Language code (default: 'en-US')
 * @param options - Additional Deepgram options
 * @returns Deepgram API response
 * @throws Error if transcription fails
 */
export async function transcribeAudio(
  audioBuffer: Buffer,
  languageCode: string = 'en-US',
  options: DeepgramOptions = {}
): Promise<any> {
  const apiKey = process.env.DEEPGRAM_API_KEY;
  
  if (!apiKey) {
    throw new Error('DEEPGRAM_API_KEY not found in environment variables');
  }

  if (!validateApiKey(apiKey)) {
    throw new Error('Invalid DEEPGRAM_API_KEY format');
  }

  if (!audioBuffer || audioBuffer.length === 0) {
    throw new Error('Invalid audio buffer: empty or null');
  }

  const MAX_AUDIO_SIZE_BYTES = 100 * 1024 * 1024; // 100 MB
  if (audioBuffer.length > MAX_AUDIO_SIZE_BYTES) {
    throw new Error(
      `Audio file too large: ${(audioBuffer.length / (1024 * 1024)).toFixed(2)} MB. Maximum allowed: ${MAX_AUDIO_SIZE_BYTES / (1024 * 1024)} MB.`
    );
  }

  const deepgram = createClient(apiKey);
  const normalizedLang = normalizeLanguageCode(languageCode);

  logger.info('Starting Deepgram transcription...', {
    audioSize: `${(audioBuffer.length / 1024).toFixed(2)} KB`,
    language: normalizedLang,
    model: options.model || 'nova-3',
  });

  const response = await deepgram.listen.prerecorded.transcribeFile(
    audioBuffer,
    {
      model: options.model || 'nova-3',
      language: normalizedLang,
      punctuate: options.punctuate ?? true,
      diarize: options.diarize ?? false,
      utterances: options.utterances ?? false,
      smart_format: options.smart_format ?? true,
    }
  );

  if (!response || !response.result) {
    throw new Error('No result returned from Deepgram API');
  }

  return response;
}

