import { NextRequest, NextResponse } from "next/server";
import { appendImage } from "@/lib/store";
import { randomUUID } from "crypto";

export async function POST(req: NextRequest) {
  const { key, tags = [] } = await req.json();
  // Extract filename from key (e.g., "uploads/filename.jpg" -> "filename")
  const filename = key.split('/').pop()?.replace(/\.[^/.]+$/, "") || `upload_${Date.now()}`;
  const row = await appendImage({
    id: filename,
    type: "hero",
    path: `/${key}`,
    tags: ["hero", ...(tags ?? [])],
    createdAt: Date.now()
  });
  return NextResponse.json({ image: row });
}