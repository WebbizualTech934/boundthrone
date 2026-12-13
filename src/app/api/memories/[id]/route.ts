import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { serializeMemory } from "@/lib/serializers";

const patchMemorySchema = z.object({
  title: z.string().min(1).max(120).optional(),
  content: z.string().min(1).optional(),
  category: z.enum(["lore", "event", "relationship", "pinned"]).optional(),
  keywords: z.array(z.string()).optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  try {
    const data = patchMemorySchema.parse(await req.json());
    const updated = await prisma.memory.update({
      where: { id },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.content !== undefined ? { content: data.content } : {}),
        ...(data.category !== undefined ? { category: data.category } : {}),
        ...(data.keywords !== undefined ? { keywords: JSON.stringify(data.keywords) } : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      },
    });
    return NextResponse.json({ memory: serializeMemory(updated) });
  } catch {
    return NextResponse.json({ error: "Failed to update memory" }, { status: 400 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  try {
    await prisma.memory.delete({ where: { id } });
    return NextResponse.json({ deleted: true, id });
  } catch {
    return NextResponse.json({ error: "Memory not found" }, { status: 404 });
  }
}

