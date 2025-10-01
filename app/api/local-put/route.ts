// /app/api/local-put/route.ts
import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export async function PUT(req: NextRequest) {
  try {
    const key = new URL(req.url).searchParams.get("key");
    console.log('local-put received key:', key);
    
    if (!key) {
      console.error('Missing key parameter');
      return NextResponse.json({ error: "missing key" }, { status: 400 });
    }

    const fullPath = path.join(process.cwd(), "public", key);
    console.log('Writing to path:', fullPath);
    
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });

    const buffer = Buffer.from(await req.arrayBuffer());
    console.log('Buffer size:', buffer.length);
    
    fs.writeFileSync(fullPath, buffer);
    console.log('File written successfully');
    
    return NextResponse.json({ ok: true, path: `/${key}` });
  } catch (error) {
    console.error('local-put error:', error);
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Unknown error' }, { status: 500 });
  }
}
