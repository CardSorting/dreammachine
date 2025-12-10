/**
 * Test story fixtures
 * Provides various story configurations for testing
 */

import { Story } from '@/types';

export const createMockStory = (overrides: Partial<Story> = {}): Story => ({
  id: 'test-story-1',
  userId: 'test-user-1',
  title: 'Test Story',
  audioId: 'test-audio-1',
  pages: [
    {
      id: 'page-1',
      storyId: 'test-story-1',
      pageNumber: 1,
      narration: 'This is the first page of the story.',
      imageUrl: 'https://test.com/image1.png',
      imagePrompt: 'A beautiful first page scene',
      imageData: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      imageDataPortrait: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      startTime: 0,
      transcript: 'This is the first page of the story.',
      wordTimings: [
        { word: 'This', startTime: 0.0, endTime: 0.5, confidence: 0.99 },
        { word: 'is', startTime: 0.5, endTime: 0.8, confidence: 0.98 },
        { word: 'the', startTime: 0.8, endTime: 1.0, confidence: 0.97 },
        { word: 'first', startTime: 1.0, endTime: 1.5, confidence: 0.99 },
        { word: 'page', startTime: 1.5, endTime: 2.0, confidence: 0.98 },
        { word: 'of', startTime: 2.0, endTime: 2.2, confidence: 0.97 },
        { word: 'the', startTime: 2.2, endTime: 2.4, confidence: 0.98 },
        { word: 'story.', startTime: 2.4, endTime: 3.0, confidence: 0.99 },
      ],
    },
    {
      id: 'page-2',
      storyId: 'test-story-1',
      pageNumber: 2,
      narration: 'This is the second page.',
      imageUrl: 'https://test.com/image2.png',
      imagePrompt: 'A beautiful second page scene',
      imageData: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      imageDataPortrait: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      startTime: 3.0,
      transcript: 'This is the second page.',
      wordTimings: [
        { word: 'This', startTime: 3.0, endTime: 3.5, confidence: 0.99 },
        { word: 'is', startTime: 3.5, endTime: 3.8, confidence: 0.98 },
        { word: 'the', startTime: 3.8, endTime: 4.0, confidence: 0.97 },
        { word: 'second', startTime: 4.0, endTime: 4.8, confidence: 0.99 },
        { word: 'page.', startTime: 4.8, endTime: 5.5, confidence: 0.98 },
      ],
    },
  ],
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  ...overrides,
});

export const createStoryWithVeoVideos = (): Story => {
  return createMockStory({
    pages: [
      {
        id: 'page-1',
        storyId: 'test-story-1',
        pageNumber: 1,
        narration: 'Page with Veo video',
        imageUrl: 'https://test.com/image1.png',
        imagePrompt: 'A page with Veo video',
        imageData: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        imageDataPortrait: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        videoUrl: 'https://test.com/video1.mp4',
        videoGenerationStatus: 'complete',
        startTime: 0,
        transcript: 'Page with Veo video',
        wordTimings: [
          { word: 'Page', startTime: 0.0, endTime: 0.5, confidence: 0.99 },
          { word: 'with', startTime: 0.5, endTime: 0.8, confidence: 0.98 },
          { word: 'Veo', startTime: 0.8, endTime: 1.2, confidence: 0.97 },
          { word: 'video', startTime: 1.2, endTime: 1.8, confidence: 0.99 },
        ],
      },
      {
        id: 'page-2',
        storyId: 'test-story-1',
        pageNumber: 2,
        narration: 'Page without video',
        imageUrl: 'https://test.com/image2.png',
        imagePrompt: 'A page without video',
        imageData: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        imageDataPortrait: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        startTime: 2.0,
        transcript: 'Page without video',
        wordTimings: [
          { word: 'Page', startTime: 2.0, endTime: 2.5, confidence: 0.99 },
          { word: 'without', startTime: 2.5, endTime: 3.2, confidence: 0.98 },
          { word: 'video', startTime: 3.2, endTime: 3.8, confidence: 0.97 },
        ],
      },
    ],
  });
};

export const createStoryWithTransition = (): Story => {
  return createMockStory({
    pages: [
      {
        id: 'page-1',
        storyId: 'test-story-1',
        pageNumber: 1,
        narration: 'First page',
        imageUrl: 'https://test.com/image1.png',
        imagePrompt: 'First page scene',
        imageData: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        imageDataPortrait: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        videoUrl: 'https://test.com/transition.mp4',
        videoGenerationStatus: 'complete',
        useAsTransition: true,
        startTime: 0,
        transcript: 'First page',
        wordTimings: [
          { word: 'First', startTime: 0.0, endTime: 0.6, confidence: 0.99 },
          { word: 'page', startTime: 0.6, endTime: 1.2, confidence: 0.98 },
        ],
      },
      {
        id: 'page-2',
        storyId: 'test-story-1',
        pageNumber: 2,
        narration: 'Second page',
        imageUrl: 'https://test.com/image2.png',
        imagePrompt: 'Second page scene',
        imageData: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        imageDataPortrait: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        startTime: 2.0,
        transcript: 'Second page',
        wordTimings: [
          { word: 'Second', startTime: 2.0, endTime: 2.8, confidence: 0.99 },
          { word: 'page', startTime: 2.8, endTime: 3.4, confidence: 0.98 },
        ],
      },
    ],
  });
};

export const createLongStory = (pageCount: number = 5): Story => {
  const pages = Array.from({ length: pageCount }, (_, i) => ({
    id: `page-${i + 1}`,
    storyId: 'test-story-1',
    pageNumber: i + 1,
    narration: `This is page ${i + 1} of the story.`,
    imageUrl: `https://test.com/image${i + 1}.png`,
    imagePrompt: `A beautiful scene for page ${i + 1}`,
    imageData: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    imageDataPortrait: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    startTime: i * 3.0,
    transcript: `This is page ${i + 1} of the story.`,
    wordTimings: [
      { word: 'This', startTime: i * 3.0, endTime: i * 3.0 + 0.5, confidence: 0.99 },
      { word: 'is', startTime: i * 3.0 + 0.5, endTime: i * 3.0 + 0.8, confidence: 0.98 },
      { word: 'page', startTime: i * 3.0 + 0.8, endTime: i * 3.0 + 1.3, confidence: 0.97 },
      { word: `${i + 1}`, startTime: i * 3.0 + 1.3, endTime: i * 3.0 + 1.6, confidence: 0.99 },
      { word: 'of', startTime: i * 3.0 + 1.6, endTime: i * 3.0 + 1.8, confidence: 0.98 },
      { word: 'the', startTime: i * 3.0 + 1.8, endTime: i * 3.0 + 2.0, confidence: 0.97 },
      { word: 'story.', startTime: i * 3.0 + 2.0, endTime: i * 3.0 + 2.8, confidence: 0.99 },
    ],
  }));

  return createMockStory({ pages });
};
