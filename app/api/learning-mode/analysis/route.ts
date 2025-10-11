import { NextResponse } from 'next/server';
import { analyzeParameterSuccess } from '@/lib/manifest';

// GET /api/learning-mode/analysis - Get analyzed success patterns
export async function GET() {
  try {
    const analysis = await analyzeParameterSuccess();
    
    return NextResponse.json(analysis);
  } catch (error) {
    console.error('Error analyzing parameter success:', error);
    return NextResponse.json(
      { error: 'Failed to analyze parameter success' },
      { status: 500 }
    );
  }
}
