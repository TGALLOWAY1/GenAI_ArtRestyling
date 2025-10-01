import { NextResponse } from "next/server";
import { appendImage } from "@/lib/store";
import { writeFile } from "fs/promises";
import path from "path";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { images, parentId } = body;

    if (!images || !Array.isArray(images) || !parentId) {
      return NextResponse.json({ error: 'Invalid request data' }, { status: 400 });
    }

    const saved: Array<{ id: string; path: string }> = [];

    for (const img of images) {
      const { id, data } = img;
      const rel = `/uploads/${id}.png`;
      const filePath = path.join(process.cwd(), "public", rel);
      
      // Convert base64 back to buffer and save file
      const buffer = Buffer.from(data, 'base64');
      await writeFile(filePath, buffer);
      
      // Add to manifest
      await appendImage({ 
        id, 
        type: "variant", 
        parentId, 
        path: rel, 
        createdAt: Date.now()
      });
      
      saved.push({ id, path: rel });
    }

    return NextResponse.json({ success: true, saved });
  } catch (error) {
    console.error('Error saving images:', error);
    return NextResponse.json({ error: 'Failed to save images' }, { status: 500 });
  }
}
