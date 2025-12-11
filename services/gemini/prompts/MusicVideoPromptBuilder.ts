/**
 * Music Video Prompt Builder
 * Builds user prompts for music video generation from audio
 */

export class MusicVideoPromptBuilder {
  /**
   * Build user prompt for audio-based music video generation
   */
  buildAudioPrompt(context?: string): string {
    let prompt = `
Analyze the provided music/audio content with deep musical understanding and generate sophisticated, beat-synchronized image prompts optimized for professional music video production.

Your task as an elite music video director:

1. DEEP MUSICAL ANALYSIS - Listen with precision and identify:
   - Musical structure: intro, verses, pre-choruses, choruses, post-choruses, bridges, outros
   - Beat detection: downbeats, backbeats, syncopation patterns, BPM calculation
   - Dynamic analysis: energy curves, crescendos, drops, builds, releases, intensity mapping
   - Harmonic elements: key changes, chord progressions, modulations, harmonic rhythm
   - Instrumental layers: dominant instruments, texture changes, instrumental solos, layer dynamics
   - Vocal analysis: vocal phrases, ad-libs, harmonies, vocal effects, lyrical delivery
   - Genre classification: specific genre and sub-genre characteristics (pop, rock, hip-hop, electronic, R&B, country, indie, etc.)

2. BEAT-SYNCHRONIZED SEGMENTATION - Break audio with musical intelligence:
   - Primary alignment: segments aligned to musical phrases (typically 2-4 bars, 4-16 seconds)
   - Beat-level precision: For high-energy sections, create segments on beat boundaries (every 1-2 seconds)
   - Section-aware segmentation: Different visual treatment strategies for verses vs. choruses vs. bridges
   - Transition-aware: Special transition visuals for section changes (verse-to-chorus, chorus-to-bridge)
   - Density strategy: Higher segment density during choruses and drops (more visual impact)
   - Target 80-300 segments for full tracks, with intelligent density variation

3. SOPHISTICATED IMAGE PROMPT GENERATION (5-7 sentences per prompt):
   For each segment, create a complete cinematic vision that includes:
   
   BEAT-SYNCHRONIZED VISUAL RHYTHM:
   - Visual pacing matching tempo (fast BPM = rapid visual cuts, quick movements; slow BPM = lingering shots)
   - Beat-accented visuals: emphasize downbeats with visual "hits" (light flashes, color bursts, motion stops)
   - Syncopation representation: off-beat moments get unexpected visual elements
   - Bar structure awareness: visual changes align with 4-bar, 8-bar, or 16-bar phrases
   
   DYNAMIC ENERGY MAPPING:
   - Energy curve visualization: low energy = minimal visuals; high energy = dense, intense imagery
   - Crescendo visualization: gradually increasing visual complexity, brightness, movement
   - Drop visualization: sudden visual impact - color shifts, composition changes, dramatic lighting
   - Build visualization: escalating visual tension leading to chorus/drop
   - Release visualization: calming, resolving visuals after intense moments
   
   GENRE-SPECIFIC VISUAL LANGUAGE:
   - Apply genre-appropriate aesthetics (pop = vibrant/polished, rock = gritty/edgy, hip-hop = urban/bold, electronic = neon/abstract, R&B = smooth/sensual, etc.)
   - Incorporate genre-specific visual elements, color palettes, and compositional styles
   
   ADVANCED CINEMATIC COMPOSITION (Portrait 9:16):
   - Vertical framing optimized for portrait orientation
   - Dynamic camera angles (low for power, high for vulnerability, Dutch for tension, etc.)
   - Composition techniques: rule of thirds, leading lines, depth layering, negative space, symmetry
   - Transition-friendly framing: compositions that allow smooth crossfades to adjacent frames
   
   SOPHISTICATED LIGHTING & COLOR:
   - Musical mood lighting: major keys = brighter/warmer; minor keys = darker/cooler
   - Color psychology aligned with emotion and musical content
   - Dynamic color shifts reflecting harmonic progressions
   - Genre-appropriate color palettes and lighting effects (pulsing for beats, soft for ballads, dramatic for rock)
   
   MOVEMENT & KINETIC ENERGY:
   - Motion representation: fast tempo = motion blur/action lines; slow = slow motion/floating elements
   - Energy visualization: high energy = explosive elements; low = still life/contemplative
   - Kinetic elements: particles, flowing fabrics, smoke, water, light rays, abstract motion
   
   LYRICAL & THEMATIC VISUALIZATION:
   - Literal and metaphorical representation of lyrics
   - Emotional translation of lyrical themes
   - Narrative elements for story-driven songs
   - Conceptual art for abstract tracks
   
   SECTION-SPECIFIC STRATEGY:
   - Intro: Establishing shots, mood setting
   - Verse: Narrative development, story progression
   - Pre-chorus: Building tension, visual escalation
   - Chorus: Peak visual intensity, memorable imagery
   - Bridge: Contrast, visual departure, unique treatment
   - Outro: Resolution, visual conclusion

4. PRECISE TIMING SYNCHRONIZATION:
   - Beat-level accuracy: Synchronize startTime to actual beats, not approximations
   - Phrase alignment: Align to musical phrases (typically 2-4 bars)
   - Section boundaries: Mark precise boundaries between song sections
   - Dynamic events: Precisely mark crescendos, drops, builds, releases
   - Fractional precision: Use precise decimals (e.g., 12.347, 45.892) for frame-accurate sync

5. VISUAL FLOW & TRANSITION DESIGN:
   - Crossfade optimization: Create prompts with similar color palettes and complementary compositions for smooth transitions
   - Visual arc construction: Build narrative through verses, amplify in choruses, contrast in bridges
   - Rhythm matching: Fast cuts for high-energy, longer holds for emotional moments, beat-synced changes

The image prompts must create a cohesive, beat-synchronized, visually stunning music video experience with professional-grade cinematic quality.
`;

    if (context) {
      prompt += `\n\nMUSIC VIDEO CONTEXT / VISUAL THEME / STYLE PREFERENCES:\n${context}\nIncorporate these elements naturally into the image prompts while maintaining the musical authenticity and enhancing the music video concept.`;
    }

    return prompt;
  }

  /**
   * Build user prompt for text-based music video generation
   */
  buildTextPrompt(text: string, context?: string): string {
    let prompt = `
Analyze the following text and generate detailed, cinematic image prompts optimized for video creation:
"${text}"

Break the text into frequent segments (aim for 1 segment per 1-2 sentences) and create rich, cinematic image prompts for each segment. Target a minimum of 60 segments and up to 250 segments to ensure comprehensive visual coverage. Each image prompt should be:
- Cinematically composed with dynamic angles, depth, and visual interest
- Suitable for video frame sequences with smooth transitions
- Rich in detail (4-6 sentences) capturing visual elements, atmosphere, lighting, and movement
- Thematically coherent and visually striking
`;

    if (context) {
      prompt += `\n\nVISUAL CONTEXT / STYLE PREFERENCES:\n${context}\nIncorporate these details naturally into the image prompts while maintaining the visual essence of the text content.`;
    }

    return prompt;
  }
}
