import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { serializeMessage } from "@/lib/serializers";
import { MessageAlternative, extractScenePrompts, safeJsonParse } from "@/lib/types";

const patchMessageSchema = z.object({
  content: z.string().min(1).optional(),
  isPinned: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  try {
    const body = patchMessageSchema.parse(await req.json());
    const message = await prisma.message.findUnique({
      where: { id },
      include: { chat: true },
    });

    if (!message) {
      return NextResponse.json({ error: "Message not found" }, { status: 404 });
    }

    const alternatives = safeJsonParse<MessageAlternative[]>(message.alternatives, []);
    const activeIdx = Math.max(0, Math.min(alternatives.length - 1, message.activeIndex));

    if (body.content !== undefined && alternatives[activeIdx]) {
      const scenes = extractScenePrompts(body.content);
      alternatives[activeIdx] = {
        ...alternatives[activeIdx],
        content: body.content,
        scenePrompt: scenes[0],
        blocked: false,
      };
    }

    const updated = await prisma.message.update({
      where: { id },
      data: {
        ...(body.content !== undefined ? { alternatives: JSON.stringify(alternatives) } : {}),
        ...(body.isPinned !== undefined ? { isPinned: body.isPinned } : {}),
      },
      include: { generatedImages: { orderBy: { createdAt: "desc" } } },
    });

    // When pinning a message, also record a pinned Memory card for the character/chat
    if (body.isPinned === true && !message.isPinned) {
      const text = alternatives[activeIdx]?.content || "";
      if (text.trim()) {
        await prisma.memory.create({
          data: {
            characterId: message.chat.characterId,
            chatId: message.chatId,
            title: `Pinned Turn (#${message.orderIndex + 1})`,
            content: text.slice(0, 600),
            category: "pinned",
            keywords: JSON.stringify([]),
            isActive: true,
          },
        });
      }
    }

    return NextResponse.json({ message: serializeMessage(updated) });
  } catch {
    return NextResponse.json({ error: "Failed to update message" }, { status: 400 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  try {
    await prisma.message.delete({ where: { id } });
    return NextResponse.json({ deleted: true, id });
  } catch {
    return NextResponse.json({ error: "Message not found" }, { status: 404 });
  }
}

