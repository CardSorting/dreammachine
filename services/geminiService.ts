
import { GoogleGenAI, Type, Schema } from "@google/genai";
import { Story } from "../types";
import { getReplicateRateLimiter } from "./imageBufferService/replicateRateLimiter";
import { createRateLimitedReplicateCall, isRateLimitError } from "./imageBufferService/ReplicateRateLimitHandler";
import { getReplicateClient } from "./imageBufferService/ReplicateClient";

// --- CONSTANTS & CONFIGURATION ---

const STORY_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING, description: "A catchy title for the storybook." },
    pages: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          slideTitle: { type: Type.STRING, description: "A short, symbolic title for this slide." },
          narration: { type: Type.STRING, description: "1-2 sentence narration for this beat." },
          imagePrompt: { type: Type.STRING, description: "A detailed visual description for a symbolic illustration. Focus on metaphor, mood, and theme." },
          startTime: { type: Type.NUMBER, description: "If audio input is provided, the approximate start time in seconds for this beat. Optional for text input." }
        },
        required: ["slideTitle", "narration", "imagePrompt"]
      }
    }
  },
  required: ["title", "pages"]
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
• A 1 to 2 sentences narration (keep it punchy)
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

// --- API HELPERS ---

/**
 * Checks if an API key is available either from environment variable or AI Studio.
 * Prioritizes project's environment variable (NEXT_PUBLIC_GEMINI_API_KEY) if set.
 * This ensures the project's key is used and users are not prompted for a key.
 */
export const checkApiKeySelection = async (): Promise<boolean> => {
  // First check if project's environment variable is set (available on client for NEXT_PUBLIC_* vars)
  // This is the project's configured API key and should be used if available
  const projectApiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
  if (projectApiKey && projectApiKey.trim().length > 0) {
    return true;
  }
  
  // Fall back to checking AI Studio key selection only if project key is not set
  const aistudio = (window as any).aistudio;
  if (aistudio && aistudio.hasSelectedApiKey) {
    return await aistudio.hasSelectedApiKey();
  }
  return false;
};

/**
 * Opens the AI Studio key selection dialog.
 */
export const openApiKeySelection = async (): Promise<void> => {
  const aistudio = (window as any).aistudio;
  if (aistudio && aistudio.openSelectKey) {
    await aistudio.openSelectKey();
  } else {
    console.warn("AI Studio client library not found.");
  }
};

/**
 * Generates the story structure (text breakdown and image prompts) from the essay text.
 * Uses 'gemini-3-pro-preview' for complex text reasoning.
 */
export const generateStoryStructure = async (essay: string, context?: string): Promise<Story> => {
  // Prioritize project's API key
  const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("Gemini API key not found. Please set NEXT_PUBLIC_GEMINI_API_KEY environment variable.");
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
      responseMimeType: "application/json",
      responseSchema: STORY_SCHEMA,
      thinkingConfig: { thinkingBudget: 2048 } 
    }
  });

  return parseStoryResponse(response.text);
};

/**
 * Generates the story structure from an audio file.
 * Uses 'gemini-3-pro-preview' for multimodal reasoning.
 */
export const generateStoryStructureFromAudio = async (base64Audio: string, mimeType: string, context?: string): Promise<Story> => {
  // Prioritize project's API key
  const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("Gemini API key not found. Please set NEXT_PUBLIC_GEMINI_API_KEY environment variable.");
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
            data: base64Audio
          }
        },
        { text: userPrompt }
      ]
    },
    config: {
      systemInstruction: PHANTOM_STORIES_SYSTEM_INSTRUCTION,
      responseMimeType: "application/json",
      responseSchema: STORY_SCHEMA,
      thinkingConfig: { thinkingBudget: 2048 }
    }
  });

  return parseStoryResponse(response.text);
};

// Helper to parse the JSON response
const parseStoryResponse = (text?: string): Story => {
  if (!text) throw new Error("No response from Gemini.");

  try {
    const data = JSON.parse(text);
    // Add page numbers
    const pagesWithNumbers = data.pages.map((p: any, index: number) => ({
      ...p,
      pageNumber: index + 1
    }));
    return { title: data.title, pages: pagesWithNumbers };
  } catch (e) {
    console.error("Failed to parse JSON", e);
    throw new Error("Failed to parse story structure.");
  }
};

/**
 * Converts an image URL to base64 string
 * Works in both browser and Node.js environments
 * @param imageUrl - URL of the image
 * @returns Base64 encoded image data (without data URI prefix)
 */
async function urlToBase64(imageUrl: string): Promise<string> {
  const response = await fetch(imageUrl);
  if (!response.ok) {
    throw new Error(`Failed to fetch image: ${response.statusText}`);
  }
  const arrayBuffer = await response.arrayBuffer();
  
  // Handle both browser and Node.js environments
  if (typeof Buffer !== 'undefined') {
    // Node.js environment
    const buffer = Buffer.from(arrayBuffer);
    return buffer.toString('base64');
  } else {
    // Browser environment - convert ArrayBuffer to base64
    const bytes = new Uint8Array(arrayBuffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }
}

/**
 * Generates an image for a single page.
 * Uses Replicate's 'prunaai/z-image-turbo' model for high quality images.
 * 
 * @deprecated This function is deprecated. Use queue-based image generation via ImageGenerationService instead.
 * This function is kept for backward compatibility only.
 * For new code, use the queue-based generation service which provides better reliability, persistence, and monitoring.
 * 
 * @param imagePrompt - Visual description for the image
 * @param styleModifier - Optional style modifier to apply
 * @param aspectRatio - Optional aspect ratio ("1:1" for square, "9:16" for portrait)
 * @param convertToBase64 - If true, converts URL to base64. If false, returns URL directly (default: false for performance)
 * @returns Image URL or base64 string depending on convertToBase64 parameter
 */
export const generatePageImage = async (
  imagePrompt: string, 
  styleModifier: string = '',
  aspectRatio: "1:1" | "9:16" = "1:1",
  convertToBase64: boolean = false
): Promise<string> => {
  // Use shared Replicate client for connection reuse and better performance
  const replicate = getReplicateClient();
  
  // Enforce a specific artistic style in the prompt
  // If no styleModifier is passed, it defaults to a generic dream-like style
  const baseStyle = "A symbolic, dream-like digital painting. High quality, detailed texture.";
  const combinedStyle = styleModifier ? `${styleModifier}` : baseStyle;

  const finalPrompt = `${combinedStyle}. ${imagePrompt}`;

  // Set dimensions based on aspect ratio
  // Square (1:1): 1024x1024
  // Portrait (9:16): 576x1024 (maintains 9:16 ratio)
  const width = aspectRatio === "1:1" ? 1024 : 576;
  const height = aspectRatio === "1:1" ? 1024 : 1024;

  // Get rate limiter instance
  const rateLimiter = getReplicateRateLimiter();
  const rateLimitedCall = createRateLimitedReplicateCall(rateLimiter);

  try {
    // Wrap Replicate API call with rate limiting and retry logic
    const output = await rateLimitedCall(
      async () => {
        return await replicate.run("prunaai/z-image-turbo", {
          input: {
            prompt: finalPrompt,
            width: width,
            height: height,
            output_format: "jpg",
            guidance_scale: 0, // Should be 0 for Turbo models
            output_quality: 80,
            num_inference_steps: 8
          }
        });
      },
      {
        maxRetries: 3,
        onRetry: (retryCount, error) => {
          if (isRateLimitError(error)) {
            console.warn(
              `🔄 Retrying image generation after rate limit (attempt ${retryCount}/3)...`
            );
          }
        }
      }
    );

    // Get the image URL from the output
    // According to Replicate docs, output has a url() method
    let imageUrl: string;
    if (typeof output === 'string') {
      // Direct URL string
      imageUrl = output;
    } else if (output && typeof (output as any).url === 'function') {
      // Object with url() method (standard Replicate output)
      imageUrl = (output as any).url();
    } else if (output && typeof output === 'object' && 'url' in output) {
      // Object with url property
      imageUrl = (output as any).url;
    } else if (output && typeof (output as any).toString === 'function') {
      // Try to convert to string (might be a File/Blob)
      imageUrl = (output as any).toString();
    } else {
      throw new Error(`Unexpected output format from Replicate: ${typeof output}`);
    }

    if (!imageUrl || typeof imageUrl !== 'string') {
      throw new Error("Failed to extract image URL from Replicate output");
    }

    // Lazy base64 conversion: only convert when explicitly requested
    // URLs work directly for HTMLImageElement, reducing latency and memory usage
    if (convertToBase64) {
      const base64Data = await urlToBase64(imageUrl);
      return base64Data;
    }
    
    // Return URL directly for better performance
    return imageUrl;
  } catch (error) {
    // Recover from rate limit if needed
    rateLimiter.recoverFromRateLimit();
    
    if (error instanceof Error) {
      // Preserve rate limit errors for better debugging
      if (isRateLimitError(error)) {
        throw new Error(`Rate limit exceeded: ${error.message}. Please try again in a moment.`);
      }
      throw new Error(`Image generation failed: ${error.message}`);
    }
    throw new Error("No image generated.");
  }
};

/**
 * Generates a portrait (9:16) image for video export.
 * Uses Replicate's 'prunaai/z-image-turbo' model with portrait aspect ratio.
 * 
 * @deprecated This function is deprecated. Use queue-based image generation via ImageGenerationService instead.
 * This function is kept for backward compatibility only.
 * 
 * @param imagePrompt - Visual description for the image
 * @param styleModifier - Optional style modifier to apply
 * @param convertToBase64 - If true, converts URL to base64. If false, returns URL directly (default: false for performance)
 */
export const generatePageImagePortrait = async (
  imagePrompt: string,
  styleModifier: string = '',
  convertToBase64: boolean = false
): Promise<string> => {
  return generatePageImage(imagePrompt, styleModifier, "9:16", convertToBase64);
};
