# AI Art Minimal - Project Specification

## Project Overview

A simplified AI art generation and management application focused on 4 core pages with a clean, modern interface.

## Goals

- **Simplicity**: Streamlined interface with essential features only
- **Performance**: Fast, responsive design with minimal complexity
- **Usability**: Intuitive navigation and clear user workflows
- **Maintainability**: Clean codebase with clear separation of concerns

## Tech Stack

### Core Technologies
- **Framework**: Next.js 14 with App Router
- **Styling**: Tailwind CSS with custom design system
- **Language**: TypeScript
- **Fonts**: Space Grotesk (primary), Material Symbols Outlined (icons)

### AI Integration
- **Engine**: OpenAI DALL-E API (`gpt-image-1`)
- **Purpose**: Generate style-consistent variations of uploaded artwork

### Image Processing
- **Library**: Sharp for thumbnails and metadata extraction
- **Formats**: JPEG, PNG support
- **Storage**: Local file system with `/public/uploads` structure

## Architecture

### 4-Page Structure

1. **Art Gallery** (`/`) - Main dashboard
   - Grid view of all artwork
   - Series grouping with collapsible sections
   - Search and filtering
   - Upload functionality

2. **Image Editor** (`/editor/[id]`) - Basic editing tools
   - Crop, rotate, tilt/skew operations
   - Color palette extraction
   - Edge detection
   - Save/download functionality

3. **Variation Generator** (`/generate/[id]`) - AI generation
   - Side-by-side original and generated preview
   - Prompt input with quick style buttons
   - Generate and save variations
   - Thumbnail grid of generated variations

4. **Series Management** (`/series`) - Organization
   - Grid view of all series
   - Create new series
   - Drag-and-drop assignment
   - Unassigned artworks section

### Data Model

```typescript
interface ImageRec {
  id: string;
  type: "original";
  path: string;
  width: number;
  height: number;
  mime: string;
  createdAt: number;
  series_tags?: string;
  tags?: string[];
  archived?: boolean;
}

interface VariationRec {
  id: string;
  type: "variation";
  parentId: string;
  path: string;
  prompt: string;
  createdAt: number;
  saved: boolean;
  params?: {
    prompt?: string;
    engine?: string;
    model?: string;
    size?: string;
  };
}
```

### File Structure

```
├── app/
│   ├── page.tsx              # Main gallery
│   ├── generate/[id]/        # Variation generator
│   ├── editor/[id]/          # Image editor
│   ├── series/               # Series management
│   ├── image/[id]/           # Image detail view
│   └── api/                  # API routes
├── components/
│   ├── shared/               # Header, Sidebar
│   ├── Gallery.tsx           # Main gallery component
│   └── ui/                   # Reusable UI components
├── lib/
│   ├── types.ts              # TypeScript definitions
│   ├── dalle.ts              # OpenAI integration
│   ├── manifest.ts           # Data persistence
│   └── media.ts              # Image serving
└── public/
    ├── uploads/              # User images
    └── thumbs/               # Generated thumbnails
```

## Design System

### Colors
- **Primary**: `#1919e6` (blue)
- **Background Light**: `#f6f6f8`
- **Background Dark**: `#111121`
- **Text**: Gray scale with proper contrast ratios

### Typography
- **Primary Font**: Space Grotesk (300, 400, 500, 600, 700)
- **Icons**: Material Symbols Outlined
- **Sizes**: Responsive scaling with consistent hierarchy

### Components
- **Layout**: Responsive grid system
- **Navigation**: Fixed header with sidebar
- **Cards**: Consistent hover effects and transitions
- **Forms**: Clean inputs with proper focus states
- **Buttons**: Primary/secondary styling with hover states

## API Routes

### Core Functionality
- `GET /api/images` - List all images and variations
- `POST /api/upload` - Upload new images
- `POST /api/generate` - Generate AI variations
- `POST /api/series` - Assign images to series
- `POST /api/delete` - Soft delete images
- `GET /api/media/[...slug]` - Serve images and thumbnails

### Removed Features
- ComfyUI integration
- Advanced parameter tuning
- Blending and interpolation
- Experiments and learning mode
- Complex preset management
- Advanced analytics

## User Workflows

### Upload and Organize
1. Upload image via gallery or series page
2. Assign to series or leave unassigned
3. View in organized gallery with series grouping

### Generate Variations
1. Select image from gallery
2. Navigate to variation generator
3. Enter prompt or select quick style
4. Generate and review results
5. Save desired variations

### Edit Images
1. Select image from gallery
2. Navigate to image editor
3. Apply basic transformations
4. Save or download edited version

### Manage Series
1. Navigate to series management
2. Create new series
3. Drag and drop images to assign
4. Organize artwork collections

## Performance Considerations

- **Image Optimization**: Sharp for efficient thumbnail generation
- **Lazy Loading**: Images loaded on demand
- **Caching**: Static assets cached appropriately
- **Bundle Size**: Minimal dependencies, tree-shaking enabled

## Security

- **File Upload**: Size and type validation
- **API Keys**: Environment variable protection
- **Input Sanitization**: Proper validation on all inputs
- **File Access**: Secure serving through API routes

## Development Guidelines

### Code Standards
- TypeScript strict mode enabled
- ESLint configuration for consistency
- Component-based architecture
- Custom hooks for shared logic

### Testing
- Unit tests for core utilities
- Integration tests for API routes
- Manual testing for UI workflows

### Deployment
- Static export capability
- Environment variable configuration
- Production build optimization

## Future Enhancements

### Phase 2 Features
- Advanced editing tools
- Batch operations
- Export functionality
- User accounts and sharing

### Phase 3 Features
- Cloud storage integration
- Collaborative features
- Advanced AI models
- Mobile app

## Success Metrics

- **Performance**: Page load times < 2 seconds
- **Usability**: Intuitive navigation without training
- **Reliability**: 99%+ uptime for core features
- **Maintainability**: Clean, documented codebase

## Out of Scope

- Complex AI model management
- Advanced parameter tuning
- Real-time collaboration
- Mobile-specific features
- Cloud deployment automation