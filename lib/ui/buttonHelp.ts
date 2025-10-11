// lib/ui/buttonHelp.ts - Single source of truth for variation action button metadata

export type ActionKey =
  | 'viewDetails'
  | 'save'
  | 'saveAsPreset'
  | 'viewParams'
  | 'blend'
  | 'delete'
  | 'moreLikeThis' // onGenerateMore
  | 'compare';     // onCompare

export const HELP: Record<ActionKey, { label: string; description: string; kbd?: string }> = {
  viewDetails:  { 
    label: 'View details',  
    description: 'Open the full view for this image.' 
  },
  save: { 
    label: 'Save / Unsave', 
    description: 'Toggle saved status and keep in gallery.', 
    kbd: 'S' 
  },
  saveAsPreset: { 
    label: 'Save as preset',
    description: 'Store these parameters for future runs.' 
  },
  viewParams: { 
    label: 'View params',   
    description: 'See the generation settings used.' 
  },
  blend: { 
    label: 'Blend',         
    description: 'Blend this image with another selection.' 
  },
  delete: { 
    label: 'Delete',        
    description: 'Remove from temporary results.', 
    kbd: 'Del' 
  },
  moreLikeThis: { 
    label: 'More like this',
    description: 'Re-generate variants with similar settings.', 
    kbd: 'L' 
  },
  compare: { 
    label: 'Compare',       
    description: 'Compare this variant with its hero.', 
    kbd: 'C' 
  },
};
