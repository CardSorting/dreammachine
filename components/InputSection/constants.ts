/**
 * Constants for InputSection component
 * Centralized configuration following best practices
 */

export const INPUT_TABS = {
  TEXT: 'text',
  AUDIO: 'audio',
} as const;

export type InputTab = typeof INPUT_TABS[keyof typeof INPUT_TABS];

export const TAB_CONFIG = {
  [INPUT_TABS.TEXT]: {
    label: 'Text Essay',
    title: 'Write your story',
    description: "Paste your long-form essay below. We'll weave it into a Phantom Story.",
    placeholder: 'Once upon a time, in a land of data and algorithms...',
  },
  [INPUT_TABS.AUDIO]: {
    label: 'Upload Audio',
    title: 'Listen to your story',
    description: "Upload an audio recording of your essay or thoughts. We'll listen and visualize it.",
    placeholder: 'Click to upload audio',
    acceptedFormats: 'MP3, WAV, AAC, etc.',
  },
} as const;

export const CONTEXT_SECTION = {
  label: 'Add Character & Setting Context (Optional)',
  placeholder: 'E.g., The main character is a young girl in a wheelchair living in a futuristic Nairobi. The tone is hopeful and vibrant.',
  description: 'Use this to ensure diverse representation, specific cultural settings, or character details are included in the illustrations.',
} as const;

export const SUBMIT_BUTTON = {
  label: 'Weave Story',
} as const;

export const FILE_SIZE_UNIT = {
  BYTES_PER_KB: 1024,
  BYTES_PER_MB: 1024 * 1024,
} as const;

export const FILE_SIZE_DECIMAL_PLACES = 2;
