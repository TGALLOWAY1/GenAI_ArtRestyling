import fs from 'fs/promises';
import path from 'path';
import { Presets, Preset, Params } from './types';

const PRESETS_PATH = path.join(process.cwd(), 'presets.json');

// Default presets
export const PRESETS: Presets = {
  "villain-spiky": {
    name: "Villain Spiky",
    description: "Jagged carapace, asymmetrical horns, fractured silhouette",
    prompt: "villain creature, jagged carapace, asymmetrical horns, fractured silhouette, high-contrast inked shading",
    negative_prompt: "text, watermark, signature, photoreal, realistic skin, 3d render",
    denoise_strength: 0.65,
    guidance_scale: 5.5,
    steps: 20,
    ip_weight: 0.85,
    ip_adapter_style_weight: 0.85,
    ip_adapter_color_weight: 0.85,
    controlnet: { enabled: true, type: "lineart", weight: 0.4 }
  },
  "villain-shadow": {
    name: "Villain Shadow",
    description: "Shadow-twisted counterpart, elongated limbs, void gradients",
    prompt: "shadow-twisted counterpart, elongated limbs, void gradients, thorn motifs, strong negative space",
    negative_prompt: "photoreal skin, text, realistic, 3d render, smooth gradients",
    denoise_strength: 0.60,
    guidance_scale: 5.0,
    steps: 20,
    ip_weight: 0.90,
    ip_adapter_style_weight: 0.90,
    ip_adapter_color_weight: 0.90,
    controlnet: { enabled: false, type: "lineart", weight: 0.0 }
  },
  "style-preserve": {
    name: "Style Preserve",
    description: "Similar art style, same linework, consistent palette",
    prompt: "creature variant, similar art style, same linework, consistent palette",
    negative_prompt: "text, watermark, signature, photoreal, realistic, 3d render, different art style",
    denoise_strength: 0.45,
    guidance_scale: 5.0,
    steps: 20,
    ip_weight: 0.95,
    ip_adapter_style_weight: 0.95,
    ip_adapter_color_weight: 0.95,
    controlnet: { enabled: true, type: "lineart", weight: 0.3 }
  },
  // New "Same Vibe, New Body" presets
  "villain-style-locked": {
    name: "Style-Locked, New Silhouette",
    description: "Same palette/texture, different shapes",
    prompt: "cohesive color palette from the reference, fine-grain texture, unified lighting, dynamic diagonal composition, asymmetry, rule-of-thirds, visual rhythm, subtle motif echoes",
    negative_prompt: "identical pose, mirrored composition, same silhouette, tracing, copy, clone, duplicate outline, rigid symmetry, collage artifacts, text, watermark, signature",
    denoise_strength: 0.62,
    guidance_scale: 5.0,
    steps: 20,
    ip_weight: 0.70,
    ip_adapter_style_weight: 0.70,
    ip_adapter_color_weight: 0.80,
    controlnet: { enabled: false, type: "lineart", weight: 0.0 }
  },
  "villain-palette-locked": {
    name: "Palette-Locked, Fresh Layout", 
    description: "Same colors, composition changes",
    prompt: "cohesive color palette from the reference, fine-grain texture, unified lighting, dynamic diagonal composition, asymmetry, rule-of-thirds, visual rhythm, subtle motif echoes",
    negative_prompt: "identical pose, mirrored composition, same silhouette, tracing, copy, clone, duplicate outline, rigid symmetry, collage artifacts, text, watermark, signature",
    denoise_strength: 0.55,
    guidance_scale: 6.0,
    steps: 20,
    ip_weight: 0.90,
    ip_adapter_style_weight: 0.55,
    ip_adapter_color_weight: 0.90,
    controlnet: { enabled: true, type: "reference", weight: 0.60 }
  },
  "villain-dynamic-recompose": {
    name: "Dynamic Re-Compose",
    description: "Rule-of-thirds/diagonals, bolder camera moves",
    prompt: "cohesive color palette from the reference, fine-grain texture, unified lighting, dynamic diagonal composition, asymmetry, rule-of-thirds, visual rhythm, subtle motif echoes",
    negative_prompt: "identical pose, mirrored composition, same silhouette, tracing, copy, clone, duplicate outline, rigid symmetry, collage artifacts, text, watermark, signature",
    denoise_strength: 0.69,
    guidance_scale: 4.5,
    steps: 20,
    ip_weight: 0.65,
    ip_adapter_style_weight: 0.65,
    ip_adapter_color_weight: 0.75,
    controlnet: { enabled: true, type: "lineart", weight: 0.15 }
  },
  // Recommended parameter ranges for "stylistic similarity but new character"
  "recommended-base": {
    name: "Recommended Base",
    description: "Base prompt scaffold for stylistic similarity",
    prompt: "highly detailed, clean linework, sharp silhouette, cohesive color palette, subtle rim light, studio lighting, stylized comic look, varnished finish",
    negative_prompt: "text, watermark, signature, logo, frame, border, extra fingers, extra limbs, deformed hands, lowres, blurry, grainy, jpeg artifacts, mutilated, disfigured, nsfw",
    denoise_strength: 0.55,
    guidance_scale: 5.5,
    steps: 20,
    ip_weight: 0.6,
    ip_adapter_style_weight: 0.6,
    ip_adapter_color_weight: 0.6,
    controlnet: { enabled: true, type: "lineart", weight: 0.2 }
  },
  "character-variation": {
    name: "Character Variation",
    description: "New character concept with style continuity",
    prompt: "new character concept: [role/archetype], distinct silhouette, iconic accessories, pose [dynamic/neutral], expressive face, consistent brushwork, style continuity with original drawing, same material rendering",
    negative_prompt: "text, watermark, signature, logo, frame, border, extra fingers, extra limbs, deformed hands, lowres, blurry, grainy, jpeg artifacts, mutilated, disfigured, nsfw",
    denoise_strength: 0.6,
    guidance_scale: 5.5,
    steps: 20,
    ip_weight: 0.7,
    ip_adapter_style_weight: 0.7,
    ip_adapter_color_weight: 0.7,
    controlnet: { enabled: true, type: "lineart", weight: 0.25 }
  }
} as const;

// 15 Different Character Variations - Same Style, Different Forms
export const CHARACTER_VARIATIONS = {
  "variation-1": {
    name: "Composition Shift",
    description: "Same palette, different layout and proportions",
    prompt: "same art style, different composition, varied proportions, alternative layout, consistent color palette",
    negative_prompt: "text, watermark, signature, photoreal, realistic, 3d render, different art style, identical pose",
    denoise_strength: 0.55,
    guidance_scale: 5.0,
    steps: 20,
    ip_weight: 0.88,
    ip_adapter_style_weight: 0.75,
    ip_adapter_color_weight: 0.85,
    controlnet: { enabled: true, type: "lineart", weight: 0.25 }
  },
  "variation-2": {
    name: "Form Evolution",
    description: "Similar style, evolved anatomy and structure",
    prompt: "evolved form, similar linework, same artistic style, anatomical variation, consistent shading technique",
    negative_prompt: "text, watermark, signature, photoreal, realistic, 3d render, different art style, same silhouette",
    denoise_strength: 0.60,
    guidance_scale: 5.0,
    steps: 20,
    ip_weight: 0.85,
    ip_adapter_style_weight: 0.80,
    ip_adapter_color_weight: 0.80,
    controlnet: { enabled: false, type: "lineart", weight: 0.0 }
  },
  "variation-3": {
    name: "Perspective Change",
    description: "Same style, different angle and viewpoint",
    prompt: "different perspective, same art style, alternative viewpoint, consistent palette, similar linework",
    negative_prompt: "text, watermark, signature, photoreal, realistic, 3d render, different art style, same angle",
    denoise_strength: 0.50,
    guidance_scale: 5.0,
    steps: 20,
    ip_weight: 0.92,
    ip_adapter_style_weight: 0.85,
    ip_adapter_color_weight: 0.90,
    controlnet: { enabled: true, type: "lineart", weight: 0.35 }
  },
  "variation-4": {
    name: "Detail Variation",
    description: "Same overall style, different details and textures",
    prompt: "similar art style, different details, varied textures, same color scheme, consistent linework",
    negative_prompt: "text, watermark, signature, photoreal, realistic, 3d render, different art style, identical details",
    denoise_strength: 0.48,
    guidance_scale: 5.0,
    steps: 20,
    ip_weight: 0.90,
    ip_adapter_style_weight: 0.88,
    ip_adapter_color_weight: 0.88,
    controlnet: { enabled: true, type: "lineart", weight: 0.20 }
  },
  "variation-5": {
    name: "Silhouette Redesign",
    description: "Same style, completely different silhouette and shape",
    prompt: "same art style, different silhouette, new character design, varied body proportions, consistent linework",
    negative_prompt: "text, watermark, signature, photoreal, realistic, 3d render, different art style, same outline",
    denoise_strength: 0.70,
    guidance_scale: 3.5,
    steps: 20,
    ip_weight: 0.60,
    ip_adapter_style_weight: 0.70,
    ip_adapter_color_weight: 0.75,
    controlnet: { enabled: false, type: "lineart", weight: 0.0 }
  },
  "variation-6": {
    name: "Anatomy Shift",
    description: "Different body structure, same artistic approach",
    prompt: "different anatomy, same art style, varied body structure, consistent shading, similar linework",
    negative_prompt: "text, watermark, signature, photoreal, realistic, 3d render, different art style, same anatomy",
    denoise_strength: 0.65,
    guidance_scale: 3.0,
    steps: 20,
    ip_weight: 0.70,
    ip_adapter_style_weight: 0.75,
    ip_adapter_color_weight: 0.80,
    controlnet: { enabled: true, type: "lineart", weight: 0.15 }
  },
  "variation-7": {
    name: "Pose Transformation",
    description: "Different pose and stance, same style",
    prompt: "different pose, same art style, new stance, varied positioning, consistent linework and shading",
    negative_prompt: "text, watermark, signature, photoreal, realistic, 3d render, different art style, same pose",
    denoise_strength: 0.58,
    guidance_scale: 2.8,
    steps: 20,
    ip_weight: 0.80,
    ip_adapter_style_weight: 0.82,
    ip_adapter_color_weight: 0.85,
    controlnet: { enabled: true, type: "lineart", weight: 0.30 }
  },
  "variation-8": {
    name: "Scale Variation",
    description: "Different size and scale, same artistic style",
    prompt: "different scale, same art style, varied size, consistent linework, similar shading technique",
    negative_prompt: "text, watermark, signature, photoreal, realistic, 3d render, different art style, same scale",
    denoise_strength: 0.52,
    guidance_scale: 5.0,
    steps: 20,
    ip_weight: 0.85,
    ip_adapter_style_weight: 0.80,
    ip_adapter_color_weight: 0.85,
    controlnet: { enabled: true, type: "lineart", weight: 0.25 }
  },
  "variation-9": {
    name: "Character Archetype",
    description: "Different character type, same artistic approach",
    prompt: "different character archetype, same art style, new personality, varied expression, consistent linework",
    negative_prompt: "text, watermark, signature, photoreal, realistic, 3d render, different art style, same character",
    denoise_strength: 0.68,
    guidance_scale: 3.2,
    steps: 20,
    ip_weight: 0.65,
    ip_adapter_style_weight: 0.70,
    ip_adapter_color_weight: 0.75,
    controlnet: { enabled: false, type: "lineart", weight: 0.0 }
  },
  "variation-10": {
    name: "Mood Shift",
    description: "Different emotional tone, same style",
    prompt: "different mood, same art style, varied expression, new emotional tone, consistent linework",
    negative_prompt: "text, watermark, signature, photoreal, realistic, 3d render, different art style, same mood",
    denoise_strength: 0.55,
    guidance_scale: 5.0,
    steps: 20,
    ip_weight: 0.80,
    ip_adapter_style_weight: 0.78,
    ip_adapter_color_weight: 0.82,
    controlnet: { enabled: true, type: "lineart", weight: 0.20 }
  },
  "variation-11": {
    name: "Feature Redesign",
    description: "Different facial features, same style",
    prompt: "different features, same art style, varied facial structure, new characteristics, consistent linework",
    negative_prompt: "text, watermark, signature, photoreal, realistic, 3d render, different art style, same features",
    denoise_strength: 0.62,
    guidance_scale: 2.9,
    steps: 20,
    ip_weight: 0.75,
    ip_adapter_style_weight: 0.80,
    ip_adapter_color_weight: 0.80,
    controlnet: { enabled: true, type: "lineart", weight: 0.18 }
  },
  "variation-12": {
    name: "Style Elements",
    description: "Different stylistic elements, same core style",
    prompt: "different style elements, same core art style, varied decorative details, consistent linework",
    negative_prompt: "text, watermark, signature, photoreal, realistic, 3d render, different art style, same elements",
    denoise_strength: 0.50,
    guidance_scale: 5.5,
    steps: 20,
    ip_weight: 0.88,
    ip_adapter_style_weight: 0.85,
    ip_adapter_color_weight: 0.88,
    controlnet: { enabled: true, type: "lineart", weight: 0.22 }
  },
  "variation-13": {
    name: "Dynamic Recomposition",
    description: "Different composition, same style",
    prompt: "different composition, same art style, new layout, varied arrangement, consistent linework",
    negative_prompt: "text, watermark, signature, photoreal, realistic, 3d render, different art style, same composition",
    denoise_strength: 0.66,
    guidance_scale: 3.1,
    stepsDraft: 4,
    stepsRefine: 27,
    ip_weight: 0.70,
    ip_adapter_style_weight: 0.75,
    ip_adapter_color_weight: 0.78,
    controlnet: { enabled: true, type: "lineart", weight: 0.12 }
  },
  "variation-14": {
    name: "Form Deconstruction",
    description: "More abstract form, same style",
    prompt: "more abstract form, same art style, deconstructed structure, varied interpretation, consistent linework",
    negative_prompt: "text, watermark, signature, photoreal, realistic, 3d render, different art style, literal form",
    denoise_strength: 0.72,
    guidance_scale: 3.8,
    steps: 20,
    ip_weight: 0.55,
    ip_adapter_style_weight: 0.65,
    ip_adapter_color_weight: 0.70,
    controlnet: { enabled: false, type: "lineart", weight: 0.0 }
  },
  "variation-15": {
    name: "Character Evolution",
    description: "Evolved character, same artistic style",
    prompt: "evolved character, same art style, character development, varied interpretation, consistent linework",
    negative_prompt: "text, watermark, signature, photoreal, realistic, 3d render, different art style, same character",
    denoise_strength: 0.64,
    guidance_scale: 2.8,
    steps: 20,
    ip_weight: 0.75,
    ip_adapter_style_weight: 0.78,
    ip_adapter_color_weight: 0.82,
    controlnet: { enabled: true, type: "lineart", weight: 0.16 }
  }
} as const;

// Legacy support
export const STYLE_VARIATIONS = CHARACTER_VARIATIONS;

/**
 * Read presets from file with fallback to defaults
 */
export async function getPresets(): Promise<Presets> {
  try {
    const content = await fs.readFile(PRESETS_PATH, 'utf8');
    const data = JSON.parse(content);
    return { ...PRESETS, ...data };
  } catch (error) {
    console.log('Presets file not found, using defaults');
    return PRESETS;
  }
}

/**
 * Write presets to file
 */
export async function writePresets(presets: Presets): Promise<void> {
  await fs.writeFile(PRESETS_PATH, JSON.stringify(presets, null, 2));
}

/**
 * Merge new presets with existing ones
 */
export async function mergePresets(patch: Partial<Presets>): Promise<Presets> {
  const current = await getPresets();
  const merged: Presets = { ...current };
  
  // Only add valid presets (not undefined)
  Object.entries(patch).forEach(([key, preset]) => {
    if (preset) {
      merged[key] = preset;
    }
  });
  
  await writePresets(merged);
  return merged;
}

/**
 * Get a specific preset by key
 */
export async function getPreset(key: string): Promise<Preset | undefined> {
  const presets = await getPresets();
  return presets[key];
}

/**
 * Add or update a preset
 */
export async function setPreset(key: string, preset: Preset): Promise<void> {
  const presets = await getPresets();
  presets[key] = preset;
  await writePresets(presets);
}

/**
 * Delete a preset
 */
export async function deletePreset(key: string): Promise<boolean> {
  const presets = await getPresets();
  if (key in presets) {
    delete presets[key];
    await writePresets(presets);
    return true;
  }
  return false;
}

/**
 * Get default parameters from a preset
 */
export function getParamsFromPreset(preset: Preset): Params {
  return {
    prompt: preset.prompt,
    negative_prompt: preset.negative_prompt,
    denoise_strength: preset.denoise_strength,
    guidance_scale: preset.guidance_scale,
    steps: preset.steps,
    ip_weight: preset.ip_weight,
    ip_adapter_style_weight: preset.ip_adapter_style_weight,
    ip_adapter_color_weight: preset.ip_adapter_color_weight,
    use_controlnet: preset.controlnet.enabled,
    controlnet_type: preset.controlnet.type,
    controlnet_weight: preset.controlnet.weight,
    width: 512, // Memory-safe resolution for SDXL on Mac
    height: 512, // Memory-safe resolution for SDXL on Mac
    batch_size: 1
  };
}

/**
 * Apply preset to parameters object
 */
export function applyPresetToParams(params: Params, preset: Preset): Params {
  const presetParams = getParamsFromPreset(preset);
  return {
    ...params,
    ...presetParams,
    // Keep some existing values that shouldn't be overridden
    seed: params.seed,
    batch_size: params.batch_size,
    width: params.width,
    height: params.height
  };
}

/**
 * Get the default preset (first one or __default__)
 */
export async function getDefaultPreset(): Promise<Preset | undefined> {
  const presets = await getPresets();
  return presets['__default__'] || Object.values(presets)[0];
}

/**
 * Set the default preset
 */
export async function setDefaultPreset(preset: Preset): Promise<void> {
  await setPreset('__default__', preset);
}

/**
 * Get recommended parameter ranges for experiments
 */
export function getRecommendedRanges() {
  return {
    sampler: ["dpmpp_2m_sde", "euler_a"],
    steps: [22, 28, 34],
    guidance_scale: [4.0, 5.5, 7.0],
    denoise_strength: {
      style_preserving: [0.35, 0.45, 0.55],
      balanced: [0.6, 0.7],
      transforming: [0.8, 0.9]
    },
    ip_adapter_weight: [0.75, 0.6, 0.45, 0.3],
    controlnet_weight: [0.0, 0.2, 0.35],
    seed: ["fixed:42", "fixed:1337", "random:2"],
    width: [1024],
    height: [1024]
  };
}

/**
 * Get recommended prompt templates
 */
export function getRecommendedPrompts() {
  return {
    base_prompt: "highly detailed, clean linework, sharp silhouette, cohesive color palette, subtle rim light, studio lighting, stylized comic look, varnished finish",
    character_variation: "new character concept: [role/archetype], distinct silhouette, iconic accessories, pose [dynamic/neutral], expressive face",
    style_tethers: "consistent brushwork, style continuity with original drawing, same material rendering",
    negative_prompt: "text, watermark, signature, logo, frame, border, extra fingers, extra limbs, deformed hands, lowres, blurry, grainy, jpeg artifacts, mutilated, disfigured, nsfw"
  };
}