import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { serializeMemory } from "@/lib/serializers";

const createMemorySchema = z.object({
  characterId: z.string().min(1),
  chatId: z.string().nullable().optional(),
  title: z.string().min(1).max(120),
  content: z.string().min(1),
  category: z.enum(["lore", "event", "relationship", "pinned"]).optional().default("lore"),
  keywords: z.array(z.string()).optional().default([]),
  isActive: z.boolean().optional().default(true),
});

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const characterId = searchParams.get("characterId");
  const chatId = searchParams.get("chatId");

  const memories = await prisma.memory.findMany({
    where: {
      ...(characterId ? { characterId } : {}),
      ...(chatId ? { OR: [{ chatId: null }, { chatId }] } : {}),
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ memories: memories.map(serializeMemory) });
}

export async function POST(req: Request) {
  try {
    const data = createMemorySchema.parse(await req.json());
    const created = await prisma.memory.create({
      data: {
        characterId: data.characterId,
        chatId: data.chatId ?? null,
        title: data.title,
        content: data.content,
        category: data.category,
        keywords: JSON.stringify(data.keywords),
        isActive: data.isActive,
      },
    });
    return NextResponse.json({ memory: serializeMemory(created) }, { status: 201 });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid memory payload", details: err.flatten() }, { status: 400 });
    }
    return NextResponse.json({ error: "Failed to create memory" }, { status: 500 });
  }
}

