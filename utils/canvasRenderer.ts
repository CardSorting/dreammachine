
import { Story, StoryPage } from '../types';
import { createCanvasKaraokeRenderer } from '../lib/karaoke/renderer';
import { CANVAS_KARAOKE_CONFIG } from '../lib/karaoke/config';
import { RendererFactory, IRenderer } from './veoVideoRenderer';

// Video export uses 9:16 portrait aspect ratio to match Veo videos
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
  renderer?: IRenderer | null; // Pre-created renderer from coordinator (optional for backward compatibility)
}

/**
 * Renders a single frame to the canvas context.
 * Now supports Veo video rendering through strategy pattern.
 * Uses pre-created renderer from coordinator if provided, otherwise falls back to factory.
 */
export const drawFrame = async ({ ctx, story, timeInSeconds, currentImage, nextImage, renderer }: DrawFrameOptions) => {
  // Find active page
  let activePageIndex = 0;
  for (let i = 0; i < story.pages.length; i++) {
    if ((story.pages[i].startTime || 0) <= timeInSeconds + 0.1) {
      activePageIndex = i;
    } else {
      break;
    }
  }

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

  // Use provided renderer or fallback to factory (for backward compatibility)
  const activeRenderer = renderer || RendererFactory.createRenderer(
    currentPage,
    timeInSeconds,
    currentImage,
    nextImage,
    nextPage || undefined
  );

  // Render the visual content (images or video frames)
  try {
    await activeRenderer.render(ctx, story, timeInSeconds, activePageIndex);
  } catch (error) {
    console.warn('Renderer failed, falling back to static image:', error);
    // Fallback to static image rendering
    ctx.fillStyle = '#fafaf9';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    
    const drawImg = (img: HTMLImageElement | null, opacity: number) => {
      if (!img || !img.width) {
        // Debug: Log why image isn't being drawn
        if (typeof process !== 'undefined' && (process.env.NODE_ENV !== 'test' && process.env.VITEST !== 'true')) {
          console.warn(`⚠️  Cannot draw image: ${img ? `width=${img.width}, height=${img.height}` : 'image is null'}`);
        }
        return;
      }
      ctx.globalAlpha = opacity;
      const scale = Math.max(CANVAS_WIDTH / img.width, CANVAS_HEIGHT / img.height);
      const scaledWidth = img.width * scale;
      const scaledHeight = img.height * scale;
      const x = (CANVAS_WIDTH / 2) - (scaledWidth / 2);
      const y = (CANVAS_HEIGHT / 2) - (scaledHeight / 2);
      
      // Debug: Log drawing attempt for first frame
      if (timeInSeconds < 0.1 && typeof process !== 'undefined' && (process.env.NODE_ENV !== 'test' && process.env.VITEST !== 'true')) {
        console.log(`🎨 Drawing image: ${img.width}x${img.height} at (${x}, ${y}) scaled to ${scaledWidth}x${scaledHeight}, opacity=${opacity}`);
        console.log(`   ctx.drawImage type: ${typeof ctx.drawImage}, is function: ${typeof ctx.drawImage === 'function'}`);
      }
      
      ctx.drawImage(img, x, y, scaledWidth, scaledHeight);
    };
    
    drawImg(currentImage, 1);
    if (showNext && nextImage) {
      drawImg(nextImage, alpha);
    }
    ctx.globalAlpha = 1;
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
      ctx.font = `${CANVAS_KARAOKE_CONFIG.typography.fontSize}px ${CANVAS_KARAOKE_CONFIG.typography.fontFamily}`;
      
      // For karaoke, use actual audio transcript if available, otherwise fall back to narration
      const wordTimings = textPage.wordTimings;
      const transcript = textPage.transcript;
      const hasKaraokeData = wordTimings && wordTimings.length > 0 && transcript;
      
      if (hasKaraokeData) {
        const pageStartTime = textPage.startTime || 0;
        const relativeTime = timeInSeconds - pageStartTime;
        
        // Use karaoke renderer abstraction
        const karaokeRenderer = createCanvasKaraokeRenderer(ctx, CANVAS_KARAOKE_CONFIG);
        karaokeRenderer.render(wordTimings, {
          currentTime: relativeTime,
          x: CANVAS_WIDTH / 2,
          y: CANVAS_HEIGHT - 220,
          maxWidth: CANVAS_KARAOKE_CONFIG.layout.maxWidth,
          lineHeight: CANVAS_KARAOKE_CONFIG.typography.lineHeight
        });
      } else {
        // Fallback to regular text rendering with narration
        ctx.fillStyle = 'white';
        drawWrappedText(ctx, textPage.narration, CANVAS_WIDTH / 2, CANVAS_HEIGHT - 220, CANVAS_KARAOKE_CONFIG.layout.maxWidth, CANVAS_KARAOKE_CONFIG.typography.lineHeight);
      }
  }
};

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
