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
              'A highly detailed, cinematic image generation prompt (5-7 sentences) optimized for music video creation with beat-synchronized visual rhythm. The prompt must translate the musical moment into visually striking, dynamic imagery with: beat-synchronized visual pacing (tempo-driven movement, beat-accented visuals, syncopation representation), dynamic energy mapping (energy curves, crescendos, drops, builds, releases), genre-specific visual language (pop/rock/hip-hop/electronic/R&B aesthetics), advanced cinematic composition for portrait video (9:16 orientation, dynamic camera angles, rule of thirds, depth layering, transition-friendly framing), sophisticated lighting and color theory (musical mood lighting, color psychology, dynamic color shifts, genre-appropriate palettes, pulsing/strobing effects), movement and kinetic energy (motion blur, action lines, kinetic elements, performance energy), lyrical and thematic visualization (literal/metaphorical representation, emotional translation, narrative elements), and section-specific visual strategy (intro/verse/chorus/bridge/outro treatments). The prompt must create images optimized for smooth crossfade transitions in video sequences.',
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

