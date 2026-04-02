# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

AI Art Minimal — a Next.js 14 (App Router) application for AI art generation and management. Four core pages: Art Gallery (`/`), Image Editor (`/editor/[id]`), Variation Generator (`/generate/[id]`), and Series Management (`/series`). Uses OpenAI DALL-E (`gpt-image-1`) for generating style-consistent artwork variations.

## Commands

- `npm run dev` — start dev server (auto-kills port 3000, binds to 127.0.0.1:3000)
- `npm run build` — production build
- `npm run lint` — ESLint (flat config, extends next/core-web-vitals + next/typescript)
- `npm run test:contrast` — run contrast ratio tests (`jest tests/contrast.test.ts`)
- `npm run reset` — kill all dev processes and clear `.next` cache
- `npm run dev:clean` — dev server without hostname binding (useful if 127.0.0.1 causes issues)

## Architecture

### Data Persistence

All data lives in `manifest.json` at the project root — a flat JSON file with `{ originals: ImageRec[], variations: VariationRec[] }`. The canonical read/write logic is in `lib/manifest.ts`, which uses an in-process mutex and atomic writes (write to `.tmp` then rename). `lib/store.ts` is a **deprecated** compatibility shim — always import from `@/lib/manifest`.

### Image Pipeline

- Uploads go to `public/uploads/`, thumbnails to `public/thumbs/`
- `lib/media.ts` / `lib/media-server.ts` handle image serving via `/api/media/[...slug]`
- `lib/thumbs.ts` + Sharp generate thumbnails; `lib/image-processing.ts` handles processing
- `lib/dalle.ts` wraps OpenAI DALL-E API calls

### Editor Transform System

`lib/edit/` contains transform math (`transform.ts`), crop utilities (`crop.ts`), and undo/redo history (`history.ts`). The editor uses non-destructive editing — changes stored as `draftEditParams` on original images, "Save as Variant" bakes them. Export uses a hybrid strategy: simple ops (crop/rotate/flip) go through Sharp server-side; complex ops (skew/perspective) render on client canvas then upload.

### Client State

- `@tanstack/react-query` for server state
- React context for UI state: `lib/selection-context.tsx` (multi-select), `lib/thumbnail-size-context.tsx` (grid sizing), `lib/providers.tsx` (context wrapper)
- `lib/palette.ts` for color palette extraction

### Path Aliases

`@/*` maps to project root (configured in `tsconfig.json`).

## Key Conventions

- **Project spec**: `Project_Spec_MAIN.md` is the source of truth for requirements — reference it before implementing features
- **Protected directory**: never modify `web-bundles/` — contains AI agent configuration
- **Design system**: primary color `#1919e6`, fonts Space Grotesk + Material Symbols Outlined, Tailwind CSS for styling, dark mode supported
- **TypeScript strict mode** enabled
- **Environment**: requires `OPENAI_API_KEY` in `.env.local`; optional `UPLOAD_DIR`, `MAX_SIZE_MB`, `MAX_DIM`

## API Routes (`app/api/`)

Core CRUD: `images/`, `upload/`, `generate/`, `series/`, `delete/`, `restore/`, `tag/`, `variations/`, `palette/`, `manifest/`. Media serving: `media/[...slug]`. All routes are Next.js Route Handlers.
