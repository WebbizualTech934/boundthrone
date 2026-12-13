import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { serializeChat, serializeMemory } from "@/lib/serializers";

const patchChatSchema = z.object({
  title: z.string().min(1).max(160).optional(),
  personaId: z.string().nullable().optional(),
  wallpaperOverrideId: z.string().nullable().optional(),
  wallpaperSettings: z
    .object({
      blur: z.number().min(0).max(24),
      dim: z.number().min(0).max(95),
      vignette: z.number().min(0).max(100),
    })
    .optional(),
  memorySummaryOverride: z.string().nullable().optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const chat = await prisma.chat.findUnique({
    where: { id },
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

  if (!chat) {
    return NextResponse.json({ error: "Chat not found" }, { status: 404 });
  }

  const memories = await prisma.memory.findMany({
    where: {
      characterId: chat.characterId,
      OR: [{ chatId: null }, { chatId: chat.id }],
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    chat: serializeChat(chat),
    memories: memories.map(serializeMemory),
  });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  try {
    const body = await req.json();
    const data = patchChatSchema.parse(body);

    const updated = await prisma.chat.update({
      where: { id },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.personaId !== undefined ? { personaId: data.personaId } : {}),
        ...(data.wallpaperOverrideId !== undefined
          ? { wallpaperOverrideId: data.wallpaperOverrideId }
          : {}),
        ...(data.wallpaperSettings !== undefined
          ? { wallpaperSettings: JSON.stringify(data.wallpaperSettings) }
          : {}),
        ...(data.memorySummaryOverride !== undefined
          ? { memorySummaryOverride: data.memorySummaryOverride }
          : {}),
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

    return NextResponse.json({ chat: serializeChat(updated) });
  } catch {
    return NextResponse.json({ error: "Failed to update chat" }, { status: 400 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  try {
    await prisma.chat.delete({ where: { id } });
    return NextResponse.json({ deleted: true, id });
  } catch {
    return NextResponse.json({ error: "Chat not found" }, { status: 404 });
  }
}

