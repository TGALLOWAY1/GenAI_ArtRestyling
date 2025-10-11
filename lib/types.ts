export type ImageId = string;
export type VariationId = string;

export type Params = {
  prompt?: string;
  negative_prompt?: string;
  seed?: number;
  steps?: number;
  guidance_scale?: number;
  denoise_strength?: number;
  batch_size?: number;
  width?: number;
  height?: number;
  ip_weight?: number;
  use_controlnet?: boolean;
  controlnet_type?: "lineart" | "softedge" | "reference" | "none";
  controlnet_weight?: number;
  // Additional IP-Adapter parameters
  ip_adapter_style_weight?: number;
  ip_adapter_color_weight?: number;
  // Extend as needed
};

export type ImageRec = {
  id: ImageId;              // "orig_<uuid>" or existing format
  type: "original";
  path: string;             // absolute or /IMAGES/...
  width: number;
  height: number;
  mime: string;
  createdAt: number;
  tags?: string[];
};

export type VariationRec = {
  id: VariationId;          // "var_<uuid>"
  type: "variation";
  parentId: ImageId;        // original image id
  path: string;             // /IMAGES/variations/... or /public/uploads/...
  tempPath?: string;        // temporary path for unsaved variations
  thumb?: string;           // thumbnail path
  width: number;
  height: number;
  mime: string;
  createdAt: number;
  saved: boolean;           // true when user clicks Save
  isTemporary: boolean;     // true if stored in temp location

  // Full prompt stack + params used:
  prompt: string;
  negative_prompt?: string;
  model?: string; 
  checkpoint?: string; 
  vae?: string;
  sampler?: string; 
  steps?: number; 
  guidance_scale?: number; 
  denoise_strength?: number;
  seed?: number; 
  width_used?: number; 
  height_used?: number;
  loras?: Array<{ name: string; weight: number }>;
  ip_adapter_weight?: number; 
  clip_skip?: number;
  controlnet?: { type: "none"|"lineart"|"canny"|"tile"; weight: number; preprocessor?: string };
  upscaler?: { method?: string; scale?: number } | null;

  // Experiment linkage
  experimentId?: string | null;
  paramHash?: string; // stable hash of the inputs
  promptHash?: string;
  // Optional metrics:
  metrics?: { styleSimilarity?: number; structuralChange?: number };
  
  // New fields for reproducibility and evaluation
  paramsHash?: string;     // short stable hash of (prompt, negative_prompt, params)
  rating?: number | null;  // optional 1..5 for evaluation
};

// Legacy support for existing manifest format
export type LegacyImageRec = {
  id: string;
  type: "hero" | "variant";
  parentId?: string;
  path: string;
  createdAt: number;
  params?: Record<string, unknown>;
  tags?: string[];
};

// Experiment structure
export type ExperimentRec = {
  id: string;
  createdAt: number;
  sourceId: string;           // original
  name: string;
  prompts: string[];          // candidates
  negative_prompt?: string;
  grid: {
    denoise_strength?: number[]; 
    cfg_scale?: number[]; 
    steps?: number[];
    sampler?: string[]; 
    seed?: number[]; 
    width?: number[]; 
    height?: number[];
    ip_adapter_weight?: number[]; 
    clip_skip?: number[]; 
    controlnet?: { type: string; weight: number[] } | null;
    loras?: Array<{ name: string; weights: number[] }>;
  };
  maxConcurrency: number;
  totalPlanned: number;
  totalCompleted: number;
  status: "queued"|"running"|"paused"|"stopped"|"done"|"error";
  outputVariationIds: string[]; // links to saved/unsaved products
};

// GenerateJob for ComfyUI integration
export type GenerateJob = {
  sourcePath: string;
  prompt: string;
  negative_prompt?: string;
  params: {
    model?: string; 
    checkpoint?: string; 
    vae?: string;
    sampler?: string; 
    steps?: number; 
    guidance_scale?: number;
    denoise_strength?: number; 
    seed?: number;
    width?: number; 
    height?: number;
    ip_adapter_weight?: number; 
    clip_skip?: number;
    controlnet?: { type: "none"|"lineart"|"canny"|"tile"; weight: number; preprocessor?: string };
    loras?: Array<{ name: string; weight: number }>;
    upscaler?: { method?: string; scale?: number } | null;
  };
  outDir: string;
  traceId: string;
};

// Manifest structure
export type Manifest = {
  originals: ImageRec[];
  variations: VariationRec[];
  blends?: BlendRec[];
  experiments: ExperimentRec[];
  // Parameter Learning Mode
  learningMode?: boolean;
  parameterHistory?: ParameterHistoryEntry[];
  // Legacy support
  images?: LegacyImageRec[];
};

// Preset structure
export type Preset = {
  name: string;
  description: string;
  prompt: string;
  negative_prompt: string;
  denoise_strength: number;
  guidance_scale: number;
  steps: number;
  ip_weight: number;
  ip_adapter_style_weight?: number;
  ip_adapter_color_weight?: number;
  controlnet: {
    enabled: boolean;
    type: "lineart" | "softedge" | "reference" | "none";
    weight: number;
  };
};

export type Presets = {
  [key: string]: Preset;
};

// Parameter Learning Mode types
export type ParameterHistoryEntry = {
  id: string;
  timestamp: number;
  variationId: string;
  parentId: string;
  params: Params;          // full parameter set used
  paramsHash: string;      // for deduplication/grouping
  action: 'saved' | 'deleted';
  presetUsed?: string;     // if generated from a preset
};

export type ParameterAnalysis = {
  totalTracked: number;
  totalSaved: number;
  totalDeleted: number;
  successRate: number;
  presetStats: Array<{
    presetKey: string;
    presetName: string;
    totalUsed: number;
    saved: number;
    deleted: number;
    successRate: number;
  }>;
  paramStats: {
    denoise_strength: Array<{ value: number; saved: number; deleted: number; successRate: number }>;
    ip_adapter_weight: Array<{ value: number; saved: number; deleted: number; successRate: number }>;
    guidance_scale: Array<{ value: number; saved: number; deleted: number; successRate: number }>;
  };
};

// Blend types
export type BlendRec = {
  id: string;
  type: "blend";
  saved: boolean;
  isTemporary: boolean;
  refs: { a: string; b: string };  // source image IDs
  t?: number;                      // single frame t value
  batch?: { count: number; spacing: "linear"|"log"; values: number[] };
  path: string;
  thumbPath: string;
  params?: { size: { w: number; h: number; fit: "contain" } };
  createdAt: string;
};

// Layout types
export type LayoutMode = "grid" | "masonry" | "justified";

// Image metadata from Sharp
export type ImageMetadata = {
  width: number;
  height: number;
  mime: string;
  format: string;
  size?: number;
};

// Gallery item for display
export type GalleryItem = {
  id: string;
  type: "original" | "variation";
  parentId?: string;
  path: string;
  thumb?: string;
  width: number;
  height: number;
  mime: string;
  createdAt: number;
  saved?: boolean;
  params?: Params;
  tags?: string[];
  // Computed properties
  aspectRatio: number;
  displayWidth?: number;
  displayHeight?: number;
};
