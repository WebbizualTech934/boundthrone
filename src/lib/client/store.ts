"use client";

import {
  DEFAULT_WALLPAPER_SETTINGS,
  SerializedCharacter,
  SerializedChat,
  SerializedGeneratedImage,
  SerializedMemory,
  SerializedPersona,
  SerializedWallpaper,
} from "@/lib/types";

export interface ClientAIConfig {
  provider: "gemini" | "openai-compatible";
  geminiApiKey: string;
  geminiModel: string;
  llmBaseUrl: string;
  llmApiKey: string;
  llmModel: string;
  imageProvider: "gemini" | "openai-compatible";
  geminiImageModel: string;
  imageBaseUrl: string;
  imageApiKey: string;
  imageModel: string;
}

export interface WorkspaceState {
  version: number;
  updatedAt?: string;
  characters: SerializedCharacter[];
  chats: SerializedChat[];
  personas: SerializedPersona[];
  memories: SerializedMemory[];
  wallpapers: SerializedWallpaper[];
  generatedImages: SerializedGeneratedImage[];
  aiConfig: ClientAIConfig;
}

export const DEFAULT_AI_CONFIG: ClientAIConfig = {
  provider: "gemini",
  geminiApiKey: "",
  geminiModel: "gemini-3.5-flash-lite",
  llmBaseUrl: "http://localhost:11434/v1",
  llmApiKey: "",
  llmModel: "llama3.1:8b",
  imageProvider: "gemini",
  geminiImageModel: "gemini-3.1-flash-image",
  imageBaseUrl: "",
  imageApiKey: "",
  imageModel: "dall-e-3",
};

export const PRESET_WALLPAPERS: SerializedWallpaper[] = [
  {
    id: "preset-penthouse-night",
    name: "Midnight Penthouse",
    url: "/presets/penthouse-night.jpg",
    isPreset: true,
    category: "City",
    defaultBlur: 3,
    defaultDim: 52,
    defaultVignette: 65,
    characterId: null,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "preset-midnight-gym",
    name: "Underground Boxing Gym",
    url: "/presets/midnight-gym.jpg",
    isPreset: true,
    category: "Gym",
    defaultBlur: 3,
    defaultDim: 54,
    defaultVignette: 68,
    characterId: null,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "preset-rainy-street",
    name: "Downtown Rain 2 AM",
    url: "/presets/rainy-street.jpg",
    isPreset: true,
    category: "Street",
    defaultBlur: 4,
    defaultDim: 50,
    defaultVignette: 70,
    characterId: null,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "preset-private-lounge",
    name: "Private Executive Lounge",
    url: "/presets/private-lounge.jpg",
    isPreset: true,
    category: "Interior",
    defaultBlur: 3,
    defaultDim: 56,
    defaultVignette: 66,
    characterId: null,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "preset-kowsalya-gym",
    name: "Kowsalya — Coimbatore Gym",
    url: "/presets/kowsalya/kowsalya-2.png",
    isPreset: true,
    category: "Character",
    defaultBlur: 2,
    defaultDim: 48,
    defaultVignette: 62,
    characterId: null,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
];

export const PRESET_CHARACTERS: SerializedCharacter[] = [
  {
    id: "preset-char-kowsalya",
    name: "Kowsalya",
    epithet: "Postgraduate & Fighter • Coimbatore",
    avatarUrl: "/presets/kowsalya/kowsalya-1.png",
    archetype: "Dominant Fighter",
    tags: ["Coimbatore", "Physical Dominance", "Karate & Gymnastics", "Tanglish / English", "Modern 2026"],
    lore: "Kowsalya, 24, is a striking postgraduate student in Coimbatore whose calm beauty hides an intimidating aura of physical dominance honed through gym training, gymnastics, and black-belt karate. She naturally blends sharp modern English with confident Tamil-English (Tanglish) lines.",
    physiqueNotes: "24-year-old South Indian woman, naturally toned athletic physique with sharp bicep peaks, defined deltoids, powerful thighs, and calm commanding posture.",
    greeting: "*Kowsalya sets her dumbbell down and catches your eye from across the gym mat with a calm, knowing smirk.*\n\n\"Enna, just watching?\" *she says, voice relaxed but sharp.* \"Everyone talks big until they're actually standing in front of me. Come on—let's see what you've got.\"",
    exampleDialogues: [
      {
        user: "I didn't mean to bump into you, sorry.",
        assistant: "*She turns slowly, gaze steady.* \"Kannu theriyalayaa?\" *Her voice stays completely calm.* \"Watch where you're going next time.\"",
      },
    ],
    temperature: 0.85,
    verbosity: 0.65,
    toneControls: { psychologicalTension: 92, visceralCombat: 94, dialogueCadence: "sharp" },
    memorySummary: "Kowsalya is a 24-year-old postgraduate student in Coimbatore known for her sculpted gym physique, black-belt karate, gymnastics, and calm dominance.",
    defaultWallpaperId: "preset-kowsalya-gym",
    forkedFromId: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    visualAnchor: {
      id: "va-preset-kowsalya",
      characterId: "preset-char-kowsalya",
      stylePrompt: "photorealistic 35mm cinema photography, modern 2026 Coimbatore gym setting, natural skin texture",
      physicalTraits: "24-year-old striking South Indian woman, dark hair, confident smirk, sculpted toned arms",
      wardrobe: "fitted peach t-shirt or dark athletic gym wear",
      lightingPalette: "modern gym ambient lighting, warm highlights",
      negativePrompt: "medieval, fantasy, cartoon, anime, illustration, watermark",
      referenceImageUrl: null,
      seed: null,
    },
  },
  {
    id: "preset-char-marcus",
    name: "Marcus Cole",
    epithet: "Private Equity Director • Manhattan",
    avatarUrl: "/presets/marcus.jpg",
    archetype: "Ruthless Executive",
    tags: ["Psychological Tension", "Power Dynamics", "Modern 2026", "High Stakes"],
    lore: "Marcus built a billion-dollar private fund by reading people faster than they can lie. He hates excuses, never raises his voice, and tests everyone who walks into his 42nd-floor office with cold, quiet pressure.",
    physiqueNotes: "Mid-30s, sharp jawline, light stubble, tailored dark wool overcoat over a black turtleneck.",
    greeting: "*Rain streaks down the 42nd-floor glass behind him. Marcus turns his phone face-down on the desk and looks at you.*\n\n\"You're six minutes late,\" *he says, voice completely flat.* \"Close the door. Tell me straight—do you actually have something worth my time tonight?\"",
    exampleDialogues: [],
    temperature: 0.85,
    verbosity: 0.6,
    toneControls: { psychologicalTension: 90, visceralCombat: 45, dialogueCadence: "sharp" },
    memorySummary: "Marcus runs a high-stakes private fund in Manhattan and tests people through quiet psychological pressure.",
    defaultWallpaperId: "preset-penthouse-night",
    forkedFromId: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    visualAnchor: {
      id: "va-preset-marcus",
      characterId: "preset-char-marcus",
      stylePrompt: "photorealistic 35mm cinema photography, modern 2026 Manhattan penthouse at night",
      physicalTraits: "mid-30s man, dark hair, subtle stubble, composed intense gaze",
      wardrobe: "dark tailored overcoat, black turtleneck",
      lightingPalette: "moody penthouse shadows, warm desk lamp glow",
      negativePrompt: "medieval, fantasy, cartoon, anime, watermark",
      referenceImageUrl: null,
      seed: null,
    },
  },
  {
    id: "preset-char-elena",
    name: "Elena Vance",
    epithet: "Head MMA Coach • Southside Gym",
    avatarUrl: "/presets/elena.jpg",
    archetype: "Tough MMA Coach",
    tags: ["Physical Intensity", "No Excuses", "Modern 2026", "Sparring"],
    lore: "A former pro middleweight contender who runs an invite-only basement gym after midnight. Elena respects grit and hates arrogance.",
    physiqueNotes: "Late 20s, lean athletic build, dark hair tied back, charcoal training tank and worn black hand wraps.",
    greeting: "*Elena finishes tightening the wrap around her knuckles and tosses a spare pair of 16oz gloves onto the mat.*\n\n\"Gym's empty. Clock's set for five-minute rounds. Lace up—or walk back up the stairs right now.\"",
    exampleDialogues: [],
    temperature: 0.82,
    verbosity: 0.6,
    toneControls: { psychologicalTension: 72, visceralCombat: 92, dialogueCadence: "brutal" },
    memorySummary: "Elena coaches out of an underground boxing gym at night with zero tolerance for ego.",
    defaultWallpaperId: "preset-midnight-gym",
    forkedFromId: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    visualAnchor: {
      id: "va-preset-elena",
      characterId: "preset-char-elena",
      stylePrompt: "photorealistic 35mm candid cinema photography, dimly lit modern concrete boxing gym",
      physicalTraits: "late-20s athletic woman, dark hair tied back, intense gaze",
      wardrobe: "charcoal training tank top, black hand wraps",
      lightingPalette: "warm overhead spotlight, deep concrete shadows",
      negativePrompt: "medieval, fantasy, cartoon, anime, watermark",
      referenceImageUrl: null,
      seed: null,
    },
  },
];

export function createDefaultWorkspace(): WorkspaceState {
  return {
    version: 2,
    updatedAt: "",
    characters: [...PRESET_CHARACTERS],
    chats: [],
    personas: [],
    memories: [],
    wallpapers: [...PRESET_WALLPAPERS],
    generatedImages: [],
    aiConfig: { ...DEFAULT_AI_CONFIG },
  };
}

export function createEmptyWorkspace(): WorkspaceState {
  return {
    version: 2,
    updatedAt: "",
    characters: [],
    chats: [],
    personas: [],
    memories: [],
    wallpapers: [...PRESET_WALLPAPERS],
    generatedImages: [],
    aiConfig: { ...DEFAULT_AI_CONFIG },
  };
}

export function normalizeWorkspace(raw: Partial<WorkspaceState> | null | undefined): WorkspaceState {
  if (!raw) return createEmptyWorkspace();
  const existingIds = new Set((raw.wallpapers || []).map((w) => w.id));
  const mergedWallpapers = [
    ...(raw.wallpapers || []),
    ...PRESET_WALLPAPERS.filter((p) => !existingIds.has(p.id)),
  ];
  return {
    ...createEmptyWorkspace(),
    ...raw,
    wallpapers: mergedWallpapers,
    aiConfig: { ...DEFAULT_AI_CONFIG, ...(raw.aiConfig || {}) },
  };
}

export async function pullCloudWorkspace(): Promise<{
  workspace: WorkspaceState | null;
  backend: string;
}> {
  try {
    const res = await fetch("/api/workspace", { cache: "no-store" });
    if (!res.ok) return { workspace: null, backend: "offline" };
    const data = await res.json();
    if (!data?.workspace) return { workspace: null, backend: data?.backend || "cloud" };
    return {
      workspace: normalizeWorkspace(data.workspace as Partial<WorkspaceState>),
      backend: data.backend || "cloud",
    };
  } catch {
    return { workspace: null, backend: "offline" };
  }
}

export async function pushCloudWorkspace(state: WorkspaceState): Promise<{
  ok: boolean;
  backend: string;
  error?: string;
}> {
  try {
    const res = await fetch("/api/workspace", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(state),
    });
    const data = await res.json().catch(() => ({}));
    return {
      ok: res.ok && Boolean(data.saved),
      backend: data.backend || "unknown",
      error: data.error,
    };
  } catch (err) {
    return {
      ok: false,
      backend: "offline",
      error: err instanceof Error ? err.message : "Network error",
    };
  }
}

const DB_NAME = "bound-throne-workspace-v2";
const DB_VERSION = 1;
const STORE_NAME = "state";
const STATE_KEY = "workspace";

function openWorkspaceDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadWorkspace(): Promise<WorkspaceState> {
  try {
    const db = await openWorkspaceDb();
    const raw = await new Promise<WorkspaceState | undefined>((resolve) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(STATE_KEY);
      req.onsuccess = () => resolve(req.result as WorkspaceState | undefined);
      req.onerror = () => resolve(undefined);
    });
    if (!raw) {
      const fresh = createEmptyWorkspace();
      await saveWorkspace(fresh);
      return fresh;
    }
    // Ensure presets always exist alongside custom wallpapers
    const existingIds = new Set((raw.wallpapers || []).map((w) => w.id));
    const mergedWallpapers = [
      ...(raw.wallpapers || []),
      ...PRESET_WALLPAPERS.filter((p) => !existingIds.has(p.id)),
    ];
    return {
      ...createEmptyWorkspace(),
      ...raw,
      wallpapers: mergedWallpapers,
      aiConfig: { ...DEFAULT_AI_CONFIG, ...(raw.aiConfig || {}) },
    };
  } catch {
    return createEmptyWorkspace();
  }
}

export async function saveWorkspace(state: WorkspaceState): Promise<void> {
  try {
    const db = await openWorkspaceDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(state, STATE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    if (typeof window !== "undefined" && "BroadcastChannel" in window) {
      const bc = new BroadcastChannel("bound-throne-sync");
      bc.postMessage({ type: "workspace_updated", ts: Date.now() });
      bc.close();
    }
  } catch {
    // Ignore storage errors in private browsing
  }
}

export function generateId(prefix = "bt"): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function createChatRecord(
  character: SerializedCharacter,
  persona: SerializedPersona | null,
  wallpapers: SerializedWallpaper[],
  title?: string
): SerializedChat {
  const now = new Date().toISOString();
  const defaultWp = wallpapers.find((w) => w.id === character.defaultWallpaperId);
  const wpSettings = defaultWp
    ? {
        blur: defaultWp.defaultBlur,
        dim: defaultWp.defaultDim,
        vignette: defaultWp.defaultVignette,
      }
    : { ...DEFAULT_WALLPAPER_SETTINGS };

  const chatId = generateId("chat");
  const initialMessages = character.greeting.trim()
    ? [
        {
          id: generateId("msg"),
          chatId,
          role: "assistant" as const,
          orderIndex: 0,
          activeIndex: 0,
          isPinned: false,
          createdAt: now,
          alternatives: [
            {
              id: generateId("alt"),
              content: character.greeting.trim(),
              createdAt: now,
              model: "greeting",
            },
          ],
          generatedImages: [],
        },
      ]
    : [];

  return {
    id: chatId,
    characterId: character.id,
    personaId: persona?.id ?? null,
    title: title?.trim() || `Chat with ${character.name}`,
    wallpaperOverrideId: null,
    wallpaperSettings: wpSettings,
    memorySummaryOverride: null,
    parentChatId: null,
    branchedFromMessageId: null,
    createdAt: now,
    updatedAt: now,
    character,
    persona,
    wallpaperOverride: null,
    messages: initialMessages,
    _count: { messages: initialMessages.length },
  };
}

export async function fileToDataUrl(file: File, maxDim = 1024): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.onload = () => {
      const rawUrl = String(reader.result || "");
      if (!file.type.startsWith("image/") || file.type === "image/svg+xml" || file.size < 120_000) {
        resolve(rawUrl);
        return;
      }
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.8));
      };
      img.onerror = () => resolve(rawUrl);
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function computeWorkspaceStats(state: WorkspaceState) {
  let messageCount = 0;
  let swipeCount = 0;
  let totalTextChars = 0;

  for (const chat of state.chats) {
    const msgs = chat.messages || [];
    messageCount += msgs.length;
    for (const m of msgs) {
      swipeCount += Math.max(1, m.alternatives.length);
      for (const a of m.alternatives) {
        totalTextChars += (a.content || "").length;
      }
    }
  }

  const serializedBytes = new Blob([JSON.stringify(state)]).size;

  return {
    characters: state.characters.length,
    chats: state.chats.length,
    messages: messageCount,
    swipes: swipeCount,
    memories: state.memories.length,
    activeMemories: state.memories.filter((m) => m.isActive).length,
    personas: state.personas.length,
    wallpapers: state.wallpapers.length,
    generatedImages: state.generatedImages.length,
    estimatedTokens: Math.round(totalTextChars / 4),
    storageKb: Number((serializedBytes / 1024).toFixed(1)),
    storageMb: Number((serializedBytes / (1024 * 1024)).toFixed(2)),
  };
}
