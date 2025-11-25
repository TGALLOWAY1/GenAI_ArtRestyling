import { NextResponse } from "next/server";
import { mkdir } from "fs/promises";
import fs from "node:fs/promises";
import path from "path";
import sharp from "sharp";
import { randomUUID } from "crypto";
import { editImages, mapSize } from "@/lib/dalle";
import { appendVariation, findOriginalById } from "@/lib/manifest";
import { generateThumbs } from "@/lib/thumbs";

// Simple single-flight mutex in memory
let generating = false;

export async function POST(req: Request) {
  // Single-flight protection
  if (generating) {
    return NextResponse.json({ error: "busy" }, { status: 429 });
  }

  try {
    const body = await req.json();
    const { sourceId, prompt, n = 1 } = body;
    
    if (!sourceId) {
      return NextResponse.json({ error: "sourceId required" }, { status: 400 });
    }

    if (!prompt) {
      return NextResponse.json({ error: "prompt required" }, { status: 400 });
    }

    // Find the original image
    const original = await findOriginalById(sourceId);
    if (!original) {
      return NextResponse.json({ error: 'source not found' }, { status: 404 });
    }

    const absSourcePath = path.join(process.cwd(), 'public', original.path);
    const buffers = await editImages({ 
      prompt, 
      imagePath: absSourcePath, 
      width: 1024, 
      height: 1024, 
      n: Math.min(n, 4) // Limit to 4 images max
    });

    if (buffers.length === 0) {
      throw new Error('no images returned from OpenAI');
    }

    const outDir = path.join(process.cwd(), 'public', 'uploads', 'variations');
    await mkdir(outDir, { recursive: true });

    const variations = [];

    for (let i = 0; i < buffers.length; i++) {
      const buf = buffers[i];
      const fileName = `var_${sourceId}_${Date.now()}_${i}.png`;
      const absOut = path.join(outDir, fileName);
      await fs.writeFile(absOut, buf);

      const meta = await sharp(absOut).metadata();
      const thumbs = await generateThumbs(absOut, `var_${sourceId}_${Date.now()}_${i}`);
      const relOut = `/uploads/variations/${fileName}`;

      const variation = {
        id: `var_${randomUUID()}`,
        type: "variation" as const,
        parentId: sourceId,
        path: relOut,
        width: meta.width || 1024,
        height: meta.height || 1024,
        mime: 'image/png',
        createdAt: Date.now(),
        saved: true, // Auto-save generated variations
        isTemporary: false,
        prompt,
        negative_prompt: "",
        params: { 
          prompt, 
          engine: 'openai', 
          model: 'gpt-image-1', 
          size: mapSize(1024, 1024),
          n: buffers.length
        },
        thumb: thumbs.sm
      };

      await appendVariation(variation as any);
      variations.push(variation);
    }

    return NextResponse.json({ 
      success: true, 
      variations,
      count: variations.length 
    });

  } catch (error) {
    console.error('Generation error:', error);
    generating = false;
    
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    
    return NextResponse.json({ 
      error: 'Generation failed',
      details: errorMessage
    }, { status: 500 });
  } finally {
    generating = false;
  }
}