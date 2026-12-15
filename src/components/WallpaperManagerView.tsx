"use client";

import { useState } from "react";
import { Check, Image as ImageIcon, Pencil, Sparkles, Trash2, Upload } from "lucide-react";
import { ClientAIConfig, PRESET_WALLPAPERS, fileToDataUrl, generateId } from "@/lib/client/store";
import { SerializedCharacter, SerializedWallpaper } from "@/lib/types";

interface WallpaperManagerViewProps {
  wallpapers: SerializedWallpaper[];
  characters: SerializedCharacter[];
  aiConfig: ClientAIConfig;
  onWallpapersChange: (wallpapers: SerializedWallpaper[]) => void;
  onAssignToCharacter: (characterId: string, wallpaperId: string) => Promise<void>;
}

const QUICK_AI_PROMPTS = [
  "Rainy Manhattan penthouse window overlooking neon city skyline at 2 AM",
  "Dimly lit modern concrete gym with heavy bag and warm spotlight",
  "Quiet modern coffee shop corner at night with rain on the glass",
  "Dark luxury hotel hallway with warm architectural wall sconces",
];

export function WallpaperManagerView({
  wallpapers,
  characters,
  aiConfig,
  onWallpapersChange,
  onAssignToCharacter,
}: WallpaperManagerViewProps) {
  const [aiPrompt, setAiPrompt] = useState("");
  const [generatingAi, setGeneratingAi] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [category, setCategory] = useState("Custom");
  const [blur, setBlur] = useState(3);
  const [dim, setDim] = useState(52);
  const [vignette, setVignette] = useState(66);
  const [previewWp, setPreviewWp] = useState<SerializedWallpaper | null>(
    wallpapers[0] || null
  );
  const [assignCharId, setAssignCharId] = useState<string>(characters[0]?.id || "");
  const [selectedCharForAi, setSelectedCharForAi] = useState<string>(characters[0]?.id || "");
  const [editingWpId, setEditingWpId] = useState<string | null>(null);
  const [assignedNotice, setAssignedNotice] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGenerateWithGemini(e: React.FormEvent) {
    e.preventDefault();
    if (!aiPrompt.trim() || generatingAi) return;
    setGeneratingAi(true);
    setError(null);
    setAiNotice(null);
    try {
      const targetChar = characters.find((c) => c.id === selectedCharForAi) || null;
      const res = await fetch("/api/ai/image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          characterName: targetChar ? targetChar.name : "Character",
          scenePrompt: aiPrompt.trim(),
          visualAnchor: targetChar
            ? {
                stylePrompt:
                  targetChar.visualAnchor?.stylePrompt ||
                  "photorealistic 35mm cinema photography showing the character visibly in the scene",
                physicalTraits:
                  targetChar.visualAnchor?.physicalTraits || targetChar.physiqueNotes || targetChar.name,
                wardrobe: targetChar.visualAnchor?.wardrobe || "",
                lightingPalette: targetChar.visualAnchor?.lightingPalette || "",
              }
            : null,
          aiConfig,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "AI wallpaper generation failed");

      const created: SerializedWallpaper = {
        id: generateId("wp"),
        name:
          (targetChar ? `${targetChar.name} — ` : "") +
          aiPrompt.trim().slice(0, 34) +
          (aiPrompt.trim().length > 34 ? "..." : ""),
        url: data.imageUrl,
        isPreset: false,
        category: "Gemini AI",
        defaultBlur: blur,
        defaultDim: dim,
        defaultVignette: vignette,
        characterId: targetChar?.id ?? null,
        createdAt: new Date().toISOString(),
      };
      onWallpapersChange([created, ...wallpapers]);
      setPreviewWp(created);
      setAiPrompt("");
      setAiNotice(`Generated photorealistic wallpaper with ${data.provider || "Gemini AI"}!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Generation failed");
    } finally {
      setGeneratingAi(false);
    }
  }

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const dataUrl = await fileToDataUrl(file, 1600);
      const created: SerializedWallpaper = {
        id: generateId("wp"),
        name: name.trim() || file.name.replace(/\.[^.]+$/, ""),
        url: dataUrl,
        isPreset: false,
        category,
        defaultBlur: blur,
        defaultDim: dim,
        defaultVignette: vignette,
        characterId: null,
        createdAt: new Date().toISOString(),
      };
      onWallpapersChange([created, ...wallpapers]);
      setPreviewWp(created);
      setName("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleReplaceWallpaperImage(wpId: string, file: File) {
    setUploading(true);
    setError(null);
    try {
      const dataUrl = await fileToDataUrl(file, 1600);
      const next = wallpapers.map((w) => (w.id === wpId ? { ...w, url: dataUrl } : w));
      onWallpapersChange(next);
      const updated = next.find((w) => w.id === wpId) || null;
      if (updated) setPreviewWp(updated);
      setAssignedNotice("Wallpaper image updated!");
      setTimeout(() => setAssignedNotice(null), 2400);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to replace image");
    } finally {
      setUploading(false);
    }
  }

  function handleSaveWallpaperEdits() {
    if (!editingWpId) return;
    const next = wallpapers.map((w) =>
      w.id === editingWpId
        ? {
            ...w,
            name: name.trim() || w.name,
            category: category.trim() || w.category,
            defaultBlur: blur,
            defaultDim: dim,
            defaultVignette: vignette,
          }
        : w
    );
    onWallpapersChange(next);
    const updated = next.find((w) => w.id === editingWpId) || null;
    if (updated) setPreviewWp(updated);
    setEditingWpId(null);
    setName("");
    setAssignedNotice("Wallpaper changes saved!");
    setTimeout(() => setAssignedNotice(null), 2400);
  }

  function handleDeleteAllPresets() {
    const next = wallpapers.filter((w) => !w.isPreset);
    onWallpapersChange(next);
    if (previewWp?.isPreset) setPreviewWp(next[0] || null);
  }

  function handleLoadPresetWallpapers() {
    const existingIds = new Set(wallpapers.map((w) => w.id));
    const toAdd = PRESET_WALLPAPERS.filter((p) => !existingIds.has(p.id));
    if (toAdd.length === 0) return;
    const next = [...wallpapers, ...toAdd];
    onWallpapersChange(next);
    if (!previewWp) setPreviewWp(next[0] || null);
  }

  async function handleDelete(id: string) {
    const next = wallpapers.filter((w) => w.id !== id);
    onWallpapersChange(next);
    if (previewWp?.id === id) setPreviewWp(next[0] || null);
    if (editingWpId === id) setEditingWpId(null);
  }

  return (
    <div className="h-full overflow-y-auto px-4 py-6 pb-24 sm:px-8">
      <div className="mb-6">
        <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
          AI Wallpapers &amp; Backdrops
        </h1>
        <p className="mt-1 text-sm text-[#a5a1b0]">
          Generate photorealistic 2026 environments with Gemini AI, upload your own photos,
          and assign them to any character or chat.
        </p>
      </div>

      {/* Gemini AI Wallpaper Generator Card */}
      <form
        onSubmit={handleGenerateWithGemini}
        className="mb-6 rounded-2xl border border-[#d4af63]/30 bg-gradient-to-br from-[#191622] to-[#121219] p-5 shadow-xl"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[#d4af63]" />
            <h2 className="font-display text-base font-bold text-white">
              Generate Photorealistic Wallpaper with Gemini AI
            </h2>
          </div>
          <span className="rounded-full border border-[#d4af63]/30 bg-[#d4af63]/10 px-2.5 py-0.5 text-xs text-[#e6c989]">
            Gemini Imagen Ready
          </span>
        </div>

        <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
          {characters.length > 0 && (
            <select
              value={selectedCharForAi}
              onChange={(e) => setSelectedCharForAi(e.target.value)}
              className="rounded-xl border border-white/12 bg-[#0e0e15] px-3 py-3 text-sm text-white outline-none focus:border-[#d4af63]/55 sm:w-48"
              title="Feature this character in the generated wallpaper scene"
            >
              <option value="">Any / Scene Only</option>
              {characters.map((c) => (
                <option key={c.id} value={c.id}>
                  Show: {c.name}
                </option>
              ))}
            </select>
          )}
          <input
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            placeholder="Describe the scene with the girl/boy (e.g. standing in a gym at sunset)..."
            className="flex-1 rounded-xl border border-white/12 bg-[#0e0e15] px-4 py-3 text-[15px] text-white placeholder-[#7f7a8c] outline-none focus:border-[#d4af63]/55"
          />
          <button
            type="submit"
            disabled={!aiPrompt.trim() || generatingAi}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#b82235] px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-[#b82235]/25 transition hover:bg-[#cf283d] disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            {generatingAi ? "Generating..." : "Generate with Gemini AI"}
          </button>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {QUICK_AI_PROMPTS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setAiPrompt(preset)}
              className="rounded-lg border border-white/10 bg-black/35 px-2.5 py-1 text-xs text-[#c2becc] transition hover:border-[#d4af63]/40 hover:text-white"
            >
              + {preset}
            </button>
          ))}
        </div>

        {aiNotice && (
          <p className="mt-3 rounded-xl border border-[#d4af63]/30 bg-[#d4af63]/10 px-3.5 py-2 text-xs text-[#f0d8a8]">
            {aiNotice}
          </p>
        )}
      </form>

      {/* Live Preview + Uploader */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <div className="relative h-72 overflow-hidden rounded-2xl border border-white/15 bg-[#0a0a0e] shadow-xl sm:h-80">
            {previewWp && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewWp.url}
                alt={previewWp.name}
                className="h-full w-full object-cover transition duration-200"
                style={{ filter: `blur(${blur}px)` }}
              />
            )}
            <div
              className="pointer-events-none absolute inset-0"
              style={{ backgroundColor: `rgba(10, 10, 14, ${dim / 100})` }}
            />
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background: `radial-gradient(circle, transparent 35%, rgba(0,0,0,${vignette / 100}) 100%)`,
              }}
            />
            {/* Modern Readable Chat Bubble Overlay */}
            <div className="pointer-events-none absolute inset-x-4 top-4 space-y-2.5">
              <div className="max-w-sm rounded-2xl border border-white/12 bg-[#14141c]/90 px-4 py-2.5 text-sm text-[#f2f0ed] backdrop-blur-md">
                <em className="text-[#b8b3c2]">Rain taps against the glass.</em> &ldquo;Close the
                door and tell me what actually happened.&rdquo;
              </div>
              <div className="ml-auto max-w-[220px] rounded-2xl border border-[#b82235]/45 bg-[#2a1219]/90 px-4 py-2 text-sm text-white backdrop-blur-md">
                You already know why I&apos;m here.
              </div>
            </div>
            <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-center justify-between gap-2 bg-gradient-to-t from-black/90 to-transparent p-4">
              <div>
                <p className="font-display text-base font-semibold text-white">
                  {previewWp?.name || "Select a wallpaper"}
                </p>
                <p className="text-xs text-[#d4af63]">
                  Blur {blur}px • Dim {dim}% • Vignette {vignette}%
                </p>
              </div>
              {previewWp && characters.length > 0 && (
                <div className="flex items-center gap-1.5">
                  <select
                    value={assignCharId}
                    onChange={(e) => setAssignCharId(e.target.value)}
                    className="rounded-lg border border-white/15 bg-black/75 px-2.5 py-1.5 text-xs text-white outline-none"
                  >
                    {characters.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={async () => {
                      if (!assignCharId || !previewWp) return;
                      await onAssignToCharacter(assignCharId, previewWp.id);
                      setAssignedNotice(`Assigned "${previewWp.name}" as character default.`);
                      setTimeout(() => setAssignedNotice(null), 2600);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#d4af63]/45 bg-[#d4af63]/20 px-3 py-1.5 text-xs font-medium text-[#f2d9a0] hover:bg-[#d4af63]/30"
                  >
                    <Check className="h-3.5 w-3.5" /> Assign
                  </button>
                </div>
              )}
            </div>
          </div>
          {assignedNotice && (
            <p className="mt-2 text-sm text-[#e6c989]">{assignedNotice}</p>
          )}
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#14141c] p-5 lg:col-span-2">
          <div className="space-y-3">
            <h2 className="font-display text-base font-semibold text-white">
              Upload Photo &amp; Adjust Lighting
            </h2>
            {error && (
              <p className="rounded-lg border border-[#d62d44]/40 bg-[#b82235]/20 px-3 py-2 text-xs text-[#f2b5bd]">
                {error}
              </p>
            )}
            <div className="grid grid-cols-2 gap-2">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Wallpaper name..."
                className="rounded-xl border border-white/10 bg-[#1b1b24] px-3 py-2 text-sm text-white outline-none"
              />
              <input
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Category"
                className="rounded-xl border border-white/10 bg-[#1b1b24] px-3 py-2 text-sm text-white outline-none"
              />
            </div>

            <div className="space-y-3 pt-1 text-sm">
              <div>
                <div className="flex justify-between text-[#c9c5d3]">
                  <span>Blur</span>
                  <span className="text-[#d4af63]">{blur}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={20}
                  value={blur}
                  onChange={(e) => setBlur(Number(e.target.value))}
                  className="w-full accent-[#d4af63]"
                />
              </div>
              <div>
                <div className="flex justify-between text-[#c9c5d3]">
                  <span>Dim Overlay</span>
                  <span className="text-[#d4af63]">{dim}%</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={90}
                  value={dim}
                  onChange={(e) => setDim(Number(e.target.value))}
                  className="w-full accent-[#b82235]"
                />
              </div>
              <div>
                <div className="flex justify-between text-[#c9c5d3]">
                  <span>Vignette</span>
                  <span className="text-[#d4af63]">{vignette}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={vignette}
                  onChange={(e) => setVignette(Number(e.target.value))}
                  className="w-full accent-[#b82235]"
                />
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-2">
            {editingWpId && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleSaveWallpaperEdits}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#b82235] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#cf283d]"
                >
                  <Check className="h-4 w-4" /> Save Wallpaper Changes
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingWpId(null);
                    setName("");
                  }}
                  className="rounded-xl border border-white/15 px-3 py-2.5 text-sm text-[#c9c5d3]"
                >
                  Cancel
                </button>
              </div>
            )}
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-white/15">
              <Upload className="h-4 w-4" />
              {uploading
                ? "Uploading..."
                : editingWpId
                ? "Replace Selected Wallpaper Photo"
                : "Upload Custom Photo"}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  if (editingWpId) {
                    void handleReplaceWallpaperImage(editingWpId, f);
                    e.target.value = "";
                  } else {
                    void handleUpload(e);
                  }
                }}
              />
            </label>
          </div>
        </div>
      </div>

      {/* Wallpaper Grid */}
      <div className="mt-7">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-display text-sm font-semibold uppercase tracking-wider text-[#d4af63]">
            <ImageIcon className="h-4 w-4" />
            All Wallpapers — Editable &amp; Deletable ({wallpapers.length})
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleLoadPresetWallpapers}
              className="rounded-lg border border-[#d4af63]/35 bg-[#d4af63]/10 px-3 py-1.5 text-xs font-medium text-[#f0d8a8] hover:bg-[#d4af63]/20"
            >
              Load Presets
            </button>
            <button
              type="button"
              onClick={handleDeleteAllPresets}
              className="rounded-lg border border-[#d62d44]/35 bg-[#b82235]/15 px-3 py-1.5 text-xs font-medium text-[#f2b5bd] hover:bg-[#b82235]/30"
            >
              Delete All Presets
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {wallpapers.map((wp) => (
            <div
              key={wp.id}
              onClick={() => {
                setPreviewWp(wp);
                setBlur(wp.defaultBlur);
                setDim(wp.defaultDim);
                setVignette(wp.defaultVignette);
              }}
              className={`group cursor-pointer overflow-hidden rounded-xl border transition ${
                previewWp?.id === wp.id
                  ? "border-[#d4af63] ring-1 ring-[#d4af63]/40"
                  : "border-white/10 hover:border-white/25"
              } bg-[#14141c]`}
            >
              <div className="relative aspect-video overflow-hidden bg-black">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={wp.url}
                  alt={wp.name}
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />
                {wp.isPreset && (
                  <span className="absolute left-2 top-2 rounded bg-black/75 px-2 py-0.5 text-[11px] font-medium text-[#e6c989]">
                    Preset
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between gap-1 p-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-white">{wp.name}</p>
                  <p className="text-xs text-[#a5a1b0]">{wp.category}</p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setPreviewWp(wp);
                      setEditingWpId(wp.id);
                      setName(wp.name);
                      setCategory(wp.category);
                      setBlur(wp.defaultBlur);
                      setDim(wp.defaultDim);
                      setVignette(wp.defaultVignette);
                    }}
                    className="rounded-lg p-1.5 text-[#a5a1b0] hover:bg-white/10 hover:text-white"
                    title="Edit or replace wallpaper"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(wp.id);
                    }}
                    className="rounded-lg p-1.5 text-[#a5a1b0] hover:bg-[#b82235]/20 hover:text-[#f2b5bd]"
                    title="Delete wallpaper"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
