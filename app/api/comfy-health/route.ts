import { NextResponse } from "next/server";
import { COMFY_URL } from "@/lib/comfyHealth";

export async function GET() {
  try {
    // Check if ComfyUI is running
    const response = await fetch(`${COMFY_URL}/system_stats`);
    if (!response.ok) {
      return NextResponse.json({
        status: 'error',
        message: 'ComfyUI is not running',
        details: `Failed to connect to ${COMFY_URL}`
      }, { status: 503 });
    }

    // Get available models
    const objectInfoResponse = await fetch(`${COMFY_URL}/object_info`);
    if (!objectInfoResponse.ok) {
      return NextResponse.json({
        status: 'error',
        message: 'Failed to get ComfyUI model information',
        details: `HTTP ${objectInfoResponse.status}`
      }, { status: 500 });
    }

    const objectInfo = await objectInfoResponse.json();
    const checkpointInfo = objectInfo?.CheckpointLoaderSimple?.input?.required?.ckpt_name;
    
    // ComfyUI returns an array where the first element is the list of available checkpoints
    let availableCheckpoints: string[] = [];
    if (Array.isArray(checkpointInfo) && checkpointInfo.length > 0) {
      const checkpoints = checkpointInfo[0];
      if (Array.isArray(checkpoints)) {
        availableCheckpoints = checkpoints;
      }
    }

    return NextResponse.json({
      status: 'ok',
      comfyui_url: COMFY_URL,
      available_checkpoints: availableCheckpoints,
      has_models: availableCheckpoints.length > 0,
      message: availableCheckpoints.length === 0 
        ? 'No model checkpoints found. Run: node scripts/download-model.js sdxl-base'
        : `Found ${availableCheckpoints.length} model(s) available`
    });

  } catch (error) {
    return NextResponse.json({
      status: 'error',
      message: 'ComfyUI health check failed',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
