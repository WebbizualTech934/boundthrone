import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ensureDatabaseReady, prisma } from "@/lib/db";
import { serializeChat } from "@/lib/serializers";
import { DEFAULT_WALLPAPER_SETTINGS } from "@/lib/types";

const createChatSchema = z.object({
  characterId: z.string().min(1),
  personaId: z.string().nullable().optional(),
  title: z.string().max(160).optional(),
});

export async function GET(req: Request) {
  await ensureDatabaseReady();
  const { searchParams } = new URL(req.url);
  const characterId = searchParams.get("characterId");

  const chats = await prisma.chat.findMany({
    where: characterId ? { characterId } : undefined,
    orderBy: { updatedAt: "desc" },
    include: {
      character: { include: { visualAnchor: true } },
      persona: true,
      wallpaperOverride: true,
      _count: { select: { messages: true } },
    },
  });

  return NextResponse.json({ chats: chats.map(serializeChat) });
}

export async function POST(req: Request) {
  try {
    await ensureDatabaseReady();
    const body = await req.json();
    const data = createChatSchema.parse(body);

    const character = await prisma.character.findUnique({
      where: { id: data.characterId },
      include: { defaultWallpaper: true },
    });
    if (!character) {
      return NextResponse.json({ error: "Character not found" }, { status: 404 });
    }

    let personaId = data.personaId ?? null;
    if (!personaId) {
      const defaultPersona = await prisma.persona.findFirst({
        where: { isDefault: true },
      });
      personaId = defaultPersona?.id ?? null;
    }

    const wpSettings = character.defaultWallpaper
      ? {
          blur: character.defaultWallpaper.defaultBlur,
          dim: character.defaultWallpaper.defaultDim,
          vignette: character.defaultWallpaper.defaultVignette,
        }
      : DEFAULT_WALLPAPER_SETTINGS;

    const initialMessages = character.greeting.trim()
      ? [
          {
            role: "assistant",
            orderIndex: 0,
            activeIndex: 0,
            alternatives: JSON.stringify([
              {
                id: crypto.randomUUID(),
                content: character.greeting,
                createdAt: new Date().toISOString(),
                model: "greeting",
              },
            ]),
          },
        ]
      : [];

    const created = await prisma.chat.create({
      data: {
        characterId: character.id,
        personaId,
        title: data.title?.trim() || `Chronicle with ${character.name}`,
        wallpaperSettings: JSON.stringify(wpSettings),
        messages: initialMessages.length ? { create: initialMessages } : undefined,
      },
      include: {
        character: { include: { visualAnchor: true } },
        persona: true,
        wallpaperOverride: true,
        messages: {
          orderBy: { orderIndex: "asc" },
          include: { generatedImages: { orderBy: { createdAt: "desc" } } },
        },
        _count: { select: { messages: true } },
      },
    });

    return NextResponse.json({ chat: serializeChat(created) }, { status: 201 });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid chat payload", details: err.flatten() }, { status: 400 });
    }
    return NextResponse.json({ error: "Failed to create chat" }, { status: 500 });
  }
}

