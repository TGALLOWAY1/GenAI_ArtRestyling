# AI Art Minimal - Simplified 4-Page Design

A streamlined AI art generation and management application with a clean, modern interface.

## Overview

This application has been simplified to focus on 4 core pages:
1. **Art Gallery** - Main dashboard for viewing and organizing artwork
2. **Image Editor** - Basic image editing tools
3. **Variation Generator** - AI-powered artwork variation generation
4. **Series Management** - Organize artwork into collections

## Editor: Transform Mode

The Image Editor now features a professional-grade Transform mode with iPhone-style controls for precise image adjustments.

### Features

- **Non-destructive editing**: All changes are stored as parameters until "Save as Variant"
- **Real-time preview**: Smooth 60fps canvas rendering with immediate visual feedback
- **iPhone-style sliders**: Buttery-smooth controls with soft snapping and live readouts
- **Advanced transforms**: Rotate, skew, perspective warp, crop, and flip operations
- **History system**: Full undo/redo support with keyboard shortcuts
- **Hybrid export**: Server-side Sharp processing for simple ops, client canvas for complex transforms

### Transform Controls

#### Straighten (Rotate)
- Range: -45° to +45° with 0.1° precision
- Soft snap to 0° within ±0.2° range
- Visual level gauge shows rotation amount

#### Vertical/Horizontal Tilt (Skew)
- Range: -20° to +20° for both axes
- Independent control for X and Y skew
- Real-time preview with smooth interpolation

#### Crop
- Freeform cropping with draggable handles
- Aspect ratio presets: Original, 1:1, 4:5, 3:2, 16:9, 9:16
- Rule-of-thirds and square grid overlays
- Live pixel dimension display

#### Perspective
- 4-point perspective warp with corner handles
- Auto-level detection for horizon correction
- Mesh-based rendering for smooth approximation

#### Flip
- Horizontal and vertical flip toggles
- Instant preview with visual feedback

### Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Cmd/Ctrl + Z` | Undo last change |
| `Shift + Cmd/Ctrl + Z` | Redo last undone change |
| `R` | Reset rotation to 0° |
| `C` | Cycle through aspect ratios |
| `0` | Reset all transforms |
| `Arrow Keys` | Nudge crop by 1px |
| `Shift + Arrow Keys` | Nudge crop by 10px |

### Technical Implementation

#### Non-destructive Architecture
- Edit parameters stored as `draftEditParams` on original images
- "Save as Variant" creates new variation with `bakedEditParams`
- Original images remain unchanged

#### Performance Optimizations
- Offscreen canvas for source bitmap
- `requestAnimationFrame` loop for smooth updates
- Debounced expensive operations (16ms)
- Hybrid rendering strategy for optimal performance

#### Export Strategy
- **Simple operations** (crop, rotate, flip): Server-side Sharp processing
- **Complex operations** (skew, perspective): Client canvas → base64 → server
- Automatic format detection and optimization

### Usage Workflow

1. **Load Image**: Open any image in the editor
2. **Apply Transforms**: Use sliders and handles to adjust the image
3. **Preview Changes**: Real-time canvas shows all adjustments
4. **Save Draft**: Changes auto-save as draft parameters
5. **Export Variant**: Click "Save as Variant" to create final image
6. **Resume Editing**: Reopen editor to continue from draft state

### File Structure

```
lib/edit/
├── transform.ts      # Matrix math and transform pipeline
├── crop.ts          # Crop utilities and aspect presets
└── history.ts       # Undo/redo history management

components/editor/
├── TransformCanvas.tsx    # Real-time canvas renderer
├── TransformPanel.tsx     # iPhone-style control panel
├── CropOverlay.tsx        # Draggable crop handles
└── [existing components] # Edge detection, palette tools

app/api/images/edit/save/  # Hybrid export API
```

## Tech Stack

- **Framework**: Next.js 14 with App Router
- **Styling**: Tailwind CSS with custom design system
- **Fonts**: Space Grotesk (primary), Material Symbols Outlined (icons)
- **AI Generation**: OpenAI DALL-E API
- **Image Processing**: Sharp for thumbnails and metadata
- **State Management**: React hooks and context

## Getting Started

### Prerequisites

- Node.js 18+ 
- OpenAI API key

### Installation

1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```

3. Set up environment variables:
   ```bash
   cp .env.local.example .env.local
   ```
   
   Edit `.env.local` and add your OpenAI API key:
   ```
   OPENAI_API_KEY=sk-your-key-here
   ```

4. Start the development server:
   ```bash
   npm run dev
   ```
   
   **Alternative startup options:**
   - `npm run dev:guided` - Guided startup with dependency checking
   - `npm run dev:clean` - Clean startup without hostname binding
   - `npm run kill:port` - Kill any existing server on port 3000
   - `npm run reset` - Kill all processes and clear Next.js cache

5. Open [http://localhost:3000](http://localhost:3000) in your browser

## Project Structure

```
├── app/                    # Next.js App Router pages
│   ├── page.tsx           # Main gallery page
│   ├── generate/[id]/     # Variation generator
│   ├── editor/[id]/       # Image editor
│   ├── series/            # Series management
│   ├── image/[id]/        # Image detail view
│   └── api/               # API routes
├── components/            # React components
│   ├── shared/            # Shared components (Header, Sidebar)
│   ├── Gallery.tsx        # Main gallery component
│   └── ui/                # UI components
├── lib/                   # Core utilities
│   ├── types.ts          # TypeScript types
│   ├── dalle.ts          # OpenAI integration
│   ├── manifest.ts       # Data persistence
│   └── media.ts          # Image serving
└── public/                # Static assets
    ├── uploads/           # User uploaded images
    └── thumbs/           # Generated thumbnails
```

## API Routes

### Core Routes
- `GET /api/images` - List all images and variations
- `POST /api/upload` - Upload new images
- `POST /api/generate` - Generate AI variations
- `POST /api/series` - Assign images to series
- `POST /api/delete` - Soft delete images
- `GET /api/media/[...slug]` - Serve images and thumbnails

## Data Model

The application uses a simple JSON-based data model stored in `manifest.json`:

```typescript
interface ImageRec {
  id: string;
  type: "original";
  path: string;
  width: number;
  height: number;
  createdAt: number;
  series_tags?: string;
  tags?: string[];
}

interface VariationRec {
  id: string;
  type: "variation";
  parentId: string;
  path: string;
  prompt: string;
  createdAt: number;
  saved: boolean;
  // ... other fields
}
```

## Design System

### Colors
- Primary: `#1919e6` (blue)
- Background Light: `#f6f6f8`
- Background Dark: `#111121`

### Typography
- Primary Font: Space Grotesk
- Icons: Material Symbols Outlined

### Components
- Responsive grid layouts
- Dark mode support
- Hover effects and transitions
- Consistent spacing and borders

## Development

### Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint

### Key Features Removed

This simplified version removes:
- ComfyUI integration
- Advanced parameter tuning
- Blending and interpolation
- Experiments and learning mode
- Complex preset management
- Advanced analytics

## Deployment

1. Build the application:
   ```bash
   npm run build
   ```

2. Start the production server:
   ```bash
   npm run start
   ```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

This project is licensed under the MIT License.