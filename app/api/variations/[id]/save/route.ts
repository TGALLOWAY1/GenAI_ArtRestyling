import { NextRequest, NextResponse } from "next/server";
import { toggleVariationSaved } from "@/lib/manifest";

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const variationId = params.id;
    
    const variation = await toggleVariationSaved(variationId);
    if (!variation) {
      return NextResponse.json(
        { error: "Variation not found" },
        { status: 404 }
      );
    }
    
    return NextResponse.json({ variation });
    
  } catch (error) {
    console.error("Failed to toggle variation saved status:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
