// /lib/dalle.ts - OpenAI Images (gpt-image-1) client wrappers
// Server-only helpers for text-to-image and image-to-image (edits)

import fs from 'node:fs/promises';

type GenerateArgs = {
  prompt: string;
  width?: number;
  height?: number;
  n?: number; // number of images
};

type EditArgs = {
  prompt: string;
  imagePath: string; // absolute path to source image
  width?: number;
  height?: number;
  n?: number; // number of images
};

function requireApiKey(): string {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error('Missing OPENAI_API_KEY');
  return key;
}

// Map arbitrary width/height to supported size strings for gpt-image-1
export function mapSize(width?: number, height?: number): string {
  const w = Math.max(1, Math.floor(width || 1024));
  const h = Math.max(1, Math.floor(height || 1024));

  const ratio = w / h;
  // Choose among 1024x1024, 1792x1024, 1024x1792
  if (ratio >= 1.5) return '1792x1024';
  if (ratio <= 1 / 1.5) return '1024x1792';
  return '1024x1024';
}

// Low-level fetch wrapper with helpful error surfacing
async function fetchJson(url: string, init: RequestInit): Promise<any> {
  const res = await fetch(url, init);
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`OpenAI API ${res.status}: ${text.slice(0, 500)}`);
  }
  return res.json();
}

export async function generateImages(args: GenerateArgs): Promise<Buffer[]> {
  const apiKey = requireApiKey();
  const size = mapSize(args.width, args.height);
  const n = Math.max(1, Math.min(10, Math.floor(args.n || 1)));

  const body = JSON.stringify({
    model: 'gpt-image-1',
    prompt: args.prompt,
    size,
    n,
    quality: 'standard'
  });

  const data = await fetchJson('https://api.openai.com/v1/images/generations', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body
  });

  const items: Array<{ b64_json?: string }> = data?.data || [];
  return items
    .filter(i => i.b64_json)
    .map(i => Buffer.from(i.b64_json as string, 'base64'));
}

export async function editImages(args: EditArgs): Promise<Buffer[]> {
  const apiKey = requireApiKey();
  const size = mapSize(args.width, args.height);
  const n = Math.max(1, Math.min(10, Math.floor(args.n || 1)));

  const fileBuffer = await fs.readFile(args.imagePath);
  const form = new FormData();
  form.set('model', 'gpt-image-1');
  form.set('prompt', args.prompt);
  form.set('size', size);
  form.set('n', String(n));
  // Node 20 provides Blob/FormData globally
  const blob = new Blob([fileBuffer], { type: 'image/png' });
  form.set('image', blob, 'source.png');

  const res = await fetch('https://api.openai.com/v1/images/edits', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`
      // Content-Type set automatically by fetch for multipart forms
    },
    body: form as any
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`OpenAI edits ${res.status}: ${text.slice(0, 500)}`);
  }

  const data = await res.json();
  const items: Array<{ b64_json?: string }> = data?.data || [];
  return items
    .filter(i => i.b64_json)
    .map(i => Buffer.from(i.b64_json as string, 'base64'));
}


