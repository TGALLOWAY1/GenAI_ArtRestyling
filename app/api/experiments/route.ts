import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { appendExperiment } from '@/lib/manifest';
import { ExperimentRec } from '@/lib/types';
import { randomUUID } from 'crypto';

// Validation schema for experiment creation
const ExperimentRequestSchema = z.object({
  sourceId: z.string(),
  prompts: z.array(z.string()).min(1),
  negative_prompt: z.string().optional(),
  grid: z.object({
    denoise_strength: z.array(z.number()).optional(),
    cfg_scale: z.array(z.number()).optional(),
    steps: z.array(z.number()).optional(),
    sampler: z.array(z.string()).optional(),
    seed: z.array(z.union([z.string(), z.number()])).optional(),
    width: z.array(z.number()).optional(),
    height: z.array(z.number()).optional(),
    ip_adapter_weight: z.array(z.number()).optional(),
    clip_skip: z.array(z.number()).optional(),
    controlnet: z.object({
      type: z.string(),
      weight: z.array(z.number())
    }).optional().nullable(),
    loras: z.array(z.object({
      name: z.string(),
      weights: z.array(z.number())
    })).optional()
  }),
  maxConcurrency: z.number().min(1).max(10).default(3)
});

// Helper function to expand parameter grid
function expandParameterGrid(
  prompts: string[],
  negative_prompt: string,
  grid: any,
  maxConcurrency: number
): { totalPlanned: number; jobs: any[] } {
  const jobs: any[] = [];
  
  // Default values
  const defaults = {
    denoise_strength: [0.5],
    cfg_scale: [7.0],
    steps: [20],
    sampler: ['dpmpp_2m'],
    seed: ['random'],
    width: [1024],
    height: [1024],
    ip_adapter_weight: [0.8],
    clip_skip: [1],
    controlnet: grid.controlnet ? { type: grid.controlnet.type, weight: [0.5] } : { type: 'none', weight: [0] },
    loras: []
  };
  
  // Expand each parameter
  const denoiseValues = grid.denoise_strength || defaults.denoise_strength;
  const cfgValues = grid.cfg_scale || defaults.cfg_scale;
  const stepsValues = grid.steps || defaults.steps;
  const samplerValues = grid.sampler || defaults.sampler;
  const seedValues = grid.seed || defaults.seed;
  const widthValues = grid.width || defaults.width;
  const heightValues = grid.height || defaults.height;
  const ipWeightValues = grid.ip_adapter_weight || defaults.ip_adapter_weight;
  const clipSkipValues = grid.clip_skip || defaults.clip_skip;
  const controlnetValues = grid.controlnet ? grid.controlnet.weight : defaults.controlnet.weight;
  const loraValues = grid.loras || defaults.loras;
  
  // Generate all combinations
  for (const prompt of prompts) {
    for (const denoise of denoiseValues) {
      for (const cfg of cfgValues) {
        for (const steps of stepsValues) {
          for (const sampler of samplerValues) {
            for (const seed of seedValues) {
              for (const width of widthValues) {
                for (const height of heightValues) {
                  for (const ipWeight of ipWeightValues) {
                    for (const clipSkip of clipSkipValues) {
                      for (const controlnetWeight of controlnetValues) {
                        for (const loraConfig of loraValues) {
                          // Generate seed value
                          let finalSeed: number;
                          if (typeof seed === 'string' && seed.startsWith('fixed:')) {
                            finalSeed = parseInt(seed.split(':')[1]);
                          } else if (typeof seed === 'string' && seed.startsWith('random:')) {
                            const count = parseInt(seed.split(':')[1]) || 1;
                            finalSeed = Math.floor(Math.random() * 1000000);
                          } else if (typeof seed === 'number') {
                            finalSeed = seed;
                          } else {
                            finalSeed = Math.floor(Math.random() * 1000000);
                          }
                          
                          // Build job parameters
                          const jobParams = {
                            sampler,
                            steps,
                            guidance_scale: cfg,
                            denoise_strength: denoise,
                            seed: finalSeed,
                            width,
                            height,
                            ip_adapter_weight: ipWeight,
                            clip_skip: clipSkip,
                            controlnet: grid.controlnet ? {
                              type: grid.controlnet.type,
                              weight: controlnetWeight
                            } : { type: 'none' as const, weight: 0 },
                            loras: loraConfig ? [loraConfig] : []
                          };
                          
                          jobs.push({
                            prompt,
                            negative_prompt: negative_prompt,
                            params: jobParams
                          });
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  }
  
  return {
    totalPlanned: jobs.length,
    jobs
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validated = ExperimentRequestSchema.parse(body);
    
    console.log('Experiments API: Creating experiment', {
      sourceId: validated.sourceId,
      prompts: validated.prompts.length,
      maxConcurrency: validated.maxConcurrency
    });
    
    // Expand parameter grid
    const { totalPlanned, jobs } = expandParameterGrid(
      validated.prompts,
      validated.negative_prompt || '',
      validated.grid,
      validated.maxConcurrency
    );
    
    // Create experiment record
    const experimentId = `exp_${Date.now()}_${randomUUID().slice(0, 6)}`;
    const experiment: ExperimentRec = {
      id: experimentId,
      createdAt: Date.now(),
      sourceId: validated.sourceId,
      name: `Experiment ${new Date().toLocaleString()}`,
      prompts: validated.prompts,
      negative_prompt: validated.negative_prompt,
      grid: validated.grid,
      maxConcurrency: validated.maxConcurrency,
      totalPlanned,
      totalCompleted: 0,
      status: 'queued',
      outputVariationIds: []
    };
    
    // Save experiment
    await appendExperiment(experiment);
    
    console.log(`Experiments API: Created experiment ${experimentId} with ${totalPlanned} planned jobs`);
    
    return NextResponse.json({
      experiment,
      planned: totalPlanned,
      queued: jobs.length
    });
    
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid request format', details: error.issues },
        { status: 400 }
      );
    }
    
    console.error('Experiments API error:', error);
    return NextResponse.json(
      { error: 'Failed to create experiment' },
      { status: 500 }
    );
  }
}