import { assertComfyUp, COMFY_URL } from "@/lib/comfyHealth";
import { GenerateJob } from "./types";
import { saveVariation } from "./variations";
import { appendVariation, generateParamHash, generatePromptHash } from "./manifest";
import { probeImage } from "./media-server";
import path from "path";
import fs from "fs/promises";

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

async function buildGraph(job: GenerateJob) {
  // The source_image path is already the sanitized filename in ComfyUI input directory
  const imageFilename = path.basename(job.sourcePath);
  
  console.log('Source image path:', job.sourcePath);
  console.log('Image filename:', imageFilename);
  
  // Verify the file exists (it should since it was just copied)
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const fs = require('fs');
  if (!fs.existsSync(job.sourcePath)) {
    console.error('Image file not found:', job.sourcePath);
    throw new Error(`Image file not found: ${imageFilename}`);
  }
  
  console.log('Image file verified:', job.sourcePath);
  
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
  
  // Build graph with enhanced parameters
  const graph = {
    // Checkpoint Loader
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
    
    // Text encoders
    "6": {
      "inputs": {
        "text": job.prompt,
        "clip": ["4", 1]
      },
      "class_type": "CLIPTextEncode"
    },
    "7": {
      "inputs": {
        "text": job.negative_prompt || "",
        "clip": ["4", 1]
      },
      "class_type": "CLIPTextEncode"
    },
    
    // KSampler for img2img
    "3": {
      "inputs": {
        "seed": job.params.seed || Math.floor(Math.random() * 1000000),
        "steps": job.params.steps || 20,
        "cfg": job.params.guidance_scale || 7.0,
        "sampler_name": job.params.sampler || "dpmpp_2m",
        "scheduler": "normal",
        "denoise": job.params.denoise_strength || 0.5,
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
    
    // Save Image
    "9": {
      "inputs": {
        "filename_prefix": `Generated_${job.traceId}`,
        "images": ["8", 0]
      },
      "class_type": "SaveImage"
    }
  };
  
  return graph;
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

export async function runComfyJob(job: GenerateJob, abortSignal?: AbortSignal): Promise<{ outputPath: string; usedParams: GenerateJob["params"] }> {
  console.log('Starting ComfyUI generation with job:', {
    traceId: job.traceId,
    sourcePath: job.sourcePath,
    prompt: job.prompt,
    denoise_strength: job.params.denoise_strength,
    steps: job.params.steps,
    guidance_scale: job.params.guidance_scale
  });

  // Preflight health check
  await assertComfyUp();

  // Verify ComfyUI setup
  verifyComfyUISetup();

  try {
    const graph = await buildGraph(job);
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
            console.log(`✅ Job ${job.traceId} completed successfully`);
            const images = await extractImages(h[id]);
            
            if (images.length === 0) {
              throw new Error('No images generated');
            }
            
            // Save the first image
            const imageBuffer = images[0];
            const { savedPath: outputPath } = await saveVariation(
              imageBuffer,
              path.basename(job.sourcePath, path.extname(job.sourcePath)),
              job.params.seed || Math.floor(Math.random() * 1000000)
            );
            
            // Return the used parameters (including any defaults ComfyUI applied)
            const usedParams = {
              ...job.params,
              seed: job.params.seed || Math.floor(Math.random() * 1000000),
              steps: job.params.steps || 20,
              guidance_scale: job.params.guidance_scale || 7.0,
              sampler: job.params.sampler || "dpmpp_2m",
              denoise_strength: job.params.denoise_strength || 0.5,
              width: job.params.width || 1024,
              height: job.params.height || 1024
            };
            
            return { outputPath, usedParams };
          }
          
          if (h?.[id]?.status?.status_str === "error") {
            const errorDetails = h?.[id]?.status?.error || "Unknown ComfyUI error";
            console.error('ComfyUI error details:', errorDetails);
            
            // Check if this is a progress bar error that we can ignore
            const messages = h?.[id]?.status?.messages || [];
            const lastMessage = messages[messages.length - 1];
            if (lastMessage && lastMessage[1] && lastMessage[1].exception_message === "[Errno 32] Broken pipe\n") {
              console.log('Detected progress bar broken pipe error - checking if generation actually completed...');
              
              // Check if there are any outputs despite the error
              const outputs = h?.[id]?.outputs;
              if (outputs && Object.keys(outputs).length > 0) {
                console.log(`✅ Job ${job.traceId} completed despite progress bar error, extracting images...`);
                const images = await extractImages(h[id]);
                
                if (images.length === 0) {
                  throw new Error('No images generated');
                }
                
                // Save the first image
                const imageBuffer = images[0];
                const { savedPath: outputPath } = await saveVariation(
                  imageBuffer,
                  path.basename(job.sourcePath, path.extname(job.sourcePath)),
                  job.params.seed || Math.floor(Math.random() * 1000000)
                );
                
                // Return the used parameters
                const usedParams = {
                  ...job.params,
                  seed: job.params.seed || Math.floor(Math.random() * 1000000),
                  steps: job.params.steps || 20,
                  guidance_scale: job.params.guidance_scale || 7.0,
                  sampler: job.params.sampler || "dpmpp_2m",
                  denoise_strength: job.params.denoise_strength || 0.5,
                  width: job.params.width || 1024,
                  height: job.params.height || 1024
                };
                
                return { outputPath, usedParams };
              }
            }
            
            throw new Error(`ComfyUI generation failed: ${errorDetails}`);
          }
          
          await new Promise(r => setTimeout(r, 500));
        }
        break; // Success, exit retry loop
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
  } catch (error) {
    console.log('Attempting to interrupt ComfyUI queue due to error');
    await interruptComfyUI();
    throw error;
  }
  
  throw new Error('Unexpected end of generation function');
}

export async function runSweep(
  jobs: GenerateJob[], 
  maxConcurrency: number, 
  onProgress: (e: {
    traceId: string;
    index: number;
    status: "queued"|"running"|"done"|"error";
    outputPath?: string;
    error?: string;
  }) => void
): Promise<void> {
  console.log(`Starting sweep with ${jobs.length} jobs, max concurrency: ${maxConcurrency}`);
  
  const results: Promise<void>[] = [];
  const running = new Set<Promise<void>>();
  
  for (let i = 0; i < jobs.length; i++) {
    const job = jobs[i];
    
    // Wait if we've reached max concurrency
    if (running.size >= maxConcurrency) {
      await Promise.race(running);
    }
    
    const jobPromise = (async () => {
      try {
        onProgress({ traceId: job.traceId, index: i, status: "running" });
        
        const result = await runComfyJob(job);
        
        onProgress({ 
          traceId: job.traceId, 
          index: i, 
          status: "done", 
          outputPath: result.outputPath 
        });
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        console.error(`Job ${job.traceId} failed:`, errorMessage);
        
        onProgress({ 
          traceId: job.traceId, 
          index: i, 
          status: "error", 
          error: errorMessage 
        });
      }
    })();
    
    running.add(jobPromise);
    results.push(jobPromise);
    
    // Clean up completed promises
    jobPromise.finally(() => {
      running.delete(jobPromise);
    });
  }
  
  // Wait for all jobs to complete
  await Promise.all(results);
  console.log(`Sweep completed: ${jobs.length} jobs processed`);
}
