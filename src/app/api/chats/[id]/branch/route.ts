import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { serializeChat } from "@/lib/serializers";

const branchSchema = z.object({
  messageId: z.string().min(1),
  title: z.string().max(160).optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: chatId } = await context.params;
  try {
    const body = branchSchema.parse(await req.json());
    const sourceChat = await prisma.chat.findUnique({
      where: { id: chatId },
      include: {
        messages: { orderBy: { orderIndex: "asc" } },
        memories: true,
      },
    });

    if (!sourceChat) {
      return NextResponse.json({ error: "Chat not found" }, { status: 404 });
    }

    const cutIndex = sourceChat.messages.findIndex((m) => m.id === body.messageId);
    if (cutIndex === -1) {
      return NextResponse.json({ error: "Message not found in chat" }, { status: 404 });
    }

    const keptMessages = sourceChat.messages.slice(0, cutIndex + 1);

    const branched = await prisma.chat.create({
      data: {
        characterId: sourceChat.characterId,
        personaId: sourceChat.personaId,
        title: body.title?.trim() || `${sourceChat.title} (Branch)`,
        wallpaperOverrideId: sourceChat.wallpaperOverrideId,
        wallpaperSettings: sourceChat.wallpaperSettings,
        memorySummaryOverride: sourceChat.memorySummaryOverride,
        parentChatId: sourceChat.id,
        branchedFromMessageId: body.messageId,
        messages: {
          create: keptMessages.map((m, idx) => ({
            role: m.role,
            alternatives: m.alternatives,
            activeIndex: m.activeIndex,
            isPinned: m.isPinned,
            orderIndex: idx,
          })),
        },
        memories: sourceChat.memories.length
          ? {
              create: sourceChat.memories.map((mem) => ({
                characterId: mem.characterId,
                title: mem.title,
                content: mem.content,
                category: mem.category,
                keywords: mem.keywords,
                isActive: mem.isActive,
              })),
            }
          : undefined,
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

    return NextResponse.json({ chat: serializeChat(branched) }, { status: 201 });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid branch request", details: err.flatten() }, { status: 400 });
    }
    return NextResponse.json({ error: "Failed to branch chat" }, { status: 500 });
  }
}

