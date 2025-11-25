import { NextResponse } from 'next/server';
import { readManifest, getSeriesTagsIndex } from '@/lib/manifest';

export async function GET() {
  try {
    const manifest = await readManifest();
    const seriesIndex = await getSeriesTagsIndex();
    return NextResponse.json({ manifest, seriesIndex }, { status: 200 });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to load manifest' }, { status: 500 });
  }
}


