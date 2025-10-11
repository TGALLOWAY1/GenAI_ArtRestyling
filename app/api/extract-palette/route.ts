import { NextResponse } from "next/server";
import { findImage } from "@/lib/store";
import { extractColorPalette } from "@/lib/colorPalette";
import path from "path";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const src = await findImage(body.sourceId);
    if (!src || src.type !== "hero") return NextResponse.json({ error: "hero not found" }, { status: 400 });
    
    const absPath = path.join(process.cwd(), "public", src.path);
    
    // Extract color palette from the image
    const palette = await extractColorPalette(absPath, 5);
    
    return NextResponse.json({
      colors: palette.hexColors,
      promptAddition: palette.promptAddition,
      success: true
    });
  } catch (error) {
    console.error('Color palette extraction error:', error);
    
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    
    return NextResponse.json({ 
      error: 'Failed to extract color palette',
      details: errorMessage
    }, { status: 500 });
  }
}
