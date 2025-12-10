import { WordTiming } from '@/types';
import { WordWithState, KaraokeLine } from './types';

/**
 * Options for text layout calculation
 */
export interface TextLayoutOptions {
  maxWidth: number;
  spaceWidth: number;
  measureText: (text: string) => number; // Function to measure text width
}

/**
 * Calculates text layout for karaoke rendering
 * Breaks words into lines that fit within maxWidth
 * 
 * @param wordsWithState - Words with their states
 * @param options - Layout options
 * @returns Array of lines, each containing words with their states
 */
export function calculateTextLayout(
  wordsWithState: WordWithState[],
  options: TextLayoutOptions
): KaraokeLine[] {
  const { maxWidth, spaceWidth, measureText } = options;
  const lines: KaraokeLine[] = [];
  let currentLine: WordWithState[] = [];
  let currentLineWidth = 0;

  for (const wordData of wordsWithState) {
    const wordWidth = measureText(wordData.word);
    const wordWithSpace = wordData.word + ' ';
    const wordWithSpaceWidth = measureText(wordWithSpace);

    // Check if word fits on current line
    if (currentLineWidth + wordWithSpaceWidth > maxWidth && currentLine.length > 0) {
      // Start new line
      lines.push(currentLine);
      currentLine = [wordData];
      currentLineWidth = wordWidth;
    } else {
      // Add to current line
      currentLine.push(wordData);
      currentLineWidth += wordWithSpaceWidth;
    }
  }

  // Add the last line
  if (currentLine.length > 0) {
    lines.push(currentLine);
  }

  return lines;
}

/**
 * Calculates total width of a line for centering
 */
export function calculateLineWidth(
  line: WordWithState[],
  measureText: (text: string) => number,
  spaceWidth: number
): number {
  let totalWidth = 0;
  for (let i = 0; i < line.length; i++) {
    totalWidth += measureText(line[i].word);
    if (i < line.length - 1) {
      totalWidth += spaceWidth;
    }
  }
  return totalWidth;
}
