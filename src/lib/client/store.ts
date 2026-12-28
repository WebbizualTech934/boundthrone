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
  groqApiKey?: string;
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
  provider: "openai-compatible",
  geminiApiKey: "",
  geminiModel: "gemini-3.5-flash-lite",
  llmBaseUrl: "https://api.groq.com/openai/v1",
  llmApiKey: "",
  llmModel: "qwen/qwen3.8-27b",
  groqApiKey: "",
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

export const PRESET_CHARACTERS: SerializedCharacter[] = [];

export function createDefaultWorkspace(): WorkspaceState {
  return {
    version: 4,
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

export function createEmptyWorkspace(): WorkspaceState {
  return {
    version: 4,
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
  const baseWps = Array.isArray(raw.wallpapers) ? raw.wallpapers : [...PRESET_WALLPAPERS];

  // One-time v4 clean slate: delete all old/preset characters & chats while preserving AI config, personas, and wallpapers
  if ((raw.version ?? 0) < 4) {
    return {
      ...createEmptyWorkspace(),
      version: 4,
      updatedAt: new Date().toISOString(),
      presetsInitialized: true,
      characters: [],
      chats: [],
      personas: Array.isArray(raw.personas) ? raw.personas : [],
      memories: [],
      wallpapers: baseWps,
      generatedImages: [],
      aiConfig: { ...DEFAULT_AI_CONFIG, ...(raw.aiConfig || {}) },
    };
  }

  const baseChars = Array.isArray(raw.characters) ? raw.characters : [];
  const baseChats = Array.isArray(raw.chats)
    ? raw.chats.map((ch) => (ch.chatStyle ? ch : { ...ch, chatStyle: "brutal" as const }))
    : [];

  const mergedAiConfig: ClientAIConfig = { ...DEFAULT_AI_CONFIG, ...(raw.aiConfig || {}) };
  if (
    mergedAiConfig.llmModel === "llama-3.3-70b-versatile" ||
    mergedAiConfig.llmModel === "deepseek/deepseek-chat-v3-0324:free" ||
    mergedAiConfig.llmModel === "nousresearch/hermes-3-llama-3.1-405b:free" ||
    mergedAiConfig.llmModel === "mistralai/mistral-small-3.1-24b-instruct:free"
  ) {
    mergedAiConfig.llmModel = mergedAiConfig.llmBaseUrl.includes("openrouter.ai")
      ? "z-ai/glm-5.3:free"
      : "qwen/qwen3.8-27b";
  }

  return {
    ...createEmptyWorkspace(),
    ...raw,
    version: 4,
    presetsInitialized: true,
    characters: baseChars,
    chats: baseChats,
    wallpapers: baseWps,
    aiConfig: mergedAiConfig,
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
    if (raw.presetsInitialized !== true || (raw.version ?? 0) < 4) {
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
    chatStyle: "brutal",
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
      // Preserve animated GIFs and SVGs untouched (canvas would flatten GIF animation into a static frame)
      if (
        !file.type.startsWith("image/") ||
        file.type === "image/gif" ||
        file.name.toLowerCase().endsWith(".gif") ||
        file.type === "image/svg+xml" ||
        file.size < 120_000
      ) {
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
