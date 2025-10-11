import { NextResponse } from "next/server";
import { COMFY_URL } from "@/lib/comfyHealth";

/**
 * Emergency Stop Endpoint
 * 
 * Provides emergency cleanup for all ongoing generation operations.
 * This is a last-resort mechanism when normal cancellation fails.
 */

export async function POST(req: Request) {
  try {
    console.log('EMERGENCY STOP triggered - attempting aggressive cleanup...');
    
    const cleanupOperations = await Promise.allSettled([
      // 1. Interrupt ComfyUI queue
      interruptComfyUI(),
      
      // 2. Clear any server-side generation state
      clearGenerationState(),
      
      // 3. Try to stop any running ComfyUI processes (if possible)
      stopComfyUIProcesses()
    ]);
    
    // Log the results of each operation
    cleanupOperations.forEach((result, index) => {
      const operationName = ['ComfyUI Interrupt', 'State Clear', 'Process Stop'][index];
      if (result.status === 'fulfilled') {
        console.log(`✅ ${operationName}: ${result.value}`);
      } else {
        console.warn(`❌ ${operationName}: ${result.reason}`);
      }
    });
    
  } catch (error) {
    console.error('Emergency stop processing error:', error);
  }
  
  // Always return success - this is a best-effort operation
  return NextResponse.json({ 
    success: true, 
    message: 'Emergency stop executed',
    timestamp: new Date().toISOString()
  });
}

/**
 * Perform ComfyUI interrupt with retry logic
 */
async function interruptComfyUI(): Promise<string> {
  const maxRetries = 3;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const controller = new AbortController();
      setTimeout(() => controller.abort(), 2000);
      
      const response = await fetch(`${COMFY_URL}/interrupt`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'User-Agent': 'Emergency-Stop/1.0'
        },
        signal: controller.signal
      });
      
      if (response.ok) {
        return `ComfyUI interrupted successfully (attempt ${attempt})`;
      } else {
        throw new Error(`HTTP ${response.status}`);
      }
    } catch (error) {
      if (attempt === maxRetries) {
        throw new Error(`ComfyUI interrupt failed after ${maxRetries} attempts: ${error}`);
      }
      // Wait briefly before retry
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }
  
  throw new Error('ComfyUI interrupt failed - all attempts exhausted');
}

/**
 * Clear any server-side generation state
 */
async function clearGenerationState(): Promise<string> {
  try {
    // Clear the global generation mutex if it exists
    if ((global as any).generating) {
      (global as any).generating = false;
    }
    
    // Clear any cancelled generation tracking
    if ((global as any).cancelledGenerations) {
      (global as any).cancelledGenerations.clear();
    }
    
    return 'Generation state cleared';
  } catch (error) {
    throw new Error(`Failed to clear state: ${error}`);
  }
}

/**
 * Attempt to stop ComfyUI processes (limited scope)
 */
async function stopComfyUIProcesses(): Promise<string> {
  try {
    const fs = require('fs');
    const path = require('path');
    
    // Check if there's a ComfyUI process tracking file we can clear
    const comfyPath = process.env.COMFY_PATH || './ComfyUI';
    const processFile = path.join(comfyPath, '.comfy-process-lock');
    
    if (fs.existsSync(processFile)) {
      fs.unlinkSync(processFile);
      return 'ComfyUI process lock cleared';
    }
    
    return 'No ComfyUI process locks found';
  } catch (error) {
    throw new Error(`Failed to clean ComfyUI processes: ${error}`);
  }
}
