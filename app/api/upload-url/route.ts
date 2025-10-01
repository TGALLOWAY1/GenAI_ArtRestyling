// /app/api/upload-url/route.ts
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";

export async function POST(req: NextRequest) {
  try {
    const { mime } = await req.json();
    console.log('upload-url received mime:', mime);
    
    const ext = mime === "image/png" ? "png" : "jpg";
    const key = `uploads/${randomUUID()}.${ext}`;
    
    console.log('Generated key:', key);

    // For dev: we fake a presign by accepting a PUT to local-put
    const response = {
      url: `/api/local-put?key=${encodeURIComponent(key)}`,
      key
    };
    
    console.log('Returning upload URL:', response.url);
    return NextResponse.json(response);
  } catch (error) {
    console.error('upload-url error:', error);
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Unknown error' }, { status: 500 });
  }
}
