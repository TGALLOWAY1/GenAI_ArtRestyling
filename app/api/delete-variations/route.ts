import { NextRequest, NextResponse } from 'next/server';
import { readManifest, writeManifest, getLearningMode, recordParameterAction, generateParamHash } from '@/lib/manifest';
import fs from 'fs';
import path from 'path';

export async function DELETE(request: NextRequest) {
  try {
    const { sourceId } = await request.json();
    
    // Read current manifest
    const manifest = await readManifest();
    
    // Find all variant photos associated with the source ID
    // Support both new and legacy formats
    const variantsToDelete = manifest.variations.filter(variant => 
      sourceId ? variant.parentId === sourceId : true
    );
    
    if (variantsToDelete.length === 0) {
      return NextResponse.json({ 
        message: sourceId ? `No variations found for source ${sourceId}` : 'No variations found',
        deletedCount: 0 
      });
    }

    let deletedCount = 0;
    let errorCount = 0;
    
    // Track parameter actions if learning mode is enabled
    const learningMode = await getLearningMode();
    
    // Delete each variant
    for (const variant of variantsToDelete) {
      try {
        // Track parameter action if learning mode is enabled
        if (learningMode) {
          try {
            const paramsHash = generateParamHash(variant.params || {});
            await recordParameterAction({
              variationId: variant.id,
              parentId: variant.parentId,
              params: variant.params || {},
              paramsHash,
              action: 'deleted',
              presetUsed: variant.params?.presetUsed
            });
          } catch (trackingError) {
            console.warn(`Failed to track parameter action for ${variant.id}:`, trackingError);
          }
        }
        
        // Delete the physical file
        const filePath = variant.path.startsWith('/') 
          ? path.join(process.cwd(), 'public', variant.path)
          : path.join(process.cwd(), variant.path);
          
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
          deletedCount++;
        }
        
        // Remove from manifest
        const variantIndex = manifest.variations.findIndex(v => v.id === variant.id);
        if (variantIndex !== -1) {
          manifest.variations.splice(variantIndex, 1);
        }
      } catch (error) {
        console.error(`Failed to delete variant ${variant.id}:`, error);
        errorCount++;
      }
    }
    
    // Write updated manifest
    await writeManifest(manifest);
    
    return NextResponse.json({ 
      success: true, 
      message: `Deleted ${deletedCount} variation images`,
      deletedCount,
      errorCount,
      total: variantsToDelete.length
    });
    
  } catch (error) {
    console.error('Bulk delete variations error:', error);
    return NextResponse.json(
      { error: 'Failed to delete variations' }, 
      { status: 500 }
    );
  }
}
