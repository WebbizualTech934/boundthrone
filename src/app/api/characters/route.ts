import { NextResponse } from "next/server";
import { z } from "zod";
import { ensureDatabaseReady, prisma } from "@/lib/db";
import { emitWorkspaceEvent } from "@/lib/events/bus";
import { serializeCharacter } from "@/lib/serializers";
import { DEFAULT_TONE_CONTROLS } from "@/lib/types";

const visualAnchorSchema = z
  .object({
    stylePrompt: z.string().optional(),
    physicalTraits: z.string().optional(),
    wardrobe: z.string().optional(),
    lightingPalette: z.string().optional(),
    negativePrompt: z.string().optional(),
    referenceImageUrl: z.string().nullable().optional(),
    seed: z.number().int().nullable().optional(),
  })
  .optional();

const createCharacterSchema = z.object({
  name: z.string().min(1).max(120),
  epithet: z.string().max(180).optional().default(""),
  avatarUrl: z.string().nullable().optional(),
  lore: z.string().optional().default(""),
  physiqueNotes: z.string().optional().default(""),
  archetype: z.string().max(80).optional().default("Dark Sovereign"),
  tags: z.array(z.string()).optional().default([]),
  greeting: z.string().optional().default(""),
  exampleDialogues: z
    .array(z.object({ user: z.string(), assistant: z.string() }))
    .optional()
    .default([]),
  temperature: z.number().min(0).max(1.5).optional().default(0.85),
  verbosity: z.number().min(0).max(1).optional().default(0.65),
  toneControls: z
    .object({
      psychologicalTension: z.number().min(0).max(100),
      visceralCombat: z.number().min(0).max(100),
      dialogueCadence: z.enum(["archaic", "sharp", "poetic", "brutal"]),
    })
    .optional()
    .default(DEFAULT_TONE_CONTROLS),
  memorySummary: z.string().optional().default(""),
  defaultWallpaperId: z.string().nullable().optional(),
  visualAnchor: visualAnchorSchema,
});

export async function GET(req: Request) {
  await ensureDatabaseReady();
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim().toLowerCase() || "";
  const tag = searchParams.get("tag")?.trim().toLowerCase() || "";

  const characters = await prisma.character.findMany({
    orderBy: { updatedAt: "desc" },
    include: {
      visualAnchor: true,
      _count: {
        select: { chats: true, generatedImages: true, memories: true },
      },
    },
  });

  const serialized = characters.map(serializeCharacter).filter((c) => {
    const matchesQ =
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.epithet.toLowerCase().includes(q) ||
      c.archetype.toLowerCase().includes(q) ||
      c.lore.toLowerCase().includes(q) ||
      c.tags.some((t) => t.toLowerCase().includes(q));
    const matchesTag = !tag || c.tags.some((t) => t.toLowerCase() === tag);
    return matchesQ && matchesTag;
  });

  return NextResponse.json({ characters: serialized });
}

export async function POST(req: Request) {
  try {
    await ensureDatabaseReady();
    const body = await req.json();
    const data = createCharacterSchema.parse(body);

    const created = await prisma.character.create({
      data: {
        name: data.name,
        epithet: data.epithet,
        avatarUrl: data.avatarUrl ?? null,
        lore: data.lore,
        physiqueNotes: data.physiqueNotes,
        archetype: data.archetype,
        tags: JSON.stringify(data.tags),
        greeting: data.greeting,
        exampleDialogues: JSON.stringify(data.exampleDialogues),
        temperature: data.temperature,
        verbosity: data.verbosity,
        toneControls: JSON.stringify(data.toneControls),
        memorySummary: data.memorySummary,
        defaultWallpaperId: data.defaultWallpaperId ?? null,
        visualAnchor: {
          create: {
            stylePrompt:
              data.visualAnchor?.stylePrompt ||
              "dark fantasy oil painting, chiaroscuro lighting, gothic baroque atmosphere",
            physicalTraits: data.visualAnchor?.physicalTraits || data.physiqueNotes || "",
            wardrobe: data.visualAnchor?.wardrobe || "",
            lightingPalette:
              data.visualAnchor?.lightingPalette ||
              "obsidian shadows, ember crimson rim light, tarnished gold highlights",
            negativePrompt:
              data.visualAnchor?.negativePrompt ||
              "cartoon, anime, bright daylight, cheerful, modern clothing, watermark",
            referenceImageUrl: data.visualAnchor?.referenceImageUrl ?? null,
            seed: data.visualAnchor?.seed ?? null,
          },
        },
      },
      include: {
        visualAnchor: true,
        _count: {
          select: { chats: true, generatedImages: true, memories: true },
        },
      },
    });

    emitWorkspaceEvent("character_updated", { characterId: created.id });
    emitWorkspaceEvent("stats_updated");

    return NextResponse.json({ character: serializeCharacter(created) }, { status: 201 });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid character payload", details: err.flatten() },
        { status: 400 }
      );
    }
    const detail = err instanceof Error ? err.message : "Unknown database error";
    console.error("POST /api/characters error:", err);
    return NextResponse.json(
      { error: `Failed to create character: ${detail.slice(0, 220)}` },
      { status: 500 }
    );
  }
}

