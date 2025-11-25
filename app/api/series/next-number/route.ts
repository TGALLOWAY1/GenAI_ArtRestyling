import { NextRequest, NextResponse } from 'next/server';
import { getNextSeriesNumber } from '@/lib/manifest';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { baseName, count } = body;

    if (!baseName || typeof baseName !== 'string') {
      return NextResponse.json({ error: 'baseName is required' }, { status: 400 });
    }

    if (!count || typeof count !== 'number' || count <= 0) {
      return NextResponse.json({ error: 'count must be a positive number' }, { status: 400 });
    }

    // Get the starting number for this series
    const startingNumber = await getNextSeriesNumber(baseName);
    
    // Create a map of sequential numbers for the requested count
    const numberMap = new Map<string, number>();
    for (let i = 0; i < count; i++) {
      // Use a temporary key that will be replaced with actual item IDs
      numberMap.set(`item_${i}`, startingNumber + i);
    }

    return NextResponse.json({
      success: true,
      startingNumber,
      count,
      numberMap: Array.from(numberMap.entries())
    });

  } catch (error) {
    console.error('Error getting series numbers:', error);
    return NextResponse.json({ 
      error: `Failed to get series numbers: ${error instanceof Error ? error.message : 'Unknown error'}` 
    }, { status: 500 });
  }
}
