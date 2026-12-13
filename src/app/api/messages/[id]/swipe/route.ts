import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { serializeMessage } from "@/lib/serializers";
import { MessageAlternative, safeJsonParse } from "@/lib/types";

const swipeSchema = z.object({
  activeIndex: z.number().int().min(0).optional(),
  direction: z.enum(["prev", "next"]).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  try {
    const body = swipeSchema.parse(await req.json());
    const message = await prisma.message.findUnique({ where: { id } });
    if (!message) {
      return NextResponse.json({ error: "Message not found" }, { status: 404 });
    }

    const alternatives = safeJsonParse<MessageAlternative[]>(message.alternatives, []);
    if (alternatives.length === 0) {
      return NextResponse.json({ error: "No alternatives available" }, { status: 400 });
    }

    let nextIndex = message.activeIndex;
    if (body.activeIndex !== undefined) {
      nextIndex = Math.max(0, Math.min(alternatives.length - 1, body.activeIndex));
    } else if (body.direction === "prev") {
      nextIndex = Math.max(0, message.activeIndex - 1);
    } else if (body.direction === "next") {
      nextIndex = Math.min(alternatives.length - 1, message.activeIndex + 1);
    }

    const updated = await prisma.message.update({
      where: { id },
      data: { activeIndex: nextIndex },
      include: { generatedImages: { orderBy: { createdAt: "desc" } } },
    });

    return NextResponse.json({ message: serializeMessage(updated) });
  } catch {
    return NextResponse.json({ error: "Failed to swipe message" }, { status: 400 });
  }
}

