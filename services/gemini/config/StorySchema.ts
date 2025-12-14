/**
 * Story Schema Definitions
 * JSON schemas for Gemini API response validation
 */

import { Type, Schema } from '@google/genai';

/**
 * Schema for music video story structure
 * Used for both text and audio-based generation
 */
export const MUSIC_VIDEO_STORY_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    title: {
      type: Type.STRING,
      description:
        'A compelling title that captures the essence of the music/audio content, suitable for a music video.',
    },
    pages: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          slideTitle: {
            type: Type.STRING,
            description:
              'A concise, evocative title for this music video segment that captures its visual theme.',
          },
          narration: {
            type: Type.STRING,
            description:
              'A brief 1-2 sentence summary of the audio/musical content for this segment.',
          },
          imagePrompt: {
            type: Type.STRING,
            description:
              'A detailed image prompt (5-7 sentences) optimized for Z-Image-Turbo diffusion model. Structure: (1) SUBJECT - main subject with specific details (character, object, scene); (2) ENVIRONMENT - setting and location; (3) LIGHTING - exact lighting conditions; (4) ATMOSPHERE - particles, motion, atmospheric elements; (5) STYLE - artistic/visual style matching the user-selected style (anime, photorealistic, painterly, etc.); (6-7) MOOD and color palette. The style should adapt to user selection: anime styles get anime-specific descriptors, photography styles get camera/film references, digital art gets rendering descriptors. Translate musical elements: tempo→motion, energy→visual density, genre→complementary aesthetics. For portrait 9:16: strong vertical compositions. May include text rendering when impactful. Adjacent prompts share color families for smooth crossfades.',
          },
          startTime: {
            type: Type.NUMBER,
            description:
              'The precise start time in seconds (with fractional precision, e.g., 12.5) synchronized to musical beats and phrases. Required for audio input.',
          },
        },
        required: ['slideTitle', 'narration', 'imagePrompt', 'startTime'],
      },
    },
  },
  required: ['title', 'pages'],
};

