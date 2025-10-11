import { NextRequest, NextResponse } from "next/server";
import { findExperiment, updateExperimentStatus, updateExperimentProgress } from "@/lib/manifest";
import { runSweep, GenerateJob } from "@/lib/comfyui";
import { findOriginal } from "@/lib/manifest";
import { appendVariation, generateParamHash, generatePromptHash } from "@/lib/manifest";
import { probeImage } from "@/lib/media-server";
import path from "path";

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const experimentId = params.id;
    
    // Find experiment
    const experiment = await findExperiment(experimentId);
    if (!experiment) {
      return NextResponse.json(
        { error: "Experiment not found" },
        { status: 404 }
      );
    }
    
    if (experiment.status !== "queued") {
      return NextResponse.json(
        { error: "Experiment is not in queued status" },
        { status: 400 }
      );
    }
    
    // Get source image
    const sourceImage = await findOriginal(experiment.sourceId);
    if (!sourceImage) {
      return NextResponse.json(
        { error: "Source image not found" },
        { status: 404 }
      );
    }
    
    // Update status to running
    await updateExperimentStatus(experimentId, "running");
    
    // Generate all job combinations
    const jobs: GenerateJob[] = [];
    const { prompts, negative_prompt, grid } = experiment;
    
    // Create Cartesian product of all parameter combinations
    const combinations = generateCombinations(prompts, grid);
    
    for (let i = 0; i < combinations.length; i++) {
      const combo = combinations[i];
      
      // Simplified path construction for source image
      const imagesDir = path.join(process.cwd(), 'IMAGES');
      let sourcePath: string;
      
      if (path.isAbsolute(sourceImage.path)) {
        sourcePath = sourceImage.path;
      } else {
        sourcePath = path.join(imagesDir, sourceImage.path);
      }
      
      console.log('Experiment run: Source image path:', {
        sourceImagePath: sourceImage.path,
        resolvedSourcePath: sourcePath
      });

      const job: GenerateJob = {
        sourcePath,
        prompt: combo.prompt,
        negative_prompt: negative_prompt,
        params: combo.params,
        outDir: path.join(process.cwd(), "IMAGES", "variations"),
        traceId: `${experimentId}_${i}`
      };
      
      jobs.push(job);
    }
    
    console.log(`Generated ${jobs.length} jobs for experiment ${experimentId}`);
    
    // Start sweep in background
    runSweep(jobs, experiment.maxConcurrency, async (progress) => {
      try {
        if (progress.status === "done" && progress.outputPath) {
          // Create variation record
          const metadata = await probeImage(path.join(process.cwd(), progress.outputPath.startsWith('/') ? progress.outputPath.slice(1) : progress.outputPath));
          
          const variation = {
            id: `var_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            type: "variation" as const,
            parentId: experiment.sourceId,
            path: progress.outputPath,
            width: metadata.width,
            height: metadata.height,
            mime: metadata.mime,
            createdAt: Date.now(),
            saved: false,
            
            // Full prompt and params
            prompt: progress.traceId.split('_').slice(0, -1).join('_'), // Extract prompt from traceId
            negative_prompt: negative_prompt,
            ...combo.params,
            
            // Experiment linkage
            experimentId: experimentId,
            paramHash: generateParamHash(combo.params),
            promptHash: generatePromptHash(combo.prompt, negative_prompt)
          };
          
          await appendVariation(variation);
          await updateExperimentProgress(experimentId, progress.index + 1, [variation.id]);
        } else if (progress.status === "error") {
          console.error(`Job ${progress.traceId} failed:`, progress.error);
        }
      } catch (error) {
        console.error(`Failed to process progress for ${progress.traceId}:`, error);
      }
    }).catch(async (error) => {
      console.error(`Experiment ${experimentId} failed:`, error);
      await updateExperimentStatus(experimentId, "error");
    });
    
    return NextResponse.json({ 
      message: "Experiment started",
      totalJobs: jobs.length,
      maxConcurrency: experiment.maxConcurrency
    });
    
  } catch (error) {
    console.error("Failed to run experiment:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// Helper function to generate all parameter combinations
function generateCombinations(prompts: string[], grid: any) {
  const combinations: Array<{ prompt: string; params: any }> = [];
  
  // Get all parameter arrays
  const paramArrays: Array<{ key: string; values: any[] }> = [];
  
  if (grid.denoise_strength) paramArrays.push({ key: 'denoise_strength', values: grid.denoise_strength });
  if (grid.cfg_scale) paramArrays.push({ key: 'guidance_scale', values: grid.cfg_scale });
  if (grid.steps) paramArrays.push({ key: 'steps', values: grid.steps });
  if (grid.sampler) paramArrays.push({ key: 'sampler', values: grid.sampler });
  if (grid.seed) paramArrays.push({ key: 'seed', values: grid.seed });
  if (grid.width) paramArrays.push({ key: 'width', values: grid.width });
  if (grid.height) paramArrays.push({ key: 'height', values: grid.height });
  if (grid.ip_adapter_weight) paramArrays.push({ key: 'ip_adapter_weight', values: grid.ip_adapter_weight });
  if (grid.clip_skip) paramArrays.push({ key: 'clip_skip', values: grid.clip_skip });
  
  // Generate combinations recursively
  function generateRecursive(index: number, currentParams: any) {
    if (index === paramArrays.length) {
      // Add all prompts with these parameters
      for (const prompt of prompts) {
        combinations.push({
          prompt,
          params: { ...currentParams }
        });
      }
      return;
    }
    
    const paramArray = paramArrays[index];
    for (const value of paramArray.values) {
      generateRecursive(index + 1, {
        ...currentParams,
        [paramArray.key]: value
      });
    }
  }
  
  generateRecursive(0, {});
  
  return combinations;
}
