-- CreateTable
CREATE TABLE "personas" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT '',
    "bio" TEXT NOT NULL DEFAULT '',
    "avatarUrl" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "characters" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "epithet" TEXT NOT NULL DEFAULT '',
    "avatarUrl" TEXT,
    "lore" TEXT NOT NULL DEFAULT '',
    "physiqueNotes" TEXT NOT NULL DEFAULT '',
    "archetype" TEXT NOT NULL DEFAULT 'Dark Sovereign',
    "tags" TEXT NOT NULL DEFAULT '[]',
    "greeting" TEXT NOT NULL DEFAULT '',
    "exampleDialogues" TEXT NOT NULL DEFAULT '[]',
    "temperature" REAL NOT NULL DEFAULT 0.85,
    "verbosity" REAL NOT NULL DEFAULT 0.65,
    "toneControls" TEXT NOT NULL DEFAULT '{"psychologicalTension":75,"visceralCombat":65,"dialogueCadence":"archaic"}',
    "memorySummary" TEXT NOT NULL DEFAULT '',
    "defaultWallpaperId" TEXT,
    "forkedFromId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "characters_defaultWallpaperId_fkey" FOREIGN KEY ("defaultWallpaperId") REFERENCES "wallpapers" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "character_visual_anchors" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "characterId" TEXT NOT NULL,
    "stylePrompt" TEXT NOT NULL DEFAULT 'dark fantasy oil painting, chiaroscuro lighting, gothic baroque atmosphere, intricate textures',
    "physicalTraits" TEXT NOT NULL DEFAULT '',
    "wardrobe" TEXT NOT NULL DEFAULT '',
    "lightingPalette" TEXT NOT NULL DEFAULT 'obsidian shadows, ember crimson rim light, tarnished gold highlights',
    "negativePrompt" TEXT NOT NULL DEFAULT 'cartoon, anime, bright daylight, cheerful, modern clothing, watermark, blurry',
    "referenceImageUrl" TEXT,
    "seed" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "character_visual_anchors_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "characters" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "chats" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "characterId" TEXT NOT NULL,
    "personaId" TEXT,
    "title" TEXT NOT NULL DEFAULT 'Untitled Chronicle',
    "wallpaperOverrideId" TEXT,
    "wallpaperSettings" TEXT NOT NULL DEFAULT '{"blur":4,"dim":55,"vignette":70}',
    "memorySummaryOverride" TEXT,
    "parentChatId" TEXT,
    "branchedFromMessageId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "chats_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "characters" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "chats_personaId_fkey" FOREIGN KEY ("personaId") REFERENCES "personas" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "chats_wallpaperOverrideId_fkey" FOREIGN KEY ("wallpaperOverrideId") REFERENCES "wallpapers" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "messages" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "chatId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "alternatives" TEXT NOT NULL DEFAULT '[]',
    "activeIndex" INTEGER NOT NULL DEFAULT 0,
    "isPinned" BOOLEAN NOT NULL DEFAULT false,
    "orderIndex" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "messages_chatId_fkey" FOREIGN KEY ("chatId") REFERENCES "chats" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "memories" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "characterId" TEXT NOT NULL,
    "chatId" TEXT,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'lore',
    "keywords" TEXT NOT NULL DEFAULT '[]',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "memories_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "characters" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "memories_chatId_fkey" FOREIGN KEY ("chatId") REFERENCES "chats" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "wallpapers" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "isPreset" BOOLEAN NOT NULL DEFAULT false,
    "category" TEXT NOT NULL DEFAULT 'Gothic',
    "defaultBlur" INTEGER NOT NULL DEFAULT 4,
    "defaultDim" INTEGER NOT NULL DEFAULT 55,
    "defaultVignette" INTEGER NOT NULL DEFAULT 70,
    "characterId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "wallpapers_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "characters" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "generated_images" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "characterId" TEXT NOT NULL,
    "chatId" TEXT,
    "messageId" TEXT,
    "scenePrompt" TEXT NOT NULL,
    "sceneHash" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "priorImageId" TEXT,
    "provider" TEXT NOT NULL DEFAULT 'mock',
    "status" TEXT NOT NULL DEFAULT 'completed',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "generated_images_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "characters" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "generated_images_chatId_fkey" FOREIGN KEY ("chatId") REFERENCES "chats" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "generated_images_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "messages" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "character_visual_anchors_characterId_key" ON "character_visual_anchors"("characterId");

-- CreateIndex
CREATE INDEX "chats_characterId_idx" ON "chats"("characterId");

-- CreateIndex
CREATE INDEX "chats_updatedAt_idx" ON "chats"("updatedAt");

-- CreateIndex
CREATE INDEX "messages_chatId_orderIndex_idx" ON "messages"("chatId", "orderIndex");

-- CreateIndex
CREATE INDEX "memories_characterId_idx" ON "memories"("characterId");

-- CreateIndex
CREATE INDEX "memories_chatId_idx" ON "memories"("chatId");

-- CreateIndex
CREATE INDEX "generated_images_characterId_createdAt_idx" ON "generated_images"("characterId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "generated_images_characterId_sceneHash_key" ON "generated_images"("characterId", "sceneHash");
