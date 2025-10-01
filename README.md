# AI Art Minimal

A minimal web app for viewing artwork in a gallery and generating style-consistent but structurally different variants using ComfyUI.

## Features

- **Gallery View**: Browse heroes and their generated variants
- **Playground**: Parameter tuning and multi-seed testing
- **Compare View**: Side-by-side comparison with slider
- **Local First**: Works with local ComfyUI instance
- **No Database**: Uses JSON manifest for persistence

## Tech Stack

- **Frontend/Backend**: Next.js (App Router, TypeScript)
- **Storage**: Local disk (`/public/uploads`)
- **Persistence**: JSON manifest (`/data/manifest.json`)
- **Inference**: ComfyUI HTTP API
- **UI State**: React Query
- **Styling**: Tailwind CSS

## Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. ComfyUI Setup

Before running the app, you need to set up ComfyUI:

1. Install ComfyUI and required models:
   - SDXL Base checkpoint
   - IP-Adapter (Style) model
   - ControlNet Lineart (optional for structure guidance)
   - Optional LCM-LoRA or SDXL-Lightning for 2–4 step drafts

2. Build a reusable graph with named inputs:
   - `prompt`: string
   - `negative`: string
   - `steps`: int
   - `sampler`: string (e.g., euler_a)
   - `guidance`: float
   - `denoise`: float (img2img strength)
   - `seed`: int
   - `batch`: int
   - `width`: int, height: int
   - `ip_weight`: float (IP-Adapter style strength)
   - `controlnet_enabled`: bool
   - `controlnet_weight`: float
   - `source_image`: filepath/url
   - `speed_mode`: string (draft uses Lightning/LCM; refine uses standard sampler)

3. Save the graph and note its node IDs/keys for the `buildGraph` function in `/lib/comfy.ts`

### 3. Environment Variables

Create a `.env.local` file:

```env
COMFY_HOST=http://127.0.0.1:8188
```

### 4. Run the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Usage

1. **Upload Hero**: Go to the playground and upload your hero artwork
2. **Tune Parameters**: Adjust denoise, IP-Adapter weight, ControlNet settings
3. **Generate Variants**: Create style-consistent but structurally different variants
4. **Compare Results**: Use the compare view to see hero vs variant side-by-side
5. **Browse Gallery**: View all your heroes and their variants

## Project Structure

```
/app
  /gallery/page.tsx           # grid of heroes & variants
  /playground/page.tsx        # param controls + multi-seed test grid
  /image/[id]/page.tsx        # compare view (hero vs variant)
  /api/upload-url/route.ts
  /api/upload-complete/route.ts
  /api/generate/route.ts
/lib
  comfy.ts                    # ComfyUI client (post /prompt, poll /history)
  store.ts                    # read/write manifest.json helpers
  presets.ts                  # a few presets
/data
  manifest.json               # { images: [...] }
/public/uploads               # saved images
/types
  generate.ts                 # shared request/response types
```

## Customization

### ComfyUI Integration

Update the `buildGraph` function in `/lib/comfy.ts` to match your ComfyUI graph structure. You'll need to:

1. Replace the placeholder node structure with your actual graph
2. Update the `fetchOutputs` function to extract images from your graph's output
3. Ensure the node IDs and class types match your saved graph

### Presets

Add new presets in `/lib/presets.ts` for different artistic styles and effects.

### Verification

The spec includes verification checks for structural changes:
- Edge-Map Delta (Canny) - requires > 0.25 Jaccard distance
- Color Histogram Check - warns about color-only changes

These can be implemented as client-side checks using canvas/wasm libraries.

## Development

The app follows the specifications in `Project_Spec.md`. All implementations align with the specified architecture, patterns, and requirements.

## License

MIT