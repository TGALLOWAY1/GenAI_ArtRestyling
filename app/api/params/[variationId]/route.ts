import { NextResponse } from 'next/server';
import { updateVariationParams, findVariation } from '@/lib/manifest';
import { Params } from '@/lib/types';

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ variationId: string }> }
) {
  try {
    const { variationId } = await params;
    
    if (!variationId) {
      return NextResponse.json(
        { error: 'Variation ID is required' },
        { status: 400 }
      );
    }
    
    const body = await request.json();
    const { params: newParams } = body;
    
    if (!newParams || typeof newParams !== 'object') {
      return NextResponse.json(
        { error: 'Invalid parameters object' },
        { status: 400 }
      );
    }
    
    // Find the variation
    const variation = await findVariation(variationId);
    if (!variation) {
      return NextResponse.json(
        { error: 'Variation not found' },
        { status: 404 }
      );
    }
    
    // Update parameters
    const updatedVariation = await updateVariationParams(variationId, newParams as Partial<Params>);
    
    if (!updatedVariation) {
      return NextResponse.json(
        { error: 'Failed to update variation parameters' },
        { status: 500 }
      );
    }
    
    return NextResponse.json({
      id: updatedVariation.id,
      params: updatedVariation.params
    });
    
  } catch (error) {
    console.error('Failed to update variation parameters:', error);
    return NextResponse.json(
      { error: 'Failed to update variation parameters', details: String(error) },
      { status: 500 }
    );
  }
}
