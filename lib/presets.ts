export const PRESETS = {
  "villain-spiky": {
    prompt: "villain creature, jagged carapace, asymmetrical horns, fractured silhouette, high-contrast inked shading",
    negative_prompt: "text, watermark, signature, photoreal, realistic skin, 3d render",
    denoise_strength: 0.65,
    guidance_scale: 2.5,
    stepsDraft: 4,
    stepsRefine: 24,
    ip_weight: 0.85,
    controlnet: { enabled: true, type: "lineart", weight: 0.4 }
  },
  "villain-shadow": {
    prompt: "shadow-twisted counterpart, elongated limbs, void gradients, thorn motifs, strong negative space",
    negative_prompt: "photoreal skin, text, realistic, 3d render, smooth gradients",
    denoise_strength: 0.60,
    guidance_scale: 2.2,
    stepsDraft: 4,
    stepsRefine: 22,
    ip_weight: 0.90,
    controlnet: { enabled: false, type: "lineart", weight: 0.0 }
  },
  "style-preserve": {
    prompt: "creature variant, similar art style, same linework, consistent palette",
    negative_prompt: "text, watermark, signature, photoreal, realistic, 3d render, different art style",
    denoise_strength: 0.45,
    guidance_scale: 2.0,
    stepsDraft: 4,
    stepsRefine: 20,
    ip_weight: 0.95,
    controlnet: { enabled: true, type: "lineart", weight: 0.3 }
  }
} as const;