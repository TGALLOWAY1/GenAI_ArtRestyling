import { NextRequest, NextResponse } from 'next/server';
import { createVariations, toggleSave, deleteVariation } from '@/lib/core';
import { readManifest, writeManifest, getLearningMode, recordParameterAction, generateParamHash } from '@/lib/manifest';

// GET /api/variations?parentId=123&showSaved=true
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const parentId = searchParams.get('parentId');
    const showSaved = searchParams.get('showSaved') !== 'false';

    const manifest = await readManifest();
    let variations = manifest.variations;

    // Filter by parentId if provided
    if (parentId) {
      variations = variations.filter(v => v.parentId === parentId);
    }

    // Filter by saved status if showSaved is false
    if (!showSaved) {
      variations = variations.filter(v => !v.saved);
    }

    return NextResponse.json({
      variations: variations.map(v => ({
        id: v.id,
        path: v.path,
        tempPath: v.tempPath,
        thumb: v.thumb,
        parentId: v.parentId,
        saved: v.saved,
        isTemporary: v.isTemporary,
        width: v.width,
        height: v.height,
        mime: v.mime,
        createdAt: v.createdAt,
        prompt: v.prompt,
        negative_prompt: v.negative_prompt,
        params: v.params,
        paramsHash: v.paramsHash,
        rating: v.rating,
        steps: v.steps,
        guidance_scale: v.guidance_scale,
        denoise_strength: v.denoise_strength,
        seed: v.seed,
        ip_adapter_weight: v.ip_adapter_weight,
        controlnet: v.controlnet,
        loras: v.loras,
        sampler: v.sampler
      }))
    });
  } catch (error) {
    console.error('Error fetching variations:', error);
    return NextResponse.json(
      { error: 'Failed to fetch variations' },
      { status: 500 }
    );
  }
}

// POST /api/variations - Generate new variations
export async function POST(request: NextRequest) {
  try {
    // Create AbortController from request signal
    const abortController = new AbortController();
    
    // Handle request cancellation
    request.signal?.addEventListener('abort', () => {
      abortController.abort();
    });

    const body = await request.json();
    const { sourceId, prompt, negative_prompt, params, batch } = body;

    if (!sourceId || !prompt) {
      return NextResponse.json(
        { error: 'Missing required fields: sourceId, prompt' },
        { status: 400 }
      );
    }

    const variations = await createVariations({
      sourceId,
      prompt,
      negative_prompt,
      params,
      batch: batch || 4
    }, abortController.signal);

    return NextResponse.json({
      variations: variations.map(v => ({
        id: v.id,
        path: v.path,
        thumb: v.thumb,
        parentId: v.parentId,
        saved: v.saved
      }))
    });
  } catch (error) {
    // Handle cancellation gracefully
    if (error instanceof Error && error.message.includes('aborted')) {
      return NextResponse.json(
        { error: 'Generation cancelled by user', cancelled: true },
        { status: 200 } // Return 200 for cancellation, not an error
      );
    }
    
    // Handle ComfyUI connectivity issues specifically
    if (error instanceof Error && error.message.includes('ComfyUI is not reachable')) {
      return NextResponse.json(
        { 
          error: 'ComfyUI is not running',
          message: 'Please start ComfyUI by running: npm run dev:comfy',
          details: 'ComfyUI server is required for image generation',
          action: 'start_comfyui'
        },
        { status: 503 } // Service Unavailable
      );
    }
    
    console.error('Error creating variations:', error);
    console.error('Error details:', {
      message: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : 'No stack trace'
    });
    return NextResponse.json(
      { error: 'Failed to generate variations', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

// PUT /api/variations - Toggle save status
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, saved } = body;

    if (!id || typeof saved !== 'boolean') {
      return NextResponse.json(
        { error: 'Missing required fields: id, saved' },
        { status: 400 }
      );
    }

    // Get variation before updating to capture params
    const manifest = await readManifest();
    const variation = manifest.variations.find(v => v.id === id);
    
    if (!variation) {
      return NextResponse.json(
        { error: 'Variation not found' },
        { status: 404 }
      );
    }

    await toggleSave(id, saved);
    
    // Track parameter action if learning mode is enabled
    const learningMode = await getLearningMode();
    if (learningMode) {
      try {
        const paramsHash = generateParamHash(variation.params || {});
        await recordParameterAction({
          variationId: id,
          parentId: variation.parentId,
          params: variation.params || {},
          paramsHash,
          action: saved ? 'saved' : 'deleted',
          presetUsed: variation.params?.presetUsed // This would need to be added to variation creation
        });
      } catch (trackingError) {
        console.warn('Failed to track parameter action:', trackingError);
        // Don't fail the main operation if tracking fails
      }
    }

    return NextResponse.json({ 
      variation, 
      saved: variation.saved 
    });
  } catch (error) {
    console.error('Error toggling save status:', error);
    return NextResponse.json(
      { error: 'Failed to update save status' },
      { status: 500 }
    );
  }
}

// PATCH /api/variations - Update variation fields (rating, etc.)
export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, rating, saved } = body;

    if (!id) {
      return NextResponse.json(
        { error: 'Missing required field: id' },
        { status: 400 }
      );
    }

    const manifest = await readManifest();
    const variation = manifest.variations.find(v => v.id === id);
    
    if (!variation) {
      return NextResponse.json(
        { error: 'Variation not found' },
        { status: 404 }
      );
    }

    // Update fields
    if (typeof rating === 'number' && rating >= 1 && rating <= 5) {
      variation.rating = rating;
    }
    
    if (typeof saved === 'boolean') {
      variation.saved = saved;
    }

    await writeManifest(manifest);

    return NextResponse.json({ 
      variation, 
      updated: true 
    });
  } catch (error) {
    console.error('Error updating variation:', error);
    return NextResponse.json(
      { error: 'Failed to update variation' },
      { status: 500 }
    );
  }
}

// DELETE /api/variations?id=VAR_123
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { error: 'Missing required parameter: id' },
        { status: 400 }
      );
    }

    // Get variation before deleting to capture params for tracking
    const manifest = await readManifest();
    const variation = manifest.variations.find(v => v.id === id);
    
    if (!variation) {
      return NextResponse.json(
        { error: 'Variation not found' },
        { status: 404 }
      );
    }

    // Track parameter action if learning mode is enabled
    const learningMode = await getLearningMode();
    if (learningMode) {
      try {
        const paramsHash = generateParamHash(variation.params || {});
        await recordParameterAction({
          variationId: id,
          parentId: variation.parentId,
          params: variation.params || {},
          paramsHash,
          action: 'deleted',
          presetUsed: variation.params?.presetUsed
        });
      } catch (trackingError) {
        console.warn('Failed to track parameter action:', trackingError);
        // Don't fail the main operation if tracking fails
      }
    }

    await deleteVariation(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Error deleting variation:', error);
    return NextResponse.json(
      { error: 'Failed to delete variation' },
      { status: 500 }
    );
  }
}