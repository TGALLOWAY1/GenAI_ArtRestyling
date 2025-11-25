import { NextRequest, NextResponse } from "next/server";
import { updateTags, getAllTags } from "@/lib/manifest";

// GET /api/tag - Get all tags
export async function GET() {
  try {
    const tags = await getAllTags();
    return NextResponse.json({ tags });
  } catch (error) {
    console.error('Failed to get tags:', error);
    return NextResponse.json(
      { error: 'Failed to get tags' },
      { status: 500 }
    );
  }
}

// POST /api/tag - Batch add/remove tags
export async function POST(req: NextRequest) {
  try {
    const { ids, tags, action } = await req.json();
    
    if (!Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json(
        { error: 'ids must be a non-empty array' },
        { status: 400 }
      );
    }
    
    if (!Array.isArray(tags) || tags.length === 0) {
      return NextResponse.json(
        { error: 'tags must be a non-empty array' },
        { status: 400 }
      );
    }
    
    if (!['add', 'remove', 'overwrite'].includes(action)) {
      return NextResponse.json(
        { error: 'action must be "add", "remove", or "overwrite"' },
        { status: 400 }
      );
    }
    
    // Validate tags are strings
    for (const tag of tags) {
      if (typeof tag !== 'string' || tag.trim().length === 0) {
        return NextResponse.json(
          { error: 'All tags must be non-empty strings' },
          { status: 400 }
        );
      }
    }
    
    await updateTags(ids, tags, action);
    
    return NextResponse.json({ 
      success: true, 
      updated: ids.length,
      tags,
      action
    });
    
  } catch (error) {
    console.error('Failed to update tags:', error);
    return NextResponse.json(
      { error: 'Failed to update tags' },
      { status: 500 }
    );
  }
}