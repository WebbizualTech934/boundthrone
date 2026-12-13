import { NextResponse } from "next/server";
import { z } from "zod";
import { ensureDatabaseReady, prisma } from "@/lib/db";
import { serializePersona } from "@/lib/serializers";

const personaSchema = z.object({
  name: z.string().min(1).max(100),
  title: z.string().max(150).optional().default(""),
  bio: z.string().optional().default(""),
  avatarUrl: z.string().nullable().optional(),
  isDefault: z.boolean().optional().default(false),
});

export async function GET() {
  await ensureDatabaseReady();
  const personas = await prisma.persona.findMany({
    orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
  });
  return NextResponse.json({ personas: personas.map(serializePersona) });
}

export async function POST(req: Request) {
  try {
    await ensureDatabaseReady();
    const body = await req.json();
    const data = personaSchema.parse(body);

    if (data.isDefault) {
      await prisma.persona.updateMany({ data: { isDefault: false } });
    }

    const created = await prisma.persona.create({
      data: {
        name: data.name,
        title: data.title,
        bio: data.bio,
        avatarUrl: data.avatarUrl ?? null,
        isDefault: data.isDefault,
      },
    });

    return NextResponse.json({ persona: serializePersona(created) }, { status: 201 });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid persona payload", details: err.flatten() }, { status: 400 });
    }
    return NextResponse.json({ error: "Failed to create persona" }, { status: 500 });
  }
}

