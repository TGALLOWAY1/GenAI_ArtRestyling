// /app/api/images/route.ts
import { NextResponse } from 'next/server';
import { readManifest } from '@/lib/manifest';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  // Optional: ?refresh=1 hook here if you have re-probe logic
  const m = await readManifest();
  return NextResponse.json({ originals: m.originals, variations: m.variations }, { status: 200 });
}