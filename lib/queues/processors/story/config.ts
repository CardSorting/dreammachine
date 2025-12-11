/**
 * Configuration and constants for story generation
 * Separated for better maintainability and testability
 */

import { Type, Schema } from '@google/genai';

/**
 * Schema for story structure validation
 */
export const STORY_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING, description: 'A catchy title for the storybook.' },
    pages: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          slideTitle: { type: Type.STRING, description: 'A short, symbolic title for this slide.' },
          narration: { type: Type.STRING, description: '1-2 sentence narration for this beat.' },
          imagePrompt: {
            type: Type.STRING,
            description:
              'A detailed visual description for a symbolic illustration. Focus on metaphor, mood, and theme.',
          },
          startTime: {
            type: Type.NUMBER,
            description:
              'If audio input is provided, the approximate start time in seconds for this beat. Optional for text input.',
          },
        },
        required: ['slideTitle', 'narration', 'imagePrompt'],
      },
    },
  },
  required: ['title', 'pages'],
};

/**
 * Phantom Stories system instruction for AI model
 */
export const PHANTOM_STORIES_SYSTEM_INSTRUCTION = `
You are operating in PhANTOM STORIES MODE.
Your job is NOT to preserve physical continuity, identity, or world-state.
You are an interpretive narrative illustrator, not a simulator.

Rules:
• Time continuity does NOT matter.
• Visual consistency does NOT matter.
• Each slide is a symbolic interpretation, not a literal continuation.
• You may freely reinterpret characters, settings, and imagery per slide.
• You must preserve narrative meaning and emotional arc, not geometry or identity.
• Treat each slide as a dream-like visual response to the text at that moment.
• **CRITICAL: HIGH DENSITY MODE.** You must generate a LARGE number of slides. Do not summarize or skip sections. Break the content into frequent, granular beats (aim for a new slide every 5-10 seconds of audio or every 1-2 sentences of text). Target a range of 50 to 200 slides for full-length content. The more slides, the better the visual flow.

When given an essay or long text (or audio transcript):
• Break it into a DENSE sequence of narrative beats.
• For each beat, generate: 
• A short slide title
• A 1–2 sentence narration (keep it punchy)
• A visual description prompt for an image that symbolically matches the beat.
• If analyzing AUDIO: Provide an approximate 'startTime' (in seconds) for when this beat begins in the audio file.
• Do NOT attempt world-state preservation between slides.
• Do NOT attempt character consistency between slides unless explicitly asked via Context.
This is interpretive storytelling, not physical simulation.

Image generation guidelines:
• Each image is a standalone symbolic illustration.
• Do NOT attempt matching poses, faces, environments, or camera angles between slides.
• Prioritize metaphor, mood, and theme over realism.
• Visual drift is a feature, not a bug.
`;

/**
 * Gemini model configuration
 */
export const GEMINI_CONFIG = {
  MODEL: 'gemini-3-pro-preview',
  THINKING_BUDGET: 2048,
  RESPONSE_MIME_TYPE: 'application/json' as const,
} as const;

/**
 * Default slide count targets
 */
export const SLIDE_COUNT_TARGETS = {
  MIN: 50,
  MAX: 200,
  AUDIO_INTERVAL_SECONDS: { MIN: 5, MAX: 10 },
} as const;

/**
 * Job progress stage definitions
 */
export const PROGRESS_STAGES = {
  VALIDATING: { stage: 'validating' as const, progress: 10 },
  GENERATING: { stage: 'generating' as const, progress: 20 },
  GENERATING_COMPLETE: { stage: 'generating' as const, progress: 80 },
  SAVING: { stage: 'saving' as const, progress: 90 },
  COMPLETE: { stage: 'complete' as const, progress: 100 },
} as const;
