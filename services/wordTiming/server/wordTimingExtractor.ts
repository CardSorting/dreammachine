'use server';

import { AudioTranscriptionResult } from '../shared/types';
import { WordTiming } from '@/types';

/**
 * Server-only word timing extraction using Google Cloud Speech-to-Text API
 * This file should NEVER be imported in client-side code
 */

/**
 * Determines audio encoding from blob type
 */
function getAudioEncoding(audioBlob: Blob): { encoding: string; sampleRateHertz: number } {
  if (audioBlob.type.includes('webm') || audioBlob.type.includes('opus')) {
    return { encoding: 'WEBM_OPUS', sampleRateHertz: 48000 };
  } else if (audioBlob.type.includes('mp4') || audioBlob.type.includes('m4a')) {
    return { encoding: 'MP3', sampleRateHertz: 44100 };
  }
  return { encoding: 'LINEAR16', sampleRateHertz: 16000 };
}

/**
 * Converts audio blob to base64 string (server-side only)
 */
function blobToBase64(audioBlob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        // Remove data URL prefix if present
        const base64 = reader.result.split(',')[1] || reader.result;
        resolve(base64);
      } else if (reader.result instanceof ArrayBuffer) {
        // Use Buffer in Node.js environment
        if (typeof Buffer !== 'undefined') {
          resolve(Buffer.from(reader.result).toString('base64'));
        } else {
          reject(new Error('Buffer not available in this environment'));
        }
      } else {
        reject(new Error('Failed to convert blob to base64'));
      }
    };
    reader.onerror = reject;
    reader.readAsDataURL(audioBlob);
  });
}

/**
 * Extracts word-level timings and transcript from audio using Google Cloud Speech-to-Text API.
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
  // Check if Google Cloud Speech-to-Text API key is available
  const apiKey = process.env.GOOGLE_CLOUD_SPEECH_API_KEY;
  
  if (!apiKey) {
    console.warn('Google Cloud Speech-to-Text API key not found. Cannot extract transcript.');
    return null;
  }

  try {
    // Convert blob to base64
    const base64Audio = await blobToBase64(audioBlob);
    
    // Determine audio encoding from blob type
    const { encoding, sampleRateHertz } = getAudioEncoding(audioBlob);

    // Call Google Cloud Speech-to-Text API
    const response = await fetch(
      `https://speech.googleapis.com/v1/speech:recognize?key=${apiKey}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          config: {
            encoding,
            sampleRateHertz,
            languageCode,
            enableWordTimeOffsets: true,
            enableAutomaticPunctuation: true,
          },
          audio: {
            content: base64Audio,
          },
        }),
      }
    );

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Speech-to-Text API error: ${error}`);
    }

    const data = await response.json();
    
    if (!data.results || data.results.length === 0) {
      return null;
    }

    // Extract transcript and word timings from the first alternative
    const words: WordTiming[] = [];
    let fullTranscript = '';

    for (const result of data.results) {
      if (result.alternatives && result.alternatives[0]) {
        const alternative = result.alternatives[0];
        
        // Get full transcript
        if (alternative.transcript) {
          fullTranscript += alternative.transcript + ' ';
        }

        // Extract word timings
        if (alternative.words) {
          for (const wordInfo of alternative.words) {
            words.push({
              word: wordInfo.word,
              startTime: parseFloat(wordInfo.startTime.seconds || 0) + 
                        parseFloat(wordInfo.startTime.nanos || 0) / 1e9,
              endTime: parseFloat(wordInfo.endTime.seconds || 0) + 
                      parseFloat(wordInfo.endTime.nanos || 0) / 1e9,
              confidence: wordInfo.confidence || 1.0,
            });
          }
        }
      }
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
