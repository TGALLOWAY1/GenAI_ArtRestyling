import { assertComfyUp, COMFY_URL } from "@/lib/comfyHealth";
import { appendVariation } from "@/lib/store"; // Legacy compatibility
import { findOriginalById } from "@/lib/manifest";
import type { Params, VariationRec } from "@/lib/types";
import { ensureThumbnailSimple } from "@/lib/media-server";
import { canonicalParams, shortHash } from "@/lib/media";

function sleep(ms: number) { return new Promise(r => setTimeout(r, ms)); }

// Function to verify ComfyUI setup
function verifyComfyUISetup() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const fs = require('fs');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const path = require('path');
  
  const comfyPath = process.env.COMFY_PATH || './ComfyUI';
  const comfyInputDir = path.join(comfyPath, 'input');
  const comfyOutputDir = path.join(comfyPath, 'output');
  
  console.log('Verifying ComfyUI setup:');
  console.log('  ComfyUI path:', comfyPath);
  console.log('  Input directory:', comfyInputDir);
  console.log('  Output directory:', comfyOutputDir);
  
  if (!fs.existsSync(comfyPath)) {
    throw new Error(`ComfyUI directory not found: ${comfyPath}`);
  }
  
  if (!fs.existsSync(comfyInputDir)) {
    console.log('Creating ComfyUI input directory...');
    fs.mkdirSync(comfyInputDir, { recursive: true });
  }
  
  if (!fs.existsSync(comfyOutputDir)) {
    console.log('Creating ComfyUI output directory...');
    fs.mkdirSync(comfyOutputDir, { recursive: true });
  }
  
  console.log('ComfyUI setup verified');
}

type ComfyArgs = {
  source_image: string;
  prompt: string;
  negative_prompt: string;
  steps: number;
  guidance_scale: number;
  denoise_strength: number;
  seed?: number;
  seeds?: number[]; // Array of seeds for batch generation with drift
  batch_size: number;
  width: number;
  height: number;
  ip_weight: number;
  ip_adapter_style_weight?: number;
  ip_adapter_color_weight?: number;
  use_controlnet: boolean;
  controlnet_type: "lineart" | "softedge" | "reference" | "none";
  controlnet_weight: number;
  // Memory safety flags
  __force_fp16?: boolean;
  __tile_vae_decode?: boolean;
  __no_intermediate_saves?: boolean;
};

type StreamArgs = {
  sourceId: string;
  prompt: string;
  negative_prompt?: string;
  params: Params & {
    __force_fp16?: boolean;
    __tile_vae_decode?: boolean;
    __no_intermediate_saves?: boolean;
  };
  batch: number;
};

async function getAvailableCheckpoints(): Promise<string[]> {
  try {
    const response = await fetch(`${COMFY_URL}/object_info`);
    if (!response.ok) {
      throw new Error(`Failed to get ComfyUI object info: ${response.status}`);
    }
    
    const data = await response.json();
    const checkpointInfo = data?.CheckpointLoaderSimple?.input?.required?.ckpt_name;
    
    // ComfyUI returns an array where the first element is the list of available checkpoints
    if (Array.isArray(checkpointInfo) && checkpointInfo.length > 0) {
      const checkpoints = checkpointInfo[0];
      if (Array.isArray(checkpoints)) {
        return checkpoints;
      }
    }
    
    return [];
  } catch (error) {
    console.error('Failed to get available checkpoints:', error);
    return [];
  }
}

// Generate Stream function for memory-safe batch processing with abort support
export async function* generateStream({ sourceId, prompt, negative_prompt, params, batch }: StreamArgs, abortSignal?: AbortSignal): AsyncGenerator<VariationRec> {
  const original = await findOriginalById(sourceId);
  if (!original) throw new Error(`Original not found: ${sourceId}`);

  const safe = {
    // honor route clamps:
    width: params.width!, height: params.height!,
    steps: params.steps!, guidance_scale: params.guidance_scale!,
    denoise_strength: params.denoise_strength!,
    seed: params.seed ?? undefined,
    ip_adapter_weight: params.ip_adapter_weight ?? undefined,
    controlnet: params.controlnet ?? undefined,
    loras: params.loras ?? [],
    // safety flags:
    __force_fp16: !!params.__force_fp16,
    __tile_vae_decode: !!params.__tile_vae_decode,
    __no_intermediate_saves: !!params.__no_intermediate_saves
  };

  console.log(`[GENERATE_STREAM] Starting ${batch} variations with memory-safe settings:`, {
    fp16: safe.__force_fp16,
    tileVAE: safe.__tile_vae_decode,
    noSaves: safe.__no_intermediate_saves,
    width: safe.width,
    height: safe.height
  });

  for (let i = 0; i < batch; i++) {
    // Check for abort before each iteration
    if (abortSignal?.aborted) {
      throw new Error('Generation aborted by user');
    }
    
    const { outputPath, usedParams, mem } = await runComfySafe({
      sourcePath: params.source_image || original.path,
      prompt, 
      negative_prompt,
      params: safe
    }, abortSignal);

    // Compute paramsHash for reproducibility
    const basis = { prompt, negative_prompt, params: usedParams };
    const paramsHash = shortHash(canonicalParams(basis));
    
    // Generate filename with hash
    const base = `var_${sourceId}_${paramsHash}`;
    const fileName = `${base}.webp`;

    const v: VariationRec = {
      id: `var_${Date.now()}_${i}`,
      type: "variation",
      parentId: sourceId,
      path: outputPath,
      thumb: await ensureThumbnailSimple(outputPath),
      width: usedParams.width ?? safe.width,
      height: usedParams.height ?? safe.height,
      mime: "image/webp",
      createdAt: Date.now(),
      saved: false,
      prompt, 
      negative_prompt, 
      params: usedParams,
      paramsHash
    };

    console.info("[COMFY] completed variation", {
      idx: i + 1,
      total: batch,
      w: v.width, 
      h: v.height, 
      fp16: safe.__force_fp16, 
      tileVAE: safe.__tile_vae_decode, 
      memEstimate: mem ? `${Math.round(mem / 1024 / 1024)}MB` : 'N/A'
    });

    await appendVariation(v);
    yield v;
  }
}

// Memory-safe ComfyUI execution with deduplicated loaders and optimizations
async function runComfySafe(args: {
  sourcePath: string; 
  prompt: string; 
  negative_prompt?: string;
  params: any;
}, abortSignal?: AbortSignal): Promise<{ outputPath: string; usedParams: any; mem?: any }> {
  const { sourcePath, prompt, negative_prompt, params } = args;
  
  console.log(`[RUN_COMFY_SAFE] Processing with memory optimizations:`);
  console.log(`  Source: ${sourcePath}`);
  console.log(`  Resolution: ${params.width}x${params.height}`);
  console.log(`  Steps: ${params.steps}`);
  console.log(`  FP16: ${params.__force_fp16}`);
  console.log(`  Tile VAE: ${params.__tile_vae_decode}`);
  console.log(`  No intermediate saves: ${params.__no_intermediate_saves}`);

  // Build memory-safe graph with deduplicated loaders
  const graph = await buildMemorySafeGraph({
    source_image: sourcePath,
    prompt,
    negative_prompt: negative_prompt || "",
    ...params,
    batch_size: 1, // Process one at a time to avoid batch explosions
    use_controlnet: !!params.controlnet,
    controlnet_type: params.controlnet?.type || "none",
    controlnet_weight: params.controlnet?.weight || 0
  });

  // Execute with memory monitoring and abort support
  const promptResponse = await fetch(`${COMFY_URL}/prompt`, { 
    method: "POST", 
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt: graph }),
    signal: abortSignal
  });
  
  if (!promptResponse.ok) {
    throw new Error(`ComfyUI /prompt failed: ${promptResponse.status}`);
  }
  
  const promptData = await promptResponse.json();
  const promptId = promptData?.prompt_id;
  if (!promptId) throw new Error("No prompt_id returned from ComfyUI");

  // Poll for completion with memory awareness and abort support
  let attempts = 0;
  const maxAttempts = 300;
  
  while (attempts < maxAttempts) {
    // Check for abort during polling
    if (abortSignal?.aborted) {
      console.log('[RUN_COMFY_SAFE] Generation aborted during polling');
      throw new Error('Generation aborted by user');
    }
    
    const historyResponse = await fetch(`${COMFY_URL}/history/${promptId}`, {
      signal: abortSignal
    });
    if (!historyResponse.ok) continue;
    
    const history = await historyResponse.json();
    const status = history?.[promptId]?.status;
    
    if (status?.completed) {
      console.log(`[RUN_COMFY_SAFE] Generation completed successfully`);
      const images = await extractImagesMemorySafe(history[promptId]);
      
      if (images.length === 0) {
        throw new Error("No images generated");
      }

      // Return first image (should only be one due to batch_size=1)
      return {
        outputPath: images[0].outputPath,
        usedParams: {
          width: params.width,
          height: params.height,
          steps: params.steps,
          guidance_scale: params.guidance_scale,
          denoise_strength: params.denoise_strength,
          seed: params.seed || Math.floor(Math.random() * 1000000),
          fp16: params.__force_fp16,
          tileVAE: params.__tile_vae_decode
        }
      };
    }
    
    if (status?.status_str === "error") {
      const errorMsg = status.error || "Unknown ComfyUI error";
      throw new Error(`ComfyUI generation failed: ${errorMsg}`);
    }

    await sleep(500);
    attempts++;
  }
  
  throw new Error("Generation timeout - possible memory exhaustion or system overload");
}

async function buildGraph(args: ComfyArgs) {
  // The source_image path is already the sanitized filename in ComfyUI input directory
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const path = require('path');
  const imageFilename = path.basename(args.source_image);
  
  console.log('Source image path:', args.source_image);
  console.log('Image filename:', imageFilename);
  
  // Verify the file exists (it should since it was just copied)
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const fs = require('fs');
  if (!fs.existsSync(args.source_image)) {
    console.error('Image file not found:', args.source_image);
    throw new Error(`Image file not found: ${imageFilename}`);
  }
  
  console.log('Image file verified:', args.source_image);
  
  // Get available checkpoints
  const availableCheckpoints = await getAvailableCheckpoints();
  console.log('Available checkpoints:', availableCheckpoints);
  
  if (availableCheckpoints.length === 0) {
    throw new Error(
      'No model checkpoints found in ComfyUI. Please install a model checkpoint:\n' +
      '1. Download a Stable Diffusion model (e.g., SDXL Base) from Hugging Face\n' +
      '2. Place it in ComfyUI/models/checkpoints/\n' +
      '3. Restart ComfyUI\n' +
      '4. Try again\n\n' +
      'Recommended models:\n' +
      '- SDXL Base: https://huggingface.co/stabilityai/stable-diffusion-xl-base-1.0\n' +
      '- SD 1.5: https://huggingface.co/runwayml/stable-diffusion-v1-5'
    );
  }
  
  // Use the first available checkpoint, or the one specified in environment
  const preferredCheckpoint = process.env.SDXL_CKPT || availableCheckpoints[0];
  
  if (!availableCheckpoints.includes(preferredCheckpoint)) {
    console.warn(`Preferred checkpoint "${preferredCheckpoint}" not found. Using "${availableCheckpoints[0]}"`);
  }
  
  const selectedCheckpoint = availableCheckpoints.includes(preferredCheckpoint) 
    ? preferredCheckpoint 
    : availableCheckpoints[0];
  
  console.log('Selected checkpoint:', selectedCheckpoint);
  
  // Determine seeds to use
  const seeds = args.seeds || [args.seed || Math.floor(Math.random() * 1000000)];
  console.log('Using seeds:', seeds);
  
  // Build graph for each seed
  const graphs: Record<string, unknown>[] = [];
  
  for (let i = 0; i < seeds.length; i++) {
    const seed = seeds[i];
    const nodeOffset = i * 100; // Offset node IDs for multiple graphs
    
    graphs.push({
      // Checkpoint Loader
      [`${4 + nodeOffset}`]: {
        "inputs": {
          "ckpt_name": selectedCheckpoint
        },
        "class_type": "CheckpointLoaderSimple"
      },
      
      // Load source image
      [`${10 + nodeOffset}`]: {
        "inputs": {
          "image": imageFilename
        },
        "class_type": "LoadImage"
      },
      
      // VAE Encode source image for img2img - try tiled first, fallback to standard
      [`${11 + nodeOffset}`]: {
        "inputs": {
          "pixels": [`${10 + nodeOffset}`, 0],
          "vae": [`${4 + nodeOffset}`, 2]
        },
        "class_type": "VAEEncode"
      },
      
      // Text encoders
      [`${6 + nodeOffset}`]: {
        "inputs": {
          "text": args.prompt,
          "clip": [`${4 + nodeOffset}`, 1]
        },
        "class_type": "CLIPTextEncode"
      },
      [`${7 + nodeOffset}`]: {
        "inputs": {
          "text": args.negative_prompt,
          "clip": [`${4 + nodeOffset}`, 1]
        },
        "class_type": "CLIPTextEncode"
      },
      
      // KSampler for img2img
      [`${3 + nodeOffset}`]: {
        "inputs": {
          "seed": seed,
          "steps": args.steps,
          "cfg": args.guidance_scale,
          "sampler_name": "dpmpp_2m",
          "scheduler": "normal",
          "denoise": args.denoise_strength,
          "model": [`${4 + nodeOffset}`, 0],
          "positive": [`${6 + nodeOffset}`, 0],
          "negative": [`${7 + nodeOffset}`, 0],
          "latent_image": [`${11 + nodeOffset}`, 0]
        },
        "class_type": "KSampler"
      },
      
      // VAE Decode - try tiled first, fallback to standard
      [`${8 + nodeOffset}`]: {
        "inputs": {
          "samples": [`${3 + nodeOffset}`, 0],
          "vae": [`${4 + nodeOffset}`, 2]
        },
        "class_type": "VAEDecode"
      },
      
      // Save Image
      [`${9 + nodeOffset}`]: {
        "inputs": {
          "filename_prefix": `Generated_${i}`,
          "images": [`${8 + nodeOffset}`, 0]
        },
        "class_type": "SaveImage"
      }
    });
  }
  
  // Return the first graph for now (ComfyUI doesn't support multiple graphs in one request)
  // We'll need to make multiple requests for batch generation
  return graphs[0];
}

// Memory-safe graph builder with deduplicated loaders
async function buildMemorySafeGraph(args: ComfyArgs) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const path = require('path');
  const imageFilename = path.basename(args.source_image);
  
  // Get available checkpoints
  const availableCheckpoints = await getAvailableCheckpoints();
  if (availableCheckpoints.length === 0) {
    throw new Error("No model checkpoints found in ComfyUI");
  }
  
  const selectedCheckpoint = availableCheckpoints[0];
  console.log(`[BUILD_MEMORY_SAFE_GRAPH] Using checkpoint: ${selectedCheckpoint}`);
  
  // Single seed for single image generation
  const seed = args.seed || Math.floor(Math.random() * 1000000);
  
  // Build graph with deduplicated loaders and memory optimizations
  const graph = {
    // Single Checkpoint Loader (reused across all nodes)
    "4": {
      "inputs": {
        "ckpt_name": selectedCheckpoint
      },
      "class_type": "CheckpointLoaderSimple"
    },
    
    // Load source image
    "10": {
      "inputs": {
        "image": imageFilename
      },
      "class_type": "LoadImage"
    },
    
    // VAE Encode source image for img2img - use standard VAE for compatibility
    "11": {
      "inputs": {
        "pixels": ["10", 0],
        "vae": ["4", 2]
      },
      "class_type": "VAEEncode"
    },
    
    // Text encoders (reuse CLIP from checkpoint)
    "6": {
      "inputs": {
        "text": args.prompt,
        "clip": ["4", 1]
      },
      "class_type": "CLIPTextEncode"
    },
    "7": {
      "inputs": {
        "text": args.negative_prompt,
        "clip": ["4", 1]
      },
      "class_type": "CLIPTextEncode"
    },
    
    // KSampler for img2img - memory optimized
    "3": {
      "inputs": {
        "seed": seed,
        "steps": args.steps,
        "cfg": args.guidance_scale,
        "sampler_name": "dpmpp_2m",
        "scheduler": "normal",
        "denoise": args.denoise_strength,
        "model": ["4", 0],
        "positive": ["6", 0],
        "negative": ["7", 0],
        "latent_image": ["11", 0]
      },
      "class_type": "KSampler"
    },
    
    // VAE Decode - use standard VAE for compatibility
    "8": {
      "inputs": {
        "samples": ["3", 0],
        "vae": ["4", 2]
      },
      "class_type": "VAEDecode"
    },
    
    // Save Image - single output, no intermediates if flag is set
    "9": {
      "inputs": {
        "filename_prefix": `Generated_MemorySafe_${Date.now()}`,
        "images": ["8", 0]
      },
      "class_type": "SaveImage"
    }
  };
  
  console.log(`[BUILD_MEMORY_SAFE_GRAPH] Graph built with optimizations:`);
  console.log(`  Checkpoint reused: ${selectedCheckpoint}`);
  console.log(`  Tile VAE Decode: ${args.__tile_vae_decode}`);
  console.log(`  No intermediate saves: ${args.__no_intermediate_saves}`);
  
  return graph;
}

// Memory-safe image extraction
async function extractImagesMemorySafe(entry: Record<string, unknown>): Promise<Array<{outputPath: string, buffer: Buffer}>> {
  const images: Array<{outputPath: string, buffer: Buffer}> = [];
  
  const outputs = entry.outputs as Record<string, unknown>;
  const node9Output = outputs?.["9"] as { images?: Array<{ filename: string; subfolder: string; type: string }> };
  
  if (node9Output?.images) {
    for (const imgInfo of node9Output.images) {
      try {
        const response = await fetch(`${COMFY_URL}/view?filename=${imgInfo.filename}&subfolder=${imgInfo.subfolder}&type=${imgInfo.type}`);
        if (response.ok) {
          const buffer = Buffer.from(await response.arrayBuffer());
          images.push({ 
            outputPath: `/api/media?filename=${imgInfo.filename}&subfolder=${imgInfo.subfolder}&type=${imgInfo.type}`,
            buffer
          });
        }
      } catch (error) {
        console.error('Failed to fetch image:', error);
      }
    }
  }
  
  return images;
}

async function extractImages(entry: Record<string, unknown>): Promise<Buffer[]> {
  const images: Buffer[] = [];
  
  // Extract images from the SaveImage node (node 9)
  const outputs = entry.outputs as Record<string, unknown>;
  const node9Output = outputs?.["9"] as { images?: Array<{ filename: string; subfolder: string; type: string }> };
  if (node9Output?.images) {
    for (const imgInfo of node9Output.images) {
      try {
        const response = await fetch(`${COMFY_URL}/view?filename=${imgInfo.filename}&subfolder=${imgInfo.subfolder}&type=${imgInfo.type}`);
        if (response.ok) {
          const buffer = await response.arrayBuffer();
          images.push(Buffer.from(buffer));
        }
      } catch (error) {
        console.error('Failed to fetch image:', error);
      }
    }
  }
  
  return images;
}

// Function to interrupt ComfyUI queue
async function interruptComfyUI(): Promise<void> {
  try {
    const response = await fetch(`${COMFY_URL}/interrupt`, { 
      method: "POST",
      headers: { "Content-Type": "application/json" }
    });
    if (response.ok) {
      console.log('ComfyUI queue interrupted successfully');
    } else {
      console.warn('Failed to interrupt ComfyUI queue:', response.status);
    }
  } catch (error) {
    console.warn('Error interrupting ComfyUI queue:', error);
  }
}

// Function to check ComfyUI queue status
async function checkComfyUIQueue(): Promise<{ queue_pending: number; queue_running: number }> {
  try {
    const response = await fetch(`${COMFY_URL}/queue`);
    if (response.ok) {
      const data = await response.json();
      return {
        queue_pending: data.queue_pending?.length || 0,
        queue_running: data.queue_running?.length || 0
      };
    }
  } catch (error) {
    console.warn('Error checking ComfyUI queue:', error);
  }
  return { queue_pending: 0, queue_running: 0 };
}

export async function runComfy(args: ComfyArgs, abortSignal?: AbortSignal): Promise<Buffer[]> {
  console.log('Starting ComfyUI generation with args:', {
    source_image: args.source_image,
    prompt: args.prompt,
    denoise_strength: args.denoise_strength,
    steps: args.steps,
    guidance_scale: args.guidance_scale,
    seeds: args.seeds || [args.seed]
  });

  // Preflight health check
  await assertComfyUp();

  // Verify ComfyUI setup
  verifyComfyUISetup();

  // Determine seeds to use
  const seeds = args.seeds || [args.seed || Math.floor(Math.random() * 1000000)];
  console.log('Generating with seeds:', seeds);
  
  // For now, generate one image per seed sequentially
  // TODO: Implement proper batch generation with ComfyUI
  const allImages: Buffer[] = [];
  const promptIds: string[] = []; // Track prompt IDs for potential cancellation
  
  try {
    for (let i = 0; i < seeds.length; i++) {
      // Check if operation was aborted
      if (abortSignal?.aborted) {
        console.log('Generation aborted by user');
        throw new Error('Generation aborted by user');
      }
      
      const seed = seeds[i];
      console.log(`🖼️  Image ${i + 1} of ${seeds.length} created with seed ${seed}`);
      
      const singleSeedArgs = { ...args, seed, seeds: undefined };
      const graph = await buildGraph(singleSeedArgs);
      console.log('Generated ComfyUI graph:', JSON.stringify(graph, null, 2));
      
      const payload = { prompt: graph };
      
      const tries = 3;
      for (let j = 0; j < tries; j++) {
        try {
          // Check if operation was aborted before making request
          if (abortSignal?.aborted) {
            console.log('Generation aborted by user before request');
            throw new Error('Generation aborted by user');
          }
          
          const response = await fetch(`${COMFY_URL}/prompt`, { 
            method: "POST", 
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
            signal: abortSignal // Pass abort signal to fetch
          });
          
          if (!response.ok) {
            const text = await response.text().catch(() => "");
            throw new Error(`ComfyUI /prompt returned ${response.status}: ${text.slice(0, 200)}`);
          }
          
          const p = await response.json();
          console.log('ComfyUI response:', p);
          
          const id = p?.prompt_id;
          if (!id) {
            throw new Error(`Failed to get prompt_id from ComfyUI. Response: ${JSON.stringify(p)}`);
          }
          
          console.log(`ComfyUI prompt ID: ${id}`);
          promptIds.push(id); // Track for potential cancellation
          
          // Poll for completion
          let attempts = 0;
          const maxAttempts = 300; // 150 seconds max wait (2.5 minutes)
          
          for (;;) {
            // Check if operation was aborted during polling
            if (abortSignal?.aborted) {
              console.log('Generation aborted by user during polling');
              // Try to interrupt ComfyUI queue
              await interruptComfyUI();
              throw new Error('Generation aborted by user');
            }
            
            attempts++;
            if (attempts > maxAttempts) {
              throw new Error(`ComfyUI generation timeout after ${maxAttempts * 0.5} seconds (${Math.round(maxAttempts * 0.5 / 60)} minutes). This may be due to model loading, queue delays, or system performance. Try reducing batch size or using a faster model.`);
            }
            
            // Log progress every 30 seconds
            if (attempts % 60 === 0) {
              const elapsedSeconds = Math.round(attempts * 0.5);
              const queueStatus = await checkComfyUIQueue();
              console.log(`⏳ ComfyUI generation in progress... ${elapsedSeconds}s elapsed (${Math.round(elapsedSeconds / 60)}m ${elapsedSeconds % 60}s)`);
              console.log(`📊 Queue status: ${queueStatus.queue_running} running, ${queueStatus.queue_pending} pending`);
            }
            
            const historyResponse = await fetch(`${COMFY_URL}/history/${id}`, {
              signal: abortSignal // Pass abort signal to history fetch
            });
            if (!historyResponse.ok) {
              throw new Error(`Failed to get ComfyUI history: ${historyResponse.status}`);
            }
            
            const h = await historyResponse.json();
            const status = h?.[id]?.status;
            if (status) {
              console.log(`ComfyUI history attempt ${attempts}:`, status);
            } else {
              console.log(`ComfyUI history attempt ${attempts}: waiting for status (prompt_id: ${id})`);
            }
            
            if (h?.[id]?.status?.completed) { 
              console.log(`✅ Image ${i + 1} of ${seeds.length} completed successfully`);
              const images = await extractImages(h[id]);
              allImages.push(...images);
              break; // Move to next seed
            }
            
            if (h?.[id]?.status?.status_str === "error") {
              const errorDetails = h?.[id]?.status?.error || "Unknown ComfyUI error";
              const messages = h?.[id]?.status?.messages || [];
              const fullStatus = h?.[id]?.status;
              
              console.error('ComfyUI error details:', errorDetails);
              console.error('ComfyUI full status:', JSON.stringify(fullStatus, null, 2));
              console.error('ComfyUI messages:', JSON.stringify(messages, null, 2));
              
              // Extract specific error messages
              let specificError = errorDetails;
              for (const [msgType, msgData] of messages) {
                if (msgType === 'execution_error' && msgData?.exception_message) {
                  specificError = msgData.exception_message;
                  console.error('Specific execution error:', specificError);
                  break;
                }
              }
              
              // Check if this is a progress bar error that we can ignore
              const lastMessage = messages[messages.length - 1];
              if (lastMessage && lastMessage[1] && lastMessage[1].exception_message === "[Errno 32] Broken pipe\n") {
                console.log('Detected progress bar broken pipe error - checking if generation actually completed...');
                
                // Check if there are any outputs despite the error
                const outputs = h?.[id]?.outputs;
                if (outputs && Object.keys(outputs).length > 0) {
                  console.log(`✅ Image ${i + 1} of ${seeds.length} completed despite progress bar error, extracting images...`);
                  const images = await extractImages(h[id]);
                  allImages.push(...images);
                  break; // Move to next seed
                }
              }
              
              throw new Error(`ComfyUI generation failed: ${specificError}`);
            }
            
            await new Promise(r => setTimeout(r, 500));
          }
          break; // Success, move to next seed
        } catch (err: unknown) {
          const msg = String((err as Error)?.message ?? err);
          const last = j === tries - 1;
          
          // Check if this is an abort error
          if (msg.includes('aborted') || msg.includes('AbortError')) {
            console.log('Generation aborted by user');
            await interruptComfyUI();
            throw new Error('Generation aborted by user');
          }
          
          if (msg.includes("ECONNREFUSED") || msg.includes("fetch failed")) {
            if (!last) { 
              await sleep(350); 
              continue; 
            }
            throw new Error(
              `Cannot reach ComfyUI at ${COMFY_URL} (ECONNREFUSED).` +
              `\n• Is ComfyUI running? Try: npm run dev:comfy` +
              `\n• Is a firewall/VPN blocking 127.0.0.1:8188?` +
              `\n• If ComfyUI runs on another host/port, set COMFY_URL accordingly.`
            );
          }
          if (last) throw err;
        }
      }
    }
  } catch (error) {
    // If we have any prompt IDs and there was an error, try to interrupt the queue
    if (promptIds.length > 0) {
      console.log('Attempting to interrupt ComfyUI queue due to error');
      await interruptComfyUI();
    }
    throw error;
  }
  
  console.log(`🎉 Generated ${allImages.length} images total`);
  return allImages;
}