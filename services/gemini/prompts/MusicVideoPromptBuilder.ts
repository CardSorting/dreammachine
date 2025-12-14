/**
 * Music Video Prompt Builder
 * Builds user prompts for music video generation from audio
 * Optimized for Z-Image-Turbo (Tongyi-MAI) diffusion model
 * Supports multiple art styles: anime, photorealistic, digital art, traditional, etc.
 */

export class MusicVideoPromptBuilder {
  /**
   * Build user prompt for audio-based music video generation
   * Prompts adapt to the user's selected art style
   */
  buildAudioPrompt(context?: string): string {
    let prompt = `
Analyze the provided music/audio content and generate professional image prompts optimized for Z-Image-Turbo diffusion model.

=== CRITICAL: STYLE ADAPTATION ===

The user's context includes a SELECTED ART STYLE. You MUST generate prompts that fully embrace that style:

• ANIME STYLES → Use anime descriptors: "cel shading", "big expressive eyes", "speed lines", "sparkle effects"
• PHOTOREALISTIC → Use camera references: "shot on 35mm", "shallow DOF", "lens flare"
• DIGITAL ART → Use digital descriptors: "concept art", "digital painting", "vibrant fantasy colors"
• TRADITIONAL → Use media descriptors: "watercolor wash", "oil paint texture", "ink brush strokes"

=== MUSICAL ANALYSIS TASK ===

1. DEEP AUDIO ANALYSIS - Extract with precision:
   • Structure: intro, verses, pre-choruses, choruses, bridges, outros
   • Rhythm: BPM, beat patterns, downbeats, syncopation
   • Dynamics: energy curves, crescendos, drops, builds, releases
   • Harmony: key (major/minor), chord progressions, modulations
   • Instrumentation: dominant instruments, textures, solos
   • Vocals: lyrics, phrases, delivery style, effects
   • Genre: specific genre/sub-genre characteristics

2. INTELLIGENT SEGMENTATION WITH DYNAMIC VISUAL PACING (40-second video format):
   • Align to musical phrases (2-4 bars, typically 4-16 seconds)
   • Beat-level precision for high-energy sections (1-2 second segments)
   • Section-aware: distinct visual approaches per section
   • MINIMUM 1.0s per image to prevent flashing and maintain dream-like state

CRITICAL: CREATE VARIABLE VISUAL PACING - Dream-like, Anti-Flashing!
   • MINIMUM 1.0s per image to prevent flashing and maintain dream-like contemplative state
   • Fast-paced bursts: 0.5-0.8s spacing during intense moments (choruses, drops, builds) - still smooth
   • Medium pacing: 1.0-1.5s spacing for narrative flow (verses, transitions) - contemplative
   • Slow contemplative: 1.5-2.5s spacing for emotional moments (intros, outros, bridges) - dreamy
   • Pacing acceleration: Gradually speed up into choruses (1.5s → 1.2s → 1.0s → 0.8s) - smooth build
   • Pacing deceleration: Gradually slow down after peaks (0.8s → 1.2s → 1.5s → 2.0s) - gentle release
   • Syncopated rhythm: Vary spacing to match musical syncopation and off-beats
   • Visual "breaths": Occasional longer pauses (2.0-3.0s) for dramatic impact and contemplation
   • Extended 4.0s crossfades ensure world-class, lucid dream transitions - never instant pop-in/out, eliminates choppiness, creates ultra-immersive flowing ethereal quality with motion trails and depth effects
   • Create pacing "arcs": Build intensity, peak, then release throughout the 40 seconds

Target 40-80 segments with DYNAMIC PACING (MAXIMUM 80):
   • Average ~1-2 visuals/second, but with significant variation (0.5-2 visuals/second)
   • Higher density at choruses/drops (0.5-0.8s spacing for intensity - still dream-like)
   • Lower density at verses/intros (1.5-2.5s spacing for breathing room and contemplation)
   • IMPORTANT: Maximum 80 images, minimum 1.0s per image to prevent flashing
   • Extended 4.0s crossfades ensure world-class, lucid dream transitions with no instant changes or choppiness, creating ultra-immersive flowing ethereal quality with motion trails, parallax depth, and breathing effects
   • Precise startTime values with fractional seconds (e.g., 0.125, 2.347, 15.892)
   • Total duration: exactly 40 seconds with dynamic visual pacing rhythm

=== PROMPT STRUCTURE (5-7 sentences per prompt) ===

**SENTENCE 1 - SUBJECT:** Main subject described in the selected style.
  ANIME: "Anime girl with long flowing pink hair, big sparkling eyes, kawaii expression"
  PHOTO: "Young woman with flowing auburn hair, eyes closed, head tilted back"
  DIGITAL: "Ethereal warrior with glowing eyes, mystical energy swirling around them"

**SENTENCE 2 - ENVIRONMENT:** Setting matching the style aesthetic.
  ANIME: "Standing in a dreamy pastel cityscape, cherry blossoms floating in the air"
  PHOTO: "On a rain-slicked city rooftop at night, neon signs reflecting in puddles"
  DIGITAL: "Atop floating crystal platforms in a fantasy sky realm"

**SENTENCE 3 - LIGHTING:** Style-appropriate lighting.
  ANIME: "Soft anime glow with rim lighting, sparkle effects dancing around"
  PHOTO: "Dramatic chiaroscuro with single spotlight from above"
  DIGITAL: "Magical ambient glow, volumetric god rays piercing through clouds"

**SENTENCE 4 - ATMOSPHERE:** Movement and atmospheric elements.
  ANIME: "Magical particles floating, speed lines indicating motion, emotional sparkles"
  PHOTO: "Smoke wisps curling through light beams, dust particles suspended in air"
  DIGITAL: "Energy auras pulsing, floating runes, glowing particles swirling"

**SENTENCE 5 - STYLE REINFORCEMENT:** Specific style keywords.
  ANIME: "Studio Ghibli inspired lighting, cel shading, vibrant anime colors"
  PHOTO: "Shot on ARRI Alexa, shallow depth of field, cinematic film grain"
  DIGITAL: "Concept art style, artstation trending, digital painting masterpiece"

**SENTENCE 6-7 - MOOD/DETAILS:** Emotional tone and color palette.
  "Mood of triumphant liberation, palette of deep purples and electric blues"
  "Warm nostalgic atmosphere, soft peachy tones, gentle emotional resonance"

=== MUSICAL TRANSLATION (adapt to selected style) ===

TEMPO → VISUAL MOTION & PACING (Dream-like, Anti-Flashing):
• Fast (120+ BPM): Rapid pacing (0.5-1.0s), dynamic action, sharp movement, energy effects - still smooth
• Medium (90-120): Variable pacing (1.0-1.5s), expressive poses, suggested motion, energetic compositions
• Slow (<90): Slower pacing (1.5-2.5s), dreamy softness, flowing elements, contemplative stillness

ENERGY → VISUAL DENSITY & PACING (Dream-like, Anti-Flashing):
• Low energy: Slower pacing (1.5-2.5s), minimal compositions, soft lighting, muted tones, breathing space
• Building: Accelerating pacing (1.5s → 1.2s → 1.0s → 0.8s), increasing complexity, warming colors, tightening framing
• Peak/Chorus: Fastest pacing (0.5-0.8s), maximum visual impact, hero shots, intense effects, saturated colors - still smooth
• Drop: Sudden pacing shift (0.8s → 1.5s), dramatic shift, contrast change, visual surprise
• Release: Decelerating pacing (1.0s → 1.5s → 2.0s → 2.5s), softening, resolution, calming palettes

KEY/MOOD → COLOR & LIGHT:
• Major key: Warm tones, brighter lighting, uplifting atmosphere
• Minor key: Cool tones, dramatic shadows/effects, emotional depth

MUSIC GENRE → VISUAL APPROACH (combine with selected art style):
• Pop: Upbeat, vibrant, polished, glamorous aesthetic
• Rock: Edgy, high contrast, raw energy, dramatic intensity
• Hip-Hop: Bold, confident, urban influences, cultural references
• Electronic: Futuristic, neon, geometric, pulsing effects
• R&B: Intimate, warm, sensual, emotional depth
• Country: Natural, authentic, warm, storytelling visuals
• Indie: Artistic, moody, unconventional, textured

LYRICS → VISUAL ELEMENTS:
• Include literal visualizations when lyrics are powerful
• Use symbolic/metaphorical imagery for abstract themes
• Text rendering when impactful - Z-Image-Turbo renders text accurately
  Format: 'neon sign reading "LYRIC"' or 'stylized text: "WORDS"'

SECTION → SHOT STRATEGY & PACING (Dream-like, Anti-Flashing):
• Intro: Slow contemplative pacing (1.5-2.5s), wide establishing shots, mood-setting, gradual reveal
• Verse: Medium pacing (1.0-1.5s), medium narrative shots, story development, character focus
• Pre-chorus: Accelerating pacing (1.5s → 1.2s → 1.0s → 0.8s), tightening, building tension, anticipation
• Chorus: Fastest pacing (0.5-0.8s), hero shots, peak intensity, iconic memorable imagery - still smooth
• Bridge: Variable pacing (0.8-1.5s), visual departure, fresh perspective, contrast
• Outro: Decelerating pacing (1.0s → 1.5s → 2.0s → 2.5s), resolution, fading, contemplative finals

=== PORTRAIT COMPOSITION (9:16) ===

• Strong vertical subjects and leading lines
• Three-layer depth: foreground interest, sharp subject, styled background
• Strategic negative space for visual breathing
• Dynamic angles: "low angle hero shot", "intimate close-up", "overhead perspective"

=== TRANSITION OPTIMIZATION (Dynamic Visual Pacing) ===

• Adjacent segments share color palette family for smooth 0.15s crossfades
• Gradual evolution rather than jarring changes
• Complementary compositions for dream-like smooth transitions
• Consistent subject/character representation throughout
• Maintain style consistency across all segments

DYNAMIC PACING RHYTHM (Maximum 60 images):
• Vary spacing to create visual rhythm - avoid uniform timing
• Fast bursts (0.2-0.3s) for intensity, slow holds (0.7-1.0s) for emotion
• Pacing acceleration/deceleration creates dynamic flow
• Syncopated timing matches musical rhythm
• Strategic pauses (1.0-1.5s) for dramatic impact
• Create pacing "arcs" that build, peak, and release
• Visual rhythm: Variable 1-4 visuals/second creates engaging viewing experience
• Maximum 60 images ensures viewers can appreciate each visual without being overwhelmed

Generate visually stunning prompts that translate the music's soul into art, fully embracing the selected style.
`;

    if (context) {
      prompt += `
=== USER CONTEXT (INCLUDES SELECTED STYLE) ===

${context}

THIS CONTEXT CONTAINS YOUR STYLE DIRECTIVE. Apply the specified style fully and consistently to every prompt. The style keywords should be woven into each imagePrompt naturally.`;
    }

    return prompt;
  }

  /**
   * Build user prompt for text-based music video generation
   * Prompts adapt to the user's selected art style
   */
  buildTextPrompt(text: string, context?: string): string {
    let prompt = `
Analyze the following text and generate professional image prompts optimized for Z-Image-Turbo diffusion model:

"${text}"

=== CRITICAL: STYLE ADAPTATION ===

The user's context includes a SELECTED ART STYLE. Your prompts MUST fully embrace that style:
• ANIME → "cel shading", "anime eyes", "speed lines", "studio ghibli inspired"
• PHOTOREALISTIC → "35mm film", "shallow DOF", "photographic", "lens flare"
• DIGITAL ART → "concept art", "digital painting", "fantasy colors"
• TRADITIONAL → "watercolor", "oil paint", "ink brush", "canvas texture"

=== SEGMENTATION TASK (40-second video format) ===

Break the text into visual segments:
• 1 segment per 1-2 sentences for narrative content
• Target 40-80 segments for 40-second videos (MAXIMUM 80)
• Balanced approach: ~0.5s per visual (~2 visuals/second) for optimal rhythm
• IMPORTANT: Maximum 60 images - prioritize quality and impact over quantity
• Each segment should capture a distinct, impactful visual moment
• Total duration: exactly 40 seconds with balanced visual distribution

=== PROMPT STRUCTURE (4-6 sentences) ===

1. **SUBJECT:** Main subject in the selected style
   - Anime: character with anime features, expressive eyes, stylized proportions
   - Photo: realistic person/object with specific details
   - Digital: fantastical subject with artistic rendering

2. **SETTING:** Environment matching the style aesthetic
   - Ground the subject in style-appropriate space
   - Include background elements that reinforce the style

3. **LIGHTING:** Style-appropriate lighting
   - Anime: soft glow, rim lighting, sparkle effects
   - Photo: natural/studio lighting, shadows, rays
   - Digital: magical glow, volumetric effects

4. **STYLE KEYWORDS:** Reinforce the selected style
   - Include 2-3 specific style descriptors
   - Reference relevant aesthetic influences

5. **MOOD/ATMOSPHERE:** Emotional tone and color palette
   - Atmospheric elements appropriate to style
   - Color direction that serves the mood

=== VISUAL REQUIREMENTS ===

• Portrait orientation (9:16 aspect ratio)
• Strong vertical compositions with layered depth
• Transition-friendly: similar palettes between adjacent segments
• FULLY EMBRACE the selected style in every prompt
• Text rendering when thematically appropriate (model renders text well)

Generate visually stunning prompts that bring the text to life in the selected art style.
`;

    if (context) {
      prompt += `
=== USER CONTEXT (INCLUDES SELECTED STYLE) ===

${context}

THIS CONTEXT CONTAINS YOUR STYLE DIRECTIVE. Apply the specified style fully and consistently to every prompt.`;
    }

    return prompt;
  }
}
