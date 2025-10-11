import { NextRequest, NextResponse } from "next/server";
import { deleteVariation, findVariation } from "@/lib/manifest";
import fs from "fs/promises";
import path from "path";

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const variationId = params.id;
    
    const variation = await findVariation(variationId);
    if (!variation) {
      return NextResponse.json(
        { error: "Variation not found" },
        { status: 404 }
      );
    }
    
    return NextResponse.json({ variation });
    
  } catch (error) {
    console.error("Failed to get variation:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const variationId = params.id;
    
    // Get variation details before deletion
    const variation = await findVariation(variationId);
    if (!variation) {
      return NextResponse.json(
        { error: "Variation not found" },
        { status: 404 }
      );
    }
    
    // Delete the file
    try {
      const filePath = path.join(process.cwd(), variation.path.startsWith('/') ? variation.path.slice(1) : variation.path);
      await fs.unlink(filePath);
      console.log(`Deleted variation file: ${filePath}`);
    } catch (fileError) {
      console.warn(`Failed to delete variation file: ${variation.path}`, fileError);
      // Continue with manifest deletion even if file deletion fails
    }
    
    // Delete from manifest
    const deleted = await deleteVariation(variationId);
    if (!deleted) {
      return NextResponse.json(
        { error: "Failed to delete variation from manifest" },
        { status: 500 }
      );
    }
    
    return NextResponse.json({ 
      message: "Variation deleted successfully",
      variationId 
    });
    
  } catch (error) {
    console.error("Failed to delete variation:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}