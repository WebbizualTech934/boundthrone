import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  serializeCharacter,
  serializeChat,
  serializeMemory,
  serializePersona,
  serializeWallpaper,
} from "@/lib/serializers";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const chatId = searchParams.get("chatId");

  if (chatId) {
    const chat = await prisma.chat.findUnique({
      where: { id: chatId },
      include: {
        character: { include: { visualAnchor: true } },
        persona: true,
        wallpaperOverride: true,
        messages: { orderBy: { orderIndex: "asc" } },
      },
    });
    if (!chat) {
      return NextResponse.json({ error: "Chat not found" }, { status: 404 });
    }
    return NextResponse.json({
      schemaVersion: "1.0",
      exportedAt: new Date().toISOString(),
      scope: "chat",
      chat: serializeChat(chat),
    });
  }

  const [personas, characters, chats, memories, wallpapers] = await Promise.all([
    prisma.persona.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.character.findMany({
      include: { visualAnchor: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.chat.findMany({
      include: { messages: { orderBy: { orderIndex: "asc" } } },
      orderBy: { createdAt: "asc" },
    }),
    prisma.memory.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.wallpaper.findMany({ orderBy: { createdAt: "asc" } }),
  ]);

  return NextResponse.json({
    schemaVersion: "1.0",
    exportedAt: new Date().toISOString(),
    scope: "workspace",
    personas: personas.map(serializePersona),
    characters: characters.map(serializeCharacter),
    chats: chats.map(serializeChat),
    memories: memories.map(serializeMemory),
    wallpapers: wallpapers.map(serializeWallpaper),
  });
}

export async function POST(req: Request) {
  try {
    const payload = await req.json();
    let importedCharacters = 0;
    let importedChats = 0;

    if (Array.isArray(payload.characters)) {
      for (const c of payload.characters) {
        if (!c?.name) continue;
        await prisma.character.upsert({
          where: { id: c.id || `import-${crypto.randomUUID()}` },
          update: {},
          create: {
            id: c.id || undefined,
            name: c.name,
            epithet: c.epithet || "",
            avatarUrl: c.avatarUrl ?? null,
            lore: c.lore || "",
            physiqueNotes: c.physiqueNotes || "",
            archetype: c.archetype || "Dark Sovereign",
            tags: JSON.stringify(Array.isArray(c.tags) ? c.tags : []),
            greeting: c.greeting || "",
            exampleDialogues: JSON.stringify(
              Array.isArray(c.exampleDialogues) ? c.exampleDialogues : []
            ),
            temperature: typeof c.temperature === "number" ? c.temperature : 0.85,
            verbosity: typeof c.verbosity === "number" ? c.verbosity : 0.65,
            toneControls: JSON.stringify(
              c.toneControls || {
                psychologicalTension: 75,
                visceralCombat: 65,
                dialogueCadence: "archaic",
              }
            ),
            memorySummary: c.memorySummary || "",
            visualAnchor: c.visualAnchor
              ? {
                  create: {
                    stylePrompt: c.visualAnchor.stylePrompt || "",
                    physicalTraits: c.visualAnchor.physicalTraits || "",
                    wardrobe: c.visualAnchor.wardrobe || "",
                    lightingPalette: c.visualAnchor.lightingPalette || "",
                    negativePrompt: c.visualAnchor.negativePrompt || "",
                    referenceImageUrl: c.visualAnchor.referenceImageUrl ?? null,
                    seed: c.visualAnchor.seed ?? null,
                  },
                }
              : undefined,
          },
        });
        importedCharacters++;
      }
    }

    const chatsToImport = payload.chat
      ? [payload.chat]
      : Array.isArray(payload.chats)
      ? payload.chats
      : [];

    for (const chat of chatsToImport) {
      if (!chat?.characterId) continue;
      const charExists = await prisma.character.findUnique({
        where: { id: chat.characterId },
      });
      if (!charExists) continue;

      await prisma.chat.create({
        data: {
          characterId: chat.characterId,
          title: `${chat.title || "Imported Chronicle"} (Imported)`,
          wallpaperSettings: JSON.stringify(
            chat.wallpaperSettings || { blur: 4, dim: 55, vignette: 70 }
          ),
          memorySummaryOverride: chat.memorySummaryOverride ?? null,
          messages: Array.isArray(chat.messages)
            ? {
                create: chat.messages.map(
                  (
                    m: {
                      role?: string;
                      alternatives?: unknown[];
                      activeIndex?: number;
                      isPinned?: boolean;
                    },
                    idx: number
                  ) => ({
                    role: m.role || "user",
                    alternatives: JSON.stringify(
                      Array.isArray(m.alternatives) ? m.alternatives : []
                    ),
                    activeIndex: typeof m.activeIndex === "number" ? m.activeIndex : 0,
                    isPinned: Boolean(m.isPinned),
                    orderIndex: idx,
                  })
                ),
              }
            : undefined,
        },
      });
      importedChats++;
    }

    return NextResponse.json({
      imported: true,
      importedCharacters,
      importedChats,
    });
  } catch {
    return NextResponse.json({ error: "Invalid export JSON archive" }, { status: 400 });
  }
}

