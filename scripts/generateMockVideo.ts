/**
 * Script to generate a video using mocks
 * This script sets up all mocks and produces a video output
 */

import { setupAllMocks } from '../tests/setup/mocks';
import { VideoExportPipeline } from '../services/videoExportPipeline';
import { createMockStory } from '../tests/setup/fixtures/stories';
import { writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';

// Setup environment variables (similar to vitest.setup.ts)
process.env.NEXT_PUBLIC_GEMINI_API_KEY = 'test-gemini-key';
process.env.GEMINI_API_KEY = 'test-gemini-key';
process.env.DEEPGRAM_API_KEY = 'test-deepgram-key';
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://test.supabase.co';
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key';
process.env.NEXT_PUBLIC_SITE_URL = 'http://localhost:3000';
process.env.NODE_ENV = 'test';
process.env.VITEST = 'true';

// Setup DOM globals if not available (for Node.js environment)
if (typeof global.document === 'undefined') {
  // Use happy-dom for DOM simulation
  const { Window } = require('happy-dom');
  const window = new Window();
  global.window = window as any;
  global.document = window.document;
  global.HTMLCanvasElement = window.HTMLCanvasElement;
  global.Image = window.Image;
  global.AudioContext = window.AudioContext;
  global.AudioBuffer = window.AudioBuffer;
}

// Setup mocks
setupAllMocks();

// Create output directory
const outputDir = join(process.cwd(), 'output', 'videos');
mkdirSync(outputDir, { recursive: true });

async function generateVideo() {
  console.log('🎬 Starting video generation with mocks...');
  
  try {
    // Create a mock story
    const story = createMockStory({
      title: 'Mock Video Export Test',
      pages: [
        {
          id: 'page-1',
          storyId: 'mock-story-1',
          pageNumber: 1,
          narration: 'This is the first page of our mock story.',
          imageUrl: 'https://test.com/image1.png',
          imagePrompt: 'A beautiful first page scene',
          imageData: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
          imageDataPortrait: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
          startTime: 0,
          transcript: 'This is the first page of our mock story.',
          wordTimings: [
            { word: 'This', startTime: 0.0, endTime: 0.5, confidence: 0.99 },
            { word: 'is', startTime: 0.5, endTime: 0.8, confidence: 0.98 },
            { word: 'the', startTime: 0.8, endTime: 1.0, confidence: 0.97 },
            { word: 'first', startTime: 1.0, endTime: 1.5, confidence: 0.99 },
            { word: 'page', startTime: 1.5, endTime: 2.0, confidence: 0.98 },
            { word: 'of', startTime: 2.0, endTime: 2.2, confidence: 0.97 },
            { word: 'our', startTime: 2.2, endTime: 2.5, confidence: 0.98 },
            { word: 'mock', startTime: 2.5, endTime: 3.0, confidence: 0.99 },
            { word: 'story.', startTime: 3.0, endTime: 3.5, confidence: 0.99 },
          ],
        },
        {
          id: 'page-2',
          storyId: 'mock-story-1',
          pageNumber: 2,
          narration: 'This is the second page with more content.',
          imageUrl: 'https://test.com/image2.png',
          imagePrompt: 'A beautiful second page scene',
          imageData: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
          imageDataPortrait: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
          startTime: 3.5,
          transcript: 'This is the second page with more content.',
          wordTimings: [
            { word: 'This', startTime: 3.5, endTime: 4.0, confidence: 0.99 },
            { word: 'is', startTime: 4.0, endTime: 4.3, confidence: 0.98 },
            { word: 'the', startTime: 4.3, endTime: 4.5, confidence: 0.97 },
            { word: 'second', startTime: 4.5, endTime: 5.2, confidence: 0.99 },
            { word: 'page', startTime: 5.2, endTime: 5.7, confidence: 0.98 },
            { word: 'with', startTime: 5.7, endTime: 6.0, confidence: 0.97 },
            { word: 'more', startTime: 6.0, endTime: 6.4, confidence: 0.98 },
            { word: 'content.', startTime: 6.4, endTime: 7.0, confidence: 0.99 },
          ],
        },
      ],
    });

    // Create pipeline with progress callbacks
    const pipeline = new VideoExportPipeline({
      onProgress: (percent) => {
        console.log(`📊 Progress: ${percent.toFixed(1)}%`);
      },
      onStateChange: (state) => {
        console.log(`🔄 State: ${state}`);
      },
    });

    // Generate video
    console.log('🎥 Rendering video...');
    const result = await pipeline.startExport(story);

    console.log('✅ Video generated successfully!');
    console.log(`📦 Video size: ${(result.videoBlob.size / 1024 / 1024).toFixed(2)} MB`);
    console.log(`📹 Video URL: ${result.videoUrl}`);

    // Save video to file
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `mock-video-${timestamp}.mp4`;
    const filepath = join(outputDir, filename);

    // Convert Blob to Buffer and save
    const arrayBuffer = await result.videoBlob.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    writeFileSync(filepath, buffer);

    console.log(`💾 Video saved to: ${filepath}`);
    console.log(`📁 Output directory: ${outputDir}`);

    // Cleanup
    pipeline.cleanup();

    return filepath;
  } catch (error) {
    console.error('❌ Error generating video:', error);
    throw error;
  }
}

// Run the script
if (require.main === module) {
  generateVideo()
    .then((filepath) => {
      console.log('\n✨ Video generation complete!');
      console.log(`📄 Output file: ${filepath}`);
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n💥 Video generation failed:', error);
      process.exit(1);
    });
}

export { generateVideo };
