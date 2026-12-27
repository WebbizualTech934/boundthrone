export type RoleplayLanguage = "english" | "tanglish";

export type ChatStyle = "short" | "natural" | "detailed" | "brutal";

export const CHAT_STYLE_META: Record<
  ChatStyle,
  { label: string; shortLabel: string; description: string }
> = {
  short: {
    label: "Raw Short",
    shortLabel: "Short",
    description: "1-3 punchy lines, blunt real-time replies, zero fluff.",
  },
  natural: {
    label: "Natural (C.AI)",
    shortLabel: "Natural",
    description: "Dynamic rhythm—snappy 1-liners or tense beats as the moment demands.",
  },
  detailed: {
    label: "Detailed Scene",
    shortLabel: "Detailed",
    description: "Gritty 2-3 paragraph scenes with physical weight and atmosphere.",
  },
  brutal: {
    label: "Brutal / Raw",
    shortLabel: "Brutal",
    description: "Unflinching, cold, high-friction dominance with zero softening.",
  },
};

export interface ToneControls {
  psychologicalTension: number; // 0-100
  visceralCombat: number; // 0-100
  dialogueCadence: "archaic" | "sharp" | "poetic" | "brutal";
}

export interface ExampleDialogue {
  user: string;
  assistant: string;
}

export interface AppearanceDetails {
  biceps: string;
  thighs: string;
  calves: string;
  skinTone: string;
  dress: string;
  location: string;
  hairstyle: string;
  wallpaperScenario: string;
}

export interface RatedModule {
  text: string;
  rating: number; // 1-10
}

export interface RoleplayModules {
  fightingStyle: RatedModule;
  verbalHumiliation: RatedModule;
  signatureMoves: RatedModule;
  humiliationMethods: RatedModule;
  worshipMethods: RatedModule;
}

export const DEFAULT_APPEARANCE_DETAILS: AppearanceDetails = {
  biceps: "",
  thighs: "",
  calves: "",
  skinTone: "",
  dress: "",
  location: "",
  hairstyle: "",
  wallpaperScenario: "",
};

export const DEFAULT_ROLEPLAY_MODULES: RoleplayModules = {
  fightingStyle: { text: "", rating: 9 },
  verbalHumiliation: { text: "", rating: 9 },
  signatureMoves: { text: "", rating: 9 },
  humiliationMethods: { text: "", rating: 8 },
  worshipMethods: { text: "", rating: 8 },
};

export interface WallpaperSettings {
  blur: number; // 0-24 px
  dim: number; // 0-90 %
  vignette: number; // 0-100 %
}

export interface MessageAlternative {
  id: string;
  content: string;
  createdAt: string;
  model?: string;
  blocked?: boolean;
  refusalReason?: string;
  scenePrompt?: string;
}

export const DEFAULT_TONE_CONTROLS: ToneControls = {
  psychologicalTension: 88,
  visceralCombat: 82,
  dialogueCadence: "brutal",
};

export const DEFAULT_WALLPAPER_SETTINGS: WallpaperSettings = {
  blur: 4,
  dim: 55,
  vignette: 70,
};

export function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function extractScenePrompts(content: string): string[] {
  const regex = /\[scene:\s*([^\]]+)\]/gi;
  const matches: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(content)) !== null) {
    const prompt = match[1].trim();
    if (prompt) matches.push(prompt);
  }
  return matches;
}

export interface SerializedVisualAnchor {
  id: string;
  characterId: string;
  stylePrompt: string;
  physicalTraits: string;
  wardrobe: string;
  lightingPalette: string;
  negativePrompt: string;
  referenceImageUrl: string | null;
  seed: number | null;
}

export interface SerializedCharacter {
  id: string;
  name: string;
  epithet: string;
  avatarUrl: string | null;
  lore: string;
  physiqueNotes: string;
  archetype: string;
  tags: string[];
  greeting: string;
  exampleDialogues: ExampleDialogue[];
  temperature: number;
  verbosity: number;
  toneControls: ToneControls;
  memorySummary: string;
  defaultWallpaperId: string | null;
  wallpaperUrl?: string | null;
  language?: RoleplayLanguage;
  appearanceDetails?: AppearanceDetails;
  shortDescription?: string;
  longDescription?: string;
  roleplayModules?: RoleplayModules;
  forkedFromId: string | null;
  createdAt: string;
  updatedAt: string;
  visualAnchor?: SerializedVisualAnchor | null;
  _count?: {
    chats?: number;
    generatedImages?: number;
    memories?: number;
  };
}

export interface SerializedPersona {
  id: string;
  name: string;
  title: string;
  bio: string;
  avatarUrl: string | null;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SerializedMessage {
  id: string;
  chatId: string;
  role: "user" | "assistant" | "system";
  alternatives: MessageAlternative[];
  activeIndex: number;
  isPinned: boolean;
  orderIndex: number;
  createdAt: string;
  generatedImages?: SerializedGeneratedImage[];
}

export interface SerializedWallpaper {
  id: string;
  name: string;
  url: string;
  isPreset: boolean;
  category: string;
  defaultBlur: number;
  defaultDim: number;
  defaultVignette: number;
  characterId: string | null;
  createdAt: string;
}

export interface SerializedGeneratedImage {
  id: string;
  characterId: string;
  chatId: string | null;
  messageId: string | null;
  scenePrompt: string;
  sceneHash: string;
  imageUrl: string;
  priorImageId: string | null;
  provider: string;
  status: string;
  createdAt: string;
}

export interface SerializedMemory {
  id: string;
  characterId: string;
  chatId: string | null;
  title: string;
  content: string;
  category: "lore" | "event" | "relationship" | "pinned";
  keywords: string[];
  isActive: boolean;
  createdAt: string;
}

export interface SerializedChat {
  id: string;
  characterId: string;
  personaId: string | null;
  title: string;
  wallpaperOverrideId: string | null;
  wallpaperSettings: WallpaperSettings;
  showWallpaper?: boolean;
  chatStyle?: ChatStyle;
  memorySummaryOverride: string | null;
  parentChatId: string | null;
  branchedFromMessageId: string | null;
  createdAt: string;
  updatedAt: string;
  character?: SerializedCharacter;
  persona?: SerializedPersona | null;
  wallpaperOverride?: SerializedWallpaper | null;
  messages?: SerializedMessage[];
  _count?: {
    messages?: number;
  };
}

