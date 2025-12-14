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

2. INTELLIGENT SEGMENTATION (30-second video format):
   • Align to musical phrases (2-4 bars, typically 4-16 seconds)
   • Beat-level precision for high-energy sections (1-2 second segments)
   • Section-aware: distinct visual approaches per section
   • Target 60-120 segments for 30-second videos (balanced spacing)
   • Balanced approach: ~0.25s per visual (~4 visuals/second) for optimal rhythm
   • Higher density at choruses/drops (0.15-0.2s spacing for intensity)
   • Lower density at verses/intros (0.3-0.5s spacing for breathing room)
   • Precise startTime values with fractional seconds (e.g., 0.125, 2.347, 15.892)
   • Total duration: exactly 30 seconds with balanced visual distribution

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

TEMPO → VISUAL MOTION:
• Fast (120+ BPM): Dynamic action, sharp movement, energy effects
• Medium (90-120): Expressive poses, suggested motion, energetic compositions
• Slow (<90): Dreamy softness, flowing elements, contemplative stillness

ENERGY → VISUAL DENSITY:
• Low energy: Minimal compositions, soft lighting, muted tones, breathing space
• Building: Increasing complexity, warming colors, tightening framing
• Peak/Chorus: Maximum visual impact, hero shots, intense effects, saturated colors
• Drop: Dramatic shift, contrast change, visual surprise
• Release: Softening, resolution, calming palettes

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

SECTION → SHOT STRATEGY:
• Intro: Wide establishing shots, mood-setting, gradual reveal
• Verse: Medium narrative shots, story development, character focus
• Pre-chorus: Tightening, building tension, anticipation
• Chorus: Hero shots, peak intensity, iconic memorable imagery
• Bridge: Visual departure, fresh perspective, contrast
• Outro: Resolution, fading, contemplative finals

=== PORTRAIT COMPOSITION (9:16) ===

• Strong vertical subjects and leading lines
• Three-layer depth: foreground interest, sharp subject, styled background
• Strategic negative space for visual breathing
• Dynamic angles: "low angle hero shot", "intimate close-up", "overhead perspective"

=== TRANSITION OPTIMIZATION (Balanced Spacing) ===

• Adjacent segments share color palette family for smooth 0.15s crossfades
• Gradual evolution rather than jarring changes
• Complementary compositions for dream-like smooth transitions
• Consistent subject/character representation throughout
• Maintain style consistency across all segments
• Balanced spacing (0.25s per visual) allows each image to be appreciated
• Visual rhythm: ~4 visuals/second creates optimal viewing experience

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

=== SEGMENTATION TASK (30-second video format) ===

Break the text into visual segments:
• 1 segment per 1-2 sentences for narrative content
• Target 60-120 segments for 30-second videos (balanced spacing)
• Balanced approach: ~0.25s per visual (~4 visuals/second) for optimal rhythm
• Each segment should capture a distinct visual moment
• Total duration: exactly 30 seconds with balanced visual distribution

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
