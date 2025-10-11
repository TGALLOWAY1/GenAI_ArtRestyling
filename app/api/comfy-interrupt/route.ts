import { NextResponse } from "next/server";
import { COMFY_URL } from "@/lib/comfyHealth";

/**
 * ComfyUI Interrupt Endpoint
 * 
 * Provides a reliable way to interrupt ComfyUI queue operations
 * with proper error handling and timeout protection.
 */

export async function POST(req: Request) {
  try {
    console.log('Attempting to interrupt ComfyUI queue...');
    
    // Create abort controller with timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000); // 3 second timeout
    
    const response = await fetch(`${COMFY_URL}/interrupt`, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'User-Agent': 'AI-Art-Generator/1.0'
      },
      signal: controller.signal
    });
    
    clearTimeout(timeoutId);
    
    if (response.ok) {
      console.log('ComfyUI queue interrupted successfully');
      return NextResponse.json({ 
        success: true, 
        message: 'ComfyUI queue interrupted successfully',
        status: 'interrupted'
      });
    } else {
      console.warn(`ComfyUI interrupt failed: ${response.status} ${response.statusText}`);
      return NextResponse.json({ 
        success: false, 
        error: `ComfyUI interrupt failed: ${response.status}`,
        status: 'failed'
      }, { status: response.status });
    }
    
  } catch (error) {
    console.error('ComfyUI interrupt error:', error);
    
    // Provide helpful error messages
    if (error instanceof Error) {
      if (error.name === 'AbortError') {
        return NextResponse.json({ 
          success: false, 
          error: 'ComfyUI interrupt timed out',
          status: 'timeout'
        }, { status: 408 });
      } else if (error.message.includes('ECONNREFUSED')) {
        return NextResponse.json({ 
          success: false, 
          error: 'Cannot connect to ComfyUI - service may be down',
          status: 'disconnected'
        }, { status: 503 });
      }
    }
    
    return NextResponse.json({ 
      success: false, 
      error: 'Failed to interrupt ComfyUI queue',
      status: 'error'
    }, { status: 500 });
  }
}
