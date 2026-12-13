# Bound Throne

A responsive, full-stack dark fantasy roleplay web application inspired by Character.ai's UX, designed as a private, local-first creative workspace.

## Features
- **Responsive Character.ai Shell**:
  - **Desktop**: Collapsible left sidebar (`My Characters`, `Recent Chronicles`, `Wallpapers`, `Persona Profile`, `Settings`), central workspace, and toggleable right **Lore / Visual Anchor / Memory Inspector**.
  - **Mobile**: Thumb-friendly bottom navigation bar, slide-over chat history drawer, sticky chat header with quick wallpaper preview toggle, and touch swipe-to-regenerate support.
- **Character Studio & Profiles**: Full CRUD for characters, avatar uploads, lore/backstory, physique & visual anchor notes, archetype/power-dynamic tags, greetings, example dialogue pairs, temperature/verbosity sliders, **Content Intensity & Tone Controls**, and one-click **Fork Character**.
- **Local-First Chat Engine**:
  - SSE streaming via a provider-agnostic LLM adapter (`mock`, `gemini`, `openai-compatible`).
  - **Swipe / Regenerate** (`alternatives[]` + `activeIndex`), inline **Edit**, **Branch / Rewind** from any turn, **Pin to Memory**, and **Delete**.
  - Rolling recent-message window + editable `character_memory_summary` + keyword-triggered lorebook memories.
  - Graceful `429` quota banners and safety refusal/redirection UI without crashing the stream or locking drafts.
  - Client-side **IndexedDB** draft autosave + snapshot backup + portable JSON export/import (`/api/export`).
- **Per-Character Wallpapers & In-Between Visuals**:
  - Curated dark fantasy presets + custom wallpaper uploads + live blur/dim/vignette sliders + per-thread overrides.
  - Inline `[scene: ...]` cue detection + manual **Generate Scene** button hitting `POST /api/chat/image` (rate-limited, cached by `character_id + scene_hash`, visual-anchor & prior-frame aware), with skeleton loaders, lightbox viewer, and Character Profile gallery.

---

## Quick Start

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Configure environment**:
   ```bash
   cp .env.example .env
   ```
   Out of the box, `LLM_PROVIDER="mock"` and `IMAGE_PROVIDER="mock"` run locally with zero API keys so you can test streaming, swipe, branching, and scene generation immediately.
3. **Run migrations & seed**:
   ```bash
   npx prisma migrate dev
   npx prisma db seed
   ```
4. **Start the dev server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

> **Tip**: In mock mode, sending `[test:429]` or `[test:refusal]` in chat triggers simulated quota and upstream policy banners so you can verify graceful degradation in the UI.

---

## Swapping LLM, Image, Storage & Database Providers

### 1. Google Gemini (LLM + Imagen)
Update `.env`:
```env
LLM_PROVIDER="gemini"
GEMINI_API_KEY="your-gemini-api-key"
GEMINI_MODEL="gemini-2.5-flash"

IMAGE_PROVIDER="gemini"
GEMINI_IMAGE_MODEL="imagen-3.0-generate-002"
```

### 2. Local / OpenAI-Compatible Endpoints (Ollama, LM Studio, OpenRouter, vLLM)
Update `.env`:
```env
LLM_PROVIDER="openai-compatible"
LLM_BASE_URL="http://localhost:11434/v1"
LLM_API_KEY=""
LLM_MODEL="llama3.1:8b"

# Optional OpenAI-compatible image endpoint:
IMAGE_PROVIDER="openai-compatible"
IMAGE_BASE_URL="https://api.openai.com/v1"
IMAGE_API_KEY="your-key"
IMAGE_MODEL="dall-e-3"
```

### 3. S3-Compatible Object Storage (Cloudflare R2, MinIO, AWS S3)
By default uploads and generated scenes are stored locally under `.data/uploads` and served via `/api/uploads/[...path]`. To use S3:
```env
STORAGE_DRIVER="s3"
S3_BUCKET="your-bucket"
S3_REGION="auto"
S3_ENDPOINT="https://<account>.r2.cloudflarestorage.com"
S3_ACCESS_KEY_ID="..."
S3_SECRET_ACCESS_KEY="..."
S3_PUBLIC_BASE_URL="https://cdn.example.com"
```

### 4. Switching from SQLite to PostgreSQL
1. In `prisma/schema.prisma`, change `provider = "sqlite"` to `provider = "postgresql"`.
2. Update `DATABASE_URL` in `.env` to your Postgres connection string.
3. Run `npx prisma migrate dev` and `npx prisma db seed`.
