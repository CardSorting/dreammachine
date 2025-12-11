import type { Job } from 'bullmq';
import { GoogleGenAI, Type, Schema } from '@google/genai';
import type {
  StoryGenerationJobData,
  StoryGenerationJobResult,
  StoryGenerationJobProgress,
} from '../types';
import type { Story } from '@/types';
import { createClient } from '@/lib/supabase/server';
import { uploadImage } from '@/services/storage/storyStorage';
import { needsImageUpload } from '@/utils/imageUtils';

// --- CONSTANTS & CONFIGURATION ---

const STORY_SCHEMA: Schema = {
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

const PHANTOM_STORIES_SYSTEM_INSTRUCTION = `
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
 * Helper to parse the JSON response from Gemini
 */
function parseStoryResponse(text?: string): Story {
  if (!text) throw new Error('No response from Gemini.');

  try {
    const data = JSON.parse(text);
    // Add page numbers
    const pagesWithNumbers = data.pages.map((p: any, index: number) => ({
      ...p,
      pageNumber: index + 1,
    }));
    return { title: data.title, pages: pagesWithNumbers };
  } catch (e) {
    console.error('Failed to parse JSON', e);
    throw new Error('Failed to parse story structure.');
  }
}

/**
 * Generate story structure from text
 */
async function generateStoryStructureFromText(
  essay: string,
  context?: string
): Promise<Story> {
  // Use project's API key
  const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'Gemini API key not found. Please set NEXT_PUBLIC_GEMINI_API_KEY environment variable.'
    );
  }
  const ai = new GoogleGenAI({ apiKey });

  let userPrompt = `
Turn the following essay into Phantom Stories slides:
"${essay}"
Please generate a comprehensive storyboard with many slides (aim for at least 1 slide per 1-2 sentences) to ensure the story is visually rich and fast-paced. Target a minimum of 50 slides and up to 200 slides for this content.
  `;

  if (context) {
    userPrompt += `\n\nIMPORTANT CONTEXT / SETTING / CHARACTER INFO:\n${context}\nEnsure these details are reflected in the image prompts.`;
  }

  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview',
    contents: userPrompt,
    config: {
      systemInstruction: PHANTOM_STORIES_SYSTEM_INSTRUCTION,
      responseMimeType: 'application/json',
      responseSchema: STORY_SCHEMA,
      thinkingConfig: { thinkingBudget: 2048 },
    },
  });

  return parseStoryResponse(response.text);
}

/**
 * Generate story structure from audio
 */
async function generateStoryStructureFromAudio(
  base64Audio: string,
  mimeType: string,
  context?: string
): Promise<Story> {
  // Use project's API key
  const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'Gemini API key not found. Please set NEXT_PUBLIC_GEMINI_API_KEY environment variable.'
    );
  }
  const ai = new GoogleGenAI({ apiKey });

  let userPrompt = `
Turn the following audio essay into Phantom Stories slides. 
Listen to the audio, extract the narrative beats, and apply the Phantom Stories mode rules.
Crucial: Estimate the precise 'startTime' in seconds (using fractional seconds e.g., 12.5) for each beat so we can sync playback perfectly.
IMPORTANT: Generate a high density of slides. Aim for a new slide every 5-10 seconds to keep the visual engagement high throughout the audio track. Target a minimum of 50 slides and up to 200 slides to maximize the number of generated slides for a fluid experience.
`;

  if (context) {
    userPrompt += `\n\nIMPORTANT CONTEXT / SETTING / CHARACTER INFO:\n${context}\nEnsure these details are reflected in the image prompts.`;
  }

  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: mimeType,
            data: base64Audio,
          },
        },
        { text: userPrompt },
      ],
    },
    config: {
      systemInstruction: PHANTOM_STORIES_SYSTEM_INSTRUCTION,
      responseMimeType: 'application/json',
      responseSchema: STORY_SCHEMA,
      thinkingConfig: { thinkingBudget: 2048 },
    },
  });

  return parseStoryResponse(response.text);
}

/**
 * Update job progress
 */
function updateProgress(
  job: Job<StoryGenerationJobData, StoryGenerationJobResult>,
  progress: StoryGenerationJobProgress
): void {
  job.updateProgress(progress).catch((err) => {
    console.error('Failed to update job progress:', err);
  });
}

/**
 * Process story generation job
 * 
 * This is the main processor function that handles story generation jobs.
 * It supports both text and audio input types.
 */
export async function processStoryGenerationJob(
  job: Job<StoryGenerationJobData, StoryGenerationJobResult>
): Promise<StoryGenerationJobResult> {
  const { userId, type, input } = job.data;

  try {
    // Stage 1: Validation
    updateProgress(job, {
      stage: 'validating',
      progress: 10,
      message: 'Validating input...',
    });

    // Stage 2: Generate story structure
    updateProgress(job, {
      stage: 'generating',
      progress: 20,
      message: 'Generating story structure...',
    });

    let generatedStory: Story;

    if (type === 'generate-story-text') {
      generatedStory = await generateStoryStructureFromText(
        input.text,
        input.context
      );
    } else if (type === 'generate-story-audio') {
      generatedStory = await generateStoryStructureFromAudio(
        input.audioBase64,
        input.mimeType,
        input.context
      );
    } else {
      throw new Error(`Unknown job type: ${type}`);
    }

    // Attach metadata
    if (input.styleId) {
      generatedStory.styleId = input.styleId;
    }

    if (type === 'generate-story-audio' && input.audioId) {
      generatedStory.audioId = input.audioId;
    }

    // Update progress
    updateProgress(job, {
      stage: 'generating',
      progress: 80,
      message: 'Story structure generated, saving...',
    });

    // Stage 3: Save to database
    updateProgress(job, {
      stage: 'saving',
      progress: 90,
      message: 'Saving story to database...',
    });

    let storyId: string | undefined;
    try {
      const supabase = await createClient();
      
      // Prepare story data
      const storyData = {
        user_id: userId,
        title: generatedStory.title,
        style_id: generatedStory.styleId || null,
        audio_id: generatedStory.audioId || null,
      };

      // Create new story
      const { data: storyRecord, error: storyError } = await supabase
        .from('stories')
        .insert(storyData)
        .select()
        .single();

      if (storyError) {
        throw new Error(`Failed to create story: ${storyError.message}`);
      }

      storyId = storyRecord.id;

      if (!storyId) {
        throw new Error('Failed to get story ID after creation');
      }

      // Insert story pages
      const pagesData = generatedStory.pages.map((page, index) => ({
        story_id: storyId!,
        page_number: page.pageNumber || index + 1,
        slide_title: page.slideTitle || null,
        narration: page.narration,
        image_prompt: page.imagePrompt,
        image_data: page.imageData || null,
        start_time: page.startTime || null,
      }));

      const { error: pagesError } = await supabase
        .from('story_pages')
        .insert(pagesData);

      if (pagesError) {
        throw new Error(`Failed to save story pages: ${pagesError.message}`);
      }

      // Upload images if present (base64 images that aren't already URLs)
      // Use consolidated utility to determine if upload is needed
      for (const page of generatedStory.pages) {
        if (needsImageUpload(page.imageData)) {
          try {
            const pageId = `page-${page.pageNumber || generatedStory.pages.indexOf(page) + 1}`;
            const imageUrl = await uploadImage(page.imageData!, storyId, pageId, userId);
            // Update page with image URL in database
            await supabase
              .from('story_pages')
              .update({ image_data: imageUrl })
              .eq('story_id', storyId)
              .eq('page_number', page.pageNumber || generatedStory.pages.indexOf(page) + 1);
            // Update the story object with the URL so it's returned to the client
            // This prevents images from being regenerated on subsequent visits
            page.imageData = imageUrl;
          } catch (error) {
            console.error('Error uploading image:', error);
            // Continue without image - non-critical
          }
        }
      }

      generatedStory.id = storyId;
    } catch (error) {
      console.error('Failed to save story:', error);
      // Continue even if save fails - return the story anyway
    }

    // Stage 4: Complete
    updateProgress(job, {
      stage: 'complete',
      progress: 100,
      message: 'Story generation complete!',
    });

    return {
      success: true,
      story: generatedStory,
      storyId,
    };
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : 'Unknown error occurred';
    console.error('Story generation job failed:', error);

    return {
      success: false,
      error: errorMessage,
    };
  }
}

