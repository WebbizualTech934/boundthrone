import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { serializePersona } from "@/lib/serializers";

const patchPersonaSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  title: z.string().max(150).optional(),
  bio: z.string().optional(),
  avatarUrl: z.string().nullable().optional(),
  isDefault: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  try {
    const body = await req.json();
    const data = patchPersonaSchema.parse(body);

    if (data.isDefault) {
      await prisma.persona.updateMany({ data: { isDefault: false } });
    }

    const updated = await prisma.persona.update({
      where: { id },
      data,
    });

    return NextResponse.json({ persona: serializePersona(updated) });
  } catch {
    return NextResponse.json({ error: "Failed to update persona" }, { status: 400 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  try {
    await prisma.persona.delete({ where: { id } });
    return NextResponse.json({ deleted: true, id });
  } catch {
    return NextResponse.json({ error: "Persona not found" }, { status: 404 });
  }
}

