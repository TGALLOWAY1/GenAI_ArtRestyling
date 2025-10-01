# 0) Goal (what “done” means)

* Upload a **hero** drawing → generate **4–8 variants** that **keep style** (lines, palette, vibe) but **change form/details** (new silhouette/anatomy).
* Runs **locally** with **ComfyUI** (SDXL + IP-Adapter; optional ControlNet Lineart).
* One Next.js app with **three endpoints** and a **Lab page** to test parameters quickly.
* “Draft” speed mode (LCM/Lightning 2–4 steps) + optional “Refine”.

---

# 1) Tech choices (frozen for MVP)

* **Next.js (App Router)** for UI + API routes in one repo.
* **Local disk** storage (dev) → `/public/uploads`.
* **No DB** (use `manifest.json`).
* **ComfyUI** (separate local process) with one **saved graph**.
* **PhotoSwipe** for gallery with lightbox functionality.

---

# 2) Project structure (create exactly this)

```
/app
  /page.tsx                 # Gallery + quick actions
  /lab/page.tsx             # Parameter-tuning test environment
  /image/[id]/page.tsx      # Compare hero vs variant(s)
  /api/upload-url/route.ts  # POST: returns local PUT URL
  /api/upload-complete/route.ts # POST: writes manifest.json
  /api/generate/route.ts    # POST: calls ComfyUI and saves results
/lib
  comfy.ts                  # ComfyUI HTTP helpers
  store.ts                  # read/write manifest.json
  presets.ts                # shipped presets (2-3)
/public/uploads/.gitkeep
/manifest.json              # created at first upload if missing
.env.local.example          # COMFY_URL, etc.
```

---

# 3) Environment & prerequisites

* Node 20+, PNPM or NPM.
* ComfyUI running locally (default `http://127.0.0.1:8188`).
* SDXL base checkpoint, **IP-Adapter (style)** weights, and **LCM/Lightning** LoRA.
* (Optional) ControlNet Lineart model + preprocessor.

`.env.local.example`

```
COMFY_URL=http://127.0.0.1:8188
UPLOAD_DIR=public/uploads
MAX_SIZE_MB=8
MAX_DIM=2048
DRAFT_STEPS=4
REFINE_STEPS=24
```

---

# 4) ComfyUI: single reusable graph (must-have I/O names)

**Models**

* Base: `sdxl_base.safetensors`
* Speed: `sdxl_lcm_lora.safetensors` (or SDXL-Lightning) — load conditionally for “Draft”
* IP-Adapter: style variant (e.g., `ip-adapter_sdxl_style.safetensors`)
* (Optional) ControlNet: `control_v11p_sd15_lineart.pth` (any lineart model you prefer)

**Graph inputs (name them exactly):**

* `source_image` (path or uploaded image)
* `prompt` (string)
* `negative_prompt` (string)
* `steps` (int)
* `guidance_scale` (float)
* `denoise_strength` (float 0–1)
* `seed` (int)
* `batch_size` (int 1–8)
* `width` (int)
* `height` (int)
* `ip_weight` (float 0.4–1.0)
* `use_controlnet` (bool)
* `controlnet_type` (enum: "lineart" or "none")
* `controlnet_weight` (float 0–1)
* `speed_mode` (enum: "draft" | "refine")

**Graph behavior**

* If `speed_mode=="draft"`, apply LCM/Lightning LoRA and clamp `steps` to 2–4.
* If `use_controlnet==true` and `controlnet_type=="lineart"`, run lineart preprocessor on `source_image` and feed ControlNet with `controlnet_weight`.
* Always pass `source_image` to IP-Adapter (style) with `ip_weight`.

**Graph outputs**

* A list of image files (PNG) written to a disk folder **or** base64 blobs in the response. If Comfy writes files, ensure they land where the Next.js API can copy/read.

> If you want, save/export this graph as `hero_villain_sdxl_ip_style.json` and load it at ComfyUI start. Cursor only needs the **I/O names** above to bind inputs.

---

# 5) Implementation steps (Cursor—do these in order)

## Step 1 — Scaffold app

* Create Next.js (App Router) project.
* Add `/lib/store.ts`, `/lib/comfy.ts`, `/lib/presets.ts`.
* Ensure `/public/uploads` exists; create empty `/manifest.json` if missing:

  ```json
  { "images": [] }
  ```

## Step 2 — `store.ts` (file-based manifest)

* Implement:

  * `readManifest(): Promise<{images: ImageRec[]}>`
  * `appendImage(rec: ImageRec): Promise<void>`
  * `findImage(id: string): Promise<ImageRec | undefined>`
  * Where `ImageRec = { id, type: 'hero'|'variant', parentId?: string, path, createdAt, params?: any, tags?: string[] }`

## Step 3 — Upload endpoints (local dev)

### `/api/upload-url/route.ts` (POST)

* Input: `{ mime: "image/png"|"image/jpeg" }`
* Output: `{ url:"/api/_local-put?key=uploads/<uuid>.<ext>", key:"uploads/<uuid>.<ext>" }`
* `_local-put` simply streams request body to `public/uploads/<uuid>.<ext>`; return 200.

### `/api/upload-complete/route.ts` (POST)

* Input: `{ key, tags?: string[] }`
* Creates a **hero** record in `manifest.json`:

  ```
  {
    id: "hero_<ts_uuid>",
    type: "hero",
    path: "/uploads/<uuid>.<ext>",
    tags: ["hero", ...(tags ?? [])],
    createdAt: Date.now()
  }
  ```
* Return the record.

## Step 4 — ComfyUI client (`comfy.ts`)

* `runComfy(args)` that:

  1. Builds the request graph JSON (injects the inputs listed above).
  2. `POST /prompt` → get `prompt_id`.
  3. Poll `GET /history/{prompt_id}` until complete.
  4. Return array of image buffers or file paths.

> Make sure it maps **exactly**: `prompt, negative_prompt, steps, guidance_scale, denoise_strength, seed, batch_size, width, height, ip_weight, use_controlnet, controlnet_type, controlnet_weight, speed_mode, source_image`.

## Step 5 — Generate endpoint

### `/api/generate/route.ts` (POST)

* Input:

  ```json
  {
    "sourceId":"hero_001",
    "preset":"villain-spiky",   // optional
    "params":{
      "prompt":"villain creature...",
      "negative_prompt":"text, watermark",
      "denoise_strength":0.55,
      "steps":4,
      "guidance_scale":3.0,
      "seed":42,
      "batch_size":4,
      "width":1024,
      "height":1024,
      "ip_weight":0.8,
      "use_controlnet":true,
      "controlnet_type":"lineart",
      "controlnet_weight":0.55,
      "speed_mode":"draft"      // "refine" for quality
    }
  }
  ```
* Server action:

  1. Lookup `sourceId` in manifest → get `/public/uploads/...`.
  2. Call `runComfy({...params, source_image: absolutePath})`.
  3. Save each output as `/public/uploads/var_<uuid>.png`.
  4. Append each to manifest as a **variant** with `parentId: sourceId` and `params`.
* Response:

  ```json
  { "variants":[ { "id":"var_...", "path":"/uploads/var_....png" }, ... ] }
  ```

## Step 6 — Presets

`/lib/presets.ts`

```ts
export const PRESETS = {
  "villain-spiky": {
    prompt: "villain creature, jagged carapace, asymmetrical horns, fractured silhouette, high-contrast inked shading",
    negative_prompt: "text, watermark, signature",
    denoise_strength: 0.56,
    guidance_scale: 3.0,
    stepsDraft: 4,
    stepsRefine: 24,
    ip_weight: 0.8,
    controlnet: { enabled: true, type: "lineart", weight: 0.55 }
  },
  "villain-shadow": {
    prompt: "shadow-twisted counterpart, elongated limbs, void gradients, thorn motifs, strong negative space",
    negative_prompt: "photoreal skin, text",
    denoise_strength: 0.50,
    guidance_scale: 2.8,
    stepsDraft: 4,
    stepsRefine: 22,
    ip_weight: 0.85,
    controlnet: { enabled: false, type: "lineart", weight: 0.0 }
  }
} as const;
```

---

# 6) UI Pages (minimal)

## `/app/page.tsx` — Gallery

* Read `manifest.json` (server component).
* **PhotoSwipe gallery** with lightbox functionality:

  * **Hero** cards: Click to open PhotoSwipe lightbox, "Generate" button → opens right drawer.
  * **Variant** cards: Click to open PhotoSwipe lightbox, "Compare" link → `/image/[id]`.
  * PhotoSwipe features: zoom, pan, keyboard navigation, touch gestures, fullscreen mode.
* Right drawer (**Generate**):

  * Textarea: prompt (prefilled from preset)
  * Sliders:

    * **Denoise** (0.35–0.70) → tooltip: "Higher = more different"
    * **IP weight** (0.4–1.0) → "Higher = stronger style lock"
    * **ControlNet weight** (0–1) + toggle
    * **Speed** (Draft/Refine)
  * Seed (Randomize/Lock), Batch size (1–8)
  * Buttons: **Generate 4**, **Generate 8**

## `/app/lab/page.tsx` — **Lab (parameter testbed)**

* Left: upload/select a **hero** image.
* Middle: live controls:

  * prompt/negative
  * denoise, ip_weight, use_controlnet, controlnet_weight
  * steps (clamped by speed), guidance, seed, batch, width/height
  * speed: draft/refine
* Right: **Result grid** with:

  * Per-tile: seed shown, “Refine this seed” button (reruns with refine steps)
  * “Save as Preset” (captures current params to `presets.json` or in-memory)
* Show **timings** (start→finish ms) and **Comfy payload** (collapsible) for debugging.

## `/app/image/[id]/page.tsx` — Compare

* Finds parent hero via `parentId`.
* Split slider: hero vs selected variant.
* Buttons: “Generate more like this” (reseed same params), “Tag”.

---

# 7) Verification: does img2img behave (style-same / form-different)?

## Quick acceptance tests (run in **Lab**)

1. **Style lock check**

   * Fix prompt to neutral (“alien creature”) and toggle **ip_weight**:

     * 0.5 → outputs drift in palette/line style.
     * 0.85+ → outputs keep your linework vibe/palette.
   * **Pass** if increasing ip_weight raises cosine similarity of CLIP image embeddings to the hero **without** reusing the exact silhouette.

2. **Form divergence check**

   * Fix ip_weight=0.8. Sweep **denoise_strength**: 0.4, 0.55, 0.65.
   * **Pass** if silhouette diverges more as denoise increases (horn length, limb count, posture), while strokes/palette remain “same world”.

3. **Structure guide (optional)**

   * With **use_controlnet=true**, set weight 0.6 and use **lineart** from hero.
   * **Pass** if composition/pose are loosely similar but details/anatomy mutate.

4. **Speed sanity**

   * Draft: steps=4 with LCM/Lightning → under a few seconds per image on your GPU.
   * Refine: steps=24 standard sampler → visibly higher detail/cleaner edges.

> If any test fails, see **Troubleshooting** below.

---

# 8) Troubleshooting & common fixes

* **Looks like color shift only, not new forms**

  * Raise `denoise_strength` toward 0.6–0.65.
  * Lower `guidance_scale` (2.5–3.5 often works for abstract art).
  * Add structural words to prompt: “asymmetrical silhouette, elongated limbs, fractured geometry.”
  * If ControlNet is **on**, try turning it **off** (too-strong structure can freeze the shape).

* **Copies the hero too closely**

  * Reduce `ip_weight` to 0.7–0.8.
  * Confirm you’re using **IP-Adapter Style**, not subject.

* **Too chaotic / loses vibe**

  * Lower denoise (0.45–0.55).
  * Increase ip_weight (0.85–0.9).
  * Add negative prompt: “text, watermark, signature, photo skin.”

* **Slow**

  * Use **Draft** (LCM/Lightning) and keep `width/height` at 1024.
  * Reduce `batch_size` to 2–4; refine only favorites.

* **Comfy errors**

  * Validate image paths are absolute.
  * Ensure all node names and input names match exactly.
  * Check model file names/paths and SDXL base mismatch.

---

# 9) Minimal code stubs (Cursor can fill in)

### `/lib/store.ts` (sketch)

```ts
import fs from "fs/promises";
type ImageRec = { id:string; type:"hero"|"variant"; parentId?:string; path:string; createdAt:number; params?:any; tags?:string[] };

const MANIFEST = "manifest.json";
export async function readManifest(){ try{ return JSON.parse(await fs.readFile(MANIFEST,"utf8")); } catch{ return { images:[] }; } }
export async function appendImage(rec: ImageRec){ const m = await readManifest(); m.images.push(rec); await fs.writeFile(MANIFEST, JSON.stringify(m,null,2)); return rec; }
export async function findImage(id:string){ const m = await readManifest(); return m.images.find((x:any)=>x.id===id); }
```

### `/lib/comfy.ts` (sketch)

```ts
const COMFY_URL = process.env.COMFY_URL!;
export async function runComfy(args:any){
  const graph = buildGraph(args); // create from your saved template, inject I/O
  const p = await fetch(`${COMFY_URL}/prompt`, { method:"POST", body: JSON.stringify(graph) }).then(r=>r.json());
  const id = p?.prompt_id;
  for(;;){
    const h = await fetch(`${COMFY_URL}/history/${id}`).then(r=>r.json());
    if(h?.[id]?.status?.completed){ return extractImages(h[id]); }
    await new Promise(r=>setTimeout(r, 500));
  }
}
```

### `/api/generate/route.ts` (sketch)

```ts
import { NextResponse } from "next/server";
import { findImage, appendImage } from "@/lib/store";
import { runComfy } from "@/lib/comfy";
import { writeFile } from "fs/promises";
import { randomUUID } from "crypto";
import path from "path";

export async function POST(req: Request){
  const body = await req.json();
  const src = await findImage(body.sourceId);
  if(!src || src.type!=="hero") return NextResponse.json({error:"hero not found"}, {status:400});
  const absPath = path.join(process.cwd(), "public", src.path);
  const images = await runComfy({ ...body.params, source_image: absPath });
  const saved:any[] = [];
  for(const img of images){
    const id = `var_${Date.now()}_${randomUUID().slice(0,6)}`;
    const rel = `/uploads/${id}.png`;
    await writeFile(path.join(process.cwd(),"public", rel), img.buffer); // or decoded base64
    await appendImage({ id, type:"variant", parentId: src.id, path: rel, createdAt: Date.now(), params: body.params });
    saved.push({ id, path: rel });
  }
  return NextResponse.json({ variants: saved });
}
```

---

# 10) “Tell Cursor exactly what to do” (paste this as a single prompt)

**Cursor Prompt**

> Implement the MVP per this spec.
>
> 1. Create the file structure exactly as listed.
> 2. Add `/lib/store.ts`, `/lib/comfy.ts`, and `/lib/presets.ts` with the stubs above, completing any TODOs.
> 3. Create `/api/upload-url`, `/api/upload-complete`, and `/api/generate` endpoints as described. Use local `_local-put` behavior for dev that writes to `/public/uploads`.
> 4. Build `/app/page.tsx` (gallery) that reads `manifest.json` on the server and shows hero/variant grids, a right-side Generate drawer with the controls described, and a “Generate 4/8” button that calls `/api/generate`.
> 5. Build `/app/lab/page.tsx` as the parameter tuning environment with live controls and result grid. Show timings and the exact payload sent to Comfy for debugging. Add “Refine this seed” actions.
> 6. Build `/app/image/[id]/page.tsx` compare view with a split slider and quick actions.
> 7. Confirm all I/O names in `runComfy` match the ComfyUI graph inputs. Add robust error messages if a graph input is missing.
> 8. Add guards: limit image size to 8MB and max dim 2048; clamp parameters to safe ranges; batch ≤ 8.
> 9. Add two presets from `presets.ts` and default the drawer to “villain-spiky”.
> 10. Test acceptance: run the four tests in Section 7 and report results in the console. If any fail, log suggested parameter changes from the Troubleshooting section.
>     Output the changed files and how to run locally.

---

That’s the whole playbook. If you want, say the word and I’ll draft the **ComfyUI graph JSON** wired with those exact I/O names so you can import it and go.
