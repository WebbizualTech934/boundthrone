import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import {
  serializeCharacter,
  serializeGeneratedImage,
  serializeMemory,
} from "@/lib/serializers";

const patchCharacterSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  epithet: z.string().max(180).optional(),
  avatarUrl: z.string().nullable().optional(),
  lore: z.string().optional(),
  physiqueNotes: z.string().optional(),
  archetype: z.string().max(80).optional(),
  tags: z.array(z.string()).optional(),
  greeting: z.string().optional(),
  exampleDialogues: z
    .array(z.object({ user: z.string(), assistant: z.string() }))
    .optional(),
  temperature: z.number().min(0).max(1.5).optional(),
  verbosity: z.number().min(0).max(1).optional(),
  toneControls: z
    .object({
      psychologicalTension: z.number().min(0).max(100),
      visceralCombat: z.number().min(0).max(100),
      dialogueCadence: z.enum(["archaic", "sharp", "poetic", "brutal"]),
    })
    .optional(),
  memorySummary: z.string().optional(),
  defaultWallpaperId: z.string().nullable().optional(),
  visualAnchor: z
    .object({
      stylePrompt: z.string().optional(),
      physicalTraits: z.string().optional(),
      wardrobe: z.string().optional(),
      lightingPalette: z.string().optional(),
      negativePrompt: z.string().optional(),
      referenceImageUrl: z.string().nullable().optional(),
      seed: z.number().int().nullable().optional(),
    })
    .optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const character = await prisma.character.findUnique({
    where: { id },
    include: {
      visualAnchor: true,
      memories: { orderBy: { createdAt: "desc" } },
      generatedImages: { orderBy: { createdAt: "desc" }, take: 50 },
      _count: {
        select: { chats: true, generatedImages: true, memories: true },
      },
    },
  });

  if (!character) {
    return NextResponse.json({ error: "Character not found" }, { status: 404 });
  }

  return NextResponse.json({
    character: serializeCharacter(character),
    memories: character.memories.map(serializeMemory),
    gallery: character.generatedImages.map(serializeGeneratedImage),
  });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  try {
    const body = await req.json();
    const data = patchCharacterSchema.parse(body);

    const existing = await prisma.character.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Character not found" }, { status: 404 });
    }

    const updated = await prisma.character.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.epithet !== undefined ? { epithet: data.epithet } : {}),
        ...(data.avatarUrl !== undefined ? { avatarUrl: data.avatarUrl } : {}),
        ...(data.lore !== undefined ? { lore: data.lore } : {}),
        ...(data.physiqueNotes !== undefined ? { physiqueNotes: data.physiqueNotes } : {}),
        ...(data.archetype !== undefined ? { archetype: data.archetype } : {}),
        ...(data.tags !== undefined ? { tags: JSON.stringify(data.tags) } : {}),
        ...(data.greeting !== undefined ? { greeting: data.greeting } : {}),
        ...(data.exampleDialogues !== undefined
          ? { exampleDialogues: JSON.stringify(data.exampleDialogues) }
          : {}),
        ...(data.temperature !== undefined ? { temperature: data.temperature } : {}),
        ...(data.verbosity !== undefined ? { verbosity: data.verbosity } : {}),
        ...(data.toneControls !== undefined
          ? { toneControls: JSON.stringify(data.toneControls) }
          : {}),
        ...(data.memorySummary !== undefined ? { memorySummary: data.memorySummary } : {}),
        ...(data.defaultWallpaperId !== undefined
          ? { defaultWallpaperId: data.defaultWallpaperId }
          : {}),
        ...(data.visualAnchor
          ? {
              visualAnchor: {
                upsert: {
                  create: {
                    stylePrompt:
                      data.visualAnchor.stylePrompt ||
                      "dark fantasy oil painting, chiaroscuro lighting",
                    physicalTraits: data.visualAnchor.physicalTraits || "",
                    wardrobe: data.visualAnchor.wardrobe || "",
                    lightingPalette: data.visualAnchor.lightingPalette || "",
                    negativePrompt: data.visualAnchor.negativePrompt || "",
                    referenceImageUrl: data.visualAnchor.referenceImageUrl ?? null,
                    seed: data.visualAnchor.seed ?? null,
                  },
                  update: {
                    ...(data.visualAnchor.stylePrompt !== undefined
                      ? { stylePrompt: data.visualAnchor.stylePrompt }
                      : {}),
                    ...(data.visualAnchor.physicalTraits !== undefined
                      ? { physicalTraits: data.visualAnchor.physicalTraits }
                      : {}),
                    ...(data.visualAnchor.wardrobe !== undefined
                      ? { wardrobe: data.visualAnchor.wardrobe }
                      : {}),
                    ...(data.visualAnchor.lightingPalette !== undefined
                      ? { lightingPalette: data.visualAnchor.lightingPalette }
                      : {}),
                    ...(data.visualAnchor.negativePrompt !== undefined
                      ? { negativePrompt: data.visualAnchor.negativePrompt }
                      : {}),
                    ...(data.visualAnchor.referenceImageUrl !== undefined
                      ? { referenceImageUrl: data.visualAnchor.referenceImageUrl }
                      : {}),
                    ...(data.visualAnchor.seed !== undefined
                      ? { seed: data.visualAnchor.seed }
                      : {}),
                  },
                },
              },
            }
          : {}),
      },
      include: {
        visualAnchor: true,
        _count: {
          select: { chats: true, generatedImages: true, memories: true },
        },
      },
    });

    return NextResponse.json({ character: serializeCharacter(updated) });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid update payload", details: err.flatten() }, { status: 400 });
    }
    return NextResponse.json({ error: "Failed to update character" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  try {
    await prisma.character.delete({ where: { id } });
    return NextResponse.json({ deleted: true, id });
  } catch {
    return NextResponse.json({ error: "Character not found" }, { status: 404 });
  }
}

