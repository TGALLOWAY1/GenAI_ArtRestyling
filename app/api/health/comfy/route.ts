// /app/api/health/comfy/route.ts
import { NextResponse } from "next/server";
import { comfyIsUp, COMFY_URL } from "@/lib/comfyHealth";

export async function GET() {
  const up = await comfyIsUp();
  return NextResponse.json({ ok: up, url: COMFY_URL });
}
