"use client";

import { useState } from "react";
import { Image as ImageIcon, Plus, Sparkles, Trash2, Upload, X } from "lucide-react";
import { ClientAIConfig, fileToDataUrl, generateId } from "@/lib/client/store";
import {
  DEFAULT_TONE_CONTROLS,
  ExampleDialogue,
  RoleplayLanguage,
  SerializedCharacter,
  ToneControls,
} from "@/lib/types";

interface CharacterStudioModalProps {
  character?: SerializedCharacter | null;
  aiConfig: ClientAIConfig;
  onClose: () => void;
  onSaved: (character: SerializedCharacter) => void;
}

export function CharacterStudioModal({
  character,
  aiConfig,
  onClose,
  onSaved,
}: CharacterStudioModalProps) {
  const isEditing = Boolean(character);

  const [name, setName] = useState(character?.name || "");
  const [epithet, setEpithet] = useState(character?.epithet || "");
  const [archetype, setArchetype] = useState(character?.archetype || "Ruthless Executive");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(character?.avatarUrl ?? null);
  const [lore, setLore] = useState(character?.lore || "");
  const [physiqueNotes, setPhysiqueNotes] = useState(character?.physiqueNotes || "");
  const [tagsText, setTagsText] = useState((character?.tags || []).join(", "));
  const [greeting, setGreeting] = useState(character?.greeting || "");
  const [exampleDialogues, setExampleDialogues] = useState<ExampleDialogue[]>(
    character?.exampleDialogues?.length ? character.exampleDialogues : []
  );
  const [temperature, setTemperature] = useState(character?.temperature ?? 0.85);
  const [verbosity, setVerbosity] = useState(character?.verbosity ?? 0.65);
  const [toneControls, setToneControls] = useState<ToneControls>(
    character?.toneControls || DEFAULT_TONE_CONTROLS
  );
  const [memorySummary, setMemorySummary] = useState(character?.memorySummary || "");
  const [language, setLanguage] = useState<RoleplayLanguage>(character?.language || "english");
  const [themePrompt, setThemePrompt] = useState("");
  const [autoFilling, setAutoFilling] = useState(false);
  const [autoFillNote, setAutoFillNote] = useState<string | null>(null);
  const [portraitPrompt, setPortraitPrompt] = useState("");
  const [generatingAvatar, setGeneratingAvatar] = useState(false);
  const [avatarNote, setAvatarNote] = useState<string | null>(null);

  const [wallpaperUrl, setWallpaperUrl] = useState<string | null>(
    character?.wallpaperUrl ?? null
  );
  const [wallpaperPrompt, setWallpaperPrompt] = useState("");
  const [uploadingWp, setUploadingWp] = useState(false);
  const [generatingWp, setGeneratingWp] = useState(false);
  const [wpNote, setWpNote] = useState<string | null>(null);

  // Visual Anchor fields
  const [stylePrompt, setStylePrompt] = useState(
    character?.visualAnchor?.stylePrompt ||
      "photorealistic 35mm cinema photography, modern 2026 real-world setting, natural skin texture, shallow depth of field"
  );
  const [physicalTraits, setPhysicalTraits] = useState(
    character?.visualAnchor?.physicalTraits || ""
  );
  const [wardrobe, setWardrobe] = useState(character?.visualAnchor?.wardrobe || "");
  const [lightingPalette, setLightingPalette] = useState(
    character?.visualAnchor?.lightingPalette ||
      "moody modern ambient night lighting, soft warm practical lamps, realistic shadows"
  );
  const [negativePrompt, setNegativePrompt] = useState(
    character?.visualAnchor?.negativePrompt ||
      "medieval, fantasy, crown, armor, cartoon, anime, illustration, painting, watermark"
  );

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [generatingExamples, setGeneratingExamples] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function generateRawExampleDialogues(): Promise<ExampleDialogue[]> {
    setGeneratingExamples(true);
    try {
      const res = await fetch("/api/ai/raw-voice-upgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          character: {
            name: name.trim() || "Character",
            epithet: epithet.trim(),
            archetype: archetype.trim() || "Modern Character",
            tags: tagsText
              .split(",")
              .map((t) => t.trim())
              .filter(Boolean),
            lore,
            physiqueNotes,
            language,
          },
          aiConfig,
        }),
      });
      if (!res.ok) return [];
      const data = await res.json();
      if (Array.isArray(data?.exampleDialogues) && data.exampleDialogues.length > 0) {
        setExampleDialogues(data.exampleDialogues);
        return data.exampleDialogues;
      }
      return [];
    } catch {
      return [];
    } finally {
      setGeneratingExamples(false);
    }
  }

  function applyArchetypeTemplate(templateId: string) {
    if (templateId === "executive") {
      setArchetype("Ruthless Executive");
      setTagsText("Psychological Tension, Power Dynamics, Modern 2026, High Stakes");
      setToneControls({ psychologicalTension: 90, visceralCombat: 45, dialogueCadence: "sharp" });
      setLightingPalette("dark modern penthouse night, warm desk lamp, blurred city skyline");
      setPortraitPrompt("Mid-30s sharp confident person in a dark tailored coat in a modern glass office at night");
    } else if (templateId === "coach") {
      setArchetype("Tough MMA Coach");
      setTagsText("Physical Intensity, No Excuses, Modern 2026, Sparring");
      setToneControls({ psychologicalTension: 72, visceralCombat: 92, dialogueCadence: "brutal" });
      setLightingPalette("warm overhead gym spotlight, dark concrete walls, natural sweat");
      setPortraitPrompt("Athletic late-20s fighter with wrapped hands in a dimly lit modern gym, intense gaze");
    } else if (templateId === "detective") {
      setArchetype("Cold Detective");
      setTagsText("Interrogation, Mind Games, Noir 2026, Tension");
      setToneControls({ psychologicalTension: 88, visceralCombat: 60, dialogueCadence: "sharp" });
      setLightingPalette("rainy street reflections, cool fluorescent shadows, moody contrast");
      setPortraitPrompt("Sharp observant detective in a dark jacket on a rainy city street at night");
    } else if (templateId === "rival") {
      setArchetype("High-Stakes Rival");
      setTagsText("Ambition, Confrontation, Modern Drama, Unpredictable");
      setToneControls({ psychologicalTension: 82, visceralCombat: 55, dialogueCadence: "poetic" });
      setLightingPalette("dimly lit private lounge, amber ambient glow, shallow depth of field");
      setPortraitPrompt("Confident charismatic rival with a subtle smirk in a dimly lit modern lounge");
    }
  }

  async function handleAutoFillProfile() {
    const prompt = themePrompt.trim();
    if (!prompt) {
      setError("Describe your character theme or idea first.");
      return;
    }
    setAutoFilling(true);
    setAutoFillNote(null);
    setError(null);
    try {
      const res = await fetch("/api/ai/character-fill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ themePrompt: prompt, language, aiConfig }),
      });
      const data = await res.json();
      if (!res.ok || !data?.profile) {
        setError(data?.error || "Could not auto-fill character profile.");
        return;
      }
      const p = data.profile;
      if (p.name) setName(p.name);
      if (p.epithet) setEpithet(p.epithet);
      if (p.archetype) setArchetype(p.archetype);
      if (Array.isArray(p.tags) && p.tags.length > 0) setTagsText(p.tags.join(", "));
      if (p.lore) setLore(p.lore);
      if (p.physiqueNotes) setPhysiqueNotes(p.physiqueNotes);
      if (p.greeting) setGreeting(p.greeting);
      if (Array.isArray(p.exampleDialogues) && p.exampleDialogues.length > 0) {
        setExampleDialogues(p.exampleDialogues);
      }
      if (p.memorySummary) setMemorySummary(p.memorySummary);
      if (p.portraitPrompt) setPortraitPrompt(p.portraitPrompt);
      if (p.wallpaperPrompt) setWallpaperPrompt(p.wallpaperPrompt);
      if (p.physicalTraits) setPhysicalTraits(p.physicalTraits);
      if (p.wardrobe) setWardrobe(p.wardrobe);
      if (p.lightingPalette) setLightingPalette(p.lightingPalette);
      if (p.toneControls) setToneControls(p.toneControls);
      setAutoFillNote(
        `Profile brutally enhanced & auto-filled in ${
          language === "tanglish" ? "Tanglish" : "Pure English"
        }! Read and edit any field below before saving.`
      );
    } catch {
      setError("Network error while calling Gemini character auto-fill.");
    } finally {
      setAutoFilling(false);
    }
  }

  async function handleGenerateProfilePicture(customPrompt?: string): Promise<string | null> {
    const promptText = (
      customPrompt ??
      (portraitPrompt.trim() ||
        physicalTraits.trim() ||
        physiqueNotes.trim() ||
        `${name.trim() || "modern 2026 person"}, ${archetype}`)
    ).trim();
    if (!promptText) return null;

    setGeneratingAvatar(true);
    setAvatarNote(null);
    setError(null);
    try {
      const res = await fetch("/api/ai/image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          characterName: name.trim() || "Character",
          scenePrompt: promptText,
          aspect: "square",
          visualAnchor: {
            stylePrompt:
              stylePrompt ||
              "photorealistic 35mm cinema portrait photography, 50mm f/1.4, modern 2026 real human",
            physicalTraits: physicalTraits || physiqueNotes || promptText,
            wardrobe,
            lightingPalette,
            negativePrompt,
          },
          aiConfig,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAvatarNote(data.error || "Could not generate profile picture right now.");
        return null;
      }
      setAvatarUrl(data.imageUrl);
      setAvatarNote("AI profile picture generated!");
      return data.imageUrl;
    } catch {
      setAvatarNote("Network error generating profile picture.");
      return null;
    } finally {
      setGeneratingAvatar(false);
    }
  }

  async function handleAvatarUpload(file: File) {
    setUploading(true);
    setError(null);
    try {
      const dataUrl = await fileToDataUrl(file, 768);
      setAvatarUrl(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Avatar upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function handleWallpaperUpload(file: File) {
    setUploadingWp(true);
    setWpNote(null);
    setError(null);
    try {
      const dataUrl = await fileToDataUrl(file, 1600);
      setWallpaperUrl(dataUrl);
      setWpNote("Wallpaper uploaded—auto-fits without cropping on mobile & desktop.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Wallpaper upload failed");
    } finally {
      setUploadingWp(false);
    }
  }

  async function handleGenerateWallpaper(): Promise<string | null> {
    const promptText = (
      wallpaperPrompt.trim() ||
      `${name.trim() || "character"}, ${physicalTraits || physiqueNotes || archetype}, standing in their setting`
    ).trim();
    if (!promptText) return null;

    setGeneratingWp(true);
    setWpNote(null);
    try {
      const res = await fetch("/api/ai/image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          characterName: name.trim() || "Character",
          scenePrompt: promptText,
          aspect: "wide",
          visualAnchor: {
            stylePrompt:
              stylePrompt ||
              "photorealistic 35mm cinema photography, modern 2026 real-world scene showing the character in frame",
            physicalTraits: physicalTraits || physiqueNotes || name.trim(),
            wardrobe,
            lightingPalette,
            negativePrompt,
          },
          aiConfig,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setWpNote(data.error || "Could not generate wallpaper.");
        return null;
      }
      setWallpaperUrl(data.imageUrl);
      setWpNote("AI wallpaper generated—auto-fits without cropping across devices!");
      return data.imageUrl;
    } catch {
      setWpNote("Network error generating wallpaper.");
      return null;
    } finally {
      setGeneratingWp(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Character name is required.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const now = new Date().toISOString();
      const charId = isEditing ? character!.id : generateId("char");

      // If creating a new character without an uploaded avatar, automatically generate a photorealistic profile picture
      let finalAvatarUrl = avatarUrl;
      if (!finalAvatarUrl && (portraitPrompt.trim() || !isEditing)) {
        const generated = await handleGenerateProfilePicture();
        if (generated) finalAvatarUrl = generated;
      }

      // If user typed a wallpaper prompt and hasn't generated/uploaded yet, auto-generate it
      let finalWallpaperUrl = wallpaperUrl;
      if (!finalWallpaperUrl && wallpaperPrompt.trim()) {
        const genWp = await handleGenerateWallpaper();
        if (genWp) finalWallpaperUrl = genWp;
      }

      // Auto-generate 4 raw C.AI example dialogues if fewer than 2 are provided
      let finalExamples = exampleDialogues.filter(
        (d) => d.user.trim() && d.assistant.trim()
      );
      if (finalExamples.length < 2) {
        const generatedExamples = await generateRawExampleDialogues();
        if (generatedExamples.length > 0) {
          finalExamples = generatedExamples;
        }
      }

      const savedCharacter: SerializedCharacter = {
        id: charId,
        name: name.trim(),
        epithet: epithet.trim(),
        archetype: archetype.trim() || "Modern Character",
        avatarUrl: finalAvatarUrl,
        lore,
        physiqueNotes,
        tags: tagsText
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        greeting,
        exampleDialogues: finalExamples,
        temperature,
        verbosity,
        toneControls,
        memorySummary,
        defaultWallpaperId: character?.defaultWallpaperId ?? null,
        wallpaperUrl: finalWallpaperUrl,
        language,
        forkedFromId: character?.forkedFromId ?? null,
        createdAt: character?.createdAt || now,
        updatedAt: now,
        visualAnchor: {
          id: character?.visualAnchor?.id || generateId("va"),
          characterId: charId,
          stylePrompt,
          physicalTraits: physicalTraits || physiqueNotes,
          wardrobe,
          lightingPalette,
          negativePrompt,
          referenceImageUrl: character?.visualAnchor?.referenceImageUrl ?? null,
          seed: character?.visualAnchor?.seed ?? null,
        },
      };

      onSaved(savedCharacter);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/85 p-0 backdrop-blur-sm sm:items-center sm:p-6">
      <div className="flex h-[100dvh] w-full max-w-3xl flex-col overflow-hidden rounded-none border-0 border-[#c5a059]/25 bg-[#121017] shadow-2xl sm:h-auto sm:max-h-[92dvh] sm:rounded-2xl sm:border">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-[#121017] px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="min-w-0">
            <h2 className="truncate font-display text-base font-bold text-white sm:text-lg">
              {isEditing ? `Edit ${character!.name}` : "Create New Character"}
            </h2>
            <p className="truncate text-xs text-[#a5a1b0] sm:text-sm">
              Realistic 2026 character builder — AI auto-fill, tone &amp; wallpaper
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg p-2 text-[#b7afbf] transition hover:bg-white/10 hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="min-h-0 flex-1 space-y-5 overflow-y-auto overflow-x-hidden overscroll-contain px-4 py-4 sm:space-y-6 sm:p-5"
        >
          {error && (
            <div className="rounded-xl border border-[#c4283d]/40 bg-[#9e1b2a]/20 px-4 py-2.5 text-xs text-[#f2b5bd]">
              {error}
            </div>
          )}

          {/* AI Brutal Theme Auto-Fill + Roleplay Language */}
          <div className="space-y-3 rounded-2xl border border-[#b82235]/35 bg-gradient-to-br from-[#1d1118] via-[#15121c] to-[#121017] p-3.5 sm:p-4">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#f0d8a8]">
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#d62d44]" />
                  <span>AI Theme Auto-Fill (Brutal / No Holdback)</span>
                </p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-[#b7afbf]">
                  Type your idea below—Gemini enhances it ruthlessly and fills every field so you can review &amp; edit.
                </p>
              </div>
              <div className="grid w-full shrink-0 grid-cols-2 rounded-xl border border-white/15 bg-[#0e0c13] p-0.5 text-xs sm:inline-flex sm:w-auto">
                <button
                  type="button"
                  onClick={() => setLanguage("english")}
                  className={`rounded-lg px-3 py-1.5 font-medium transition ${
                    language === "english"
                      ? "bg-[#b82235] text-white"
                      : "text-[#a5a1b0] hover:text-white"
                  }`}
                >
                  Pure English
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage("tanglish")}
                  className={`rounded-lg px-3 py-1.5 font-medium transition ${
                    language === "tanglish"
                      ? "bg-[#b82235] text-white"
                      : "text-[#a5a1b0] hover:text-white"
                  }`}
                >
                  Tanglish
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <textarea
                rows={2}
                value={themePrompt}
                onChange={(e) => setThemePrompt(e.target.value)}
                placeholder={
                  language === "tanglish"
                    ? "e.g., Ruthless college senior girl in Chennai who humiliates rivals mentally & physically in sharp Tanglish..."
                    : "e.g., Merciless underground MMA rival who mocks every mistake and never holds back..."
                }
                className="w-full flex-1 rounded-xl border border-white/15 bg-[#0e0c13] px-3 py-2 text-base text-white placeholder-[#756d80] outline-none focus:border-[#d4af63]/60 sm:text-xs"
              />
              <button
                type="button"
                onClick={handleAutoFillProfile}
                disabled={autoFilling || !themePrompt.trim()}
                className="inline-flex w-full shrink-0 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#b82235] to-[#d62d44] px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-[#b82235]/25 transition hover:brightness-110 disabled:opacity-45 sm:w-auto sm:self-stretch"
              >
                <Sparkles className={`h-3.5 w-3.5 ${autoFilling ? "animate-spin" : ""}`} />
                {autoFilling ? "Enhancing..." : "Enhance & Auto-Fill"}
              </button>
            </div>

            {autoFillNote && (
              <p className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-medium text-emerald-200">
                {autoFillNote}
              </p>
            )}
          </div>

          {!isEditing && (
            <div className="rounded-xl border border-white/10 bg-[#16131d] p-3">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#c5a059]">
                Quick Archetype Calibration
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[
                  ["executive", "Ruthless Executive"],
                  ["coach", "Tough MMA Coach"],
                  ["detective", "Cold Detective"],
                  ["rival", "High-Stakes Rival"],
                ].map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => applyArchetypeTemplate(id)}
                    className="rounded-lg border border-white/10 bg-[#100e16] px-2.5 py-1 text-xs text-[#d2cad9] transition hover:border-[#c5a059]/45 hover:text-[#e6c989]"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Identity & Avatar */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-[120px_1fr]">
            <div className="flex flex-col items-center gap-2">
              <div className="h-24 w-24 overflow-hidden rounded-2xl border border-[#c5a059]/30 bg-[#0b090f]">
                {avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={avatarUrl} alt="Avatar" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-xs text-[#756d80]">
                    No Avatar
                  </div>
                )}
              </div>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 bg-[#1a1622] px-2.5 py-1.5 text-xs text-[#d2cad9] transition hover:border-[#c5a059]/40">
                <Upload className="h-3.5 w-3.5" />
                {uploading ? "Uploading..." : "Upload"}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleAvatarUpload(f);
                  }}
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs text-[#9a91a4]">Name *</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  placeholder="Vaelen, the Ash-Crowned"
                  className="mt-1 w-full rounded-xl border border-white/10 bg-[#18141f] px-3 py-2 text-sm text-[#ece7df] outline-none focus:border-[#c5a059]/45"
                />
              </div>
              <div>
                <label className="text-xs text-[#9a91a4]">Title / Epithet</label>
                <input
                  value={epithet}
                  onChange={(e) => setEpithet(e.target.value)}
                  placeholder="Sovereign of the Ruined Spire"
                  className="mt-1 w-full rounded-xl border border-white/10 bg-[#18141f] px-3 py-2 text-sm text-[#ece7df] outline-none focus:border-[#c5a059]/45"
                />
              </div>
              <div>
                <label className="text-xs text-[#9a91a4]">Archetype</label>
                <input
                  value={archetype}
                  onChange={(e) => setArchetype(e.target.value)}
                  placeholder="Tyrant Sovereign / Merciless Inquisitor"
                  className="mt-1 w-full rounded-xl border border-white/10 bg-[#18141f] px-3 py-2 text-sm text-[#ece7df] outline-none focus:border-[#c5a059]/45"
                />
              </div>
              <div>
                <label className="text-xs text-[#9a91a4]">AI Profile Picture Prompt</label>
                <div className="mt-1 flex flex-col gap-2 sm:flex-row sm:gap-1.5">
                  <input
                    value={portraitPrompt}
                    onChange={(e) => setPortraitPrompt(e.target.value)}
                    placeholder="e.g. 23yo South Indian woman in gym, confident smirk"
                    className="min-w-0 w-full flex-1 rounded-xl border border-white/10 bg-[#18141f] px-3 py-2 text-base text-[#ece7df] outline-none focus:border-[#c5a059]/45 sm:text-sm"
                  />
                  <button
                    type="button"
                    disabled={generatingAvatar}
                    onClick={() => handleGenerateProfilePicture()}
                    className="inline-flex w-full shrink-0 items-center justify-center gap-1 rounded-xl border border-[#d4af63]/40 bg-[#d4af63]/15 px-3 py-2 text-xs font-medium text-[#f0d8a8] hover:bg-[#d4af63]/25 disabled:opacity-50 sm:w-auto"
                    title="Generate 1:1 photorealistic profile picture"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {generatingAvatar ? "..." : "Generate"}
                  </button>
                </div>
                {avatarNote && (
                  <p className="mt-1 text-[11px] text-[#f0d8a8]">{avatarNote}</p>
                )}
              </div>
            </div>
          </section>

          {/* Per-Character Wallpaper (Auto-Fit Across Mobile, Tablet & Desktop) */}
          <section className="rounded-2xl border border-white/12 bg-[#16151f] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="flex items-center gap-1.5 font-display text-sm font-bold text-white">
                  <ImageIcon className="h-4 w-4 text-[#d4af63]" />
                  Character Wallpaper (Auto-Fit, No Crop)
                </h3>
                <p className="mt-0.5 text-xs text-[#a5a1b0]">
                  Upload your own photo or generate with AI—automatically fits mobile, tablet
                  &amp; desktop without cutting the image.
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/10">
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingWp ? "Uploading..." : "Upload"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleWallpaperUpload(f);
                      e.target.value = "";
                    }}
                  />
                </label>
                {wallpaperUrl && (
                  <button
                    type="button"
                    onClick={() => setWallpaperUrl(null)}
                    className="rounded-lg border border-[#d62d44]/35 bg-[#b82235]/15 px-2.5 py-1.5 text-xs text-[#f2b5bd] hover:bg-[#b82235]/30"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>

            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <input
                value={wallpaperPrompt}
                onChange={(e) => setWallpaperPrompt(e.target.value)}
                placeholder="Describe a wallpaper scene with this character..."
                className="min-w-0 w-full flex-1 rounded-xl border border-white/10 bg-[#0e0e15] px-3 py-2 text-base text-white placeholder-[#787385] outline-none focus:border-[#d4af63]/50 sm:text-sm"
              />
              <button
                type="button"
                disabled={generatingWp}
                onClick={() => void handleGenerateWallpaper()}
                className="inline-flex w-full shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#d4af63]/40 bg-[#d4af63]/15 px-3.5 py-2.5 text-xs font-medium text-[#f0d8a8] hover:bg-[#d4af63]/25 disabled:opacity-50 sm:w-auto sm:py-2"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {generatingWp ? "Generating..." : "Generate AI"}
              </button>
            </div>

            {wpNote && <p className="mt-2 text-xs text-[#f0d8a8]">{wpNote}</p>}

            {wallpaperUrl && (
              <div className="relative mt-3 h-40 w-full overflow-hidden rounded-xl border border-white/12 bg-[#0a0a0e]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={wallpaperUrl}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-40 blur-xl"
                />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={wallpaperUrl}
                  alt="Character wallpaper preview"
                  className="relative h-full w-full object-contain object-center"
                />
              </div>
            )}
          </section>

          {/* Tags */}
          <div>
            <label className="text-xs text-[#9a91a4]">
              Power Dynamics &amp; Archetype Tags (comma-separated)
            </label>
            <input
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="Psychological Warfare, Devotion, Brutal Combat, Court Intrigue"
              className="mt-1 w-full rounded-xl border border-white/10 bg-[#18141f] px-3 py-2 text-sm text-[#ece7df] outline-none focus:border-[#c5a059]/45"
            />
          </div>

          {/* Lore & Physique */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="text-xs text-[#9a91a4]">Lore &amp; Backstory</label>
              <textarea
                rows={4}
                value={lore}
                onChange={(e) => setLore(e.target.value)}
                placeholder="History, court politics, vows, temperament..."
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#18141f] px-3 py-2 text-sm text-[#ece7df] outline-none focus:border-[#c5a059]/45"
              />
            </div>
            <div>
              <label className="text-xs text-[#9a91a4]">Physique &amp; Presence Notes</label>
              <textarea
                rows={4}
                value={physiqueNotes}
                onChange={(e) => setPhysiqueNotes(e.target.value)}
                placeholder="Stature, scars, bearing, voice, signature attire..."
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#18141f] px-3 py-2 text-sm text-[#ece7df] outline-none focus:border-[#c5a059]/45"
              />
            </div>
          </div>

          {/* Greeting & Memory Summary */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="text-xs text-[#9a91a4]">
                Opening Greeting (supports optional [scene: ...] tag)
              </label>
              <textarea
                rows={4}
                value={greeting}
                onChange={(e) => setGreeting(e.target.value)}
                placeholder="The iron doors seal behind you..."
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#18141f] px-3 py-2 text-sm text-[#ece7df] outline-none focus:border-[#c5a059]/45"
              />
            </div>
            <div>
              <label className="text-xs text-[#9a91a4]">Character Memory Summary</label>
              <textarea
                rows={4}
                value={memorySummary}
                onChange={(e) => setMemorySummary(e.target.value)}
                placeholder="Persistent summary injected into every roleplay prompt..."
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#18141f] px-3 py-2 text-sm text-[#ece7df] outline-none focus:border-[#c5a059]/45"
              />
            </div>
          </div>

          {/* Content Intensity / Tone Controls & Generation Sliders */}
          <section className="rounded-2xl border border-[#c5a059]/20 bg-[#16131d] p-4">
            <h3 className="font-display text-sm font-semibold text-[#e6c989]">
              Content Intensity, Tone Controls &amp; Sampling
            </h3>
            <p className="mt-0.5 text-[11px] text-[#9a91a4]">
              Authored dark fantasy roleplay framing — degrades gracefully if an upstream provider
              filters a turn.
            </p>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <div className="flex justify-between text-xs">
                  <span className="text-[#c8c0d0]">Psychological Tension</span>
                  <span className="text-[#c5a059]">{toneControls.psychologicalTension}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={toneControls.psychologicalTension}
                  onChange={(e) =>
                    setToneControls((t) => ({
                      ...t,
                      psychologicalTension: Number(e.target.value),
                    }))
                  }
                  className="mt-1 w-full accent-[#9e1b2a]"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs">
                  <span className="text-[#c8c0d0]">Visceral Combat Detail</span>
                  <span className="text-[#c5a059]">{toneControls.visceralCombat}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={toneControls.visceralCombat}
                  onChange={(e) =>
                    setToneControls((t) => ({
                      ...t,
                      visceralCombat: Number(e.target.value),
                    }))
                  }
                  className="mt-1 w-full accent-[#9e1b2a]"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs">
                  <span className="text-[#c8c0d0]">Temperature</span>
                  <span className="text-[#c5a059]">{temperature.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={1.4}
                  step={0.05}
                  value={temperature}
                  onChange={(e) => setTemperature(Number(e.target.value))}
                  className="mt-1 w-full accent-[#c5a059]"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs">
                  <span className="text-[#c8c0d0]">Verbosity</span>
                  <span className="text-[#c5a059]">{Math.round(verbosity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={verbosity}
                  onChange={(e) => setVerbosity(Number(e.target.value))}
                  className="mt-1 w-full accent-[#c5a059]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="text-xs text-[#c8c0d0]">Dialogue Cadence</label>
                <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(["archaic", "sharp", "poetic", "brutal"] as const).map((cadence) => (
                    <button
                      type="button"
                      key={cadence}
                      onClick={() =>
                        setToneControls((t) => ({ ...t, dialogueCadence: cadence }))
                      }
                      className={`rounded-lg border py-1.5 text-xs font-medium capitalize transition ${
                        toneControls.dialogueCadence === cadence
                          ? "border-[#c5a059] bg-[#c5a059]/15 text-[#e6c989]"
                          : "border-white/10 bg-[#121018] text-[#9a91a4] hover:text-white"
                      }`}
                    >
                      {cadence}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Visual Anchor */}
          <section className="rounded-2xl border border-white/10 bg-[#15121c] p-4">
            <h3 className="font-display text-sm font-semibold text-[#ece7df]">
              Visual Anchor (In-Between Scene Consistency)
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs text-[#9a91a4]">Art Style Prompt</label>
                <input
                  value={stylePrompt}
                  onChange={(e) => setStylePrompt(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/10 bg-[#18141f] px-3 py-2 text-xs text-[#ece7df] outline-none focus:border-[#c5a059]/45"
                />
              </div>
              <div>
                <label className="text-xs text-[#9a91a4]">Lighting &amp; Color Palette</label>
                <input
                  value={lightingPalette}
                  onChange={(e) => setLightingPalette(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/10 bg-[#18141f] px-3 py-2 text-xs text-[#ece7df] outline-none focus:border-[#c5a059]/45"
                />
              </div>
              <div>
                <label className="text-xs text-[#9a91a4]">Physical Traits Anchor</label>
                <input
                  value={physicalTraits}
                  onChange={(e) => setPhysicalTraits(e.target.value)}
                  placeholder="Distinctive facial features, build, hair, scars..."
                  className="mt-1 w-full rounded-xl border border-white/10 bg-[#18141f] px-3 py-2 text-xs text-[#ece7df] outline-none focus:border-[#c5a059]/45"
                />
              </div>
              <div>
                <label className="text-xs text-[#9a91a4]">Wardrobe Anchor</label>
                <input
                  value={wardrobe}
                  onChange={(e) => setWardrobe(e.target.value)}
                  placeholder="Blackened plate, velvet mantle, iron crown..."
                  className="mt-1 w-full rounded-xl border border-white/10 bg-[#18141f] px-3 py-2 text-xs text-[#ece7df] outline-none focus:border-[#c5a059]/45"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs text-[#9a91a4]">Negative Prompt</label>
                <input
                  value={negativePrompt}
                  onChange={(e) => setNegativePrompt(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/10 bg-[#18141f] px-3 py-2 text-xs text-[#ece7df] outline-none focus:border-[#c5a059]/45"
                />
              </div>
            </div>
          </section>

          {/* Example Dialogues */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-semibold text-[#ece7df]">
                  Example Dialogue Pairs
                </h3>
                <p className="text-[11px] text-[#9a91a4]">
                  Auto-generates 4 raw C.AI examples on save if left blank.
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void generateRawExampleDialogues()}
                  disabled={generatingExamples || !name.trim()}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#c5a059]/40 bg-[#c5a059]/10 px-2.5 py-1 text-xs text-[#e6c989] hover:bg-[#c5a059]/20 disabled:opacity-50"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {generatingExamples ? "Generating..." : "Auto-Generate"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setExampleDialogues((prev) => [...prev, { user: "", assistant: "" }])
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#1a1622] px-2.5 py-1 text-xs text-[#d2cad9] hover:border-[#c5a059]/40"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Pair
                </button>
              </div>
            </div>
            {exampleDialogues.map((pair, idx) => (
              <div
                key={idx}
                className="space-y-2 rounded-xl border border-white/10 bg-[#16131d] p-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] uppercase tracking-wider text-[#9a91a4]">
                    Exchange #{idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setExampleDialogues((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="text-[#9a91a4] hover:text-[#c4283d]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <input
                  value={pair.user}
                  onChange={(e) =>
                    setExampleDialogues((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, user: e.target.value } : item
                      )
                    )
                  }
                  placeholder="User line..."
                  className="w-full rounded-lg border border-white/10 bg-[#110f17] px-3 py-1.5 text-xs text-[#ece7df] outline-none"
                />
                <textarea
                  rows={2}
                  value={pair.assistant}
                  onChange={(e) =>
                    setExampleDialogues((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, assistant: e.target.value } : item
                      )
                    )
                  }
                  placeholder="Character response..."
                  className="w-full rounded-lg border border-white/10 bg-[#110f17] px-3 py-1.5 text-xs text-[#ece7df] outline-none"
                />
              </div>
            ))}
          </section>
        </form>

        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-white/10 bg-[#100e15] px-4 py-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-5 sm:py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-white/10 px-4 py-2.5 text-xs font-medium text-[#b7afbf] hover:bg-white/5 sm:flex-none sm:py-2"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={saving}
            className="flex-1 rounded-xl bg-[#9e1b2a] px-5 py-2.5 text-xs font-semibold text-[#ece7df] shadow-lg shadow-[#9e1b2a]/25 transition hover:bg-[#b82234] disabled:opacity-50 sm:flex-none sm:py-2"
          >
            {saving
              ? generatingExamples
                ? "Generating raw voice..."
                : "Saving..."
              : isEditing
              ? "Save Changes"
              : "Create Character"}
          </button>
        </div>
      </div>
    </div>
  );
}

