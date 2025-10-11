// /app/api/cleanup-temp/route.ts - Cleanup old temporary variations
import { NextResponse } from 'next/server';
import { cleanupOldTempFiles } from '@/lib/temp-storage';

export async function POST() {
  try {
    const cleanedCount = await cleanupOldTempFiles();
    
    return NextResponse.json({
      success: true,
      cleanedCount,
      message: `Cleaned up ${cleanedCount} old temporary files`
    });
  } catch (error) {
    console.error('Error during temp cleanup:', error);
    return NextResponse.json(
      { error: 'Failed to cleanup temporary files' },
      { status: 500 }
    );
  }
}
