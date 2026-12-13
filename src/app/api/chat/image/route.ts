import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { computeSceneHash, getImageProvider } from "@/lib/image";
import { serializeCharacter, serializeGeneratedImage } from "@/lib/serializers";
import { getStorageProvider } from "@/lib/storage";

const imageRequestSchema = z.object({
  characterId: z.string().min(1),
  chatId: z.string().nullable().optional(),
  messageId: z.string().nullable().optional(),
  scenePrompt: z.string().min(3).max(800),
  priorImageId: z.string().nullable().optional(),
});

// Simple sliding-window in-memory rate limiter (10 scene renders / 60s per client)
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 10;
const requestTimestamps = new Map<string, number[]>();

function checkRateLimit(clientKey: string): { allowed: boolean; retryAfter: number } {
  const now = Date.now();
  const prev = (requestTimestamps.get(clientKey) || []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS
  );
  if (prev.length >= RATE_LIMIT_MAX) {
    const oldest = prev[0];
    const retryAfter = Math.max(1, Math.ceil((RATE_LIMIT_WINDOW_MS - (now - oldest)) / 1000));
    requestTimestamps.set(clientKey, prev);
    return { allowed: false, retryAfter };
  }
  prev.push(now);
  requestTimestamps.set(clientKey, prev);
  return { allowed: true, retryAfter: 0 };
}

export async function POST(req: Request) {
  try {
    const clientIp =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local-client";
    const rate = checkRateLimit(clientIp);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Scene generation rate limit reached. Try again in ${rate.retryAfter}s.`,
          retryAfter: rate.retryAfter,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfter) },
        }
      );
    }

    const body = imageRequestSchema.parse(await req.json());
    const character = await prisma.character.findUnique({
      where: { id: body.characterId },
      include: { visualAnchor: true },
    });

    if (!character) {
      return NextResponse.json({ error: "Character not found" }, { status: 404 });
    }

    const serializedChar = serializeCharacter(character);
    const sceneHash = computeSceneHash(
      character.id,
      body.scenePrompt,
      serializedChar.visualAnchor
    );

    // Cache hit by (character_id, scene_hash)
    const cached = await prisma.generatedImage.findUnique({
      where: {
        characterId_sceneHash: {
          characterId: character.id,
          sceneHash,
        },
      },
    });

    if (cached) {
      // If requested from a specific message that didn't link it yet, return cached image cleanly
      return NextResponse.json({
        image: serializeGeneratedImage(cached),
        cached: true,
      });
    }

    let priorScenePrompt: string | null = null;
    if (body.priorImageId) {
      const prior = await prisma.generatedImage.findUnique({
        where: { id: body.priorImageId },
      });
      priorScenePrompt = prior?.scenePrompt ?? null;
    }

    const provider = getImageProvider();
    const generated = await provider.generateScene({
      characterName: serializedChar.name,
      scenePrompt: body.scenePrompt,
      sceneHash,
      visualAnchor: serializedChar.visualAnchor,
      priorScenePrompt,
    });

    const stored = await getStorageProvider().saveFile(
      generated.buffer,
      `scene-${sceneHash.slice(0, 12)}.${generated.extension}`,
      generated.contentType
    );

    const record = await prisma.generatedImage.create({
      data: {
        characterId: character.id,
        chatId: body.chatId ?? null,
        messageId: body.messageId ?? null,
        scenePrompt: body.scenePrompt,
        sceneHash,
        imageUrl: stored.url,
        priorImageId: body.priorImageId ?? null,
        provider: generated.provider,
        status: "completed",
      },
    });

    return NextResponse.json(
      {
        image: serializeGeneratedImage(record),
        cached: false,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid scene generation payload", details: err.flatten() },
        { status: 400 }
      );
    }
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to generate scene image",
      },
      { status: 500 }
    );
  }
}

