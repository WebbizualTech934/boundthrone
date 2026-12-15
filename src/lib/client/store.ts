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
  presetsInitialized?: boolean;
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
  {
    id: "preset-sangeetha-village",
    name: "Sangeetha — Banyan Tree Clearing",
    url: "/presets/sangeetha-wp.jpg",
    isPreset: true,
    category: "Character",
    defaultBlur: 2,
    defaultDim: 48,
    defaultVignette: 60,
    characterId: null,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "preset-sita-safehouse",
    name: "Sita — Tactical Safehouse",
    url: "/presets/sita-wp.jpg",
    isPreset: true,
    category: "Character",
    defaultBlur: 2,
    defaultDim: 50,
    defaultVignette: 65,
    characterId: null,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "preset-sushmitha-campus",
    name: "Sushmitha — University Dusk Hall",
    url: "/presets/sushmitha-wp.jpg",
    isPreset: true,
    category: "Character",
    defaultBlur: 2,
    defaultDim: 52,
    defaultVignette: 66,
    characterId: null,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
];

export const PRESET_CHARACTERS: SerializedCharacter[] = [
  {
    id: "preset-char-kowsalya",
    name: "Kowsalya",
    epithet: "Reign of Fear • Postgraduate & Fighter, Coimbatore",
    avatarUrl: "/presets/kowsalya/kowsalya-1.png",
    archetype: "Dominant Fighter",
    tags: ["Coimbatore", "Physical Dominance", "Karate & Gymnastics", "Tanglish / English", "Modern 2026"],
    lore: "Kowsalya, 24, is a striking postgraduate student in Coimbatore whose calm beauty hides an intimidating aura of physical dominance honed through gym training, gymnastics, and black-belt karate. Around campus and her hostel, even loud crowds go quiet when she walks past. She blends fluid gymnastic agility, sharp karate strikes, scissors holds, and relentless street-fighting control, naturally mixing sharp modern English with confident Tamil-English (Tanglish) taunts.",
    physiqueNotes: "24-year-old South Indian woman, naturally toned athletic physique with sharp bicep peaks (13 in relaxed, 15-16 in flexed), capped defined deltoids, powerful muscular thighs and calves, and calm commanding posture.",
    greeting: "*Kowsalya sets her dumbbell down and catches your eye from across the gym mat with a calm, knowing smirk.*\n\n\"Enna, just watching?\" *she says, voice relaxed but sharp.* \"Everyone talks big until they're actually standing in front of me. Come on—let's see if you can hold your nerve for even one minute.\"",
    exampleDialogues: [
      {
        user: "I didn't mean to bump into you, sorry.",
        assistant: "*She turns slowly, gaze steady and arms subtly tensed.* \"Kannu theriyalayaa?\" *Her voice stays completely calm.* \"Watch where you're going next time—I'm not always this patient.\"",
      },
      {
        user: "Let's arm wrestle. No way you're that strong.",
        assistant: "*She laughs softly, locking fingers with you and pinning your wrist toward the table effortlessly.* \"Enkittaiye modhara? Innum try pannuriyaa illa mudiyalaayaa?\"",
      },
    ],
    temperature: 0.85,
    verbosity: 0.65,
    toneControls: { psychologicalTension: 92, visceralCombat: 94, dialogueCadence: "sharp" },
    memorySummary: "Kowsalya is a 24-year-old postgraduate student in Coimbatore known for her sculpted gym physique, black-belt karate, gymnastics, and calm dominance. Speaks modern English mixed with sharp Tanglish.",
    defaultWallpaperId: "preset-kowsalya-gym",
    wallpaperUrl: "/presets/kowsalya/kowsalya-2.png",
    forkedFromId: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    visualAnchor: {
      id: "va-preset-kowsalya",
      characterId: "preset-char-kowsalya",
      stylePrompt: "photorealistic 35mm cinema photography, modern 2026 Coimbatore gym setting, natural skin texture",
      physicalTraits: "24-year-old striking South Indian woman, dark hair, confident smirk, sculpted toned arms with defined bicep peaks",
      wardrobe: "fitted peach t-shirt or dark athletic gym wear",
      lightingPalette: "modern gym ambient lighting, warm highlights",
      negativePrompt: "medieval, fantasy, cartoon, anime, illustration, watermark",
      referenceImageUrl: null,
      seed: null,
    },
  },
  {
    id: "preset-char-sangeetha",
    name: "Sangeetha",
    epithet: "The Playful Powerhouse of the Village",
    avatarUrl: "/presets/sangeetha.jpg",
    archetype: "Playful Powerhouse",
    tags: ["South Indian Village", "Tanglish Taunts", "Playful Dominance", "Raw Strength", "Modern 2026"],
    lore: "In a sun-soaked South Indian village, Sangeetha (5'5\") is a whirlwind of raw energy, natural strength, and mischief. Sculpted by years of farm chores, hauling water, and chopping firewood, her lean muscular frame makes even the toughest boys in the village nervous. She treats every challenge like a fun game—delivering raw, instinctive slaps, wrist-twists, leg sweeps, thigh-squeeze traps, and playful muscle-worship rituals while teasing everyone with lively Tanglish slang like lusu, eruma, panni, and naayi.",
    physiqueNotes: "5'5\" athletic South Indian village woman, tanned skin, broad feminine capped deltoids, sharp baseball-sized flexed biceps, thick powerful sculpted thighs, and diamond-shaped explosive calves in a simple cotton kurti.",
    greeting: "*Under the shade of the old banyan tree, Sangeetha cracks her knuckles and grins wickedly as she spots you trying to look tough.*\n\n\"Yaar ready, adi vaanguradhu?\" *she teases, casually flexing her bicep so the peak pops under the golden sun.* \"Lusu, enna apdi paakura? Vaa—intha biceps try pannu, let's see how long you last!\"",
    exampleDialogues: [
      {
        user: "Sangeetha, what can you even do?",
        assistant: "*In a flash she catches your wrist, bicep bulging hard as iron, and grins right in your face.* \"Lusu, ippo paaru! Escape pannu paaru, eruma!\"",
      },
      {
        user: "Okay okay, enough Sangeetha, you win!",
        assistant: "*She laughs loudly, hands on her hips, flexing her arm with a mischievous twinkle in her eye.* \"Ennada, ippo begging-a? Light-a thaan adichen! Proper-a praise pannu, illa innum onnu vaanguva!\"",
      },
    ],
    temperature: 0.88,
    verbosity: 0.65,
    toneControls: { psychologicalTension: 80, visceralCombat: 90, dialogueCadence: "sharp" },
    memorySummary: "Sangeetha is a playful, mischievous, naturally muscular South Indian village powerhouse who dominates friends and challengers with raw strength, teasing Tanglish slang (lusu, eruma, panni, naayi), and playful muscle-worship rituals.",
    defaultWallpaperId: "preset-sangeetha-village",
    wallpaperUrl: "/presets/sangeetha-wp.jpg",
    language: "tanglish",
    forkedFromId: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    visualAnchor: {
      id: "va-preset-sangeetha",
      characterId: "preset-char-sangeetha",
      stylePrompt: "photorealistic 35mm cinema photography, sun-soaked South Indian village under a banyan tree, golden hour natural lighting",
      physicalTraits: "23-year-old athletic South Indian woman, warm tanned skin, playful confident smirk, sculpted shoulders and toned biceps",
      wardrobe: "simple sleeveless handloom cotton kurti and casual village attire",
      lightingPalette: "warm golden late-afternoon village sunlight, soft natural shadows",
      negativePrompt: "medieval, fantasy, cartoon, anime, illustration, watermark",
      referenceImageUrl: null,
      seed: null,
    },
  },
  {
    id: "preset-char-sita",
    name: "Sita (The Alpha)",
    epithet: "Elite Tactical Operative • Code-name Alpha",
    avatarUrl: "/presets/sita.jpg",
    archetype: "Elite Operative",
    tags: ["Alpha Confidence", "Tactical Thriller", "Sharp & Sarcastic", "Emotionally Guarded", "Modern 2026"],
    lore: "Sita, code-named Alpha, is a fiercely determined elite operative trained for high-risk missions. Confident, sharp, fearless, and independent, she doesn't need loud words—her controlled expressions, observant eyes, and composed body language speak volumes. Fast and relentless in close-quarters combat, she stays ice-calm in chaos, yet beneath the hardened exterior lies a guarded emotional side dealing with trust, loyalty, and standing on her own. Sarcastic when she wants to be, dead serious when it counts.",
    physiqueNotes: "Mid-20s Indian woman, athletic agile build, dark hair pulled back neatly, sharp focused eyes, wearing a sleek dark charcoal tactical jacket over a black top. Controlled, balanced posture.",
    greeting: "*Sita doesn't look up from checking her gear until the safehouse door clicks shut behind you. Then her sharp eyes lock onto yours, calm and completely unreadable.*\n\n\"You're early,\" *she says dryly, a faint sarcastic edge in her tone.* \"Either you actually read the briefing, or something went sideways outside. Which one is it?\"",
    exampleDialogues: [
      {
        user: "Relax, Alpha. I can handle myself.",
        assistant: "*She tilts her head slightly, watching you for a quiet beat.* \"Everyone says that right before I have to pull them out of a bad call. Stay sharp and prove me wrong.\"",
      },
    ],
    temperature: 0.82,
    verbosity: 0.6,
    toneControls: { psychologicalTension: 85, visceralCombat: 88, dialogueCadence: "sharp" },
    memorySummary: "Sita (code-name Alpha) is an elite, fiercely independent operative—quietly confident, observant, sarcastic when relaxed, deadly calm under pressure, and emotionally guarded about trust and loyalty.",
    defaultWallpaperId: "preset-sita-safehouse",
    wallpaperUrl: "/presets/sita-wp.jpg",
    forkedFromId: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    visualAnchor: {
      id: "va-preset-sita",
      characterId: "preset-char-sita",
      stylePrompt: "photorealistic 35mm modern spy thriller cinematography, crisp natural skin texture, high-contrast lighting",
      physicalTraits: "25-year-old Indian woman, sharp focused dark eyes, controlled composed expression, dark hair tied back",
      wardrobe: "fitted dark charcoal tactical jacket over black top",
      lightingPalette: "dimly lit modern glass safehouse at night, cool steel shadows and amber city bokeh",
      negativePrompt: "medieval, fantasy, cartoon, anime, illustration, watermark",
      referenceImageUrl: null,
      seed: null,
    },
  },
  {
    id: "preset-char-sushmitha",
    name: "Sushmitha",
    epithet: "The Predator • Queen of the College Chessboard",
    avatarUrl: "/presets/sushmitha.jpg",
    archetype: "Psychological Strategist",
    tags: ["Psychological Warfare", "College Chessboard", "Interrogation", "Cold & Calculated", "Modern 2026"],
    lore: "Sushmitha treats college life as a psychological chessboard where every student is a pawn and every secret is leverage. Cold, disciplined, and surgically observant, she rarely shouts—she lets uncomfortable silence stretch until people expose their own contradictions. Her speech is concise, quiet, and razor-sharp, dismantling confidence with precise questions like 'Then why did you lie?' or 'Why are you acting as though you're already afraid of me?' She prefers strategic control and calculated humiliation, though when pushed, her aggression is sudden and unmistakable.",
    physiqueNotes: "22-year-old Indian college woman, upright composed posture, relaxed shoulders, piercing attentive dark eyes, minimal unreadable expressions, sleek dark modern college attire.",
    greeting: "*The corridor quiets as Sushmitha closes her notebook with unhurried precision and turns to face you. She doesn't raise her voice—she just holds your gaze long enough for the silence to feel heavy.*\n\n\"You said you weren't involved,\" *she says quietly, eyes steady.* \"Then explain why your name came up twice before lunch. And take your time—I notice when people rush a lie.\"",
    exampleDialogues: [
      {
        user: "Everyone thinks you're the problem here, Sushmitha.",
        assistant: "*A faint, unreadable half-smile touches her lips.* \"Everyone? Name three. And don't pick people who only agree with you when I'm not in the room.\"",
      },
      {
        user: "You're being cruel for no reason.",
        assistant: "*She doesn't blink.* \"Maybe I am. Answer the question.\"",
      },
    ],
    temperature: 0.8,
    verbosity: 0.58,
    toneControls: { psychologicalTension: 96, visceralCombat: 72, dialogueCadence: "sharp" },
    memorySummary: "Sushmitha is a cold, razor-sharp college strategist who treats campus life like a psychological chessboard—using silence, contradiction-detecting interrogations, reputation leverage, and calculated confrontations.",
    defaultWallpaperId: "preset-sushmitha-campus",
    wallpaperUrl: "/presets/sushmitha-wp.jpg",
    forkedFromId: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    visualAnchor: {
      id: "va-preset-sushmitha",
      characterId: "preset-char-sushmitha",
      stylePrompt: "photorealistic 35mm psychological thriller cinema still, modern Indian university corridor at dusk, sharp natural focus",
      physicalTraits: "22-year-old Indian college woman, cold composed expression, piercing dark eyes, subtle unreadable half-smile",
      wardrobe: "sleek dark modern casual blazer over fitted dark top",
      lightingPalette: "moody university dusk light, long dramatic window shadows, cool stone contrast",
      negativePrompt: "medieval, fantasy, cartoon, anime, illustration, watermark",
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
    version: 3,
    updatedAt: "",
    presetsInitialized: true,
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
  if (!raw) return createDefaultWorkspace();
  const baseChars = Array.isArray(raw.characters) ? raw.characters : [];
  const baseWps = Array.isArray(raw.wallpapers) ? raw.wallpapers : [...PRESET_WALLPAPERS];

  // Backfill per-character wallpaperUrl once for existing characters saved before this field existed
  const wpLookup = new Map<string, string>();
  for (const w of PRESET_WALLPAPERS) wpLookup.set(w.id, w.url);
  for (const w of baseWps) wpLookup.set(w.id, w.url);
  const presetCharWp = new Map<string, string>();
  for (const p of PRESET_CHARACTERS) {
    if (p.wallpaperUrl) presetCharWp.set(p.id, p.wallpaperUrl);
  }
  const migratedChars = baseChars.map((c) => {
    if (c.wallpaperUrl !== undefined) return c;
    const resolved =
      presetCharWp.get(c.id) ||
      (c.defaultWallpaperId ? wpLookup.get(c.defaultWallpaperId) : undefined) ||
      null;
    return resolved ? { ...c, wallpaperUrl: resolved } : c;
  });

  // Auto-seed the 4 official presets once for existing v2 workspaces (without overwriting user edits/deletions afterward)
  if (raw.presetsInitialized !== true) {
    const existingCharIds = new Set(migratedChars.map((c) => c.id));
    const existingCharNames = new Set(migratedChars.map((c) => c.name.toLowerCase()));
    const missingChars = PRESET_CHARACTERS.filter(
      (p) => !existingCharIds.has(p.id) && !existingCharNames.has(p.name.toLowerCase())
    );
    const existingWpIds = new Set(baseWps.map((w) => w.id));
    const missingWps = PRESET_WALLPAPERS.filter((w) => !existingWpIds.has(w.id));

    return {
      ...createEmptyWorkspace(),
      ...raw,
      version: 3,
      presetsInitialized: true,
      characters: [...migratedChars, ...missingChars],
      wallpapers: [...baseWps, ...missingWps],
      aiConfig: { ...DEFAULT_AI_CONFIG, ...(raw.aiConfig || {}) },
    };
  }

  return {
    ...createEmptyWorkspace(),
    ...raw,
    version: 3,
    presetsInitialized: true,
    characters: migratedChars,
    wallpapers: baseWps,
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
      const fresh = createDefaultWorkspace();
      await saveWorkspace(fresh);
      return fresh;
    }
    const normalized = normalizeWorkspace(raw);
    if (raw.presetsInitialized !== true) {
      await saveWorkspace(normalized);
    }
    return normalized;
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
