import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { emitWorkspaceEvent } from "@/lib/events/bus";
import { getImageProvider } from "@/lib/image";
import { serializeWallpaper } from "@/lib/serializers";
import { getStorageProvider } from "@/lib/storage";

const generateWallpaperSchema = z.object({
  prompt: z.string().min(3).max(500),
  name: z.string().max(100).optional(),
  category: z.string().max(40).optional().default("Gemini AI"),
  characterId: z.string().nullable().optional(),
  defaultBlur: z.number().min(0).max(24).optional().default(3),
  defaultDim: z.number().min(0).max(90).optional().default(50),
  defaultVignette: z.number().min(0).max(100).optional().default(65),
});

export async function POST(req: Request) {
  try {
    const body = generateWallpaperSchema.parse(await req.json());
    const provider = getImageProvider();
    const hash = crypto
      .createHash("sha256")
      .update(`wallpaper::${body.prompt.trim().toLowerCase()}::${Date.now()}`)
      .digest("hex");

    const generated = await provider.generateScene({
      characterName: "Environment",
      scenePrompt: body.prompt.trim(),
      sceneHash: hash,
      visualAnchor: {
        id: "wallpaper-anchor",
        characterId: body.characterId || "global",
        stylePrompt:
          "photorealistic 35mm cinema photography, real-world 2026 architectural or urban environment, 16:9 wide shot, crisp natural textures, no people, no text",
        physicalTraits: "",
        wardrobe: "",
        lightingPalette: "moody modern ambient night lighting, realistic shadows, subtle warm highlights",
        negativePrompt:
          "fantasy, medieval, castle, cartoon, anime, painting, illustration, watermark, text, people",
        referenceImageUrl: null,
        seed: null,
      },
    });

    const stored = await getStorageProvider().saveFile(
      generated.buffer,
      `wp-${hash.slice(0, 12)}.${generated.extension}`,
      generated.contentType
    );

    const created = await prisma.wallpaper.create({
      data: {
        name:
          body.name?.trim() ||
          body.prompt.trim().slice(0, 42) + (body.prompt.trim().length > 42 ? "..." : ""),
        url: stored.url,
        isPreset: false,
        category: body.category,
        characterId: body.characterId ?? null,
        defaultBlur: body.defaultBlur,
        defaultDim: body.defaultDim,
        defaultVignette: body.defaultVignette,
      },
    });

    emitWorkspaceEvent("wallpaper_updated", { wallpaperId: created.id });
    emitWorkspaceEvent("stats_updated");

    return NextResponse.json(
      {
        wallpaper: serializeWallpaper(created),
        provider: generated.provider,
        usedGemini: generated.provider.startsWith("gemini"),
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Please enter a wallpaper description (at least 3 characters)." },
        { status: 400 }
      );
    }
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to generate wallpaper with AI.",
      },
      { status: 500 }
    );
  }
}
