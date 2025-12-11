'use server';

import { getErrorMessage } from '@/lib/supabase/errors';
import { extractWordTimingsFromAudio } from '@/services/wordTiming/server/wordTimingExtractor';
import { splitTranscriptByPages } from '@/services/wordTiming/shared/wordTimingUtils';
import { estimateWordTimings } from '@/services/wordTiming/client/wordTimingClient';
import { StoryPage, Story } from '@/types';

/**
 * Extract word-level timings and transcript from audio file
 * 
 * @param audioBlob - Audio file as Blob (will be converted from base64 or File)
 * @param languageCode - Language code for speech recognition (default: 'en-US')
 * @returns Transcript, word timings array, or error
 */
export async function extractWordTimingsAction(
  audioBlob: Blob,
  languageCode: string = 'en-US'
): Promise<{ 
  success: boolean; 
  transcript: string | null;
  wordTimings: Array<{ word: string; startTime: number; endTime: number; confidence?: number }> | null;
  error: string | null 
}> {
  try {
    const result = await extractWordTimingsFromAudio(audioBlob, languageCode);
    
    if (!result || result.wordTimings.length === 0) {
      return { 
        success: false, 
        transcript: null,
        wordTimings: null, 
        error: 'No word timings extracted. Audio may be empty or unsupported format. Deepgram API key may be missing.' 
      };
    }

    return { 
      success: true, 
      transcript: result.transcript,
      wordTimings: result.wordTimings.map(wt => ({
        word: wt.word,
        startTime: wt.startTime,
        endTime: wt.endTime,
        confidence: wt.confidence
      })), 
      error: null 
    };
  } catch (error: unknown) {
    return { 
      success: false, 
      transcript: null,
      wordTimings: null, 
      error: getErrorMessage(error) 
    };
  }
}

/**
 * Extract and split transcript by story pages
 * 
 * @param audioBlob - Audio file as Blob
 * @param story - Story with pages and timing information
 * @param audioDuration - Total audio duration in seconds
 * @param languageCode - Language code for speech recognition (default: 'en-US')
 * @returns Pages with transcript and word timings, or error
 */
export async function extractAndSplitTranscriptAction(
  audioBlob: Blob,
  story: Story,
  audioDuration: number,
  languageCode: string = 'en-US'
): Promise<{
  success: boolean;
  pages: Array<{ transcript: string; wordTimings: Array<{ word: string; startTime: number; endTime: number; confidence?: number }> }> | null;
  error: string | null;
}> {
  try {
    console.log('[WordTiming] Starting transcript extraction and splitting...', {
      audioSize: `${(audioBlob.size / 1024).toFixed(2)} KB`,
      pageCount: story.pages.length,
      audioDuration: `${audioDuration.toFixed(2)}s`,
      languageCode
    });

    const result = await extractWordTimingsFromAudio(audioBlob, languageCode);
    
    if (!result || result.wordTimings.length === 0) {
      console.warn('[WordTiming] No transcript extracted from audio');
      return {
        success: false,
        pages: null,
        error: 'No transcript extracted. Audio may be empty or unsupported format. Deepgram API key may be missing.'
      };
    }

    console.log('[WordTiming] Extracted transcript, splitting by pages...', {
      totalWords: result.wordTimings.length,
      transcriptLength: result.transcript.length
    });

    const pageSegments = splitTranscriptByPages(
      { transcript: result.transcript, wordTimings: result.wordTimings },
      story.pages,
      audioDuration
    );

    // Validate page segments
    const pagesWithWords = pageSegments.filter(seg => seg.wordTimings.length > 0).length;
    const totalWordsInSegments = pageSegments.reduce((sum, seg) => sum + seg.wordTimings.length, 0);
    
    console.log('[WordTiming] Splitting complete:', {
      totalPages: pageSegments.length,
      pagesWithWords,
      totalWordsInSegments,
      originalWordCount: result.wordTimings.length
    });
    
    return {
      success: true,
      pages: pageSegments.map((segment, index) => {
        const wordTimings = segment.wordTimings.map(wt => ({
          word: wt.word,
          startTime: wt.startTime,
          endTime: wt.endTime,
          confidence: wt.confidence
        }));

        // Log page segment info
        if (wordTimings.length > 0) {
          console.log(`[WordTiming] Page ${index} segment:`, {
            wordCount: wordTimings.length,
            transcriptLength: segment.transcript.length,
            timeRange: `${wordTimings[0]?.startTime.toFixed(2)}s - ${wordTimings[wordTimings.length - 1]?.endTime.toFixed(2)}s`
          });
        }

        return {
          transcript: segment.transcript,
          wordTimings
        };
      }),
      error: null
    };
  } catch (error: unknown) {
    const errorMessage = getErrorMessage(error);
    console.error('[WordTiming] Error in extractAndSplitTranscriptAction:', errorMessage);
    return {
      success: false,
      pages: null,
      error: errorMessage
    };
  }
}

/**
 * Estimate word timings for a story page based on narration text and page duration
 * This is a fallback method when audio-based extraction is not available
 * 
 * @param page - Story page with narration
 * @param pageDuration - Duration of the page in seconds
 * @returns Word timings array
 */
export async function estimateWordTimingsAction(
  page: StoryPage,
  pageDuration: number
): Promise<{ 
  success: boolean; 
  wordTimings: Array<{ word: string; startTime: number; endTime: number; confidence?: number }> | null;
  error: string | null 
}> {
  try {
    const wordTimings = estimateWordTimings(page, pageDuration);
    
    return { 
      success: true, 
      wordTimings: wordTimings.map(wt => ({
        word: wt.word,
        startTime: wt.startTime,
        endTime: wt.endTime,
        confidence: wt.confidence
      })), 
      error: null 
    };
  } catch (error: unknown) {
    return { 
      success: false, 
      wordTimings: null, 
      error: getErrorMessage(error) 
    };
  }
}
