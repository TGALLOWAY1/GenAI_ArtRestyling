// /app/api/blends/route.ts
// Get blends by image ID

import { NextRequest, NextResponse } from 'next/server';
import { getBlendsByImage } from '@/lib/manifest';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const imageId = searchParams.get('imageId');

    if (!imageId) {
      return NextResponse.json({ error: 'Missing imageId parameter' }, { status: 400 });
    }

    const blends = await getBlendsByImage(imageId);
    return NextResponse.json({ blends });

  } catch (error) {
    console.error('Error fetching blends:', error);
    return NextResponse.json(
      { error: 'Failed to fetch blends' },
      { status: 500 }
    );
  }
}
