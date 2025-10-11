#!/usr/bin/env node

// /devtools/seed-fixtures.ts
// Seeds IMAGES/ directory with sample images and resets manifest/presets
// Safe to delete - this tool does not affect core application logic

import fs from 'fs/promises';
import path from 'path';

const IMAGES_DIR = 'IMAGES';
const MANIFEST_PATH = 'manifest.json';
const PRESETS_PATH = 'presets.json';

async function createPlaceholderImage(width: number, height: number, filename: string) {
  // Create a simple SVG placeholder
  const svg = `
    <svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      <rect width="100%" height="100%" fill="#1a1a1f"/>
      <text x="50%" y="50%" text-anchor="middle" dy=".3em" 
            font-family="Arial, sans-serif" font-size="20" fill="#666">
        ${filename}
      </text>
    </svg>
  `.trim();

  await fs.writeFile(path.join('public', IMAGES_DIR, filename), svg);
}

async function resetManifest() {
  const manifest = {
    originals: [],
    variations: []
  };

  await fs.writeFile(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
  console.log('✅ Reset manifest.json');
}

async function resetPresets() {
  const presets = {
    "villain-spiky": {
      prompt: "villain creature, jagged carapace, asymmetrical horns, fractured silhouette, high-contrast inked shading",
      negative_prompt: "text, watermark, signature",
      denoise_strength: 0.56,
      guidance_scale: 3.0,
      stepsDraft: 4,
      stepsRefine: 24,
      ip_weight: 0.8,
      controlnet: { enabled: true, type: "lineart", weight: 0.55 }
    },
    "villain-shadow": {
      prompt: "shadow-twisted counterpart, elongated limbs, void gradients, thorn motifs, strong negative space",
      negative_prompt: "photoreal skin, text",
      denoise_strength: 0.50,
      guidance_scale: 2.8,
      stepsDraft: 4,
      stepsRefine: 22,
      ip_weight: 0.85,
      controlnet: { enabled: false, type: "lineart", weight: 0.0 }
    },
    "hero-classic": {
      prompt: "heroic character, clean lines, balanced composition, strong silhouette",
      negative_prompt: "dark, creepy, text",
      denoise_strength: 0.45,
      guidance_scale: 2.5,
      stepsDraft: 4,
      stepsRefine: 20,
      ip_weight: 0.75,
      controlnet: { enabled: true, type: "lineart", weight: 0.4 }
    }
  };

  await fs.writeFile(PRESETS_PATH, JSON.stringify(presets, null, 2));
  console.log('✅ Reset presets.json');
}

async function createSampleImages() {
  // Ensure IMAGES directory exists
  await fs.mkdir(path.join('public', IMAGES_DIR), { recursive: true });

  // Create sample placeholder images
  const samples = [
    'sample-hero-1.svg',
    'sample-hero-2.svg', 
    'sample-hero-3.svg'
  ];

  for (const filename of samples) {
    await createPlaceholderImage(512, 512, filename);
  }

  console.log(`✅ Created ${samples.length} sample images`);
}

async function main() {
  console.log('🌱 Seeding fixtures...');
  
  try {
    await resetManifest();
    await resetPresets();
    await createSampleImages();
    
    console.log('✅ All fixtures seeded successfully!');
    console.log('');
    console.log('Next steps:');
    console.log('1. Add real images to public/IMAGES/');
    console.log('2. Run npm run dev');
    console.log('3. Visit /lab to test the interface');
  } catch (error) {
    console.error('❌ Failed to seed fixtures:', error);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}
