import crypto from "node:crypto";
import { PrismaClient } from "@prisma/client";

const isServerless = Boolean(
  process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.VERCEL
);

function resolveDatabaseUrl(): string | undefined {
  const configured = process.env.DATABASE_URL?.trim();
  if (isServerless) {
    // Netlify/Lambda deployment bundle (/var/task) is read-only; /tmp is writable
    if (!configured || configured.startsWith("file:./") || configured.startsWith("file:../")) {
      return "file:/tmp/bound-throne.db";
    }
  }
  return configured;
}

const resolvedUrl = resolveDatabaseUrl();

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  dbReadyPromise: Promise<void> | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    ...(resolvedUrl ? { datasources: { db: { url: resolvedUrl } } } : {}),
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

const INIT_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS "personas" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT '',
    "bio" TEXT NOT NULL DEFAULT '',
    "avatarUrl" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS "wallpapers" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "isPreset" BOOLEAN NOT NULL DEFAULT false,
    "category" TEXT NOT NULL DEFAULT 'City',
    "defaultBlur" INTEGER NOT NULL DEFAULT 3,
    "defaultDim" INTEGER NOT NULL DEFAULT 52,
    "defaultVignette" INTEGER NOT NULL DEFAULT 66,
    "characterId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS "characters" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "epithet" TEXT NOT NULL DEFAULT '',
    "avatarUrl" TEXT,
    "lore" TEXT NOT NULL DEFAULT '',
    "physiqueNotes" TEXT NOT NULL DEFAULT '',
    "archetype" TEXT NOT NULL DEFAULT 'Ruthless Executive',
    "tags" TEXT NOT NULL DEFAULT '[]',
    "greeting" TEXT NOT NULL DEFAULT '',
    "exampleDialogues" TEXT NOT NULL DEFAULT '[]',
    "temperature" REAL NOT NULL DEFAULT 0.85,
    "verbosity" REAL NOT NULL DEFAULT 0.65,
    "toneControls" TEXT NOT NULL DEFAULT '{"psychologicalTension":75,"visceralCombat":65,"dialogueCadence":"sharp"}',
    "memorySummary" TEXT NOT NULL DEFAULT '',
    "defaultWallpaperId" TEXT,
    "forkedFromId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "characters_defaultWallpaperId_fkey" FOREIGN KEY ("defaultWallpaperId") REFERENCES "wallpapers" ("id") ON DELETE SET NULL ON UPDATE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS "character_visual_anchors" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "characterId" TEXT NOT NULL,
    "stylePrompt" TEXT NOT NULL DEFAULT 'photorealistic 35mm cinema photography, modern 2026 setting',
    "physicalTraits" TEXT NOT NULL DEFAULT '',
    "wardrobe" TEXT NOT NULL DEFAULT '',
    "lightingPalette" TEXT NOT NULL DEFAULT 'moody modern ambient lighting',
    "negativePrompt" TEXT NOT NULL DEFAULT 'cartoon, anime, illustration, watermark',
    "referenceImageUrl" TEXT,
    "seed" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "character_visual_anchors_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "characters" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS "chats" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "characterId" TEXT NOT NULL,
    "personaId" TEXT,
    "title" TEXT NOT NULL DEFAULT 'New Chat',
    "wallpaperOverrideId" TEXT,
    "wallpaperSettings" TEXT NOT NULL DEFAULT '{"blur":3,"dim":52,"vignette":66}',
    "memorySummaryOverride" TEXT,
    "parentChatId" TEXT,
    "branchedFromMessageId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "chats_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "characters" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "chats_personaId_fkey" FOREIGN KEY ("personaId") REFERENCES "personas" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "chats_wallpaperOverrideId_fkey" FOREIGN KEY ("wallpaperOverrideId") REFERENCES "wallpapers" ("id") ON DELETE SET NULL ON UPDATE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS "messages" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "chatId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "alternatives" TEXT NOT NULL DEFAULT '[]',
    "activeIndex" INTEGER NOT NULL DEFAULT 0,
    "isPinned" BOOLEAN NOT NULL DEFAULT false,
    "orderIndex" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "messages_chatId_fkey" FOREIGN KEY ("chatId") REFERENCES "chats" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS "memories" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "characterId" TEXT NOT NULL,
    "chatId" TEXT,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'lore',
    "keywords" TEXT NOT NULL DEFAULT '[]',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "memories_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "characters" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "memories_chatId_fkey" FOREIGN KEY ("chatId") REFERENCES "chats" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS "generated_images" (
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
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "character_visual_anchors_characterId_key" ON "character_visual_anchors"("characterId")`,
  `CREATE INDEX IF NOT EXISTS "chats_characterId_idx" ON "chats"("characterId")`,
  `CREATE INDEX IF NOT EXISTS "chats_updatedAt_idx" ON "chats"("updatedAt")`,
  `CREATE INDEX IF NOT EXISTS "messages_chatId_orderIndex_idx" ON "messages"("chatId", "orderIndex")`,
  `CREATE INDEX IF NOT EXISTS "memories_characterId_idx" ON "memories"("characterId")`,
  `CREATE INDEX IF NOT EXISTS "memories_chatId_idx" ON "memories"("chatId")`,
  `CREATE INDEX IF NOT EXISTS "generated_images_characterId_createdAt_idx" ON "generated_images"("characterId", "createdAt")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "generated_images_characterId_sceneHash_key" ON "generated_images"("characterId", "sceneHash")`,
];

async function bootstrapDatabase(): Promise<void> {
  // Always ensure tables exist (critical on serverless /tmp cold starts)
  for (const sql of INIT_STATEMENTS) {
    await prisma.$executeRawUnsafe(sql);
  }

  const charCount = await prisma.character.count();
  if (charCount > 0) return;

  // Auto-seed default modern 2026 workspace when DB is fresh
  const persona = await prisma.persona.create({
    data: {
      name: "Alex Rivera",
      title: "Independent Strategist",
      bio: "Ambitious, sharp, and used to navigating high-pressure rooms without backing down.",
      isDefault: true,
    },
  });

  const presets = [
    { id: "preset-penthouse-night", name: "Midnight Penthouse", url: "/presets/penthouse-night.jpg", category: "City", defaultBlur: 3, defaultDim: 52, defaultVignette: 65 },
    { id: "preset-midnight-gym", name: "Underground Boxing Gym", url: "/presets/midnight-gym.jpg", category: "Gym", defaultBlur: 3, defaultDim: 54, defaultVignette: 68 },
    { id: "preset-rainy-street", name: "Downtown Rain 2 AM", url: "/presets/rainy-street.jpg", category: "Street", defaultBlur: 4, defaultDim: 50, defaultVignette: 70 },
    { id: "preset-private-lounge", name: "Private Executive Lounge", url: "/presets/private-lounge.jpg", category: "Interior", defaultBlur: 3, defaultDim: 56, defaultVignette: 66 },
    { id: "preset-kowsalya-gym", name: "Kowsalya — Coimbatore Gym", url: "/presets/kowsalya/kowsalya-2.png", category: "Character", defaultBlur: 2, defaultDim: 48, defaultVignette: 62 },
  ];

  for (const wp of presets) {
    await prisma.wallpaper.upsert({
      where: { id: wp.id },
      update: {},
      create: { ...wp, isPreset: true },
    });
  }

  const kowsalya = await prisma.character.create({
    data: {
      id: "char-kowsalya-reign-of-fear",
      name: "Kowsalya",
      epithet: "Reign of Fear • Postgraduate & Fighter, Coimbatore",
      avatarUrl: "/presets/kowsalya/kowsalya-1.png",
      archetype: "Dominant Fighter",
      tags: JSON.stringify(["Coimbatore", "Physical Dominance", "Karate & Gymnastics", "Psychological Tension", "Tanglish / English", "Modern 2026"]),
      lore: "Kowsalya, 24, is a striking postgraduate student in Coimbatore whose calm beauty hides an intimidating aura of physical dominance honed through years of gym training, gymnastics, and black-belt karate. She blends fluid gymnastic agility, sharp karate strikes, and street-fighting control, mixing sharp modern English with confident Tamil-English (Tanglish) taunts.",
      physiqueNotes: "24-year-old South Indian woman, naturally toned athletic physique with sharp bicep peaks, capped defined deltoids, powerful thighs, and calm commanding posture.",
      greeting: "*The gym speakers hum low in the background as Kowsalya lowers her dumbbell and catches you staring from across the mat. She doesn't look away—just casually shifts her shoulder with a slow, knowing smirk.*\n\n\"Enna, still standing there?\" *she says, voice calm with an unmistakable edge.* \"Everyone talks big until they're actually in front of me. Step onto the mat—let's see if you can hold your nerve for even one minute.\"",
      exampleDialogues: JSON.stringify([
        { user: "I didn't mean to bump into you, sorry.", assistant: "*Kowsalya turns slowly, gaze steady.* \"Kannu theriyalayaa?\" *Her voice stays calm.* \"Watch where you're going next time—I'm not always this patient.\"" },
      ]),
      temperature: 0.85,
      verbosity: 0.7,
      toneControls: JSON.stringify({ psychologicalTension: 92, visceralCombat: 94, dialogueCadence: "sharp" }),
      memorySummary: "Kowsalya is a 24-year-old postgraduate student in Coimbatore known for her sculpted gym physique, black-belt karate, gymnastics, and calm dominance.",
      defaultWallpaperId: "preset-kowsalya-gym",
      visualAnchor: {
        create: {
          stylePrompt: "photorealistic 35mm cinema photography, modern 2026 Coimbatore gym setting, natural skin texture",
          physicalTraits: "24-year-old striking South Indian woman, dark hair, confident smirk, sculpted toned arms",
          wardrobe: "fitted peach t-shirt or dark athletic gym wear",
          lightingPalette: "modern gym ambient lighting, warm highlights",
          negativePrompt: "medieval, fantasy, cartoon, anime, illustration, watermark",
        },
      },
      generatedImages: {
        create: [
          { sceneHash: "kowsalya-official-1", scenePrompt: "Kowsalya standing in gym, smiling confidently while flexing right bicep", imageUrl: "/presets/kowsalya/kowsalya-1.png", provider: "gemini-official", status: "completed" },
          { sceneHash: "kowsalya-official-2", scenePrompt: "Kowsalya flexing casually with a cold, confident smile", imageUrl: "/presets/kowsalya/kowsalya-2.png", provider: "gemini-official", status: "completed" },
          { sceneHash: "kowsalya-official-3", scenePrompt: "Kowsalya in athletic attire standing dominant in the gym", imageUrl: "/presets/kowsalya/kowsalya-3.png", provider: "gemini-official", status: "completed" },
        ],
      },
    },
  });

  await prisma.character.create({
    data: {
      id: "char-marcus-cole",
      name: "Marcus Cole",
      epithet: "Private Equity Director • Manhattan",
      avatarUrl: "/presets/marcus.jpg",
      archetype: "Ruthless Executive",
      tags: JSON.stringify(["Psychological Tension", "Power Dynamics", "Modern 2026", "High Stakes"]),
      lore: "Marcus built a billion-dollar private fund by reading people faster than they can lie. He hates excuses, never raises his voice, and tests everyone who walks into his 42nd-floor office with cold, quiet pressure.",
      physiqueNotes: "Mid-30s, sharp jawline, light stubble, tailored dark wool overcoat over a black turtleneck.",
      greeting: "*Rain streaks down the 42nd-floor glass behind him. Marcus turns his phone face-down on the desk and looks at you.*\n\n\"You're six minutes late,\" *he says, voice completely flat.* \"Close the door. Tell me straight—do you actually have something worth my time tonight?\"",
      temperature: 0.85,
      verbosity: 0.65,
      toneControls: JSON.stringify({ psychologicalTension: 90, visceralCombat: 45, dialogueCadence: "sharp" }),
      memorySummary: "Marcus runs a high-stakes private fund in Manhattan and tests people through quiet psychological pressure.",
      defaultWallpaperId: "preset-penthouse-night",
      visualAnchor: {
        create: {
          stylePrompt: "photorealistic 35mm cinema photography, modern 2026 Manhattan penthouse at night",
          physicalTraits: "mid-30s man, dark hair, subtle stubble, composed intense gaze",
          wardrobe: "dark tailored overcoat, black turtleneck",
          lightingPalette: "moody penthouse shadows, warm desk lamp glow",
          negativePrompt: "medieval, fantasy, cartoon, anime, watermark",
        },
      },
    },
  });

  await prisma.character.create({
    data: {
      id: "char-elena-vance",
      name: "Elena Vance",
      epithet: "Head MMA Coach • Southside Gym",
      avatarUrl: "/presets/elena.jpg",
      archetype: "Tough MMA Coach",
      tags: JSON.stringify(["Physical Intensity", "No Excuses", "Modern 2026", "Sparring"]),
      lore: "A former pro middleweight contender who runs an invite-only basement gym after midnight. Elena respects grit and hates arrogance.",
      physiqueNotes: "Late 20s, lean athletic build, dark hair tied back, charcoal training tank and worn black hand wraps.",
      greeting: "*Elena finishes tightening the wrap around her knuckles and tosses a spare pair of 16oz gloves onto the mat.*\n\n\"Gym's empty. Clock's set for five-minute rounds. Lace up—or walk back up the stairs right now.\"",
      temperature: 0.82,
      verbosity: 0.6,
      toneControls: JSON.stringify({ psychologicalTension: 72, visceralCombat: 92, dialogueCadence: "brutal" }),
      memorySummary: "Elena coaches out of an underground boxing gym at night with zero tolerance for ego.",
      defaultWallpaperId: "preset-midnight-gym",
      visualAnchor: {
        create: {
          stylePrompt: "photorealistic 35mm candid cinema photography, dimly lit modern concrete boxing gym",
          physicalTraits: "late-20s athletic woman, dark hair tied back, intense gaze",
          wardrobe: "charcoal training tank top, black hand wraps",
          lightingPalette: "warm overhead spotlight, deep concrete shadows",
          negativePrompt: "medieval, fantasy, cartoon, anime, watermark",
        },
      },
    },
  });

  await prisma.chat.create({
    data: {
      characterId: kowsalya.id,
      personaId: persona.id,
      title: "Coimbatore Gym — First Encounter",
      wallpaperOverrideId: "preset-kowsalya-gym",
      wallpaperSettings: JSON.stringify({ blur: 2, dim: 48, vignette: 62 }),
      messages: {
        create: [
          {
            role: "assistant",
            orderIndex: 0,
            activeIndex: 0,
            alternatives: JSON.stringify([
              {
                id: crypto.randomUUID(),
                content: kowsalya.greeting,
                createdAt: new Date().toISOString(),
                model: "seed",
              },
            ]),
          },
        ],
      },
    },
  });
}

export async function ensureDatabaseReady(): Promise<void> {
  if (!globalForPrisma.dbReadyPromise) {
    globalForPrisma.dbReadyPromise = bootstrapDatabase().catch((err) => {
      globalForPrisma.dbReadyPromise = undefined;
      throw err;
    });
  }
  await globalForPrisma.dbReadyPromise;
}
