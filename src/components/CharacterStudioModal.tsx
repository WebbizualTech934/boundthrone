"use client";

import { useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  Image as ImageIcon,
  Sparkles,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import { ClientAIConfig, fileToDataUrl, generateId } from "@/lib/client/store";
import {
  AppearanceDetails,
  DEFAULT_APPEARANCE_DETAILS,
  DEFAULT_ROLEPLAY_MODULES,
  DEFAULT_TONE_CONTROLS,
  ExampleDialogue,
  RoleplayLanguage,
  RoleplayModules,
  SerializedCharacter,
  ToneControls,
} from "@/lib/types";

interface CharacterStudioModalProps {
  character?: SerializedCharacter | null;
  aiConfig: ClientAIConfig;
  onClose: () => void;
  onSaved: (character: SerializedCharacter) => void;
}

type WizardStep = 1 | 2 | 3 | 4;

const STEPS: { id: WizardStep; short: string; title: string }[] = [
  { id: 1, short: "01", title: "Visuals" },
  { id: 2, short: "02", title: "Core & Moves" },
  { id: 3, short: "03", title: "Long Story" },
  { id: 4, short: "04", title: "Review & Edit" },
];

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function buildAppearanceSummary(a: AppearanceDetails): string {
  return [
    a.skinTone && `Skin tone: ${a.skinTone}`,
    a.hairstyle && `Hairstyle: ${a.hairstyle}`,
    a.biceps && `Biceps: ${a.biceps}`,
    a.thighs && `Thighs: ${a.thighs}`,
    a.calves && `Calves: ${a.calves}`,
    a.dress && `Wearing: ${a.dress}`,
    a.location && `Location: ${a.location}`,
  ]
    .filter(Boolean)
    .join(", ");
}

interface RatedFieldProps {
  label: string;
  hint?: string;
  placeholder: string;
  text: string;
  rating: number;
  rows?: number;
  onTextChange: (val: string) => void;
  onRatingChange: (val: number) => void;
}

function RatedModuleCard({
  label,
  hint,
  placeholder,
  text,
  rating,
  rows = 3,
  onTextChange,
  onRatingChange,
}: RatedFieldProps) {
  return (
    <div className="space-y-2 rounded-2xl border border-white/10 bg-[#16131d] p-3.5 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <label className="text-xs font-semibold text-[#f3ede4] sm:text-sm">
            {label}
          </label>
          {hint && <p className="text-[11px] text-[#9a91a4]">{hint}</p>}
        </div>
        <div className="flex items-center gap-2 rounded-full border border-[#d4af63]/30 bg-[#100d15] px-2.5 py-1">
          <span className="text-[10px] uppercase tracking-wider text-[#9a91a4]">
            Rating
          </span>
          <input
            type="range"
            min={1}
            max={10}
            value={rating}
            onChange={(e) => onRatingChange(Number(e.target.value))}
            className="w-20 accent-[#b82235] sm:w-24"
          />
          <span className="min-w-[2.2rem] text-right text-xs font-bold text-[#f0d8a8]">
            {rating}/10
          </span>
        </div>
      </div>
      <textarea
        rows={rows}
        value={text}
        onChange={(e) => onTextChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-xl border border-white/10 bg-[#110e17] px-3 py-2 text-xs leading-relaxed text-[#ece7df] placeholder-[#6f687a] outline-none focus:border-[#d4af63]/50 sm:text-sm"
      />
    </div>
  );
}

export function CharacterStudioModal({
  character,
  aiConfig,
  onClose,
  onSaved,
}: CharacterStudioModalProps) {
  const isEditing = Boolean(character);
  const [step, setStep] = useState<WizardStep>(isEditing ? 4 : 1);

  // Core Identity
  const [name, setName] = useState(character?.name || "");
  const [epithet, setEpithet] = useState(character?.epithet || "");
  const [archetype, setArchetype] = useState(character?.archetype || "Dominant Fighter");
  const [language, setLanguage] = useState<RoleplayLanguage>(character?.language || "english");
  const [tagsText, setTagsText] = useState((character?.tags || []).join(", "));
  const [greeting, setGreeting] = useState(character?.greeting || "");
  const [memorySummary, setMemorySummary] = useState(character?.memorySummary || "");

  // Screen 1: Media & Physical Appearance
  const [avatarUrl, setAvatarUrl] = useState<string | null>(character?.avatarUrl ?? null);
  const [wallpaperUrl, setWallpaperUrl] = useState<string | null>(
    character?.wallpaperUrl ?? null
  );
  const [appearance, setAppearance] = useState<AppearanceDetails>({
    ...DEFAULT_APPEARANCE_DETAILS,
    ...(character?.appearanceDetails || {}),
  });

  // Screen 2: Character Traits Auto-Fill, Short Description, 5 Rated Modules
  const [traitsInput, setTraitsInput] = useState("");
  const [shortDescription, setShortDescription] = useState(
    character?.shortDescription || character?.lore || ""
  );
  const [modules, setModules] = useState<RoleplayModules>({
    fightingStyle: {
      ...DEFAULT_ROLEPLAY_MODULES.fightingStyle,
      ...(character?.roleplayModules?.fightingStyle || {}),
    },
    verbalHumiliation: {
      ...DEFAULT_ROLEPLAY_MODULES.verbalHumiliation,
      ...(character?.roleplayModules?.verbalHumiliation || {}),
    },
    signatureMoves: {
      ...DEFAULT_ROLEPLAY_MODULES.signatureMoves,
      ...(character?.roleplayModules?.signatureMoves || {}),
    },
    humiliationMethods: {
      ...DEFAULT_ROLEPLAY_MODULES.humiliationMethods,
      ...(character?.roleplayModules?.humiliationMethods || {}),
    },
    worshipMethods: {
      ...DEFAULT_ROLEPLAY_MODULES.worshipMethods,
      ...(character?.roleplayModules?.worshipMethods || {}),
    },
  });

  // Screen 3: Long Description (up to 12,000 chars)
  const [longDescription, setLongDescription] = useState(
    character?.longDescription || ""
  );

  // Auto-managed raw voice fields
  const [exampleDialogues, setExampleDialogues] = useState<ExampleDialogue[]>(
    character?.exampleDialogues?.length ? character.exampleDialogues : []
  );
  const [toneControls, setToneControls] = useState<ToneControls>(
    character?.toneControls || DEFAULT_TONE_CONTROLS
  );

  // Async states
  const [generatingAvatar, setGeneratingAvatar] = useState(false);
  const [generatingWallpaper, setGeneratingWallpaper] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingWallpaper, setUploadingWallpaper] = useState(false);
  const [analyzingImage, setAnalyzingImage] = useState(false);
  const [autoFilling, setAutoFilling] = useState(false);
  const [expandingLong, setExpandingLong] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const shortWordCount = countWords(shortDescription);

  function updateAppearance<K extends keyof AppearanceDetails>(
    key: K,
    value: AppearanceDetails[K]
  ) {
    setAppearance((prev) => ({ ...prev, [key]: value }));
  }

  function updateModule(
    key: keyof RoleplayModules,
    patch: Partial<{ text: string; rating: number }>
  ) {
    setModules((prev) => ({
      ...prev,
      [key]: { ...prev[key], ...patch },
    }));
  }

  function buildImagePrompt(kind: "avatar" | "wallpaper"): string {
    const details = buildAppearanceSummary(appearance);
    const baseName = name.trim() || "real person";
    if (kind === "avatar") {
      return [
        `Candid unedited real-life 1:1 photograph of a real human (${baseName})`,
        appearance.skinTone && `${appearance.skinTone} natural skin with real pores`,
        appearance.hairstyle && `${appearance.hairstyle} hair`,
        appearance.biceps && `real athletic shoulders and ${appearance.biceps}`,
        appearance.dress && `wearing real everyday ${appearance.dress}`,
        appearance.location && `in an authentic real-world ${appearance.location}`,
        "natural unposed camera look, real human eyes and expression, shot on 50mm DSLR, natural real lighting, zero CGI or airbrushing",
      ]
        .filter(Boolean)
        .join(", ");
    }
    return [
      `Candid unedited real-life photograph of a real human (${baseName}) in an authentic real-world place`,
      details,
      appearance.wallpaperScenario && `Real-life pose & moment: ${appearance.wallpaperScenario}`,
      "subject centered cleanly so it auto-fits both mobile and desktop screens, raw natural skin texture, genuine real-world environment and natural lighting, shot on 35mm DSLR camera, zero CGI, zero 3D render, zero airbrushing",
    ]
      .filter(Boolean)
      .join(". ");
  }

  async function handleGenerateAvatar() {
    setGeneratingAvatar(true);
    setError(null);
    setStatusNote(null);
    try {
      const prompt = buildImagePrompt("avatar");
      const res = await fetch("/api/ai/image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          characterName: name.trim() || "Character",
          scenePrompt: prompt,
          aspect: "square",
          visualAnchor: {
            stylePrompt:
              "candid unedited real-life photograph of a real human in a real place, 50mm DSLR lens, natural skin pores, authentic lighting, zero CGI",
            physicalTraits: buildAppearanceSummary(appearance),
            wardrobe: appearance.dress,
            lightingPalette: "authentic natural daylight or ordinary indoor real-world lighting",
            negativePrompt:
              "CGI, 3D render, airbrushed skin, plastic skin, glossy, cartoon, anime, painting, illustration, watermark, text, deformed",
          },
          aiConfig,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.imageUrl) {
        setError(data?.error || "Could not generate 1:1 profile picture.");
        return;
      }
      setAvatarUrl(data.imageUrl);
      setStatusNote("1:1 Profile Picture generated with Gemini!");
    } catch {
      setError("Network error while generating profile picture.");
    } finally {
      setGeneratingAvatar(false);
    }
  }

  async function handleGenerateWallpaper() {
    setGeneratingWallpaper(true);
    setError(null);
    setStatusNote(null);
    try {
      const prompt = buildImagePrompt("wallpaper");
      const res = await fetch("/api/ai/image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          characterName: name.trim() || "Character",
          scenePrompt: prompt,
          aspect: "portrait",
          visualAnchor: {
            stylePrompt:
              "candid unedited real-life photograph of a real human in a genuine real-world location, 35mm DSLR camera, centered subject auto-fitting mobile and desktop, zero CGI or airbrushing",
            physicalTraits: buildAppearanceSummary(appearance),
            wardrobe: appearance.dress,
            lightingPalette: "authentic real-world natural daylight or ordinary indoor lighting",
            negativePrompt:
              "CGI, 3D render, airbrushed skin, plastic skin, glossy, fantasy, cartoon, anime, painting, watermark, text, cropped face",
          },
          aiConfig,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.imageUrl) {
        setError(data?.error || "Could not generate wallpaper.");
        return;
      }
      setWallpaperUrl(data.imageUrl);
      setStatusNote("Wallpaper generated (auto-fits mobile & desktop)!");
    } catch {
      setError("Network error while generating wallpaper.");
    } finally {
      setGeneratingWallpaper(false);
    }
  }

  async function createVisionSnapshot(dataUrl: string): Promise<string> {
    // Downscale uploaded image (or grab first frame of GIF) to a fast 512px JPEG for Vision API
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 512 / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  }

  async function analyzeUploadedImageTraits(dataUrl: string) {
    setAnalyzingImage(true);
    setStatusNote("Analyzing uploaded image to auto-update physical traits...");
    try {
      const snapshot = await createVisionSnapshot(dataUrl);
      const res = await fetch("/api/ai/analyze-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageDataUrl: snapshot, aiConfig }),
      });
      const data = await res.json();
      if (res.ok && data?.appearanceDetails) {
        const d = data.appearanceDetails as Partial<AppearanceDetails>;
        setAppearance((prev) => ({
          biceps: d.biceps || prev.biceps,
          thighs: d.thighs || prev.thighs,
          calves: d.calves || prev.calves,
          skinTone: d.skinTone || prev.skinTone,
          dress: d.dress || prev.dress,
          location: d.location || prev.location,
          hairstyle: d.hairstyle || prev.hairstyle,
          wallpaperScenario: d.wallpaperScenario || prev.wallpaperScenario,
        }));
        setStatusNote("Physical traits automatically updated from your uploaded image!");
      } else {
        setStatusNote("Image uploaded! (Add OpenRouter/Gemini key to auto-extract traits.)");
      }
    } catch {
      setStatusNote("Image uploaded!");
    } finally {
      setAnalyzingImage(false);
    }
  }

  async function handleUploadAvatar(file: File) {
    setUploadingAvatar(true);
    setError(null);
    try {
      const dataUrl = await fileToDataUrl(file, 768);
      setAvatarUrl(dataUrl);
      void analyzeUploadedImageTraits(dataUrl);
    } catch {
      setError("Failed to upload profile picture.");
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handleUploadWallpaper(file: File) {
    setUploadingWallpaper(true);
    setError(null);
    try {
      const dataUrl = await fileToDataUrl(file, 1600);
      setWallpaperUrl(dataUrl);
      void analyzeUploadedImageTraits(dataUrl);
    } catch {
      setError("Failed to upload wallpaper.");
    } finally {
      setUploadingWallpaper(false);
    }
  }

  async function handleAutoFillFromTraits() {
    const raw = traitsInput.trim();
    if (!raw) {
      setError(
        "Enter character traits first (e.g. Physique, intimidation, psychological, makes you cold)."
      );
      return;
    }
    setAutoFilling(true);
    setError(null);
    setStatusNote(null);
    try {
      const res = await fetch("/api/ai/character-fill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          traits: raw,
          language,
          aiConfig,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.profile) {
        setError(data?.error || "Could not analyze traits and auto-fill.");
        return;
      }
      const p = data.profile;
      if (p.name) setName(p.name);
      if (p.epithet) setEpithet(p.epithet);
      if (p.archetype) setArchetype(p.archetype);
      const mergedTags = Array.from(
        new Set([
          ...raw
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
          ...(Array.isArray(p.tags) ? p.tags : []),
        ])
      ).slice(0, 10);
      if (mergedTags.length) setTagsText(mergedTags.join(", "));
      if (p.shortDescription) setShortDescription(p.shortDescription);
      if (p.longDescription) setLongDescription(p.longDescription);
      if (p.greeting) setGreeting(p.greeting);
      if (p.memorySummary) setMemorySummary(p.memorySummary);
      if (p.appearanceDetails) {
        setAppearance((prev) => ({
          biceps: p.appearanceDetails.biceps || prev.biceps,
          thighs: p.appearanceDetails.thighs || prev.thighs,
          calves: p.appearanceDetails.calves || prev.calves,
          skinTone: p.appearanceDetails.skinTone || prev.skinTone,
          dress: p.appearanceDetails.dress || prev.dress,
          location: p.appearanceDetails.location || prev.location,
          hairstyle: p.appearanceDetails.hairstyle || prev.hairstyle,
          wallpaperScenario:
            p.appearanceDetails.wallpaperScenario || prev.wallpaperScenario,
        }));
      }
      if (p.roleplayModules) {
        setModules(p.roleplayModules);
      }
      if (Array.isArray(p.exampleDialogues) && p.exampleDialogues.length > 0) {
        setExampleDialogues(p.exampleDialogues);
      }
      if (p.toneControls) {
        setToneControls(p.toneControls);
      }
      setStatusNote(
        "Traits analyzed! Every column across Screens 1, 2, and 3 has been auto-filled in plain text."
      );
    } catch {
      setError("Network error while analyzing traits.");
    } finally {
      setAutoFilling(false);
    }
  }

  async function handleExpandLongDescription() {
    const source = [
      name && `Character: ${name}`,
      traitsInput.trim() && `Traits: ${traitsInput.trim()}`,
      shortDescription.trim(),
      modules.fightingStyle.text && `Fighting Style: ${modules.fightingStyle.text}`,
      modules.verbalHumiliation.text &&
        `Verbal Humiliation: ${modules.verbalHumiliation.text}`,
      modules.signatureMoves.text && `Signature Moves: ${modules.signatureMoves.text}`,
      modules.humiliationMethods.text && `Humiliation: ${modules.humiliationMethods.text}`,
      modules.worshipMethods.text && `Worship Methods: ${modules.worshipMethods.text}`,
    ]
      .filter(Boolean)
      .join("\n\n");

    if (!source.trim()) {
      setError("Add a short description or overview on Screen 2 first.");
      return;
    }
    setExpandingLong(true);
    setError(null);
    setStatusNote(null);
    try {
      const res = await fetch("/api/ai/character-fill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          overview: source,
          language,
          mode: "expand-long",
          aiConfig,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.longDescription) {
        setError(data?.error || "Could not expand long description.");
        return;
      }
      setLongDescription(data.longDescription);
      setStatusNote("Long description expanded in plain prose!");
    } catch {
      setError("Network error expanding long description.");
    } finally {
      setExpandingLong(false);
    }
  }

  async function handleSaveFinal() {
    if (!name.trim()) {
      setError("Character name is required.");
      return;
    }
    if (shortWordCount > 1000) {
      setError("Short description must be within 1,000 words.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const now = new Date().toISOString();
      const charId = isEditing ? character!.id : generateId("char");
      const physiqueSummary = buildAppearanceSummary(appearance);

      // Compute tone sliders from the 5 module ratings
      const computedTone: ToneControls = {
        psychologicalTension: Math.min(
          100,
          Math.max(
            50,
            Math.round(
              ((modules.verbalHumiliation.rating + modules.humiliationMethods.rating) /
                2) *
                10
            )
          )
        ),
        visceralCombat: Math.min(
          100,
          Math.max(
            40,
            Math.round(
              ((modules.fightingStyle.rating + modules.signatureMoves.rating) / 2) * 10
            )
          )
        ),
        dialogueCadence: toneControls.dialogueCadence || "brutal",
      };

      // Auto-generate 4 raw C.AI example dialogues silently if fewer than 2 exist
      let finalExamples = exampleDialogues.filter(
        (d) => d.user.trim() && d.assistant.trim()
      );
      if (finalExamples.length < 2) {
        try {
          const voiceRes = await fetch("/api/ai/raw-voice-upgrade", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              character: {
                name: name.trim(),
                epithet: epithet.trim(),
                archetype: archetype.trim() || "Dominant Fighter",
                tags: tagsText
                  .split(",")
                  .map((t) => t.trim())
                  .filter(Boolean),
                lore: [shortDescription, longDescription.slice(0, 1500)]
                  .filter(Boolean)
                  .join("\n\n"),
                physiqueNotes: physiqueSummary,
                language,
              },
              aiConfig,
            }),
          });
          if (voiceRes.ok) {
            const voiceData = await voiceRes.json();
            if (
              Array.isArray(voiceData?.exampleDialogues) &&
              voiceData.exampleDialogues.length > 0
            ) {
              finalExamples = voiceData.exampleDialogues;
            }
          }
        } catch {
          // Non-fatal if offline or no API key yet
        }
      }

      const combinedLore =
        shortDescription.trim() ||
        longDescription.trim().slice(0, 2000) ||
        character?.lore ||
        "";

      const savedCharacter: SerializedCharacter = {
        id: charId,
        name: name.trim(),
        epithet: epithet.trim(),
        archetype: archetype.trim() || "Dominant Fighter",
        avatarUrl,
        wallpaperUrl,
        lore: combinedLore,
        physiqueNotes: physiqueSummary,
        appearanceDetails: appearance,
        shortDescription: shortDescription.trim(),
        longDescription: longDescription.trim(),
        roleplayModules: modules,
        tags: tagsText
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        greeting:
          greeting.trim() ||
          `*${name.trim()} locks eyes with you without blinking.*\n\n"You walked in here on your own. Let's see if you can handle it."`,
        exampleDialogues: finalExamples,
        temperature: character?.temperature ?? 0.9,
        verbosity: character?.verbosity ?? 0.6,
        toneControls: computedTone,
        memorySummary:
          memorySummary.trim() || shortDescription.trim().slice(0, 320),
        defaultWallpaperId: character?.defaultWallpaperId ?? null,
        language,
        forkedFromId: character?.forkedFromId ?? null,
        createdAt: character?.createdAt || now,
        updatedAt: now,
        visualAnchor: {
          id: character?.visualAnchor?.id || generateId("va"),
          characterId: charId,
          stylePrompt:
            "candid unedited real-life photograph of a real human in a real physical place, 35mm DSLR camera, natural skin pores, zero CGI",
          physicalTraits: physiqueSummary,
          wardrobe: appearance.dress,
          lightingPalette: "authentic real-world natural lighting",
          negativePrompt:
            "CGI, 3D render, airbrushed, plastic skin, cartoon, anime, painting, illustration, watermark, text",
          referenceImageUrl: character?.visualAnchor?.referenceImageUrl ?? null,
          seed: character?.visualAnchor?.seed ?? null,
        },
      };

      onSaved(savedCharacter);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save character.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/85 p-0 backdrop-blur-sm sm:items-center sm:p-4 md:p-6">
      <div className="flex h-[100dvh] w-full max-w-4xl flex-col overflow-hidden rounded-none border-0 border-[#d4af63]/25 bg-[#110f17] shadow-2xl sm:h-[92dvh] sm:rounded-2xl sm:border">
        {/* Top Header + 4-Screen Stepper */}
        <div className="shrink-0 border-b border-white/10 bg-[#0d0b12] px-4 py-3 sm:px-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-[#d62d44]" />
              <h2 className="font-display text-base font-bold text-white sm:text-lg">
                {isEditing ? `Edit ${character?.name}` : "Create Character"}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-[#9a91a4] hover:bg-white/10 hover:text-white"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* 4-Step Nav Pills */}
          <div className="mt-3 grid grid-cols-4 gap-1.5">
            {STEPS.map((s) => {
              const active = step === s.id;
              const completed = step > s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setError(null);
                    setStep(s.id);
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-[11px] font-medium transition sm:text-xs ${
                    active
                      ? "border-[#d4af63]/70 bg-[#d4af63]/15 text-[#f5dfb0]"
                      : completed
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                      : "border-white/10 bg-[#16131d] text-[#9a91a4] hover:text-white"
                  }`}
                >
                  <span className="font-mono text-[10px] opacity-80">
                    {completed ? <Check className="h-3 w-3" /> : s.short}
                  </span>
                  <span className="truncate">{s.title}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {error && (
            <div className="mb-4 rounded-xl border border-[#d62d44]/50 bg-[#b82235]/20 px-3.5 py-2.5 text-xs text-[#ffd5dc]">
              {error}
            </div>
          )}
          {statusNote && (
            <div className="mb-4 rounded-xl border border-[#d4af63]/40 bg-[#d4af63]/10 px-3.5 py-2.5 text-xs text-[#f5dfb0]">
              {statusNote}
            </div>
          )}

          {/* ==================== SCREEN 01: VISUALS ==================== */}
          {step === 1 && (
            <div className="space-y-5">
              {/* Name & Language */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold text-[#d2cad9]">
                    Character Name *
                  </label>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Kowsalya, Sangeetha, Maya..."
                    className="mt-1 w-full rounded-xl border border-white/10 bg-[#18141f] px-3.5 py-2.5 text-sm text-white placeholder-[#6f687a] outline-none focus:border-[#d4af63]/55"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#d2cad9]">
                    Roleplay Language
                  </label>
                  <div className="mt-1 grid grid-cols-2 gap-1.5">
                    {(["english", "tanglish"] as const).map((lang) => (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => setLanguage(lang)}
                        className={`rounded-xl border py-2.5 text-xs font-semibold transition ${
                          language === lang
                            ? "border-[#d4af63] bg-[#d4af63]/15 text-[#f5dfb0]"
                            : "border-white/10 bg-[#18141f] text-[#9a91a4] hover:text-white"
                        }`}
                      >
                        {lang === "english" ? "English" : "Tanglish"}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Guided Physical Appearance */}
              <div className="space-y-3 rounded-2xl border border-white/10 bg-[#15121c] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-semibold text-[#f5dfb0]">
                      Physical Appearance &amp; Scene Builder
                    </h3>
                    <p className="text-[11px] text-[#9a91a4]">
                      Fill each detail—or upload a photo/GIF below to auto-fill physical traits from the image.
                    </p>
                  </div>
                  {analyzingImage && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d4af63]/40 bg-[#d4af63]/15 px-2.5 py-1 text-[11px] font-medium text-[#f5dfb0]">
                      <Sparkles className="h-3 w-3 animate-pulse" />
                      Reading image traits...
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-[11px] font-medium text-[#c8c0d0]">
                      Biceps
                    </label>
                    <input
                      value={appearance.biceps}
                      onChange={(e) => updateAppearance("biceps", e.target.value)}
                      placeholder="e.g. sculpted athletic arms, 15-inch sharp bicep peaks"
                      className="mt-1 w-full rounded-xl border border-white/10 bg-[#100e16] px-3 py-2 text-xs text-white placeholder-[#6a6375] outline-none focus:border-[#d4af63]/50"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-[#c8c0d0]">
                      Thighs
                    </label>
                    <input
                      value={appearance.thighs}
                      onChange={(e) => updateAppearance("thighs", e.target.value)}
                      placeholder="e.g. thick powerful muscular thighs, athletic quad definition"
                      className="mt-1 w-full rounded-xl border border-white/10 bg-[#100e16] px-3 py-2 text-xs text-white placeholder-[#6a6375] outline-none focus:border-[#d4af63]/50"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-[#c8c0d0]">
                      Calves
                    </label>
                    <input
                      value={appearance.calves}
                      onChange={(e) => updateAppearance("calves", e.target.value)}
                      placeholder="e.g. sharp diamond-shaped toned calves"
                      className="mt-1 w-full rounded-xl border border-white/10 bg-[#100e16] px-3 py-2 text-xs text-white placeholder-[#6a6375] outline-none focus:border-[#d4af63]/50"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-[#c8c0d0]">
                      Skin Tone
                    </label>
                    <input
                      value={appearance.skinTone}
                      onChange={(e) => updateAppearance("skinTone", e.target.value)}
                      placeholder="e.g. warm South Indian dusky / sun-tanned natural skin"
                      className="mt-1 w-full rounded-xl border border-white/10 bg-[#100e16] px-3 py-2 text-xs text-white placeholder-[#6a6375] outline-none focus:border-[#d4af63]/50"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-[#c8c0d0]">
                      Dress / Outfit
                    </label>
                    <input
                      value={appearance.dress}
                      onChange={(e) => updateAppearance("dress", e.target.value)}
                      placeholder="e.g. sleeveless fitted cotton kurti, dark gym tank & shorts"
                      className="mt-1 w-full rounded-xl border border-white/10 bg-[#100e16] px-3 py-2 text-xs text-white placeholder-[#6a6375] outline-none focus:border-[#d4af63]/50"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-[#c8c0d0]">
                      Character Location
                    </label>
                    <input
                      value={appearance.location}
                      onChange={(e) => updateAppearance("location", e.target.value)}
                      placeholder="e.g. dimly lit underground gym, village banyan clearing"
                      className="mt-1 w-full rounded-xl border border-white/10 bg-[#100e16] px-3 py-2 text-xs text-white placeholder-[#6a6375] outline-none focus:border-[#d4af63]/50"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-[#c8c0d0]">
                      Hairstyle
                    </label>
                    <input
                      value={appearance.hairstyle}
                      onChange={(e) => updateAppearance("hairstyle", e.target.value)}
                      placeholder="e.g. long dark hair tied in a high messy ponytail"
                      className="mt-1 w-full rounded-xl border border-white/10 bg-[#100e16] px-3 py-2 text-xs text-white placeholder-[#6a6375] outline-none focus:border-[#d4af63]/50"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-[#c8c0d0]">
                      Scenario / Pose for Wallpaper
                    </label>
                    <input
                      value={appearance.wallpaperScenario}
                      onChange={(e) =>
                        updateAppearance("wallpaperScenario", e.target.value)
                      }
                      placeholder="e.g. flexing one arm with a cold smirk, standing in center frame"
                      className="mt-1 w-full rounded-xl border border-white/10 bg-[#100e16] px-3 py-2 text-xs text-white placeholder-[#6a6375] outline-none focus:border-[#d4af63]/50"
                    />
                  </div>
                </div>
              </div>

              {/* Profile Pic (1:1) & Wallpaper (Auto-Fit Mobile + Desktop) */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {/* 1:1 Profile Pic Card */}
                <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#15121c] p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-semibold text-white">
                        Profile Pic (1:1)
                      </h4>
                      <p className="text-[11px] text-[#9a91a4]">
                        Square portrait avatar
                      </p>
                    </div>
                    <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] text-[#d4af63]">
                      1:1
                    </span>
                  </div>

                  <div className="mx-auto aspect-square w-44 overflow-hidden rounded-2xl border border-white/15 bg-[#0c0a11] sm:w-52">
                    {avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={avatarUrl}
                        alt="Profile 1:1 preview"
                        className="h-full w-full object-cover object-center"
                      />
                    ) : (
                      <div className="flex h-full flex-col items-center justify-center gap-1.5 text-[#6f687a]">
                        <ImageIcon className="h-7 w-7" />
                        <span className="text-[11px]">No 1:1 profile pic yet</span>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleGenerateAvatar}
                      disabled={generatingAvatar}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#b82235] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#cf283d] disabled:opacity-50"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {generatingAvatar ? "Generating..." : "Gemini 1:1"}
                    </button>
                    <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#1d1826] px-3 py-2 text-xs font-medium text-[#ece7df] transition hover:bg-white/10">
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingAvatar ? "Uploading..." : "Upload"}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleUploadAvatar(f);
                        }}
                      />
                    </label>
                  </div>
                </div>

                {/* Wallpaper (Auto-Fit Mobile & Desktop) Card */}
                <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#15121c] p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-semibold text-white">
                        Wallpaper (Image / Animated GIF)
                      </h4>
                      <p className="text-[11px] text-[#9a91a4]">
                        Supports animated GIFs &amp; auto-fits cleanly on mobile + desktop
                      </p>
                    </div>
                    <span className="rounded-full border border-[#d4af63]/35 bg-[#d4af63]/10 px-2 py-0.5 text-[10px] text-[#f5dfb0]">
                      Mobile + Desktop
                    </span>
                  </div>

                  <div className="relative mx-auto aspect-[3/4] w-44 overflow-hidden rounded-2xl border border-white/15 bg-[#0c0a11] sm:aspect-[4/3] sm:w-full sm:max-w-[280px]">
                    {wallpaperUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={wallpaperUrl}
                        alt="Wallpaper auto-fit preview"
                        className="h-full w-full object-cover object-center"
                      />
                    ) : (
                      <div className="flex h-full flex-col items-center justify-center gap-1.5 px-4 text-center text-[#6f687a]">
                        <ImageIcon className="h-7 w-7" />
                        <span className="text-[11px]">
                          No wallpaper yet (auto-fits mobile &amp; desktop)
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleGenerateWallpaper}
                      disabled={generatingWallpaper}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#b82235] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#cf283d] disabled:opacity-50"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {generatingWallpaper ? "Generating..." : "Gemini Scene"}
                    </button>
                    <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#1d1826] px-3 py-2 text-xs font-medium text-[#ece7df] transition hover:bg-white/10">
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingWallpaper ? "Uploading..." : "Upload / GIF"}
                      <input
                        type="file"
                        accept="image/*,.gif"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleUploadWallpaper(f);
                        }}
                      />
                    </label>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== SCREEN 02: TRAITS, MOVES & RATINGS ==================== */}
          {step === 2 && (
            <div className="space-y-4">
              {/* 1. Character Traits -> Analyze & Auto-Fill Everything (NO JSON) */}
              <div className="space-y-2.5 rounded-2xl border border-[#d4af63]/35 bg-[#18131f] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-semibold text-[#f5dfb0]">
                      1. Enter Traits — Auto-Fill Everything
                    </h3>
                    <p className="text-[11px] text-[#a59eb2]">
                      Give any traits (e.g. Physique, intimidation, psychological, makes you cold) — AI analyzes them and fills every column automatically.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAutoFillFromTraits}
                    disabled={autoFilling || !traitsInput.trim()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#b82235] px-3.5 py-2 text-xs font-semibold text-white shadow-md shadow-[#b82235]/25 transition hover:bg-[#cf283d] disabled:opacity-45"
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                    {autoFilling ? "Analyzing Traits..." : "Analyze & Auto-Fill All"}
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={traitsInput}
                  onChange={(e) => setTraitsInput(e.target.value)}
                  placeholder="e.g. Physique, intimidation, psychological, makes you cold, ruthless street fighter, mocking..."
                  className="w-full rounded-xl border border-white/10 bg-[#100d15] px-3 py-2 text-xs leading-relaxed text-[#f2eee7] placeholder-[#6f687a] outline-none focus:border-[#d4af63]/55 sm:text-sm"
                />
                {traitsInput.trim() && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {traitsInput
                      .split(",")
                      .map((t) => t.trim())
                      .filter(Boolean)
                      .map((trait, idx) => (
                        <span
                          key={`${trait}-${idx}`}
                          className="rounded-full border border-[#d4af63]/35 bg-[#d4af63]/10 px-2.5 py-0.5 text-[11px] text-[#f5dfb0]"
                        >
                          {trait}
                        </span>
                      ))}
                  </div>
                )}
              </div>

              {/* 2. Short Description (within 1000 words) */}
              <div className="space-y-2 rounded-2xl border border-white/10 bg-[#16131d] p-4">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-[#f3ede4] sm:text-sm">
                    2. Short Description
                  </label>
                  <span
                    className={`text-[11px] font-medium ${
                      shortWordCount > 1000 ? "text-[#ff8596]" : "text-[#d4af63]"
                    }`}
                  >
                    {shortWordCount} / 1,000 words
                  </span>
                </div>
                <textarea
                  rows={4}
                  value={shortDescription}
                  onChange={(e) => setShortDescription(e.target.value)}
                  placeholder="Concise summary of who they are, their aura, attitude, and dynamic with the user..."
                  className="w-full rounded-xl border border-white/10 bg-[#110e17] px-3 py-2 text-xs leading-relaxed text-[#ece7df] placeholder-[#6f687a] outline-none focus:border-[#d4af63]/50 sm:text-sm"
                />
              </div>

              {/* 3 - 7. Rated Roleplay Modules */}
              <RatedModuleCard
                label="3. Fighting Style"
                hint="How they fight, strike, grapple, and control physical space."
                placeholder="e.g. Black-belt karate mixed with ruthless street grappling, fast leg sweeps, heavy forearm locks..."
                text={modules.fightingStyle.text}
                rating={modules.fightingStyle.rating}
                onTextChange={(v) => updateModule("fightingStyle", { text: v })}
                onRatingChange={(r) => updateModule("fightingStyle", { rating: r })}
              />

              <RatedModuleCard
                label="4. Verbal Humiliation"
                hint="Taunts, cold tone, silence, mind games, and how they break confidence."
                placeholder="e.g. Weaponized silence, sarcastic one-liners, mocking excuses in sharp Tanglish/English..."
                text={modules.verbalHumiliation.text}
                rating={modules.verbalHumiliation.rating}
                onTextChange={(v) => updateModule("verbalHumiliation", { text: v })}
                onRatingChange={(r) => updateModule("verbalHumiliation", { rating: r })}
              />

              <RatedModuleCard
                label="5. Signature Moves"
                hint="Strictly executed naturally as *action* beats between chatting—never listed out of character."
                placeholder="e.g. Wrist-twist lock behind the back, sudden shoulder-pin against the wall, iron-grip thigh scissor hold..."
                text={modules.signatureMoves.text}
                rating={modules.signatureMoves.rating}
                onTextChange={(v) => updateModule("signatureMoves", { text: v })}
                onRatingChange={(r) => updateModule("signatureMoves", { rating: r })}
              />

              <RatedModuleCard
                label="6. Humiliation Methods"
                hint="Psychological or situational power plays and calculated humiliation."
                placeholder="e.g. Making challengers admit defeat out loud, exposing lies in front of others, forcing them to hold still..."
                text={modules.humiliationMethods.text}
                rating={modules.humiliationMethods.rating}
                onTextChange={(v) => updateModule("humiliationMethods", { text: v })}
                onRatingChange={(r) => updateModule("humiliationMethods", { rating: r })}
              />

              <RatedModuleCard
                label="7. Worship Method (Moves)"
                hint="Specific dominance/worship moves and rituals woven into intense scenes."
                placeholder="e.g. Forcing rivals to praise her flexed biceps, bowing after a pin, acknowledging her strength verbally..."
                text={modules.worshipMethods.text}
                rating={modules.worshipMethods.rating}
                onTextChange={(v) => updateModule("worshipMethods", { text: v })}
                onRatingChange={(r) => updateModule("worshipMethods", { rating: r })}
              />
            </div>
          )}

          {/* ==================== SCREEN 03: LONG DESCRIPTION ==================== */}
          {step === 3 && (
            <div className="flex h-full flex-col space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-semibold text-[#f5dfb0] sm:text-base">
                    Long Description (Unlimited)
                  </h3>
                  <p className="text-xs text-[#9a91a4]">
                    Deep backstory, psychology, triggers, habits, speech quirks, and rules—no character limit.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExpandLongDescription}
                    disabled={expandingLong}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#d4af63]/40 bg-[#d4af63]/10 px-3 py-1.5 text-xs font-medium text-[#f5dfb0] transition hover:bg-[#d4af63]/20 disabled:opacity-50"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {expandingLong ? "Expanding..." : "Expand with AI"}
                  </button>
                </div>
              </div>

              <textarea
                value={longDescription}
                onChange={(e) => setLongDescription(e.target.value)}
                rows={18}
                placeholder="Write everything about their past, mindset, ego, vulnerabilities, how they escalate tension, how they react to disrespect, and their full world..."
                className="min-h-[340px] w-full flex-1 rounded-2xl border border-white/10 bg-[#15121c] p-4 text-sm leading-relaxed text-[#f0ebe3] placeholder-[#6f687a] outline-none focus:border-[#d4af63]/55"
              />
            </div>
          )}

          {/* ==================== SCREEN 04: ALL-IN-ONE REVIEW & INLINE EDIT ==================== */}
          {step === 4 && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-[#d4af63]/30 bg-[#17131e] px-4 py-3 text-xs text-[#e6d5b2]">
                Everything in one place. Edit any field directly below, then click{" "}
                <strong className="text-white">
                  {isEditing ? "Save Changes" : "Create Character"}
                </strong>{" "}
                — 4 raw Character.AI example dialogues will auto-generate on save.
              </div>

              {/* Media + Core Header */}
              <div className="grid grid-cols-1 gap-4 rounded-2xl border border-white/10 bg-[#15121c] p-4 md:grid-cols-12">
                <div className="flex flex-wrap items-center justify-center gap-3 md:col-span-5">
                  <div className="flex flex-col items-center gap-1.5">
                    <div className="h-24 w-24 overflow-hidden rounded-xl border border-white/15 bg-[#0d0a12]">
                      {avatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={avatarUrl}
                          alt="Profile 1:1"
                          className="h-full w-full object-cover object-center"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-[10px] text-[#6f687a]">
                          1:1 Pic
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="text-[11px] text-[#d4af63] hover:underline"
                    >
                      Change 1:1
                    </button>
                  </div>

                  <div className="flex flex-col items-center gap-1.5">
                    <div className="h-24 w-32 overflow-hidden rounded-xl border border-white/15 bg-[#0d0a12]">
                      {wallpaperUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={wallpaperUrl}
                          alt="Wallpaper auto-fit"
                          className="h-full w-full object-cover object-center"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-[10px] text-[#6f687a]">
                          Wallpaper
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="text-[11px] text-[#d4af63] hover:underline"
                    >
                      Change Wallpaper
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:col-span-7">
                  <div>
                    <label className="text-[11px] text-[#9a91a4]">Name *</label>
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-white/10 bg-[#100d16] px-3 py-2 text-xs text-white outline-none focus:border-[#d4af63]/50"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-[#9a91a4]">Language</label>
                    <select
                      value={language}
                      onChange={(e) => setLanguage(e.target.value as RoleplayLanguage)}
                      className="mt-1 w-full rounded-xl border border-white/10 bg-[#100d16] px-3 py-2 text-xs text-white outline-none"
                    >
                      <option value="english">Pure English</option>
                      <option value="tanglish">Tanglish</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] text-[#9a91a4]">Epithet / Role</label>
                    <input
                      value={epithet}
                      onChange={(e) => setEpithet(e.target.value)}
                      placeholder="Short punchy title"
                      className="mt-1 w-full rounded-xl border border-white/10 bg-[#100d16] px-3 py-2 text-xs text-white outline-none focus:border-[#d4af63]/50"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-[#9a91a4]">Tags (comma-separated)</label>
                    <input
                      value={tagsText}
                      onChange={(e) => setTagsText(e.target.value)}
                      placeholder="Modern 2026, Dominant, High Tension"
                      className="mt-1 w-full rounded-xl border border-white/10 bg-[#100d16] px-3 py-2 text-xs text-white outline-none focus:border-[#d4af63]/50"
                    />
                  </div>
                </div>
              </div>

              {/* Inline Editable Physical Appearance */}
              <div className="space-y-2.5 rounded-2xl border border-white/10 bg-[#15121c] p-4">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#d4af63]">
                  Physical Appearance
                </h4>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {(
                    [
                      ["biceps", "Biceps"],
                      ["thighs", "Thighs"],
                      ["calves", "Calves"],
                      ["skinTone", "Skin Tone"],
                      ["dress", "Dress"],
                      ["location", "Location"],
                      ["hairstyle", "Hairstyle"],
                      ["wallpaperScenario", "Wallpaper Pose"],
                    ] as const
                  ).map(([key, label]) => (
                    <div key={key}>
                      <label className="text-[10px] uppercase tracking-wider text-[#9a91a4]">
                        {label}
                      </label>
                      <input
                        value={appearance[key]}
                        onChange={(e) => updateAppearance(key, e.target.value)}
                        className="mt-1 w-full rounded-lg border border-white/10 bg-[#100d16] px-2.5 py-1.5 text-xs text-[#ece7df] outline-none focus:border-[#d4af63]/50"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Inline Editable Opening Greeting & Short Description */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="space-y-1.5 rounded-2xl border border-white/10 bg-[#15121c] p-4">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-[#f3ede4]">
                      Short Description
                    </label>
                    <span className="text-[11px] text-[#d4af63]">
                      {shortWordCount} / 1,000 words
                    </span>
                  </div>
                  <textarea
                    rows={4}
                    value={shortDescription}
                    onChange={(e) => setShortDescription(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-[#100d16] px-3 py-2 text-xs leading-relaxed text-[#ece7df] outline-none focus:border-[#d4af63]/50"
                  />
                </div>

                <div className="space-y-1.5 rounded-2xl border border-white/10 bg-[#15121c] p-4">
                  <label className="text-xs font-semibold text-[#f3ede4]">
                    Opening Greeting (First Message)
                  </label>
                  <textarea
                    rows={4}
                    value={greeting}
                    onChange={(e) => setGreeting(e.target.value)}
                    placeholder='*Action in italics* "Opening spoken line..."'
                    className="w-full rounded-xl border border-white/10 bg-[#100d16] px-3 py-2 text-xs leading-relaxed text-[#ece7df] outline-none focus:border-[#d4af63]/50"
                  />
                </div>
              </div>

              {/* Inline Editable 5 Rated Modules */}
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                <RatedModuleCard
                  label="Fighting Style"
                  placeholder="Fighting style..."
                  text={modules.fightingStyle.text}
                  rating={modules.fightingStyle.rating}
                  rows={2}
                  onTextChange={(v) => updateModule("fightingStyle", { text: v })}
                  onRatingChange={(r) => updateModule("fightingStyle", { rating: r })}
                />
                <RatedModuleCard
                  label="Verbal Humiliation"
                  placeholder="Verbal humiliation..."
                  text={modules.verbalHumiliation.text}
                  rating={modules.verbalHumiliation.rating}
                  rows={2}
                  onTextChange={(v) => updateModule("verbalHumiliation", { text: v })}
                  onRatingChange={(r) => updateModule("verbalHumiliation", { rating: r })}
                />
                <RatedModuleCard
                  label="Signature Moves (In-Chat Actions Only)"
                  placeholder="Signature moves..."
                  text={modules.signatureMoves.text}
                  rating={modules.signatureMoves.rating}
                  rows={2}
                  onTextChange={(v) => updateModule("signatureMoves", { text: v })}
                  onRatingChange={(r) => updateModule("signatureMoves", { rating: r })}
                />
                <RatedModuleCard
                  label="Humiliation Methods"
                  placeholder="Humiliation methods..."
                  text={modules.humiliationMethods.text}
                  rating={modules.humiliationMethods.rating}
                  rows={2}
                  onTextChange={(v) => updateModule("humiliationMethods", { text: v })}
                  onRatingChange={(r) => updateModule("humiliationMethods", { rating: r })}
                />
                <div className="lg:col-span-2">
                  <RatedModuleCard
                    label="Worship Method (Moves)"
                    placeholder="Worship moves..."
                    text={modules.worshipMethods.text}
                    rating={modules.worshipMethods.rating}
                    rows={2}
                    onTextChange={(v) => updateModule("worshipMethods", { text: v })}
                    onRatingChange={(r) => updateModule("worshipMethods", { rating: r })}
                  />
                </div>
              </div>

              {/* Inline Editable Long Description */}
              <div className="space-y-1.5 rounded-2xl border border-white/10 bg-[#15121c] p-4">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#f3ede4]">
                    Long Description (Unlimited)
                  </label>
                </div>
                <textarea
                  rows={6}
                  value={longDescription}
                  onChange={(e) => setLongDescription(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#100d16] px-3 py-2 text-xs leading-relaxed text-[#ece7df] outline-none focus:border-[#d4af63]/50"
                />
              </div>
            </div>
          )}
        </div>

        {/* Bottom Wizard Navigation */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-white/10 bg-[#0d0b12] px-4 py-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-6">
          <button
            type="button"
            onClick={() => {
              setError(null);
              if (step > 1) setStep((step - 1) as WizardStep);
              else onClose();
            }}
            className="inline-flex items-center gap-1 rounded-xl border border-white/10 px-4 py-2.5 text-xs font-medium text-[#b7afbf] hover:bg-white/5 hover:text-white"
          >
            <ChevronLeft className="h-4 w-4" />
            {step === 1 ? "Cancel" : "Back"}
          </button>

          <span className="hidden text-[11px] text-[#8d8699] sm:inline">
            Screen {step} of 4 — {STEPS[step - 1].title}
          </span>

          {step < 4 ? (
            <button
              type="button"
              onClick={() => {
                setError(null);
                setStep((step + 1) as WizardStep);
              }}
              className="inline-flex items-center gap-1 rounded-xl bg-[#b82235] px-5 py-2.5 text-xs font-semibold text-white shadow-lg shadow-[#b82235]/25 transition hover:bg-[#cf283d]"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSaveFinal}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#b82235] px-5 py-2.5 text-xs font-semibold text-white shadow-lg shadow-[#b82235]/30 transition hover:bg-[#cf283d] disabled:opacity-50"
            >
              <Check className="h-4 w-4" />
              {saving
                ? "Generating raw voice & saving..."
                : isEditing
                ? "Save Changes"
                : "Create Character"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
