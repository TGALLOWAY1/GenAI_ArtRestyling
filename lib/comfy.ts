import { assertComfyUp, COMFY_URL } from "@/lib/comfyHealth";

function sleep(ms: number) { return new Promise(r => setTimeout(r, ms)); }

// Function to verify ComfyUI setup
function verifyComfyUISetup() {
  const fs = require('fs');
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
  seed: number;
  batch_size: number;
  width: number;
  height: number;
  ip_weight: number;
  use_controlnet: boolean;
  controlnet_type: "lineart" | "none";
  controlnet_weight: number;
  speed_mode: "draft" | "refine";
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

async function buildGraph(args: ComfyArgs) {
  // The source_image path is already the sanitized filename in ComfyUI input directory
  const path = require('path');
  const imageFilename = path.basename(args.source_image);
  
  console.log('Source image path:', args.source_image);
  console.log('Image filename:', imageFilename);
  
  // Verify the file exists (it should since it was just copied)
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
  
  // Simplified img2img workflow that should work reliably
  return {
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
    
    // VAE Encode source image for img2img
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
    
    // KSampler for img2img
    "3": {
      "inputs": {
        "seed": args.seed,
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
    
    // VAE Decode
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
        "filename_prefix": "Generated",
        "images": ["8", 0]
      },
      "class_type": "SaveImage"
    }
  };
}

async function extractImages(entry: Record<string, unknown>): Promise<Buffer[]> {
  const images: Buffer[] = [];
  
  // Extract images from the SaveImage node (node 9)
  const outputs = entry.outputs as Record<string, any>;
  if (outputs?.["9"]?.images) {
    for (const imgInfo of outputs["9"].images) {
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

export async function runComfy(args: ComfyArgs): Promise<Buffer[]> {
  console.log('Starting ComfyUI generation with args:', {
    source_image: args.source_image,
    prompt: args.prompt,
    denoise_strength: args.denoise_strength,
    steps: args.steps,
    guidance_scale: args.guidance_scale
  });

  // Preflight health check
  await assertComfyUp();

  // Verify ComfyUI setup
  verifyComfyUISetup();

  const graph = await buildGraph(args);
  console.log('Generated ComfyUI graph:', JSON.stringify(graph, null, 2));
  
  const payload = { prompt: graph };
  
  const tries = 3;
  for (let i = 0; i < tries; i++) {
    try {
      const response = await fetch(`${COMFY_URL}/prompt`, { 
        method: "POST", 
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload) 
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
      const maxAttempts = 120; // 60 seconds max wait
      
      for (;;) {
        attempts++;
        if (attempts > maxAttempts) {
          throw new Error(`ComfyUI generation timeout after ${maxAttempts * 0.5} seconds`);
        }
        
        const historyResponse = await fetch(`${COMFY_URL}/history/${id}`);
        if (!historyResponse.ok) {
          throw new Error(`Failed to get ComfyUI history: ${historyResponse.status}`);
        }
        
        const h = await historyResponse.json();
        console.log(`ComfyUI history attempt ${attempts}:`, h?.[id]?.status);
        
        if (h?.[id]?.status?.completed) { 
          console.log('ComfyUI generation completed successfully');
          return extractImages(h[id]); 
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
              console.log('Generation completed despite progress bar error, extracting images...');
              return extractImages(h[id]);
            }
          }
          
          throw new Error(`ComfyUI generation failed: ${errorDetails}`);
        }
        
        await new Promise(r => setTimeout(r, 500));
      }
    } catch (err: any) {
      const msg = String(err?.message ?? err);
      const last = i === tries - 1;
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
      throw err;
    }
  }
  
  throw new Error("Unexpected error in runComfy");
}