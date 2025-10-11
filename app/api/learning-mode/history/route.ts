import { NextResponse } from 'next/server';
import { getParameterHistory, analyzeParameterSuccess } from '@/lib/manifest';

// GET /api/learning-mode/history - Get full parameter history
export async function GET() {
  try {
    const history = await getParameterHistory();
    
    return NextResponse.json({
      history: history.map(h => ({
        id: h.id,
        timestamp: h.timestamp,
        variationId: h.variationId,
        parentId: h.parentId,
        paramsHash: h.paramsHash,
        action: h.action,
        presetUsed: h.presetUsed,
        params: h.params
      }))
    });
  } catch (error) {
    console.error('Error getting parameter history:', error);
    return NextResponse.json(
      { error: 'Failed to get parameter history' },
      { status: 500 }
    );
  }
}
