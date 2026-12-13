import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { serializeChat } from "@/lib/serializers";

const rewindSchema = z.object({
  messageId: z.string().min(1),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: chatId } = await context.params;
  try {
    const { messageId } = rewindSchema.parse(await req.json());
    const target = await prisma.message.findFirst({
      where: { id: messageId, chatId },
    });

    if (!target) {
      return NextResponse.json({ error: "Message not found in chat" }, { status: 404 });
    }

    await prisma.message.deleteMany({
      where: {
        chatId,
        orderIndex: { gt: target.orderIndex },
      },
    });

    const updated = await prisma.chat.update({
      where: { id: chatId },
      data: { updatedAt: new Date() },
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
    return NextResponse.json({ error: "Failed to rewind chat" }, { status: 400 });
  }
}
