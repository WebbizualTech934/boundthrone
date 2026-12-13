import {
  DEFAULT_TONE_CONTROLS,
  DEFAULT_WALLPAPER_SETTINGS,
  ExampleDialogue,
  MessageAlternative,
  SerializedCharacter,
  SerializedChat,
  SerializedGeneratedImage,
  SerializedMemory,
  SerializedMessage,
  SerializedPersona,
  SerializedWallpaper,
  ToneControls,
  WallpaperSettings,
  safeJsonParse,
} from "./types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function serializePersona(p: any): SerializedPersona {
  return {
    id: p.id,
    name: p.name,
    title: p.title,
    bio: p.bio,
    avatarUrl: p.avatarUrl,
    isDefault: p.isDefault,
    createdAt: p.createdAt instanceof Date ? p.createdAt.toISOString() : p.createdAt,
    updatedAt: p.updatedAt instanceof Date ? p.updatedAt.toISOString() : p.updatedAt,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function serializeCharacter(c: any): SerializedCharacter {
  return {
    id: c.id,
    name: c.name,
    epithet: c.epithet,
    avatarUrl: c.avatarUrl,
    lore: c.lore,
    physiqueNotes: c.physiqueNotes,
    archetype: c.archetype,
    tags: safeJsonParse<string[]>(c.tags, []),
    greeting: c.greeting,
    exampleDialogues: safeJsonParse<ExampleDialogue[]>(c.exampleDialogues, []),
    temperature: c.temperature,
    verbosity: c.verbosity,
    toneControls: {
      ...DEFAULT_TONE_CONTROLS,
      ...safeJsonParse<Partial<ToneControls>>(c.toneControls, {}),
    },
    memorySummary: c.memorySummary,
    defaultWallpaperId: c.defaultWallpaperId,
    forkedFromId: c.forkedFromId,
    createdAt: c.createdAt instanceof Date ? c.createdAt.toISOString() : c.createdAt,
    updatedAt: c.updatedAt instanceof Date ? c.updatedAt.toISOString() : c.updatedAt,
    visualAnchor: c.visualAnchor
      ? {
          id: c.visualAnchor.id,
          characterId: c.visualAnchor.characterId,
          stylePrompt: c.visualAnchor.stylePrompt,
          physicalTraits: c.visualAnchor.physicalTraits,
          wardrobe: c.visualAnchor.wardrobe,
          lightingPalette: c.visualAnchor.lightingPalette,
          negativePrompt: c.visualAnchor.negativePrompt,
          referenceImageUrl: c.visualAnchor.referenceImageUrl,
          seed: c.visualAnchor.seed,
        }
      : null,
    _count: c._count,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function serializeGeneratedImage(img: any): SerializedGeneratedImage {
  return {
    id: img.id,
    characterId: img.characterId,
    chatId: img.chatId,
    messageId: img.messageId,
    scenePrompt: img.scenePrompt,
    sceneHash: img.sceneHash,
    imageUrl: img.imageUrl,
    priorImageId: img.priorImageId,
    provider: img.provider,
    status: img.status,
    createdAt: img.createdAt instanceof Date ? img.createdAt.toISOString() : img.createdAt,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function serializeMessage(m: any): SerializedMessage {
  return {
    id: m.id,
    chatId: m.chatId,
    role: m.role as "user" | "assistant" | "system",
    alternatives: safeJsonParse<MessageAlternative[]>(m.alternatives, []),
    activeIndex: m.activeIndex,
    isPinned: m.isPinned,
    orderIndex: m.orderIndex,
    createdAt: m.createdAt instanceof Date ? m.createdAt.toISOString() : m.createdAt,
    generatedImages: m.generatedImages
      ? m.generatedImages.map(serializeGeneratedImage)
      : undefined,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function serializeWallpaper(w: any): SerializedWallpaper {
  return {
    id: w.id,
    name: w.name,
    url: w.url,
    isPreset: w.isPreset,
    category: w.category,
    defaultBlur: w.defaultBlur,
    defaultDim: w.defaultDim,
    defaultVignette: w.defaultVignette,
    characterId: w.characterId,
    createdAt: w.createdAt instanceof Date ? w.createdAt.toISOString() : w.createdAt,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function serializeMemory(m: any): SerializedMemory {
  return {
    id: m.id,
    characterId: m.characterId,
    chatId: m.chatId,
    title: m.title,
    content: m.content,
    category: m.category,
    keywords: safeJsonParse<string[]>(m.keywords, []),
    isActive: m.isActive,
    createdAt: m.createdAt instanceof Date ? m.createdAt.toISOString() : m.createdAt,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function serializeChat(chat: any): SerializedChat {
  return {
    id: chat.id,
    characterId: chat.characterId,
    personaId: chat.personaId,
    title: chat.title,
    wallpaperOverrideId: chat.wallpaperOverrideId,
    wallpaperSettings: {
      ...DEFAULT_WALLPAPER_SETTINGS,
      ...safeJsonParse<Partial<WallpaperSettings>>(chat.wallpaperSettings, {}),
    },
    memorySummaryOverride: chat.memorySummaryOverride,
    parentChatId: chat.parentChatId,
    branchedFromMessageId: chat.branchedFromMessageId,
    createdAt: chat.createdAt instanceof Date ? chat.createdAt.toISOString() : chat.createdAt,
    updatedAt: chat.updatedAt instanceof Date ? chat.updatedAt.toISOString() : chat.updatedAt,
    character: chat.character ? serializeCharacter(chat.character) : undefined,
    persona: chat.persona ? serializePersona(chat.persona) : null,
    wallpaperOverride: chat.wallpaperOverride
      ? serializeWallpaper(chat.wallpaperOverride)
      : null,
    messages: chat.messages ? chat.messages.map(serializeMessage) : undefined,
    _count: chat._count,
  };
}

