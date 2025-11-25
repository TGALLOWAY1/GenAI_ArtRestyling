export type ImageId = string;
export type VariationId = string;

// Simplified types for the 4-page design

export type PaletteColor = { 
  hex: string; 
  rgb: [number, number, number]; 
  lab: [number, number, number]; 
  pct: number 
};

export type PaletteMeta = { 
  algo: "mmcq" | "kmeans" | "median-cut"; 
  k: number; 
  space: "lab" | "rgb"; 
  excludeNearWhiteBlack: boolean; 
  createdAt: number 
};

export type EditParams = {
  rotateDeg: number;            // -45..+45 (iPhone-like straighten)
  skewXDeg: number;             // -20..+20
  skewYDeg: number;             // -20..+20
  perspective?: { 
    tl: [number, number]; 
    tr: [number, number]; 
    br: [number, number]; 
    bl: [number, number] 
  } | null; // optional 4-pt warp
  crop: { 
    x: number; 
    y: number; 
    w: number; 
    h: number; 
    aspect?: string | null 
  };
  canvasZoom: number;           // view only
  canvasOffset: { x: number; y: number }; // view only
  flipH: boolean; 
  flipV: boolean;
};

export type ImageRec = {
  id: ImageId;
  type: "original";
  path: string;
  width: number;
  height: number;
  mime: string;
  createdAt: number;
  series_tags?: string;
  tags?: string[];
  archived?: boolean;
  sha1?: string;
  phash?: string;
  palette?: { 
    colors: PaletteColor[]; 
    meta: PaletteMeta; 
    file?: string 
  };
  draftEditParams?: EditParams; // transient UI state for editor
};

export type VariationRec = {
  id: VariationId;
  type: "variation";
  parentId: ImageId;
  path: string;
  thumb?: string;
  width: number;
  height: number;
  mime: string;
  createdAt: number;
  saved: boolean;
  isTemporary: boolean;
  series_tags?: string;
  tags?: string[];
  archived?: boolean;
  
  // Simplified generation params
  prompt: string;
  negative_prompt?: string;
  seed?: number;
  params?: {
    prompt?: string;
    engine?: string;
    model?: string;
    size?: string;
    n?: number;
  };
  bakedEditParams?: EditParams; // snapshot used to render the pixels
};

export type Manifest = {
  originals: ImageRec[];
  variations: VariationRec[];
};

export type Params = {
  prompt?: string;
  negative_prompt?: string;
  seed?: number;
  width?: number;
  height?: number;
  n?: number;
  engine?: string;
  model?: string;
  size?: string;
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