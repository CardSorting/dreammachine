
import { Story, StoryPage } from '../types';
import { createCanvasKaraokeRenderer } from '../lib/karaoke/renderer';
import { CANVAS_KARAOKE_CONFIG } from '../lib/karaoke/config';
import {
  drawImageToCanvas,
  fillCanvasBackground,
} from './renderUtils';
import { findActivePageIndex } from './pageIndexUtils';

// Video export uses 9:16 portrait aspect ratio
export const CANVAS_WIDTH = 1080;
export const CANVAS_HEIGHT = 1920; // 9:16 aspect ratio
export const CANVAS_SIZE = CANVAS_WIDTH; // Keep for backward compatibility, but use CANVAS_WIDTH/HEIGHT
const FONT_FACE = '"Crimson Pro", serif';
const CROSSFADE_DURATION = 0.8; // seconds

interface DrawFrameOptions {
  ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;
  story: Story;
  timeInSeconds: number;
  currentImage: HTMLImageElement | null;
  nextImage: HTMLImageElement | null;
}

/**
 * Renders a single frame to the canvas context.
 */
export const drawFrame = async ({ ctx, story, timeInSeconds, currentImage, nextImage }: DrawFrameOptions) => {
  // Find active page using unified utility
  const activePageIndex = findActivePageIndex(story.pages, timeInSeconds);

  const currentPage = story.pages[activePageIndex];
  const nextPageIndex = activePageIndex + 1 < story.pages.length ? activePageIndex + 1 : -1;
  const nextPage = nextPageIndex !== -1 ? story.pages[nextPageIndex] : null;

  // Crossfade Logic (for static images)
  let alpha = 1; // Alpha for next image
  let showNext = false;

  if (nextPage && nextPage.startTime !== undefined) {
      const timeUntilNext = nextPage.startTime - timeInSeconds;
      if (timeUntilNext < CROSSFADE_DURATION && timeUntilNext > 0) {
        alpha = 1 - (timeUntilNext / CROSSFADE_DURATION);
        showNext = true;
      }
  }

  // Render static images
  fillCanvasBackground(ctx);
  
  const isTestMode = typeof process !== 'undefined' && 
    (process.env.NODE_ENV === 'test' || process.env.VITEST === 'true');
  
  const drawImg = (img: HTMLImageElement | null, opacity: number) => {
    if (!drawImageToCanvas(ctx, img, opacity)) {
      // Debug: Log why image isn't being drawn
      if (!isTestMode && timeInSeconds < 0.1) {
        console.warn(`⚠️  Cannot draw image: ${img ? `width=${img.width}, height=${img.height}` : 'image is null'}`);
      }
      return;
    }
    
    // Debug: Log drawing attempt for first frame
    if (!isTestMode && timeInSeconds < 0.1 && img) {
      const { calculateImageScale } = require('./renderUtils');
      const { x, y, scaledWidth, scaledHeight } = calculateImageScale(img.width, img.height);
      console.log(`🎨 Drawing image: ${img.width}x${img.height} at (${x}, ${y}) scaled to ${scaledWidth}x${scaledHeight}, opacity=${opacity}`);
      console.log(`   ctx.drawImage type: ${typeof ctx.drawImage}, is function: ${typeof ctx.drawImage === 'function'}`);
    }
  };
  
  drawImg(currentImage, 1);
  if (showNext && nextImage) {
    drawImg(nextImage, alpha);
  }

  // Darken bottom for text legibility
  const gradient = ctx.createLinearGradient(0, CANVAS_HEIGHT * 0.6, 0, CANVAS_HEIGHT);
  gradient.addColorStop(0, 'transparent');
  gradient.addColorStop(0.8, 'rgba(0,0,0,0.8)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, CANVAS_HEIGHT * 0.5, CANVAS_WIDTH, CANVAS_HEIGHT * 0.5);

  // Determine which text to show (fade text with image?)
  // Generally keeps text of the dominant image
  const textPage = (showNext && alpha > 0.5) ? nextPage : currentPage;
  
  if (textPage) {
      ctx.fillStyle = 'white';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      
      // Slide Title
      if (textPage.slideTitle) {
        ctx.font = `italic 40px ${FONT_FACE}`;
        ctx.fillStyle = '#fbbf24'; // amber-400
        ctx.fillText(textPage.slideTitle, CANVAS_WIDTH / 2, CANVAS_HEIGHT - 250);
      }

      // Text rendering - use karaoke style if transcript and word timings are available
      // Use fallback font stack for better compatibility with OffscreenCanvas
      const fontFamily = CANVAS_KARAOKE_CONFIG.typography.fontFamily || '"Crimson Pro", serif';
      ctx.font = `${CANVAS_KARAOKE_CONFIG.typography.fontSize}px ${fontFamily}, "Times New Roman", serif`;
      
      // For karaoke, use actual audio transcript if available, otherwise fall back to narration
      const wordTimings = textPage.wordTimings;
      const transcript = textPage.transcript;
      
      // Comprehensive karaoke data validation
      const validationErrors: string[] = [];
      
      // Check word timings
      if (!wordTimings) {
        validationErrors.push('wordTimings is null/undefined');
      } else if (!Array.isArray(wordTimings)) {
        validationErrors.push('wordTimings is not an array');
      } else if (wordTimings.length === 0) {
        validationErrors.push('wordTimings array is empty');
      } else {
        // Validate individual word timings
        wordTimings.forEach((wt, idx) => {
          if (!wt || typeof wt !== 'object') {
            validationErrors.push(`wordTimings[${idx}] is invalid`);
          } else {
            if (!wt.word || typeof wt.word !== 'string' || wt.word.trim().length === 0) {
              validationErrors.push(`wordTimings[${idx}].word is empty or invalid`);
            }
            if (typeof wt.startTime !== 'number' || wt.startTime < 0) {
              validationErrors.push(`wordTimings[${idx}].startTime is invalid: ${wt.startTime}`);
            }
            if (typeof wt.endTime !== 'number' || wt.endTime <= wt.startTime) {
              validationErrors.push(`wordTimings[${idx}].endTime is invalid: ${wt.endTime} (start: ${wt.startTime})`);
            }
          }
        });
      }
      
      // Check transcript
      if (!transcript) {
        validationErrors.push('transcript is null/undefined');
      } else if (typeof transcript !== 'string') {
        validationErrors.push('transcript is not a string');
      } else if (transcript.trim().length === 0) {
        validationErrors.push('transcript is empty');
      }
      
      // Validate that word timings match transcript (if both exist)
      if (wordTimings && Array.isArray(wordTimings) && wordTimings.length > 0 && transcript && typeof transcript === 'string') {
        const wordsFromTimings = wordTimings.map(wt => wt.word).join(' ').toLowerCase().trim();
        const transcriptLower = transcript.toLowerCase().trim();
        
        // Allow some flexibility (punctuation differences, etc.)
        // But warn if they're completely different
        if (wordsFromTimings.length > 0 && transcriptLower.length > 0) {
          const similarity = calculateTextSimilarity(wordsFromTimings, transcriptLower);
          if (similarity < 0.5) {
            validationErrors.push(`wordTimings and transcript don't match (similarity: ${(similarity * 100).toFixed(1)}%)`);
          }
        }
      }
      
      const hasKaraokeData = validationErrors.length === 0 && 
                            wordTimings && 
                            Array.isArray(wordTimings) && 
                            wordTimings.length > 0 && 
                            transcript && 
                            transcript.trim().length > 0;
      
      // Debug logging (only for first frame to avoid spam)
      if (!isTestMode && timeInSeconds < 0.1) {
        if (hasKaraokeData) {
          console.log(`🎤 [Karaoke] Valid karaoke data for page ${activePageIndex}:`, {
            wordTimingsCount: wordTimings.length,
            transcriptLength: transcript.length,
            pageStartTime: textPage.startTime,
            timeInSeconds
          });
        } else {
          console.warn(`📝 [Karaoke] No valid karaoke data for page ${activePageIndex}, using narration fallback:`, {
            errors: validationErrors,
            hasWordTimings: !!wordTimings,
            wordTimingsCount: wordTimings?.length || 0,
            hasTranscript: !!transcript,
            transcriptLength: transcript?.length || 0
          });
        }
      }
      
      if (hasKaraokeData) {
        const pageStartTime = textPage.startTime ?? 0;
        // Calculate relative time, ensuring it's never negative
        // Clamp to 0 if timeInSeconds is before page start
        const relativeTime = Math.max(0, timeInSeconds - pageStartTime);
        
        // Validate relative time is reasonable (not way beyond page duration)
        const pageDuration = wordTimings.length > 0 
          ? Math.max(...wordTimings.map(wt => wt.endTime))
          : 0;
        
        if (relativeTime > pageDuration + 1.0) {
          // Time is more than 1 second beyond expected page duration
          // This might indicate a timing issue, but still render
          if (!isTestMode && timeInSeconds < 0.1) {
            console.warn(`[Karaoke] Relative time (${relativeTime.toFixed(2)}s) exceeds page duration (${pageDuration.toFixed(2)}s) for page ${activePageIndex}`);
          }
        }
        
        // Debug logging for first frame
        if (!isTestMode && timeInSeconds < 0.1) {
          console.log(`🎵 [Karaoke] Rendering karaoke:`, {
            pageIndex: activePageIndex,
            pageStartTime,
            timeInSeconds,
            relativeTime,
            pageDuration,
            wordCount: wordTimings.length,
            firstWord: wordTimings[0]?.word,
            lastWord: wordTimings[wordTimings.length - 1]?.word,
            firstWordTime: wordTimings[0]?.startTime,
            lastWordTime: wordTimings[wordTimings.length - 1]?.endTime
          });
        }
        
        try {
          // Use karaoke renderer abstraction
          const karaokeRenderer = createCanvasKaraokeRenderer(ctx, CANVAS_KARAOKE_CONFIG);
          karaokeRenderer.render(wordTimings, {
            currentTime: relativeTime,
            x: CANVAS_WIDTH / 2,
            y: CANVAS_HEIGHT - 220,
            maxWidth: CANVAS_KARAOKE_CONFIG.layout.maxWidth,
            lineHeight: CANVAS_KARAOKE_CONFIG.typography.lineHeight
          });
        } catch (renderError) {
          console.error(`[Karaoke] Error rendering karaoke for page ${activePageIndex}:`, renderError);
          // Fallback to regular text on render error
          ctx.fillStyle = 'white';
          const fallbackText = transcript || textPage.narration || '';
          if (fallbackText) {
            drawWrappedText(ctx, fallbackText, CANVAS_WIDTH / 2, CANVAS_HEIGHT - 220, CANVAS_KARAOKE_CONFIG.layout.maxWidth, CANVAS_KARAOKE_CONFIG.typography.lineHeight);
          }
        }
      } else {
        // Fallback to regular text rendering with narration
        ctx.fillStyle = 'white';
        const narrationText = textPage.narration || transcript || '';
        if (narrationText) {
          drawWrappedText(ctx, narrationText, CANVAS_WIDTH / 2, CANVAS_HEIGHT - 220, CANVAS_KARAOKE_CONFIG.layout.maxWidth, CANVAS_KARAOKE_CONFIG.typography.lineHeight);
        }
      }
  }
};

/**
 * Calculates text similarity between two strings (simple word-based)
 * Returns a value between 0 and 1, where 1 is identical
 */
function calculateTextSimilarity(text1: string, text2: string): number {
  const words1 = text1.toLowerCase().split(/\s+/).filter(w => w.length > 0);
  const words2 = text2.toLowerCase().split(/\s+/).filter(w => w.length > 0);
  
  if (words1.length === 0 && words2.length === 0) return 1;
  if (words1.length === 0 || words2.length === 0) return 0;
  
  const set1 = new Set(words1);
  const set2 = new Set(words2);
  
  const intersection = new Set([...set1].filter(w => set2.has(w)));
  const union = new Set([...set1, ...set2]);
  
  return intersection.size / union.size;
}

/**
 * Draws text wrapped within a specific width.
 */
function drawWrappedText(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, 
  text: string, 
  x: number, 
  y: number, 
  maxWidth: number, 
  lineHeight: number
) {
  const words = text.split(' ');
  let line = '';
  const lines: string[] = [];

  for (let n = 0; n < words.length; n++) {
    const testLine = line + words[n] + ' ';
    const metrics = ctx.measureText(testLine);
    const testWidth = metrics.width;
    if (testWidth > maxWidth && n > 0) {
      lines.push(line);
      line = words[n] + ' ';
    } else {
      line = testLine;
    }
  }
  lines.push(line);

  // Draw lines from bottom up (since y is the bottom anchor)
  // Actually, we usually draw from top down, but if we anchor at bottom...
  // Let's draw from the y position upwards
  const totalHeight = lines.length * lineHeight;
  let currentY = y - totalHeight + lineHeight; // Start at top of the block

  for (let i = 0; i < lines.length; i++) {
     ctx.fillText(lines[i], x, currentY);
     currentY += lineHeight;
  }
}
