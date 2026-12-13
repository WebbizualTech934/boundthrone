import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { ensureDatabaseReady, prisma } from "@/lib/db";
import { getLLMProviderStatus } from "@/lib/llm";
import { getRuntimeConfig } from "@/lib/runtime-config";
import { getLocalUploadDir } from "@/lib/storage";
import { MessageAlternative, safeJsonParse } from "@/lib/types";

async function getDirSizeBytes(dirPath: string): Promise<number> {
  try {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });
    let total = 0;
    for (const entry of entries) {
      const full = path.join(dirPath, entry.name);
      if (entry.isFile()) {
        const stat = await fs.stat(full).catch(() => null);
        total += stat?.size ?? 0;
      }
    }
    return total;
  } catch {
    return 0;
  }
}

export async function GET() {
  await ensureDatabaseReady();
  const [
    charactersCount,
    chatsCount,
    messages,
    memoriesCount,
    activeMemoriesCount,
    wallpapersCount,
    generatedImagesCount,
    personasCount,
  ] = await Promise.all([
    prisma.character.count(),
    prisma.chat.count(),
    prisma.message.findMany({ select: { alternatives: true } }),
    prisma.memory.count(),
    prisma.memory.count({ where: { isActive: true } }),
    prisma.wallpaper.count(),
    prisma.generatedImage.count(),
    prisma.persona.count(),
  ]);

  let totalAlternatives = 0;
  let totalCharsStored = 0;
  for (const m of messages) {
    const alts = safeJsonParse<MessageAlternative[]>(m.alternatives, []);
    totalAlternatives += Math.max(1, alts.length);
    for (const a of alts) {
      totalCharsStored += (a.content || "").length;
    }
  }

  const dbPath = path.join(/*turbopackIgnore: true*/ process.cwd(), "prisma", "dev.db");
  const dbStat = await fs.stat(dbPath).catch(() => null);
  const uploadsBytes = await getDirSizeBytes(getLocalUploadDir());
  const diskStat = await fs.statfs(process.cwd()).catch(() => null);
  const freeDiskGb = diskStat
    ? Number(((diskStat.bavail * diskStat.bsize) / (1024 ** 3)).toFixed(1))
    : null;
  const memUsage = process.memoryUsage();
  const llm = getLLMProviderStatus();

  const cfg = getRuntimeConfig();
  const activeImageProvider =
    cfg.imageProvider === "gemini" && cfg.geminiApiKey
      ? "gemini-imagen"
      : cfg.imageProvider === "openai-compatible" && cfg.imageBaseUrl
      ? "openai-compatible"
      : "mock-local";

  return NextResponse.json({
    plan: {
      mode: "Local-First • Free & Unlimited",
      characterLimit: "Unlimited",
      chatLimit: "Unlimited",
      messageLimit: "Unlimited",
      memoryLimit: "Unlimited",
      note:
        llm.activeProvider === "mock" || llm.activeProvider === "openai-compatible"
          ? "Running locally with zero paywalls or character caps."
          : "Characters, chats, and storage are 100% free & unlimited locally. AI replies use your own Gemini API key quota.",
    },
    counts: {
      characters: charactersCount,
      chats: chatsCount,
      messages: messages.length,
      swipeAlternatives: totalAlternatives,
      memories: memoriesCount,
      activeMemories: activeMemoriesCount,
      wallpapers: wallpapersCount,
      generatedImages: generatedImagesCount,
      personas: personasCount,
    },
    memory: {
      estimatedTokensStored: Math.round(totalCharsStored / 4),
      storedTextKb: Number((totalCharsStored / 1024).toFixed(1)),
      databaseSizeKb: Number(((dbStat?.size ?? 0) / 1024).toFixed(1)),
      uploadsSizeMb: Number((uploadsBytes / (1024 * 1024)).toFixed(2)),
      freeDiskGb,
      serverRamMb: Number((memUsage.rss / (1024 * 1024)).toFixed(1)),
      serverHeapMb: Number((memUsage.heapUsed / (1024 * 1024)).toFixed(1)),
    },
    providers: {
      llmActive: llm.activeProvider,
      llmModel: llm.activeModel,
      hasGeminiKey: llm.hasGeminiKey,
      imageActive: activeImageProvider,
    },
  });
}
