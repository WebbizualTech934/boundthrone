import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { serializeCharacter } from "@/lib/serializers";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const source = await prisma.character.findUnique({
    where: { id },
    include: {
      visualAnchor: true,
      memories: { where: { chatId: null } },
    },
  });

  if (!source) {
    return NextResponse.json({ error: "Character not found" }, { status: 404 });
  }

  const forked = await prisma.character.create({
    data: {
      name: `${source.name} (Fork)`,
      epithet: source.epithet,
      avatarUrl: source.avatarUrl,
      lore: source.lore,
      physiqueNotes: source.physiqueNotes,
      archetype: source.archetype,
      tags: source.tags,
      greeting: source.greeting,
      exampleDialogues: source.exampleDialogues,
      temperature: source.temperature,
      verbosity: source.verbosity,
      toneControls: source.toneControls,
      memorySummary: source.memorySummary,
      defaultWallpaperId: source.defaultWallpaperId,
      forkedFromId: source.id,
      visualAnchor: source.visualAnchor
        ? {
            create: {
              stylePrompt: source.visualAnchor.stylePrompt,
              physicalTraits: source.visualAnchor.physicalTraits,
              wardrobe: source.visualAnchor.wardrobe,
              lightingPalette: source.visualAnchor.lightingPalette,
              negativePrompt: source.visualAnchor.negativePrompt,
              referenceImageUrl: source.visualAnchor.referenceImageUrl,
              seed: source.visualAnchor.seed,
            },
          }
        : undefined,
      memories: source.memories.length
        ? {
            create: source.memories.map((m) => ({
              title: m.title,
              content: m.content,
              category: m.category,
              keywords: m.keywords,
              isActive: m.isActive,
            })),
          }
        : undefined,
    },
    include: {
      visualAnchor: true,
      _count: {
        select: { chats: true, generatedImages: true, memories: true },
      },
    },
  });

  return NextResponse.json({ character: serializeCharacter(forked) }, { status: 201 });
}

