import { NextResponse } from "next/server";

/**
 * Cancel Generation Endpoint
 * 
 * This endpoint provides server-side support for cancelling generation operations.
 * It implements the first-tier cleanup mechanism for the generation manager.
 */

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { generationId } = body;
    
    if (!generationId) {
      return NextResponse.json({ error: "Generation ID required" }, { status: 400 });
    }
    
    // Set a flag that the client-side generation can check
    // Note: In a production system, you'd want to use Redis or similar for distributed state
    console.log(`Server-side cancel request for generation: ${generationId}`);
    
    // Try to interrupt the generation process early
    // This is mainly for logging and coordination
    const cancelledGenerations = (global as any).cancelledGenerations || new Set();
    cancelledGenerations.add(generationId);
    (global as any).cancelledGenerations = cancelledGenerations;
    
    return NextResponse.json({ 
      success: true, 
      generationId,
      message: "Cancellation signal sent" 
    });
    
  } catch (error) {
    console.error('Cancel generation error:', error);
    return NextResponse.json({ 
      error: 'Failed to process cancellation request' 
    }, { status: 500 });
  }
}
