# 🧠 Project Spec — GenAI Artwork Web App

## 0) Goal (Definition of Done)

A local-first AI art platform that:

1. Lets users **upload abstract “source” drawings**,
2. **Generate creative variations** that preserve visual style but mutate form,
3. **Blend images** to create new forms,
4. Organizes everything by **series** and **tags**,
5. (Later) Explores **latent creativity** through embeddings, interpolation, and analytics.

Runs entirely **locally** with **ComfyUI** for image generation.
All data is file-based (`manifest.json`, `/uploads`), reproducible, and inspectable.

---

## 1) Core Tech Stack (Frozen for MVP)

| Layer          | Choice                                               |
| -------------- | ---------------------------------------------------- |
| Framework      | **Next.js (App Router)**                             |
| Styling/UI     | **Tailwind + shadcn/ui**                             |
| Gallery        | **react-photo-album** grid + **PhotoSwipe** lightbox |
| Compare slider | **react-compare-image**                              |
| Upload         | **react-dropzone**                                   |
| Storage        | Local disk (`/public/uploads`)                       |
| Backend        | Next.js API routes                                   |
| AI Backend     | **ComfyUI** (SDXL + IP-Adapter)                      |
| No DB          | All metadata lives in `manifest.json`                |

---

## 2) Directory Structure

```
/app
  /page.tsx                 → Gallery (main)
  /image/[id]/page.tsx      → Detail / Compare / Edit Series
  /api/upload/route.ts      → Handle uploads
  /api/generate/route.ts    → Generate + save variations
  /api/blend/route.ts       → Generate + save blends
  /api/series/route.ts      → Set / clear series (batch)
  /api/tag/route.ts         → Add / remove tags
  /api/delete/route.ts      → Soft delete
  /api/restore/route.ts     → Restore from trash
  /api/generate-preview/route.ts → Temp previews
  /api/blend-preview/route.ts    → Temp previews for blends
  /api/commit/route.ts      → Commit previews
/lib
  comfy.ts                  → ComfyUI HTTP client
  store.ts                  → Manifest I/O
  thumbs.ts                 → Thumbnail creation (Sharp)
  jobs.ts                   → Temp job helpers
/public
  /uploads/                 # Saved images
    /sources/
    /variations/
    /blends/
  /thumbs/{sm,md}/          # Cached thumbnails
  /temp/jobs/               # Unsaved previews
  /trash/                   # Soft-deleted images
manifest.json
.env.local.example
```

---

## 3) Environment

```
COMFY_URL=http://127.0.0.1:8188
UPLOAD_DIR=public/uploads
MAX_SIZE_MB=8
MAX_DIM=2048
```

Requires:

* Node 20+, PNPM/NPM
* ComfyUI running locally
* Models:

  * `sdxl_base.safetensors`
  * `ip-adapter_sdxl_style.safetensors`
  * Optional: `sdxl_lcm_lora.safetensors` (speed)

---

## 4) Data Model (Manifest)

```ts
type ImgRecord = {
  id: string
  type: 'source'|'variation'|'blend'
  parentId?: string
  blendPeerId?: string
  path: string
  width: number
  height: number
  createdAt: number
  series?: string
  tags?: string[]
  archived?: boolean
  params?: {
    prompt?: string
    styleLock?: number
    denoise?: number
    steps?: number
    guidance?: number
    seed?: number
    batch?: number
    width?: number
    height?: number
    blendWeight?: number
    mode?: 'variation'|'blend'|'interpolation'
  }
  sha1?: string
  phash?: string
}
```

Only **saved** images appear here. Temporary previews never touch the manifest.

---

## 5) Image Storage Lifecycle

### Saved Assets

| Type      | Path                   | Behavior                  |
| --------- | ---------------------- | ------------------------- |
| Source    | `/uploads/sources/`    | Uploaded drawings         |
| Variation | `/uploads/variations/` | Generated from a source   |
| Blend     | `/uploads/blends/`     | Generated from two images |
| Thumbs    | `/thumbs/{sm,md}/`     | Cached JPEGs              |
| Trash     | `/trash/`              | Soft deletes              |
| Temp      | `/temp/jobs/<jobId>/`  | Previews not yet saved    |

* Filenames: `${id}_${w}x${h}_s${seed}.png`
* Thumbs via **Sharp** → 256 px / 512 px longest side.
* Atomic writes to manifest (temp → uploads → commit).

### Temp Jobs

* `/api/generate-preview` → writes to `/temp/jobs/<jobId>/`
* UI shows “Save Selected” / “Discard”.
* `/api/commit` moves files to `/uploads/*` and appends manifest.
* Auto-cleanup: temp jobs > 2 hours old deleted.

### Delete / Restore

* `/api/delete`: move file → `/trash/` + `archived:true`.
* `/api/restore`: move back + clear flag.
* Purge trash older than 30 days.

---

## 6) ComfyUI Graph (Single Reusable)

**Inputs**

```
source_image_a        # always
source_image_b        # optional (for blends/interpolations)
prompt                # text prompt
denoise_strength      # 0.35–0.70
style_weight          # IP-Adapter weight 0.6–0.9
guidance_scale        # 2.0–4.0
steps                 # 4–12 (draft) or 16–28 (refine)
seed
batch_size
width, height
blend_weight          # optional
mode: "variation"|"blend"|"interpolation"
```

**Behavior**

* Always feed source A to IP-Adapter (style).
* If blend: also feed source B with `blend_weight`.
* LCM/Lightning LoRA only for `mode="draft"`.

---

## 7) Core Features

### 7.1 Gallery

* Grid (react-photo-album) grouped by **Series**.
* Section headers: `Series Name (N)` → collapsible.
* Hover actions: **Generate / Blend / Tag / Series / Delete**.
* Multi-select → sticky footer bar (Set Series, Tag, Delete, Generate).

### 7.2 Series Management

* Assign Series at upload or later.
* Inline edit: small pill on card → popover with autocomplete.
* Batch “Set Series” action.
* Organized by Series by default.
* “No Series” group last.

### 7.3 Uploads

* Drag-and-drop via react-dropzone.
* Accept PNG/JPG, cap size & dims.
* Optional `series` + `tags`.
* Each file → `type:"source"` entry.

### 7.4 Generate Variations

* Drawer Controls:

  * Prompt (text)
  * **Style Lock** (0.6 – 0.9) → IP Adapter weight
  * **Form Change** (denoise 0.45 – 0.65)
  * Steps: Draft 6 / Refine 24
  * Guidance 2.5–3.5
  * Seed (random/lock)
  * Batch (4 / 8)
* “Generate 4 / 8” buttons.
* Preview grid → Save Selected (via `/api/commit`).

### 7.5 Blends

* “Blend” → select 2nd image → Drawer:

  * Blend Weight (0–1)
  * Style Lock (from primary)
  * Prompt (optional)
  * Steps / Seed
* Output shown as previews → Save Selected.

### 7.6 Detail Page `/image/[id]`

* Large image + metadata (params, series, tags, seed).
* Compare slider:

  * Source ↔ Variation
  * Primary ↔ Blend
* Actions: More like this, Refine, Blend with…, Tag/Series edit, Delete/Restore.

---

## 8) API Summary

| Route                        | Action                      |
| ---------------------------- | --------------------------- |
| `POST /api/upload`           | Upload source               |
| `POST /api/generate-preview` | Temp variation(s)           |
| `POST /api/blend-preview`    | Temp blend                  |
| `POST /api/commit`           | Save previews               |
| `POST /api/generate`         | Direct save variation       |
| `POST /api/blend`            | Direct save blend           |
| `POST /api/series`           | Set/Clear series (batch)    |
| `POST /api/tag`              | Add/Remove tags (batch)     |
| `POST /api/delete`           | Soft delete                 |
| `POST /api/restore`          | Restore                     |
| `GET /api/manifest`          | Full manifest + seriesIndex |

---

## 9) Parameter Defaults (Abstract Art Baseline)

| Parameter            | Default | Range       | Notes                     |
| -------------------- | ------- | ----------- | ------------------------- |
| styleLock            | 0.8     | 0.4 – 1.0   | higher = tighter style    |
| denoise              | 0.55    | 0.35 – 0.70 | higher = more form change |
| guidance             | 3.0     | 2 – 4       | lower = more creative     |
| steps (draft/refine) | 6 / 24  | —           |                           |
| batch                | 4       | 1 – 8       |                           |
| width/height         | 1024    | ≤ 2048      |                           |

---

## 10) Acceptance Tests (MVP)

1. Upload multiple sources → appear in gallery, grouped by Series.
2. Generate 8 variations → all saved with correct params + thumbnails.
3. Blend two sources @0.5 → fusion of style/color, not overlay.
4. Change Series inline → moves images instantly between sections.
5. Delete image → moves to trash and can be restored.
6. Manifest entries match actual files (one source of truth).
7. Regenerating same seed + params → identical PNG output.

---

## 11) Creativity Tasks (Phase 2 — After Core Stable)

### 11.1 Latent Interpolation (Abstract Morphing)

* Select 2–3 images → “Interpolate”.
* Generate 3–10 intermediate frames sweeping latent weights.
* Output grid with “Save as Sequence”.
* Stored as `mode:"interpolation"` variations.
* **Comfy inputs:** `source_image_a/b`, `interpolation_weight`, `prompt`, `steps`, `guidance`, `seed`.
* **Acceptance:** smooth transition of form with consistent style.

### 11.2 Embedding Visualization (“Style Map”)

* Compute CLIP/OpenCLIP embeddings on save.
* Store embedding vectors or cached files.
* `/style-map` page:

  * 2D projection (UMAP/t-SNE)
  * Thumbnails as nodes, hover = preview, click = detail.
  * Filter by series/tags/type.
* Optional clustering (K-Means) and similarity search.

### 11.3 Series Analytics (Style Evolution)

* For each Series:

  * Mean embedding (centroid)
  * Diversity score (avg cosine dist)
  * Timeline of style drift (color by date or denoise)
* Export JSON report and render in UI.
* Access via Series header menu → “Analyze Series”.

### 11.4 Future Creative Ideas

* Prompt Remix tool (recombine prompts within series)
* Sequence Animator (looping GIF from interpolation)
* Visual Similarity Search (top-K neighbors by embedding)

**Dependencies:**

* CLIP/OpenCLIP weights (local)
* `umap-js`, `react-force-graph-2d`, or D3
* Async worker to embed and store vectors (`/scripts/embed_all.ts`)

---

## 12) Engineering and Portfolio Extensions (optional for AI Engineer showcase)

| Area            | Feature                             | Skill Signaled                 |
| --------------- | ----------------------------------- | ------------------------------ |
| ML Ops          | Job queue + metrics logging         | monitoring, structured logging |
| Reproducibility | Model hash + version record         | model tracking                 |
| Multi-modal AI  | CLIP auto-tagging                   | embedding engineering          |
| Visualization   | Embedding map, interpolation        | latent understanding           |
| Deployment      | Docker compose (Next + ComfyUI)     | containerization               |
| Integration     | Optional LLM assistant for commands | tool orchestration             |

---

## 13) Milestones

| Phase                | Focus                                      | Deliverables                                       |
| -------------------- | ------------------------------------------ | -------------------------------------------------- |
| **MVP**              | Core Gallery + Generate/Blend              | Upload, Series Mgmt, Manifest, ComfyUI integration |
| **Stability**        | Temp jobs + atomic commit + thumbnails     | Robust saving and trash system                     |
| **Creativity Phase** | Interpolation + Embeddings + Analytics     | `/interpolate`, `/style-map`, Series reports       |
| **Showcase**         | Portfolio polish + Docker + README diagram | Video demo + GitHub release                        |

---

## 14) Quick Run Checklist

```bash
# 1. install
pnpm i
# 2. start ComfyUI separately
# 3. dev
pnpm dev
# 4. open http://localhost:3000
```

✅ Upload abstract art
✅ Generate and blend variations
✅ Organize by series
✅ Visualize style space once stable