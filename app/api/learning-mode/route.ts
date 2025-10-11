import { NextRequest, NextResponse } from 'next/server';
import { 
  getLearningMode, 
  setLearningMode, 
  getParameterHistory, 
  analyzeParameterSuccess 
} from '@/lib/manifest';

// GET /api/learning-mode - Get current learning mode state and basic stats
export async function GET() {
  try {
    const learningMode = await getLearningMode();
    const analysis = await analyzeParameterSuccess();
    
    return NextResponse.json({
      learningMode,
      stats: {
        totalTracked: analysis.totalTracked,
        totalSaved: analysis.totalSaved,
        totalDeleted: analysis.totalDeleted,
        successRate: analysis.successRate
      }
    });
  } catch (error) {
    console.error('Error getting learning mode:', error);
    return NextResponse.json(
      { error: 'Failed to get learning mode state' },
      { status: 500 }
    );
  }
}

// POST /api/learning-mode - Toggle learning mode on/off
export async function POST(request: NextRequest) {
  try {
    const { enabled } = await request.json();
    
    if (typeof enabled !== 'boolean') {
      return NextResponse.json(
        { error: 'Invalid request: enabled must be a boolean' },
        { status: 400 }
      );
    }
    
    await setLearningMode(enabled);
    
    return NextResponse.json({
      success: true,
      learningMode: enabled,
      message: `Parameter learning mode ${enabled ? 'enabled' : 'disabled'}`
    });
  } catch (error) {
    console.error('Error setting learning mode:', error);
    return NextResponse.json(
      { error: 'Failed to set learning mode' },
      { status: 500 }
    );
  }
}
