import { NextRequest, NextResponse } from "next/server";
import { updateSeriesTags, getSeriesList, removeSeries } from "@/lib/manifest";

// GET /api/series - Get series list with counts
export async function GET() {
  try {
    const seriesList = await getSeriesList();
    return NextResponse.json({ series_tags: seriesList });
  } catch (error) {
    console.error('Failed to get series list:', error);
    return NextResponse.json(
      { error: 'Failed to get series list' },
      { status: 500 }
    );
  }
}

// POST /api/series - Batch set/clear series_tags
export async function POST(req: NextRequest) {
  try {
    const { ids, series_tags } = await req.json();
    
    if (!Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json(
        { error: 'ids must be a non-empty array' },
        { status: 400 }
      );
    }
    
    // series_tags can be null (to clear) or a string
    if (series_tags !== null && typeof series_tags !== 'string') {
      return NextResponse.json(
        { error: 'series_tags must be a string or null' },
        { status: 400 }
      );
    }
    
    await updateSeriesTags(ids, series_tags);
    
    return NextResponse.json({ 
      success: true, 
      updated: ids.length,
      series_tags: series_tags || null
    });
    
  } catch (error) {
    console.error('Failed to update series_tags:', error);
    return NextResponse.json(
      { error: 'Failed to update series_tags' },
      { status: 500 }
    );
  }
}

// DELETE /api/series - Remove a series (clear series_tags for all images in that series)
export async function DELETE(req: NextRequest) {
  try {
    const { seriesName } = await req.json();
    
    if (!seriesName || typeof seriesName !== 'string') {
      return NextResponse.json(
        { error: 'seriesName must be a non-empty string' },
        { status: 400 }
      );
    }
    
    await removeSeries(seriesName);
    
    return NextResponse.json({ 
      success: true, 
      removed: seriesName
    });
    
  } catch (error) {
    console.error('Failed to remove series:', error);
    return NextResponse.json(
      { error: 'Failed to remove series' },
      { status: 500 }
    );
  }
}
